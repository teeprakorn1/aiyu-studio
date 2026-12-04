#!/usr/bin/env node
/**
 * @file mux.mjs — final mux/encode: concat silent chunks, mix narration + looped music bed, two-pass loudness
 * normalize, AAC, faststart MP4. Chunks that already carry BT.709 delivery color are stream-copied; legacy
 * untagged chunks are re-encoded once with the delivery color graph. The output is written beside the target
 * and renamed into place only after every QC gate passes, so an interrupted mux never leaves a misleading file.
 * Every QC gate is a hard failure: the command exits non-zero unless the final file passes all of them.
 *
 * Usage (run from the project root): node engine/mux.mjs --concat=out/v1concat.txt [--out=final-v1.mp4] [--force]
 */

import { existsSync, mkdirSync, statSync, readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, assertKnownFlags, strFlag, numFlag } from './lib/cli-args.mjs';
import { runProcess, printCommand, ffprobeJson, parseRational } from './lib/ffmpeg.mjs';
import { scanMp4Boxes } from './lib/mp4-verify.mjs';
import { extractLoudnormJson, regionSpec, measureAstats, audioMixGraph, finalAudioGraph, fmtDurationValue } from './lib/loudness.mjs';
import { validateX264, chunkConcatVideoGraph } from './lib/encoding.mjs';
import { parseConcatList } from './lib/concat.mjs';
import { warnStaleSkills } from './lib/skill-stamp.mjs';
import { resolveInside } from './lib/paths.mjs';
import { evaluateFinal, planMuxVideoPath } from './lib/verify.mjs';
import { resolvePageDims } from './lib/page-dims.mjs';
import { assertFreshOutputs } from './lib/outputs.mjs';

/** project root — engine scripts always run from the project root (npm scripts guarantee it) */
const here = process.cwd();

function usage() {
  console.log(`Usage: node engine/mux.mjs --concat=out/v1concat.txt [options]

Required:
  --concat=<file>          FFmpeg concat-demuxer list of silent video chunks (entries are relative to the list file and must stay inside the project)

Options:
  --narration=narration.wav
  --bed=bed.wav
  --sfx=sfx.wav            Procedural SFX track from "npm run sfx"; default sfx.wav is used when present, explicit path required to exist. Omit mixing entirely when absent.
  --sfx-gain-db=2          SFX gain before mixing.
  --out=<mp4>              Default: final.mp4. An existing file is refused unless --force is passed.
  --force                  Replace an existing --out file
  --bed-gain-db=3          Music bed gain before mixing. +3 dB measured as ~21-23 dB below speech.
  --voice-limit=0.35       Lookahead peak-limiter ceiling for narration (linear amplitude).
                           Needed because raw narration true peak is about +0.84 dBTP.
  --crf=19                 x264 CRF (video re-encode path only; stream-copied chunks keep their render-time encoding)
  --preset=medium          x264 preset (video re-encode path only)
  --loudness-i=-15.5       Integrated loudness target, LUFS
  --loudness-tp=-1.5       Desired post-encode true-peak ceiling, dBTP
  --loudness-lra=11        Loudness-range target, LU
  --tp-headroom=0.3        Extra dB subtracted from the loudnorm encode target to absorb AAC true-peak overshoot
  --verify-tp=<db>         Post-encode true-peak ceiling (default: loudness-tp)
  --pause=a-b              Verification pause region, seconds (omit = skip bed-gap check;
                           measure at a REAL narration pause in your film or the reading is meaningless)
  --speech=a-b             Verification speech region, seconds
  --skip-audio-verify      Do not run post-encode loudness/RMS measurements (loudness and true-peak gates are then not evaluated)
  --bed-duck               Sidechain-duck the bed under speech (opt-in); tunables --duck-threshold, --duck-ratio, --duck-attack, --duck-release
  --help

Video path: chunks carrying BT.709 delivery color (everything render.mjs produces now) are stream-copied — no second
lossy encode, mux finishes in seconds. Anything else is re-encoded once through the concat filter, which applies the
delivery color conversion per input — so legacy, delivery, and even mixed chunk sets all come out color-correct.

Hard gates: stream shape and BT.709 color, faststart, duration, frames = fps x duration, integrated loudness within 0.25 LU of target,
true peak within the ceiling, and bed pause-vs-speech gap within 20-24 dB when measured. Any failure exits non-zero and leaves no final file.

Example:
  node engine/mux.mjs --concat=out/v1concat.txt --out=final-v1.mp4
`);
}

