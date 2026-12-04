#!/usr/bin/env node
/**
 * @file publish.mjs — parallel chunk render driver.
 * Splits the timeline into contiguous chunks on whole-second boundaries and renders them
 * concurrently through render.mjs, then writes the ffmpeg concat list.
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { parseArgs, assertKnownFlags, strFlag, numFlag } from './lib/cli-args.mjs';
import { readTalk } from './lib/talk.mjs';
import { planChunkJobs, escapeConcatPath } from './lib/chunking.mjs';
import { validateX264 } from './lib/encoding.mjs';
import { resolveInside } from './lib/paths.mjs';
import { assertFreshOutputs } from './lib/outputs.mjs';
import { deliveryEnd } from './lib/delivery.mjs';
import { fmtTime } from './lib/render-spec.mjs';
import { motionBlurPreset } from './lib/motion-blur.mjs';
import { warnStaleSkills } from './lib/skill-stamp.mjs';
import { collectInputFiles, hashRenderInputs, chunkCacheKey, readCacheManifest, writeCacheManifest, isChunkCached } from './lib/chunk-cache.mjs';
import { readFileSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
/** project root — engine scripts always run from the project root (npm scripts guarantee it) */
const ROOT = process.cwd();

function usage() {
  console.log(`Usage: node publish.mjs [options]

Options:
  --duration=<sec>        Timeline end override in seconds (default: talk.js dur, ceiled to the 30 fps frame grid)
  --chunks=6              Number of parallel chunks/renderer processes (integer 1..64)
  --page=index.html       Page passed through to render.mjs
  --browser=path          Chrome/Chromium binary passed through to render.mjs (env CHROME_PATH also propagates to all chunks)
  --out=v1                Output prefix; chunk files are out/<out>_<from>-<to>.mp4
  --list=<path>           Concat list output path inside the project (default out/<out>concat.txt)
  --pw-pkg=<path>         package.json whose sibling node_modules has playwright-core
  --baseline-fps=<fps>    Optional single-process baseline for true scaling/speedup report
  --crf=20                x264 CRF passed through to every chunk
  --preset=medium         x264 preset passed through to every chunk
  --motion-blur=off       Temporal supersampling motion blur: off | low (4 samples, 180°) | high (8 samples, 240°).
                          Render cost scales with samples; output is bit-exact deterministic either way
  --cache                 Skip chunks whose inputs are unchanged since the last publish with this --out prefix
                          (content-addressed; conservative — any source edit re-renders everything; --force bypasses)
  --force                 Overwrite existing chunk files for this --out prefix (refused by default)
  --dry-run               Print chunk commands without rendering
  --help                  Show this help

Example:
  node engine/publish.mjs --duration=95 --chunks=6 --page=index.html --out=v1
`);
}

function fmtSec(s) {
  return `${s.toFixed(2)}s`;
}

function attachPrefixedLines(stream, label, sink) {
  let rest = '';
  stream.on('data', d => {
    const text = d.toString();
    sink.buffer += text;
    if (sink.buffer.length > 12000) sink.buffer = sink.buffer.slice(-12000);
    rest += text;
    const lines = rest.split(/\r?\n/);
    rest = lines.pop() || '';
    for (const line of lines) {
      if (line.trim()) console.log(`${label} ${line}`);
    }
  });
  stream.on('end', () => {
    if (rest.trim()) console.log(`${label} ${rest}`);
  });
}

