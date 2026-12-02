/**
 * @file frame-renderer.mjs — still/video frame rendering through a prepared browser page (AGENTS.md law 3:
 * logic used by engine scripts lives here, not trapped inside executables). The pure parts
 * (frame timing math, contact-sheet graph) are exported for unit tests.
 */
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { BT709_LIMITED_VF } from './encoding.mjs';
import { resolveExecutable } from './exec.mjs';
import { DELIVERY_FPS } from './delivery.mjs';

/**
 * Exact frame timestamps of a video render — the values passed to window.render(t).
 * Frame i renders at from + i/fps, so chunks whose boundaries sit on the frame grid tile seamlessly.
 *
 * @param {number} from - range start in seconds
 * @param {number} to - range end in seconds
 * @param {number} [fps=DELIVERY_FPS] - frames per second
 * @returns {number[]} frame timestamps in seconds, length round((to - from) * fps)
 */
export function frameTimes(from, to, fps = DELIVERY_FPS) {
  const n = Math.round((to - from) * fps);
  return Array.from({ length: n }, (_, i) => from + i / fps);
}

/**
 * ffmpeg filter graph and layout of the stills contact sheet.
 *
 * @param {number} count - number of input stills
 * @param {number} [cols=3] - sheet columns
 * @returns {{ filter: string }} filter_complex value for xstack composition
 */
export function contactSheetGraph(count, cols = 3) {
  const rows = Math.ceil(count / cols);
  const scales = Array.from({ length: count }, (_, i) => `[${i}]scale=320:-1[s${i}]`).join(';');
  const inputs = Array.from({ length: count }, (_, i) => `[s${i}]`).join('');
  const layout = Array.from({ length: count }, (_, i) => `${(i % cols) * 320}_${Math.floor(i / cols) * 569}`).join('|');
  return { filter: `${scales};${inputs}xstack=inputs=${count}:layout=${layout}${count < cols * rows ? ':fill=black' : ''}` };
}

/**
 * Render still frames at the given timestamps plus a contact sheet when more than one exists.
 *
 * @param {object} pg - prepared render page (window.render available)
 * @param {object} opts
 * @param {number[]} opts.times - timestamps in seconds
 * @param {string} opts.root - project root holding stills/
 * @param {Function} [opts.log=console.log] - progress logger
 * @returns {Promise<string[]>} written still file paths
 */
export async function renderStills(pg, { times, root, log = console.log }) {
  mkdirSync(path.join(root, 'stills'), { recursive: true });
  const files = [];
  for (const t of times) {
    const f = path.join(root, 'stills', `t${t.toFixed(3)}.jpg`);
    await pg.evaluate(t => window.render(t), t);
    await pg.screenshot({ path: f, type: 'jpeg', quality: 90 });
    files.push(f);
  }
  if (files.length >= 2) {
    execFileSync(resolveExecutable('ffmpeg'), ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]),
      '-filter_complex', contactSheetGraph(files.length).filter,
      path.join(root, 'stills', 'sheet.jpg')]);
  }
  log('stills ok', files.length);
  return files;
}

/**
 * Render a video range by piping JPEG frames into ffmpeg/x264 with the delivery color graph.
 * Behavior notes: ffmpeg stderr is kept (capped), a nonzero exit or a missing/empty output
 * deletes the partial file, and a mid-render failure kills the encoder before rethrowing.
 *
 * @param {object} pg - prepared render page
 * @param {object} opts
 * @param {string} opts.outFile - absolute output path
 * @param {number} opts.from - range start in seconds
 * @param {number} opts.to - range end in seconds
 * @param {string} opts.crf - x264 CRF (validated upstream)
 * @param {string} opts.preset - x264 preset (validated upstream)
 * @param {number} [opts.fps=DELIVERY_FPS] - frames per second
 * @param {Function} [opts.log=console.log] - progress logger
 * @returns {Promise<void>}
 * @throws {Error} when ffmpeg fails or the output is missing/empty
 */
export async function renderVideo(pg, { outFile, from, to, crf, preset, fps = DELIVERY_FPS, log = console.log }) {
  mkdirSync(path.dirname(outFile), { recursive: true });
  let ffmpegErr = '';
  const ff = spawn(resolveExecutable('ffmpeg'), ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-vf', BT709_LIMITED_VF, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', crf, '-preset', preset,
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-an', outFile], { stdio: ['pipe', 'inherit', 'pipe'] });
  ff.stderr.on('data', d => { ffmpegErr = (ffmpegErr + d.toString()).slice(-12000); });
  ff.stdin.on('error', () => { }); // EPIPE surfaces through the process close code — an unhandled stdin error would crash the render without ffmpeg's own diagnostic
  const times = frameTimes(from, to, fps);
  const dead = new Promise((_, reject) => ff.once('close', code => reject(Object.assign(new Error(`ffmpeg died mid-render (code ${code})\n${ffmpegErr.slice(-2000)}`), { ffmpegDied: true }))));
  let code;
  try {
    for (let i = 0; i < times.length; i++) {
      await pg.evaluate(t => window.render(t), times[i]);
      const buf = await pg.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), dead]);
      if (i % 90 === 0) log(`frame ${i}/${times.length}`);
    }
    ff.stdin.end();
    code = await new Promise(r => ff.on('close', r));
  } catch (err) {
    if (ff.exitCode === null && ff.signalCode === null) {
      ff.kill();
      await new Promise(r => ff.once('close', r));
    }
    rmSync(outFile, { force: true });
    throw err;
  }
  if (code !== 0) rmSync(outFile, { force: true });
  if (code !== 0) throw new Error(`ffmpeg exited with code ${code}\n${ffmpegErr.slice(-5000)}`);
  if (!existsSync(outFile) || !statSync(outFile).size) throw new Error(`ffmpeg completed but output missing/empty: ${outFile}`);
  log('video ok');
}