const { flags } = parseArgs(process.argv.slice(2));
assertKnownFlags(flags, ['concat','narration','bed','sfx','sfx-gain-db','out','force','bed-gain-db','voice-limit','crf','preset','loudness-i','loudness-tp','loudness-lra','tp-headroom','verify-tp','pause','speech','skip-audio-verify','bed-duck','duck-threshold','duck-ratio','duck-attack','duck-release','help'], 'mux.mjs');
if (flags.help) {
  usage();
  process.exit(0);
}
warnStaleSkills(process.cwd()); // engine scripts run from the project root — warning only, never blocks

const concatArg = strFlag(flags, 'concat', undefined);
if (!concatArg) {
  usage();
  throw new Error('--concat is required');
}

const concatList = path.resolve(here, concatArg);
const narration = path.resolve(here, strFlag(flags, 'narration', 'narration.wav'));
const bed = path.resolve(here, strFlag(flags, 'bed', 'bed.wav'));
// SFX is opt-in: a project-level sfx.wav (or explicit --sfx path) adds a third mix input; absent file means no SFX.
const sfxArg = strFlag(flags, 'sfx', 'sfx.wav');
const sfxResolved = sfxArg ? resolveInside(here, sfxArg) : null;
const sfx = sfxResolved && existsSync(sfxResolved) && statSync(sfxResolved).isFile() ? sfxResolved : null;
if (flags.sfx !== undefined && !sfx) throw new Error(`--sfx file not found: ${sfxArg || '(empty)'}`);
const sfxGainDb = numFlag(flags, 'sfx-gain-db', 2, { min: -60, max: 24 });
const output = path.resolve(here, strFlag(flags, 'out', 'final.mp4'));
assertFreshOutputs([output], { root: here, force: flags.force !== undefined });
const partial = `${output}.partial.mp4`;
const bedGainDb = numFlag(flags, 'bed-gain-db', 3, { min: -60, max: 24 });
const duck = flags['bed-duck'] !== undefined ? {
  threshold: numFlag(flags, 'duck-threshold', 0.02, { min: 0, max: 1 }),
  ratio: numFlag(flags, 'duck-ratio', 8, { min: 1, max: 20 }),
  attack: numFlag(flags, 'duck-attack', 25, { min: 1, max: 2000 }),
  release: numFlag(flags, 'duck-release', 500, { min: 1, max: 5000 }),
} : null;
if (duck) console.log(`mux: bed ducking ON (sidechain, ratio ${duck.ratio}:1, release ${duck.release}ms) — bed rises in pauses, dips under speech`);
const voiceLimit = numFlag(flags, 'voice-limit', 0.35, { min: 0.0625, max: 1 });
const { crf, preset } = validateX264(strFlag(flags, 'crf', '19'), strFlag(flags, 'preset', 'medium'));
const targetI = numFlag(flags, 'loudness-i', -15.5, { min: -70, max: -5 });
const targetTP = numFlag(flags, 'loudness-tp', -1.5, { min: -9, max: 0 });
const tpHeadroom = numFlag(flags, 'tp-headroom', 0.3, { min: 0, max: 6 });
const encodeTP = targetTP - tpHeadroom;
if (encodeTP < -9) throw new Error(`loudnorm encode true peak ${encodeTP} dBTP is below ffmpeg's -9 dBTP floor; lower --tp-headroom or raise --loudness-tp`);
const verifyTP = numFlag(flags, 'verify-tp', targetTP, { min: -20, max: 0 });
const targetLRA = numFlag(flags, 'loudness-lra', 11, { min: 1, max: 50 });
const pauseRegion = flags.pause !== undefined ? regionSpec(strFlag(flags, 'pause', '')) : null;
const speechRegion = flags.speech !== undefined ? regionSpec(strFlag(flags, 'speech', '')) : null;

