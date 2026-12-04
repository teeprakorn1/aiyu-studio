/**
 * @file craft-checks.mjs — pure craft-QC logic: talk.js readability/hook checks and
 * rendered-video measurement findings. Every finding carries an epistemic label and a Fix line.
 */
import { spawn } from 'node:child_process';
import { diffSeries, classifyChanges, holdRuns, blankSpans, meanLuma } from './frame-diff.mjs';
import { resolveExecutable } from './exec.mjs';

/** one finding */
const hit = (check, label, where, problem, fix) => ({ check, label, where, problem, fix });

/**
 * Pure talk.js checks — no rendering required.
 * @param {object} talk - parsed talk.js ({ dur, lines })
 * @param {object} [opts] - options
 * @param {number} [opts.cps=12.5] - assumed comfortable reading speed, characters per second
 * @returns {object[]} findings
 */
export function talkChecks(talk, opts = {}) {
  const cps = opts.cps === undefined ? 12.5 : opts.cps;
  const out = [];
  for (const [idx, ln] of talk.lines.entries()) {
    const len = String(ln.txt || '').replace(/\s+/g, '').length;
    const next = talk.lines[idx + 1];
    const end = ln.t0 + ln.dur;
    // Runtime shot() keeps the previous line active through inter-line silence, so the
    // viewer's real exposure window includes the hold/gap before the next line. The final
    // mix tail is normally 0.8s; cap malformed synthetic talk payloads rather than trusting
    // an arbitrarily distant talk.dur.
    const exposure = next ? next.t0 - ln.t0 : ln.dur + Math.min(Math.max((talk.dur || end) - end, 0), .8);
    const need = len / cps;
    if (exposure < need) {
      out.push(hit('line_unread', 'measured', `line ${ln.i} t=${ln.t0}s`,
        `${len} chars in ${exposure.toFixed(2)}s exposure = ${(len / exposure).toFixed(1)} chars/sec, comfortable is ${cps}`,
        `shorten the line, split it at a clause boundary, or give it more time — then re-run mix-studio.py`));
    }
  }
  const first = talk.lines[0];
  if (first) {
    const len = String(first.txt || '').replace(/\s+/g, '').length;
    const second = talk.lines[1];
    const firstEnd = first.t0 + first.dur;
    const firstExposure = second ? second.t0 - first.t0 : first.dur + Math.min(Math.max((talk.dur || firstEnd) - firstEnd, 0), .8);
    if (firstExposure < (len / cps) * 1.25) {
      out.push(hit('hook_unread', 'measured', `line 0 t=${first.t0}s`,
        `the opening line is tighter than the normal readability bar — viewers decide in the first seconds`,
        `the hook must be effortlessly readable: shorten it sharply — one clause, one punch`));
    }
    if (first.t0 > 1.0) {
      out.push(hit('hook_slow', 'measured', `t=0..${first.t0}s`,
        `${first.t0.toFixed(2)}s of silence before the first line — vertical video is swiped away in 3s`,
        `start the narration near t=0; open mid-story, never with a greeting`));
    }
  }
  return out;
}

/**
 * Decode a video into small grey signatures via ffmpeg — 64x36 luma bytes per frame.
 * Cheap and fast; codec noise averages out at this size.
 * @param {string} file - video path inside the project
 * @returns {Promise<{ signatures: Uint8Array[], fps: number }>} per-frame signatures and detected fps
 */
export async function greySignatures(file) {
  const probe = await new Promise((resolve, reject) => {
    let out = '';
    const p = spawn(resolveExecutable('ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', file], { windowsHide: true });
    p.stdout.on('data', d => { out += d.toString(); });
    p.on('close', c => c === 0 ? resolve(out.trim()) : reject(new Error('ffprobe failed')));
  });
  const [num, den] = probe.split('/').map(Number);
  const fps = den ? num / den : num || 30;
  const W = 64, H = 36, SZ = W * H;
  const buf = await new Promise((resolve, reject) => {
    const chunks = [];
    const p = spawn(resolveExecutable('ffmpeg'), ['-v', 'error', '-i', file, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { windowsHide: true });
    p.stdout.on('data', d => chunks.push(d));
    p.on('close', c => c === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg grey decode failed')));
  });
  const signatures = [];
  for (let off = 0; off + SZ <= buf.length; off += SZ) signatures.push(new Uint8Array(buf.buffer, buf.byteOffset + off, SZ));
  return { signatures, fps };
}

/**
 * Video-rendered checks — measure the real output, never eyeball.
 * @param {Uint8Array[]} signatures - per-frame grey signatures
 * @param {number} fps - frames per second
 * @param {object[]} [declared] - declared scene boundaries [{ t }] seconds, for transition_check
 * @returns {object[]} findings
 */
export function videoChecks(signatures, fps, declared = []) {
  const out = [];
  if (!signatures.length) return out;
  if (meanLuma(signatures[0]) < 4) {
    out.push(hit('first_frame_empty', 'measured', 'frame 0',
      `the first frame is near-black — social thumbnails use frame 0`,
      `make the opening frame carry the subject; never fade in from black`));
  }
  const diffs = diffSeries(signatures);
  for (const run of holdRuns(diffs, { fps, minDur: 3 })) {
    out.push(hit('dead_stretch', 'measured', `frames ${run.startFrame}-${run.endFrame} (~${(run.startFrame / fps).toFixed(1)}s)`,
      `${run.durSec}s without visible change`,
      `add motion, cut earlier, or declare the hold intentional if it is a beat`));
  }
  for (const span of blankSpans(signatures, { fps, minDur: 0.5 })) {
    out.push(hit('blank_span', 'measured', `frames ${span.startFrame}-${span.endFrame} (~${(span.startFrame / fps).toFixed(1)}s)`,
      `${span.durSec}s near-empty frame`,
      `fill the span or declare the blank intentional (e.g. a blackout beat)`));
  }
  if (declared.length) {
    const { events } = classifyChanges(signatures);
    const declaredFrames = declared.map(d => Math.round(d.t * fps));
    for (const ev of events.filter(e => e.kind === 'cut')) {
      const near = declaredFrames.some(df => Math.abs(df - ev.frame) <= 2);
      if (!near) {
        out.push(hit('transition_check', 'inferred', `frame ${ev.frame} (~${(ev.frame / fps).toFixed(1)}s)`,
          `a hard change burst sits away from every declared scene boundary`,
          `if this is an intentional mid-scene cut declare it; otherwise find what pops`));
      }
    }
  }
  return out;
}

