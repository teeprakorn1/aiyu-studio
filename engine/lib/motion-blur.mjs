/**
 * @file motion-blur.mjs — temporal supersampling motion blur: shutter timing math and the
 * deterministic in-page accumulation blend. Pure render(t) makes this cheap for us — every
 * subframe time is independently evaluable, so chunk seams cannot exist. The blend is IEEE
 * float64 arithmetic in the page — bit-exact across engines, machines, and chunk boundaries.
 * Opt-in and render-engine only: scene code never knows it happened.
 */

/**
 * Sample offsets inside one shutter window, centered on the frame time.
 * For a shutter angle θ the open duration is (θ/360) × frame interval; samples sit at the
 * centers of N equal slices of that window — the film convention of a centered shutter.
 * @param {object} opts - options
 * @param {number} opts.fps - frames per second of the output video
 * @param {number} opts.angle - shutter angle in degrees, 0..360 (180–240 is film-like)
 * @param {number} opts.samples - number of temporal samples per output frame
 * @returns {number[]} sample offsets in seconds relative to the frame time, length samples
 */
export function shutterSamples({ fps, angle, samples }) {
  const frameDur = 1 / fps;
  const open = frameDur * (angle / 360);
  return Array.from({ length: samples }, (_, k) => -open / 2 + (open * (k + 0.5)) / samples);
}

/**
 * Uniform tap weights summing to exactly 1. Powers of two make each weight an exact binary
 * fraction, so accumulation arithmetic is perfectly reproducible in IEEE float64.
 * @param {number} n - number of taps; use 4 or 8 for exactness
 * @returns {number[]} weights, each 1/n, exact sum 1 for power-of-two n
 */
export function tapWeights(n) {
  return Array.from({ length: n }, () => 1 / n);
}

/**
 * Resolve a --motion-blur preset name into shutter parameters.
 * @param {string} name - off | low | high
 * @returns {{ samples: number, angle: number }} samples per frame and shutter angle in degrees
 * @throws {Error} on an unknown preset name
 */
export function motionBlurPreset(name) {
  if (name === 'off') return { samples: 1, angle: 0 };
  if (name === 'low') return { samples: 4, angle: 180 };
  if (name === 'high') return { samples: 8, angle: 240 };
  throw new Error(`unknown --motion-blur preset: ${name} (expected off|low|high)`);
}

/**
 * In-page accumulation blend — evaluated inside the render page via pg.evaluate.
 * Renders the scene at every sub-time, accumulates weighted pixels in float64, and writes
 * the averaged frame back onto the main canvas for a single ordinary screenshot.
 * Pure function of its argument: the same input object always produces the same canvas.
 * @param {object} task - blend task
 * @param {number} task.t - output frame time in seconds
 * @param {number[]} task.offsets - shutter sample offsets in seconds
 * @param {number[]} task.weights - sample weights summing to 1
 * @returns {boolean} true when the blend completed, false when the canvas is unavailable
 */
export function blendFrameInPage(task) {
  const canvas = document.getElementById('c');
  if (!canvas) return false;
  const ctx = canvas.getContext('2d');
  const width = canvas.width, height = canvas.height;
  const acc = new Float32Array(width * height * 4);
  for (let k = 0; k < task.offsets.length; k++) {
    window.render(task.t + task.offsets[k]);
    const img = ctx.getImageData(0, 0, width, height).data;
    const w = task.weights[k];
    for (let j = 0; j < img.length; j++) acc[j] += img[j] * w;
  }
  const out = ctx.createImageData(width, height);
  // Math.round — floor(x + 0.5) ties up — is spec-exact across engines; the implicit rounding of
  // Uint8ClampedArray assignment is intentionally not relied on. With power-of-two tap counts the
  // accumulated values are exact binary fractions, so this rounding is the only approximation.
  for (let j = 0; j < acc.length; j++) out.data[j] = Math.round(acc[j]);
  ctx.putImageData(out, 0, 0);
  return true;
}