for (const [label, file] of [['concat list', concatList], ['narration', narration], ['bed', bed]]) {
  if (!existsSync(file)) throw new Error(`${label} not found: ${file}`);
}

const chunks = parseConcatList(readFileSync(concatList, 'utf8'), path.dirname(concatList), here);
console.log(`mux: concat list ${concatList}`);
console.log(`mux: ${chunks.length} video chunk(s)`);

let videoDuration = 0;
const chunkProbes = [];
for (const file of chunks) {
  if (!existsSync(file)) throw new Error(`concat chunk missing: ${file}`);
  if (!statSync(file).size) throw new Error(`concat chunk is empty: ${file}`);
  const probe = await ffprobeJson(file);
  chunkProbes.push(probe);
  const v = probe.streams?.find(s => s.codec_type === 'video');
  if (!v) throw new Error(`no video stream in chunk: ${file}`);
  const fps = parseRational(v.avg_frame_rate || v.r_frame_rate);
  const frames = Number(v.nb_frames);
  const duration = Number.isFinite(frames) && frames > 0 && Number.isFinite(fps) && fps > 0
    ? frames / fps
    : Number(v.duration || probe.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) throw new Error(`could not determine duration for chunk: ${file}`);
  videoDuration += duration;
  console.log(`  ${path.basename(file)}: ${duration.toFixed(6)}s, ${frames || '?'} frames, ${v.width}x${v.height}, fps=${fps}, pix_fmt=${v.pix_fmt}, color_range=${v.color_range}`);
}

// The project canvas is the dimension truth: mux expects exactly what the render page paints.
const { width: outW, height: outH } = resolvePageDims(path.join(process.cwd(), 'index.html'));
const { mode: videoMode, states: chunkStates } = planMuxVideoPath({ chunkProbes, names: chunks.map(f => path.basename(f)), width: outW, height: outH });
if (videoMode === 'copy') {
  console.log('mux: every chunk already carries BT.709 delivery color — stream-copying video (no second encode)');
} else {
  const legacy = chunkStates.filter(s => s.state === 'legacy').map(s => s.name);
  const delivery = chunkStates.filter(s => s.state === 'delivery').map(s => s.name);
  if (!delivery.length) {
    console.log('mux: legacy untagged chunks — re-encoding video once with the delivery color graph');
  } else {
    console.log(`mux: mixed chunk color forms — re-encoding once, converting only the legacy input(s): ${legacy.join(', ')}`);
    console.log(`mux: delivery-color input(s) pass through unconverted: ${delivery.join(', ')}`);
  }
}

const narrationProbe = await ffprobeJson(narration);
const narrationDuration = Number(narrationProbe.format?.duration);
if (!Number.isFinite(narrationDuration)) throw new Error('could not determine narration duration');
if (narrationDuration > videoDuration + 0.050) {
  throw new Error(`refusing to truncate narration: narration=${narrationDuration.toFixed(3)}s but video=${videoDuration.toFixed(3)}s`);
}

const targetDuration = videoDuration;
const durText = fmtDurationValue(targetDuration);
console.log(`mux: target duration ${targetDuration.toFixed(6)}s; narration ${narrationDuration.toFixed(3)}s (padding ${(targetDuration - narrationDuration).toFixed(3)}s, no truncation)`);
console.log(`mux: bed gain ${bedGainDb} dB; voice lookahead limiter ceiling ${voiceLimit}`);
if (sfx) console.log(`mux: sfx track ${sfx} at ${sfxGainDb} dB`);
console.log(`mux: true-peak delivery ceiling ${verifyTP} dBTP; loudnorm encode target ${encodeTP} dBTP (${tpHeadroom} dB AAC headroom)`);

mkdirSync(path.dirname(output), { recursive: true });

