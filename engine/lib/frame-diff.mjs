/**
 * @file frame-diff.mjs — pure frame-change measurement: grey-signature diffs, adaptive
 * thresholds against local baselines, and cut/flash/hold classification.
 * ffmpeg + arithmetic only — no ML, no dependencies. Inspired by hyperframes' measure
 * tooling, re-implemented minimal: signatures in, events out, everything testable.
 */

/**
 * Mean absolute difference between two same-size grey signatures.
 * @param {ArrayLike<number>} a - grey signature pixels, luma 0..255
 * @param {ArrayLike<number>} b - grey signature pixels, same length as a
 * @returns {number} mean absolute pixel difference 0..255
 */
export function meanAbsDiff(a, b) {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

/**
 * Mean luma of one grey signature — the ink/light coverage proxy.
 * @param {ArrayLike<number>} sig - grey signature pixels, luma 0..255
 * @returns {number} mean luma 0..255
 */
export function meanLuma(sig) {
  if (!sig.length) return 0;
  let sum = 0;
  for (let i = 0; i < sig.length; i++) sum += sig[i];
  return sum / sig.length;
}

/**
 * Consecutive mean-absolute-difference series for an ordered list of signatures.
 * diffs[i] measures the change between frame i and frame i+1.
 * @param {ArrayLike<number>[]} signatures - ordered grey signatures, one per frame
 * @returns {number[]} diff series of length signatures.length - 1
 */
export function diffSeries(signatures) {
  const out = [];
  for (let i = 0; i + 1 < signatures.length; i++) out.push(meanAbsDiff(signatures[i], signatures[i + 1]));
  return out;
}

/**
 * Median of a numeric array (copy-safe — does not mutate the input).
 * @param {number[]} values - numbers
 * @returns {number} median, or 0 for an empty array
 */
export function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Rolling local-median baseline for a series, excluding the sample itself.
 * Median — never mean — so one outlier spike does not distort its own baseline.
 * @param {number[]} series - input series
 * @param {number} [radius=15] - window radius in samples on each side
 * @returns {number[]} per-index local baseline, same length as series
 */
export function rollingBaseline(series, radius = 15) {
  const out = new Array(series.length);
  for (let i = 0; i < series.length; i++) {
    const win = [];
    for (let j = Math.max(0, i - radius); j <= Math.min(series.length - 1, i + radius); j++) {
      if (j !== i) win.push(series[j]);
    }
    out[i] = win.length ? median(win) : 0;
  }
  return out;
}

/**
 * Classify change events in a diff series using an adaptive threshold.
 * A spike must clear BOTH an absolute floor (codec noise lives below it) and a multiple
 * of the local baseline — fixed thresholds break when dark and bright scenes mix.
 * Spike pairs where content before and after is near-identical classify as `flash`
 * (a one-frame pop that returns); otherwise `cut`.
 * @param {ArrayLike<number>[]} signatures - ordered grey signatures, one per frame
 * @param {object} [opts] - options
 * @param {number} [opts.spikeRatio=4] - required multiple of the local baseline
 * @param {number} [opts.absFloor=6] - absolute mean-diff floor 0..255 for any spike
 * @param {number} [opts.radius=15] - baseline window radius in frames
 * @param {number} [opts.flashSim=2] - mean-diff ceiling 0..255 for before/after similarity
 * @returns {{ events: object[], diffs: number[], baselines: number[], confidence: string }} events as { frame, kind: 'cut'|'flash', ratio }; confidence 'low' under 10 samples
 */
export function classifyChanges(signatures, opts = {}) {
  const spikeRatio = opts.spikeRatio === undefined ? 4 : opts.spikeRatio;
  const absFloor = opts.absFloor === undefined ? 6 : opts.absFloor;
  const radius = opts.radius === undefined ? 15 : opts.radius;
  const flashSim = opts.flashSim === undefined ? 2 : opts.flashSim;
  const diffs = diffSeries(signatures);
  const baselines = rollingBaseline(diffs, radius);
  const spiky = diffs.map((d, i) => d >= absFloor && d / Math.max(baselines[i], 0.25) >= spikeRatio);
  const events = [];
  for (let i = 0; i < diffs.length; i++) {
    if (!spiky[i]) continue;
    // merge consecutive spikes into one event — a flash has two edges (enter/exit)
    // and must not surface as a flash plus a phantom cut on its trailing edge
    let end = i;
    while (end + 1 < diffs.length && spiky[end + 1]) end++;
    const before = signatures[i];
    const after = signatures[Math.min(end + 1, signatures.length - 1)];
    const kind = meanAbsDiff(before, after) <= flashSim ? 'flash' : 'cut';
    events.push({ frame: i + 1, kind, ratio: Math.round((diffs[i] / Math.max(baselines[i], 0.25)) * 10) / 10 });
    i = end;
  }
  return { events, diffs, baselines, confidence: diffs.length < 10 ? 'low' : 'ok' };
}

/**
 * Find sustained hold runs — spans where frame-to-frame change stays below an absolute
 * floor for at least minDur seconds. An absolute floor (not baseline) is deliberate:
 * held animation produces small but nonzero diffs, so a relative baseline would misread
 * move-hold-move as "no motion"; truly static frames sit near zero modulo codec noise.
 * @param {number[]} diffs - consecutive diff series from diffSeries()
 * @param {object} [opts] - options
 * @param {number} [opts.fps=30] - frames per second, for duration conversion
 * @param {number} [opts.holdFloor=1.5] - mean-diff ceiling 0..255 considered static
 * @param {number} [opts.minDur=3] - minimum hold duration in seconds to report
 * @returns {object[]} runs as { startFrame, endFrame, durSec } — endFrame exclusive
 */
export function holdRuns(diffs, opts = {}) {
  const fps = opts.fps === undefined ? 30 : opts.fps;
  const floor = opts.holdFloor === undefined ? 1.5 : opts.holdFloor;
  const minDur = opts.minDur === undefined ? 3 : opts.minDur;
  const minLen = Math.max(1, Math.round(minDur * fps));
  const runs = [];
  let start = -1;
  for (let i = 0; i <= diffs.length; i++) {
    const still = i < diffs.length && diffs[i] < floor;
    if (still && start < 0) start = i;
    if (!still && start >= 0) {
      const len = i - start;
      if (len >= minLen) runs.push({ startFrame: start + 1, endFrame: i + 1, durSec: Math.round((len / fps) * 100) / 100 });
      start = -1;
    }
  }
  return runs;
}

/**
 * Find sustained blank spans — frames whose mean luma stays under a coverage floor.
 * @param {ArrayLike<number>[]} signatures - ordered grey signatures, one per frame
 * @param {object} [opts] - options
 * @param {number} [opts.fps=30] - frames per second, for duration conversion
 * @param {number} [opts.blankFloor=4] - mean luma ceiling 0..255 considered blank
 * @param {number} [opts.minDur=0.5] - minimum blank duration in seconds to report
 * @returns {object[]} spans as { startFrame, endFrame, durSec } — endFrame exclusive
 */
export function blankSpans(signatures, opts = {}) {
  const fps = opts.fps === undefined ? 30 : opts.fps;
  const floor = opts.blankFloor === undefined ? 4 : opts.blankFloor;
  const minDur = opts.minDur === undefined ? 0.5 : opts.minDur;
  const minLen = Math.max(1, Math.round(minDur * fps));
  const spans = [];
  let start = -1;
  for (let i = 0; i <= signatures.length; i++) {
    const blank = i < signatures.length && meanLuma(signatures[i]) < floor;
    if (blank && start < 0) start = i;
    if (!blank && start >= 0) {
      const len = i - start;
      if (len >= minLen) spans.push({ startFrame: start, endFrame: i, durSec: Math.round((len / fps) * 100) / 100 });
      start = -1;
    }
  }
  return spans;
}
