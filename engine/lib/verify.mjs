/**
 * @file verify.mjs — pure evaluation of render chunks and the final mux output against the delivery QC gates.
 */
import { DELIVERY_FPS } from './delivery.mjs';
import { parseRational } from './ffmpeg.mjs';

/**
 * Core shape gates: codec, dimensions, frame rate, and pixel format — without the color tags.
 *
 * @param {object|undefined} v - ffprobe video stream
 * @param {number} fps - delivery frame rate in frames per second
 * @returns {string[]} failure messages; empty when the stream has the delivery shape
 */
function coreShapeFailures(v, fps, width = 1080, height = 1920) {
  const failures = [];
  if (v?.codec_name !== 'h264') failures.push(`video codec is ${v?.codec_name}, expected h264`);
  if (v?.width !== width || v?.height !== height) failures.push(`video dimensions are ${v?.width}x${v?.height}, expected ${width}x${height}`);
  if (Math.abs(parseRational(v?.avg_frame_rate || v?.r_frame_rate) - fps) > 0.001) failures.push(`video frame rate is ${v?.avg_frame_rate || v?.r_frame_rate}, expected ${fps}`);
  if (v?.pix_fmt !== 'yuv420p') failures.push(`pix_fmt is ${v?.pix_fmt}, expected yuv420p`);
  return failures;
}

/**
 * Color gates: limited-range BT.709 container tags.
 *
 * @param {object|undefined} v - ffprobe video stream
 * @returns {string[]} failure messages; empty when the stream carries the delivery color form
 */
function colorFailures(v) {
  const failures = [];
  if (v?.color_range !== 'tv') failures.push(`color_range is ${v?.color_range}, expected tv`);
  if (v?.color_space !== 'bt709') failures.push(`colorspace is ${v?.color_space}, expected bt709`);
  if (v?.color_primaries !== 'bt709') failures.push(`color_primaries is ${v?.color_primaries}, expected bt709`);
  if (v?.color_transfer !== 'bt709') failures.push(`color_transfer is ${v?.color_transfer}, expected bt709`);
  return failures;
}

/**
 * Delivery-shape gates shared by chunks and the final file: codec, dimensions, frame rate, pixel format,
 * and limited-range BT.709 color tags.
 *
 * @param {object|undefined} v - ffprobe video stream
 * @param {number} fps - delivery frame rate in frames per second
 * @returns {string[]} failure messages; empty when the stream matches the delivery form
 */
function videoFailures(v, fps, width = 1080, height = 1920) {
  return [...coreShapeFailures(v, fps, width, height), ...colorFailures(v)];
}

/**
 * Evaluate one silent render chunk before mux decides how to combine the chunks.
 *
 * @param {object} args
 * @param {{streams: object[]}} args.probe - ffprobe JSON of the chunk
 * @param {number} [args.fps=30] - delivery frame rate in frames per second
 * @returns {{failures: string[]}} failure messages; empty when the chunk already carries the delivery form
 */
export function evaluateChunk({ probe, fps = DELIVERY_FPS, width = 1080, height = 1920 }) {
  return { failures: videoFailures(probe.streams?.find(s => s.codec_type === 'video'), fps, width, height) };
}

/**
 * Decide how mux may combine the video chunks. Every chunk either already carries the delivery color form
 * (rendered with the delivery color graph) or is a legacy untagged chunk that still needs the color conversion.
 * Copying is exact and fast, so it is used when every chunk is delivery-form. Anything else re-encodes once
 * through the concat filter, which applies the conversion per input — legacy chunks are interpreted as
 * full-range BT.601 while delivery chunks pass through unconverted, so mixed sets stay color-correct.
 *
 * @param {object} args
 * @param {{streams: object[]}[]} args.chunkProbes - ffprobe JSON of every chunk in concat order
 * @param {string[]} [args.names] - display names for the chunks, same order as chunkProbes
 * @param {number} [args.fps=30] - delivery frame rate in frames per second
 * @returns {{mode: 'copy'|'reencode', states: {name: string, state: 'delivery'|'legacy'}[]}} the video path mux must take and the per-chunk color forms driving it
 * @throws {Error} when a chunk has no usable video shape at all
 */