async function main() {
  const { flags } = parseArgs(process.argv.slice(2));
  assertKnownFlags(flags, ['duration', 'chunks', 'page', 'browser', 'out', 'list', 'pw-pkg', 'baseline-fps', 'dry-run', 'help', 'crf', 'preset', 'force', 'motion-blur', 'cache'], 'publish.mjs');
  if (flags.help) {
    usage();
    return;
  }

  const durationArg = flags.duration === undefined ? readTalk(path.join(ROOT, 'talk.js')).dur : numFlag(flags, 'duration', 0, { min: 0.001, max: 3600 });
  warnStaleSkills(ROOT);
  const end = deliveryEnd(durationArg);
  const chunks = numFlag(flags, 'chunks', 6, { min: 1, max: 64, integer: true });
  const page = strFlag(flags, 'page', 'index.html');
  const outPrefix = strFlag(flags, 'out', 'v1');
  const listPath = resolveInside(ROOT, strFlag(flags, 'list', path.join('out', outPrefix + 'concat.txt')));
  const pwPkg = strFlag(flags, 'pw-pkg', process.env.PW_PKG ?? path.join(ROOT, 'package.json'));
  const renderScript = path.join(here, 'render.mjs');
  const force = flags.force !== undefined;
  const baselineFps = numFlag(flags, 'baseline-fps', NaN, { min: 0.001 });

  if (!Number.isFinite(durationArg) || durationArg <= 0) throw new Error(`Invalid --duration: ${flags.duration ?? 'missing talk.js'}`);
  if (!Number.isFinite(end) || end < chunks) throw new Error(`Need at least one whole second per chunk (end=${end}, chunks=${chunks})`);
  if (!outPrefix || outPrefix.includes('/') || outPrefix.includes('\\')) throw new Error('--out must be a file-name prefix, not a path');
  resolveInside(ROOT, page.split('?')[0]);
  if (!existsSync(renderScript)) throw new Error(`render.mjs not found at ${renderScript}`);
  if (!existsSync(pwPkg)) throw new Error(`playwright package.json not found: ${pwPkg}`);

  const encoding = validateX264(strFlag(flags, 'crf', '20'), strFlag(flags, 'preset', 'medium'));
  const motionBlurName = strFlag(flags, 'motion-blur', 'off');
  motionBlurPreset(motionBlurName); // validate the preset name before any chunk spawns
  const jobs = planChunkJobs({ end, chunks, outPrefix, root: ROOT, page, browser: strFlag(flags, 'browser', undefined), crf: encoding.crf, preset: encoding.preset, force, renderScript, motionBlur: motionBlurName });

  console.log(`publish: ${chunks} parallel chunks, 0-${fmtTime(end)}s, page=${page}, out=${outPrefix}`);
  console.log(`publish: machine reports ${os.cpus().length} logical CPUs; PW_PKG=${pwPkg}`);
  console.log(`publish: chunks: ${jobs.map(j => `[${j.from}-${j.to}]`).join(' ')}`);

  // content-addressed chunk skipping (opt-in) — conservative global input hashing: any source
  // edit invalidates every chunk; the wins are crash-resume and no-change re-publish
  const useCache = flags.cache !== undefined && !force;
  const manifestPath = path.join(ROOT, 'out', outPrefix + 'chunk-cache.json');
  const jobKeys = new Map();
  const skipped = [];
  if (useCache) {
    const inputFiles = collectInputFiles(ROOT);
    const pageAbs = resolveInside(ROOT, page.split('?')[0]);
    if (!inputFiles.includes(pageAbs) && existsSync(pageAbs)) inputFiles.push(pageAbs); // a custom --page is a render input — incomplete hashing is the one unacceptable cache failure
    inputFiles.sort();
    const inputHash = hashRenderInputs(ROOT, inputFiles);
    let engineVersion = '';
    try { engineVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version ?? ''; } catch { /* version absent — cache key simply omits it */ }
    const manifest = readCacheManifest(manifestPath);
    for (const j of jobs) {
      const key = chunkCacheKey({ inputHash, from: j.from, to: j.to, page, crf: encoding.crf, preset: encoding.preset, motionBlur: motionBlurName, engineVersion });
      jobKeys.set(j, key);
      if (isChunkCached(manifest, path.basename(j.output), key, j.output)) skipped.push(j);
    }
  }
  if (flags.cache !== undefined && force) console.log('publish: --force bypasses the chunk cache');
  const toRender = jobs.filter(j => !skipped.includes(j));
  if (skipped.length) console.log('publish: cache hits — skipping ' + skipped.length + '/' + jobs.length + ' chunks: ' + skipped.map(j => '[' + j.from + '-' + j.to + ']').join(' '));

  if (flags['dry-run'] !== undefined) {
    for (const j of jobs) console.log(`dry-run chunk ${j.index}: node ${j.args.map(a => JSON.stringify(a)).join(' ')}`);
    return;
  }
  assertFreshOutputs(toRender.map(j => j.output), { root: ROOT, force });

  const children = new Set();
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.once(sig, () => {
      for (const c of children) c.kill();
      process.exit(sig === 'SIGINT' ? 130 : 143);
    });
  }

  const startedAll = Date.now();
  const cachedResults = skipped.map(job => ({ job, code: 0, wall: 0, cached: true, stdout: '', stderr: '' }));
  const results = [...cachedResults, ...await Promise.all(toRender.map(job => new Promise(resolve => {
    const started = Date.now();
    const env = { ...process.env, PW_PKG: pwPkg };
    const child = spawn(process.execPath, job.args, { cwd: ROOT, env, windowsHide: true });
    children.add(child);
    const stdoutSink = { buffer: '' };
    const stderrSink = { buffer: '' };
    attachPrefixedLines(child.stdout, `[c${job.index}]`, stdoutSink);
    attachPrefixedLines(child.stderr, `[c${job.index}!]`, stderrSink);
    child.on('error', err => {
      children.delete(child);
      for (const other of children) other.kill();
      resolve({ job, code: -1, wall: (Date.now() - started) / 1000, error: err, stdout: stdoutSink.buffer, stderr: stderrSink.buffer });
    });
    child.on('close', code => {
      children.delete(child);
      if (code !== 0) for (const other of children) other.kill();
      resolve({ job, code, wall: (Date.now() - started) / 1000, stdout: stdoutSink.buffer, stderr: stderrSink.buffer });
    });
  })))];
  const parallelWall = (Date.now() - startedAll) / 1000;

  let failed = false;
  let serialWall = 0;
  let totalFrames = 0;
  console.log('\npublish chunk timing:');
  for (const r of results) {
    const { job } = r;
    if (!r.cached) { serialWall += r.wall; totalFrames += job.frames; }
    const fps = r.wall > 0 ? job.frames / r.wall : Infinity;
    const exists = existsSync(job.output);
    const size = exists ? statSync(job.output).size : 0;
    const ok = r.code === 0 && exists && size > 0;
    console.log(`  chunk ${r.job.index}: ${job.from}-${job.to}s  wall=${r.cached ? 'cached' : fmtSec(r.wall)}  frames=${job.frames}  fps=${r.cached ? '-' : fps.toFixed(2)}  file=${job.relOutput}  size=${size}  ${ok ? 'OK' : 'FAIL'}`);
    if (!ok) {
      failed = true;
      if (existsSync(job.output)) rmSync(job.output, { force: true });
      console.error(`  chunk ${r.job.index} failure details: exit=${r.code}${r.error ? ' spawnError=' + r.error.message : ''}`);
      if (r.stderr) console.error(`  stderr tail:\n${r.stderr.slice(-2500)}`);
      if (r.stdout) console.error(`  stdout tail:\n${r.stdout.slice(-1500)}`);
    }
  }

  if (failed) {
    console.error('publish: one or more chunks failed; concat list was not written');
    process.exitCode = 1;
    return;
  }

  mkdirSync(path.dirname(listPath), { recursive: true });
  const listDir = path.dirname(listPath);
  results.sort((a, b) => a.job.index - b.job.index); // cache hits synthesize out of order — the concat list must follow the timeline
  const lines = results.map(({ job }) => `file '${escapeConcatPath(path.relative(listDir, job.output).replaceAll('\\', '/'))}'`);
  writeFileSync(listPath, lines.join('\n') + '\n', 'utf8');

  const aggregateFps = totalFrames > 0 && parallelWall > 0 ? totalFrames / parallelWall : 0;
  const rendered = results.filter(r => !r.cached);
  const meanPerProcessFps = rendered.length ? rendered.reduce((a, r) => a + r.job.frames / r.wall, 0) / rendered.length : 0;
  console.log('\npublish summary:');
  console.log(`  parallel wall time: ${fmtSec(parallelWall)}`);
  console.log(`  sum of chunk times under parallel load: ${fmtSec(serialWall)}`);
  console.log(`  process overlap efficiency: ${(serialWall / (chunks * parallelWall) * 100).toFixed(1)}% (not serial speedup)`);
  console.log(`  aggregate throughput: ${aggregateFps.toFixed(2)} frames/s`);
  console.log(`  mean per-process throughput: ${meanPerProcessFps.toFixed(2)} frames/s`);
  if (Number.isFinite(baselineFps)) {
    const speedup = aggregateFps / baselineFps;
    console.log(`  speedup vs supplied ${baselineFps.toFixed(2)} fps serial baseline: ${speedup.toFixed(2)}x (${(speedup / chunks * 100).toFixed(1)}% of ideal ${chunks}x)`);
  }
  console.log(`  concat list written: ${path.relative(ROOT, listPath).replaceAll('\\', '/')}`);
  if (useCache) {
    const entries = {};
    for (const j of jobs) entries[path.basename(j.output)] = jobKeys.get(j);
    writeCacheManifest(manifestPath, entries);
  }
}

main().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