// PASS 1: measure the exact pre-normalization narration+bed mix.
const pass1Graph = `${audioMixGraph({ duration: targetDuration, voiceLimit, bedGainDb, firstPass: true, duck, sfxInput: sfx ? 2 : null, sfxGainDb })};[premix]loudnorm=I=${targetI}:TP=${encodeTP}:LRA=${targetLRA}:print_format=json[m]`;
const pass1Args = [
  '-hide_banner', '-nostats',
  '-i', narration,
  '-stream_loop', '-1', '-i', bed,
  ...(sfx ? ['-i', sfx] : []),
  '-filter_complex', pass1Graph,
  '-map', '[m]',
  '-f', 'null', '-',
];
console.log('\nmux loudnorm pass 1 command:');
console.log(printCommand('ffmpeg', pass1Args));
const pass1 = await runProcess('ffmpeg', pass1Args);
const measured = extractLoudnormJson(pass1.stderr + pass1.stdout);
console.log('mux loudnorm pass 1 measurements:', JSON.stringify(measured, null, 2));

const loudnormSecond = {
  i: targetI,
  tp: encodeTP,
  lra: targetLRA,
  measured_I: measured.input_i,
  measured_TP: measured.input_tp,
  measured_LRA: measured.input_lra,
  measured_thresh: measured.input_thresh,
  offset: measured.target_offset,
};

// PASS 2: copy the delivery video or re-encode it once, and encode the audio, into the partial file.
// Input order depends on the video path: copy reads one concat-demuxer input (narration=1, bed=2, sfx=3);
// re-encode reads every chunk as its own input (narration, bed, sfx shift behind them).
const audioGraph = videoMode === 'copy'
  ? finalAudioGraph({ duration: targetDuration, voiceLimit, bedGainDb, loudnorm: loudnormSecond, duck, sfxInput: sfx ? 3 : null, sfxGainDb })
  : finalAudioGraph({ duration: targetDuration, voiceLimit, bedGainDb, loudnorm: loudnormSecond, duck, narrationInput: chunks.length, bedInput: chunks.length + 1, sfxInput: sfx ? chunks.length + 2 : null, sfxGainDb });
const filterGraph = videoMode === 'copy'
  ? audioGraph
  : `${chunkConcatVideoGraph({ states: chunkStates.map(s => s.state) })};${audioGraph}`;
const videoInputArgs = videoMode === 'copy'
  ? ['-f', 'concat', '-i', concatList]
  : chunks.flatMap(f => ['-i', f]);
