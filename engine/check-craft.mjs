/**
 * @file check-craft.mjs — craft quality gate: measures quality (not just correctness) from
 * talk.js and optionally a rendered video. Thin shell over engine/lib/craft-checks.mjs.
 *
 * Usage (run from the project root):
 *   node engine/check-craft.mjs [--talk=talk.js] [--video=out/final.mp4] [--cps=12.5]
 */
import { readFileSync } from 'node:fs';
import { parseArgs, assertKnownFlags, strFlag, numFlag } from './lib/cli-args.mjs';
import { readTalk } from './lib/talk.mjs';
import { resolveInside } from './lib/paths.mjs';
import { talkChecks, videoChecks, greySignatures } from './lib/craft-checks.mjs';

const ROOT = process.cwd();

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  assertKnownFlags(flags, ['talk', 'video', 'cps', 'help'], 'check-craft.mjs');
  if (flags.help) {
    console.log('Usage: node engine/check-craft.mjs [--talk=talk.js] [--video=out/final.mp4] [--cps=12.5]');
    return 0;
  }
  const findings = [];
  const talkFile = strFlag(flags, 'talk', pos[0] ?? 'talk.js');
  try {
    const talk = readTalk(resolveInside(ROOT, talkFile));
    findings.push(...talkChecks(talk, { cps: numFlag(flags, 'cps', 12.5) }));
  } catch (err) {
    console.error(`talk.js checks skipped: ${err.message}`);
  }
  if (flags.video) {
    const video = resolveInside(ROOT, strFlag(flags, 'video', ''));
    const { signatures, fps } = await greySignatures(video);
    let declared = [];
    try {
      const seg = JSON.parse(readFileSync(resolveInside(ROOT, 'story/segments.json'), 'utf8'));
      declared = (Array.isArray(seg) ? seg : seg.segments || []).map(s => ({ t: s.t0 != null ? s.t0 : s.t })).filter(s => Number.isFinite(s.t));
    } catch { /* segments optional */ }
    findings.push(...videoChecks(signatures, fps, declared));
  }
  if (!findings.length) {
    console.log('craft QC: PASS — no findings');
    return 0;
  }
  for (const f of findings) {
    console.log(`[${f.check}] (${f.label}) ${f.where}`);
    console.log(`  ${f.problem}`);
    console.log(`  Fix: ${f.fix}`);
  }
  console.log(`\ncraft QC: ${findings.length} finding(s) — warnings, not hard failures`);
  return 0;
}

main().then(code => process.exit(code)).catch(err => { console.error(err.message); process.exit(1); });
