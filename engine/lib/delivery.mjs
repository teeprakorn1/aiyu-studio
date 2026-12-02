/**
 * @file delivery.mjs — the one delivery timeline policy: frame rate and frame-grid duration quantization.
 * render and publish must produce the same timeline length for the same talk.js — this module is
 * the single place that decides what that length is.
 */

/** Delivery frame rate in frames per second. Every chunk render, verify gate, and boundary math uses this one value. */
export const DELIVERY_FPS = 30;

/**
 * Quantize a timeline duration up to the delivery frame grid.
 * The frame loop renders at exact multiples of 1/fps, so the timeline end must itself be
 * frame-aligned — otherwise the last frame count is a rounding accident. Ceiling (never
 * floor) because cutting audio or visual tail is worse than a fraction of a frame extra:
 * the error is at most 1/fps (~33 ms at 30 fps), versus up to nearly a whole second with
 * the previous whole-second ceiling.
 *
 * @param {number} dur - timeline duration in seconds (typically TALK.dur)
 * @param {number} [fps=DELIVERY_FPS] - frames per second
 * @returns {number} frame-aligned end in seconds, >= dur, within 1/fps of it
 * @throws {Error} when dur is not a positive finite number
 */
export function deliveryEnd(dur, fps = DELIVERY_FPS) {
  if (!Number.isFinite(dur) || dur <= 0) throw new Error(`deliveryEnd needs a positive finite duration, got ${dur}`);
  if (!Number.isFinite(fps) || fps <= 0) throw new Error(`deliveryEnd needs a positive finite fps, got ${fps}`);
  // 1e-9 tolerance: float noise in summed durations must not cost a whole extra frame
  return Math.ceil(dur * fps - 1e-9) / fps;
}
