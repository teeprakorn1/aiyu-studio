/**
 * @file features/editorial.js — editorial text devices: typeBold typed headlines and
 * selHL text-selection emphasis. Part of the aiyu template runtime.
 * Layer rules: core ← features ← story. No cross-feature dependencies.
 * Everything is a pure function of its progress argument — no clocks, no randomness.
 */

(() => {

const INK = '#1D1C1A', SEL_BLUE = '#2F7FD8';


/**
 * Headline typed in grapheme by grapheme — hook and twist lines.
 * The newest grapheme pops in slightly oversized; earlier graphemes are stable.
 * @param {string} txt - headline text
 * @param {number} x - anchor x in px
 * @param {number} y - baseline y in px
 * @param {number} prog - typewriter progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {number} [o.size=128] - font size in px
 * @param {string} [o.color=#1D1C1A] - ink color
 * @param {number} [o.weight=700] - font weight
 * @returns {void}
 * @example
 *   typeBold('เมื่อไรสงครามเริ่ม', W / 2, 700, clamp01((t - sc.t0) / .9), { size: 150 });
 */
function typeBold(txt, x, y, prog, o = {}) {
  const p = clamp01(prog);
  if (!p) return;
  const { size = 128, color = INK, weight = 700 } = o;
  const gs = splitGraphemes(txt);
  const n = Math.min(gs.length, Math.floor(p * gs.length) + (p >= 1 ? 0 : 1));
  const done = Math.floor(p * gs.length);
  g.save();
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = color;
  const widths = gs.map(ch => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = x - total / 2;
  for (let i = 0; i < n; i++) {
    g.save();
    if (i === done && p < 1) {
      const pop = 1 + .25 * (1 - (p * gs.length - done));
      g.translate(cx + widths[i] / 2, y - size * .35);
      g.scale(pop, pop);
      g.textAlign = 'center';
      g.fillText(gs[i], 0, size * .35);
    } else {
      g.textAlign = 'left';
      g.fillText(gs[i], cx, y);
    }
    g.restore();
    cx += widths[i];
  }
  g.restore();
}

/**
 * Text-selection emphasis: the phrase sits on a blue selection box that sweeps
 * left-to-right, with editor-style handle dots appearing when the sweep completes.
 * Approximates line height from font size — canvas has no true em-box metrics.
 * @param {string} txt - key phrase to highlight
 * @param {number} x - center x in px
 * @param {number} y - baseline y in px
 * @param {number} prog - sweep progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {number} [o.size=64] - font size in px
 * @param {string} [o.color=#1D1C1A] - text ink color
 * @param {string} [o.hl=rgba(47,127,216,.38)] - selection fill
 * @param {number} [o.weight=500] - font weight
 * @returns {void}
 * @example
 *   selHL('24 กุมภาพันธ์ 2022', W / 2, 900, clamp01((t - sc.t0 - .4) / .5));
 */
function selHL(txt, x, y, prog, o = {}) {
  const p = clamp01(prog);
  if (!p) return;
  const { size = 64, color = INK, hl = 'rgba(47,127,216,.38)', weight = 500 } = o;
  g.save();
  g.font = `${weight} ${size}px ${FONT}`;
  const w = g.measureText(txt).width;
  const top = y - size * .92, h = size * 1.1, left = x - w / 2 - 6, full = w + 12;
  g.fillStyle = hl;
  g.fillRect(left, top, full * p, h);
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(txt, x, y);
  if (p >= 1) {
    g.fillStyle = SEL_BLUE;
    for (const hx of [left, left + full]) {
      g.fillRect(hx - 3, top - 2, 6, h + 4);
      g.beginPath(); g.arc(hx, top - size * .28, size * .18, 0, 7); g.fill();
      g.beginPath(); g.arc(hx, top + h + size * .28, size * .18, 0, 7); g.fill();
    }
  }
  g.restore();
}

Object.assign(globalThis, { typeBold, selHL });
})();
