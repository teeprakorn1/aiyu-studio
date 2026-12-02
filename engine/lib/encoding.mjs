/**
 * @file encoding.mjs — shared x264 encoding option validation and the delivery color graph for engine scripts.
 */

const PRESETS = ['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium', 'slow', 'slower', 'veryslow'];

/**
 * Delivery color graph applied once per render chunk: full-range BT.601 JPEG frames become limited-range
 * BT.709 4:2:0 with matching tags. Chunks rendered with this graph already carry the delivery color form,
 * which lets mux stream-copy them instead of re-encoding.
 */
export const BT709_LIMITED_VF = 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';

/**
 * Build the video half of the mux re-encode filter graph: one input per chunk, the delivery color conversion
 * applied only to legacy inputs, then concatenation into a single stream. Delivery-form inputs pass through
 * `null` untouched, so a mixed set is color-correct in one pass — converting them again would crush their range.
 *
 * @param {object} args
 * @param {('delivery'|'legacy')[]} args.states - per-chunk color form in concat order
 * @returns {string} ffmpeg filter graph fragment emitting [v]
 */
export function chunkConcatVideoGraph({ states }) {
  const chains = states.map((s, i) => `[${i}:v]${s === 'legacy' ? BT709_LIMITED_VF : 'null'}[cv${i}]`);
  const labels = states.map((_, i) => `[cv${i}]`).join('');
  return `${chains.join(';')};${labels}concat=n=${states.length}:v=1:a=0[v]`;
}

/**
 * Validate x264 encoding options before browser/render work starts.
 *
 * @param {string|number} crf - x264 constant-rate-factor, integer 0..51
 * @param {string} preset - x264 preset name
 * @returns {{crf: string, preset: string}} normalized string values for ffmpeg argv
 */
export function validateX264(crf, preset) {
  const c = String(crf);
  const p = String(preset);
  if (!/^\d+$/.test(c) || Number(c) < 0 || Number(c) > 51) throw new Error('--crf must be an integer in range 0..51');
  if (!PRESETS.includes(p)) throw new Error(`invalid x264 preset: ${p}`);
  return { crf: c, preset: p };
}