const videoArgs = videoMode === 'copy'
  ? ['-map', '0:v:0', '-c:v', 'copy']
  : ['-map', '[v]', '-c:v', 'libx264', '-crf', crf, '-preset', preset,
     '-pix_fmt', 'yuv420p',
     '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
const finalArgs = [
  '-y', '-hide_banner',
  ...videoInputArgs,
  '-i', narration,
  '-stream_loop', '-1', '-i', bed,
  ...(sfx ? ['-i', sfx] : []),
  '-filter_complex', filterGraph,
  ...videoArgs,
  '-map', '[a]',
  '-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-ac', '1',
  '-movflags', '+faststart',
  '-t', durText,
  partial,
];
console.log(`\nmux final command (video ${videoMode === 'copy' ? 'stream copy' : 're-encode'} + audio encode):`);
console.log(printCommand('ffmpeg', finalArgs));

let passed = false;
try {
  await runProcess('ffmpeg', finalArgs, { progress: true });

  if (!existsSync(partial) || !statSync(partial).size) throw new Error(`encode completed but output missing/empty: ${partial}`);
  console.log(`\nmux: wrote ${partial} (${statSync(partial).size} bytes)`);

  if (videoMode === 'copy') {
    // Stream copy never decodes the bitstream, so a damaged concatenation would pass the shape gates silently;
    // decoding every frame once proves the copied stream is continuous and error-free.
    const decodeArgs = ['-v', 'error', '-xerror', '-nostats', '-i', partial, '-map', '0:v:0', '-f', 'null', '-'];
    console.log('\nmux stream-copy decode check command:');
    console.log(printCommand('ffmpeg', decodeArgs));
    await runProcess('ffmpeg', decodeArgs);
    console.log('mux stream-copy decode check: every frame decoded without error');
  }

  const probe = await ffprobeJson(partial);
  const boxScan = scanMp4Boxes(partial);
  const v = probe.streams?.find(s => s.codec_type === 'video');
  const a = probe.streams?.find(s => s.codec_type === 'audio');
  console.log('\nffprobe verification:');
  console.log(JSON.stringify({
    format: {
      duration: probe.format?.duration,
      size: probe.format?.size,
      bit_rate: probe.format?.bit_rate,
    },
    video: v && {
      codec_name: v.codec_name,
      profile: v.profile,
      width: v.width,
      height: v.height,
      pix_fmt: v.pix_fmt,
      color_range: v.color_range,
      color_space: v.color_space,
      color_primaries: v.color_primaries,
      color_transfer: v.color_transfer,
      avg_frame_rate: v.avg_frame_rate,
      nb_frames: v.nb_frames,
      duration: v.duration,
      bit_rate: v.bit_rate,
    },
    audio: a && {
      codec_name: a.codec_name,
      profile: a.profile,
      sample_rate: a.sample_rate,
      channels: a.channels,
      channel_layout: a.channel_layout,
      duration: a.duration,
      bit_rate: a.bit_rate,
    },
    faststart: boxScan,
  }, null, 2));

  let audio = null;
  if (flags['skip-audio-verify'] !== undefined) {
    console.log('\nmux: audio verification skipped (--skip-audio-verify) — loudness and true-peak gates not evaluated');
  } else {
    const measureArgs = ['-hide_banner', '-nostats', '-i', partial, '-map', '0:a:0', '-af', `loudnorm=I=${targetI}:TP=${verifyTP}:LRA=${targetLRA}:print_format=json`, '-f', 'null', '-'];
    console.log('\npost-encode loudness measurement command:');
    console.log(printCommand('ffmpeg', measureArgs));
    const lm = await runProcess('ffmpeg', measureArgs);
    const loudnessMeasured = extractLoudnormJson(lm.stderr + lm.stdout);
    const hasRegions = pauseRegion && speechRegion;
    let pauseStats = null;
    let speechStats = null;
    if (hasRegions) {
      pauseStats = await measureAstats(partial, pauseRegion);
      speechStats = await measureAstats(partial, speechRegion);
    } else {
      console.log('\nbed pause-vs-speech check skipped (pass --pause=a-b --speech=c-d at real regions of your film to enable it)');
    }
    const bedGap = hasRegions ? speechStats.rms - pauseStats.rms : null;
    audio = { integrated: Number(loudnessMeasured.input_i), truePeak: Number(loudnessMeasured.input_tp), bedGap };

    console.log('\naudio measurements:');
    console.log(JSON.stringify({
      integrated_lufs: audio.integrated,
      true_peak_dbtp: audio.truePeak,
      lra_lu: Number(loudnessMeasured.input_lra),
      threshold_lufs: Number(loudnessMeasured.input_thresh),
      pause_region: pauseStats && { ...pauseRegion, rms_db: pauseStats.rms, peak_db: pauseStats.peak },
      speech_region: speechStats && { ...speechRegion, rms_db: speechStats.rms, peak_db: speechStats.peak },
      bed_below_speech_db: bedGap,
    }, null, 2));
  }

  const { failures } = evaluateFinal({ probe, boxScan, targetDuration, targetI, verifyTP, audio, width: outW, height: outH });
  if (failures.length) {
    for (const f of failures) console.error(`FAIL: ${f}`);
    throw new Error('mux verification failed');
  }
  renameSync(partial, output);
  passed = true;
} finally {
  if (!passed) rmSync(partial, { force: true });
}

console.log(`\nmux: wrote ${output}`);
console.log('\nmux verification: PASS');