export function planMuxVideoPath({ chunkProbes, names = [], fps = DELIVERY_FPS, width = 1080, height = 1920 }) {
  if (!chunkProbes.length) throw new Error('no chunks to mux');
  const states = chunkProbes.map((probe, i) => {
    const name = names[i] || `chunk ${i + 1}`;
    const v = probe.streams?.find(s => s.codec_type === 'video');
    if (!v) throw new Error(`no video stream in chunk: ${name}`);
    if (!videoFailures(v, fps, width, height).length) return { name, state: 'delivery' };
    const core = coreShapeFailures(v, fps, width, height);
    if (core.length) throw new Error(`chunk ${name}: ${core.join('; ')} — re-render it`);
    return { name, state: 'legacy' };
  });
  const mode = states.every(s => s.state === 'delivery') ? 'copy' : 'reencode';
  return { mode, states };
}

/**
 * Evaluate the final file. Every failed check is a hard failure; warnings do not exist.
 *
 * @param {object} args
 * @param {{streams: object[], format: object}} args.probe - ffprobe JSON of the final mp4
 * @param {{moovBeforeMdat: boolean, order: string[]}} args.boxScan - MP4 top-level box order
 * @param {number} args.targetDuration - expected duration in seconds
 * @param {number} args.targetI - integrated loudness target in LUFS
 * @param {number} args.verifyTP - true-peak ceiling in dBTP
 * @param {{integrated: number, truePeak: number, bedGap: number|null}|null} [args.audio] - measured audio values; null when audio verification was skipped
 * @param {number} [args.fps=30] - delivery frame rate in frames per second
 * @returns {{failures: string[]}} failure messages; empty when the file passes every gate
 */
export function evaluateFinal({ probe, boxScan, targetDuration, targetI, verifyTP, audio = null, fps = DELIVERY_FPS, width = 1080, height = 1920 }) {
  const failures = [];
  const v = probe.streams?.find(s => s.codec_type === 'video');
  const a = probe.streams?.find(s => s.codec_type === 'audio');
  failures.push(...videoFailures(v, fps, width, height));
  if (a?.codec_name !== 'aac') failures.push(`audio codec is ${a?.codec_name}, expected aac`);
  if (Number(a?.sample_rate) !== 48000) failures.push(`audio sample_rate is ${a?.sample_rate}, expected 48000`);
  if (Number(a?.channels) !== 1) failures.push(`audio channels is ${a?.channels}, expected 1`);
  if (!boxScan.moovBeforeMdat) failures.push(`MP4 box order is ${boxScan.order.join('>')}; moov is not before mdat`);
  const formatDuration = Number(probe.format?.duration);
  if (!Number.isFinite(formatDuration) || Math.abs(formatDuration - targetDuration) > 0.15) failures.push(`format duration is ${formatDuration}, expected about ${targetDuration}`);
  const frames = Number(v?.nb_frames);
  const expectedFrames = Math.round(targetDuration * fps);
  if (!Number.isFinite(frames) || Math.abs(frames - expectedFrames) > 1) failures.push(`video frame count is ${v?.nb_frames}, expected ${expectedFrames} (fps x duration)`);
  if (audio) {
    if (!(Math.abs(audio.integrated - targetI) <= 0.25)) failures.push(`integrated loudness ${audio.integrated} LUFS differs from ${targetI} by more than 0.25 LU`);
    if (!(audio.truePeak <= verifyTP + 0.01)) failures.push(`measured true peak ${audio.truePeak} dBTP exceeds delivery ceiling ${verifyTP} dBTP`);
    if (audio.bedGap !== null && audio.bedGap !== undefined && !(audio.bedGap >= 20 && audio.bedGap <= 24)) failures.push(`bed pause-vs-speech gap ${audio.bedGap.toFixed(2)} dB is outside target 20-24 dB`);
  }
  return { failures };
}
