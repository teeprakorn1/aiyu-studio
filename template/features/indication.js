/**
 * @file features/indication.js — attention indication devices: pulsing frames, write-on
 * loops, converging spotlights, flash bursts, sweep highlights. Part of the aiyu template
 * runtime. Layer rules: core ← features ← story. No cross-feature dependencies.
 * Every device is a pure function of its progress argument — derive progress from t,
 * never from clocks or accumulated state. Effects emphasize a point/region briefly and
 * then leave: nothing here may persist as permanent markup on the frame.
 */

(() => {

const INK_YELLOW = '#E8B93C', DIM = 'rgba(12,10,8,0.55)';

/**
 * Pulsing attention frame around a target region — a rounded-rect outline whose alpha
 * and line width swell and fade with a there-and-back envelope. Draws nothing at the
 * ends of the window. For scaling the target itself use 1 + 0.08 * thereAndBack(prog).
 * @param {number} x - target region left in px
 * @param {number} y - target region top in px
 * @param {number} w - target region width in px
 * @param {number} h - target region height in px
 * @param {number} prog - pulse progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {string} [o.color=#E8B93C] - frame color
 * @param {number} [o.pad=14] - outward padding in px at rest; the pulse grows it slightly
 * @param {number} [o.r=18] - corner radius in px
 * @param {number} [o.lw=6] - base line width in px
 * @returns {void}
 * @example
 *   indicate(cx - tw / 2, cy - 40, tw, 80, clamp01((o.t - hit) / 1.2));
 */
function indicate(x, y, w, h, prog, o = {}) {
  const p = clamp01(prog);
  if (!p || !globalThis.g) return;
  const g = globalThis.g;
  const env = thereAndBack(p);
  if (env <= 0.001) return;
  const { color = INK_YELLOW, pad = 14, r = 18, lw = 6 } = o;
  const grow = pad + 8 * env;
  g.save();
  g.globalAlpha = env;
  g.strokeStyle = color;
  g.lineWidth = lw * (0.6 + 0.6 * env);
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(x - grow, y - grow, w + grow * 2, h + grow * 2, r);
  g.stroke();
  g.restore();
}

/**
 * Write-on loop around a target region that then fades — the documentary circle-this-word
 * device. Lifecycle inside the window: write-on over the first 65%, hold to 85%, fade out.
 * @param {number} x - target region left in px
 * @param {number} y - target region top in px
 * @param {number} w - target region width in px
 * @param {number} h - target region height in px
 * @param {number} prog - lifecycle progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {string} [o.shape=ellipse] - loop shape: ellipse | rect
 * @param {string} [o.color=#E8B93C] - ink color
 * @param {number} [o.pad=12] - outward padding in px
 * @param {number} [o.size=10] - ink stroke diameter in px
 * @param {string|number} [o.seed=circ] - ink pressure noise seed — derive from the target's role
 * @returns {void}
 * @example
 *   circumscribe(numX, numY - 50, numW, 70, clamp01((o.t - hit) / 2.2), { shape: 'ellipse' });
 */
function circumscribe(x, y, w, h, prog, o = {}) {
  const p = clamp01(prog);
  if (!p || !globalThis.g) return;
  const g = globalThis.g;
  const { shape = 'ellipse', color = INK_YELLOW, pad = 12, size = 10, seed = 'circ' } = o;
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2 + pad, ry = h / 2 + pad;
  const N = 72;
  const pts = [];
  if (shape === 'rect') {
    const rw = rx, rh = ry, per = 2 * (rw + rh) * 2;
    for (let i = 0; i <= N; i++) {
      let d = (i / N) * per;
      const x0 = cx, y0 = cy - rh;
      if (d < rw) pts.push([x0 + d, y0]);
      else if ((d -= rw) < rh * 2) pts.push([cx + rw, y0 + d]);
      else if ((d -= rh * 2) < rw * 2) pts.push([cx + rw - d, cy + rh]);
      else if ((d -= rw * 2) < rh * 2) pts.push([cx - rw, cy + rh - d]);
      else pts.push([cx - rw + (d - rh * 2), cy - rh]);
    }
  } else {
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
  }
  const writeP = clamp01(p / 0.65);
  const alpha = p < 0.85 ? 1 : 1 - (p - 0.85) / 0.15;
  g.save();
  g.globalAlpha = alpha;
  inkPath(pts, writeP, { size, color, seed, taperEnd: size * 2 });
  g.restore();
}

/**
 * Converging spotlight — dims the whole frame except a hole that shrinks onto the focus
 * point and then releases. Alpha follows a there-and-back-with-pause envelope so the
 * viewer gets time to look before the light lets go.
 * @param {number} x - focus point x in px
 * @param {number} y - focus point y in px
 * @param {number} prog - spotlight progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {number} [o.minR=90] - focused hole radius in px at full convergence
 * @param {number} [o.maxR=1400] - starting hole radius in px
 * @param {string} [o.dim=rgba(12,10,8,0.55)] - dimming color for the rest of the frame
 * @returns {void}
 * @example
 *   focusOn(px, py, clamp01((o.t - hit) / 2.4), { minR: 120 });
 */
function focusOn(x, y, prog, o = {}) {
  const p = clamp01(prog);
  if (!p || !globalThis.g) return;
  const g = globalThis.g;
  const env = thereAndBackPause(p, 1 / 3);
  if (env <= 0.001) return;
  const { minR = 90, maxR = 1400, dim = DIM } = o;
  const r = maxR + (minR - maxR) * smoothSig(clamp01(p / 0.4));
  const grad = g.createRadialGradient(x, y, Math.max(1, r * 0.55), x, y, Math.max(2, r));
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, dim);
  g.save();
  g.globalAlpha = env;
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.restore();
}

/**
 * Radiating flash burst — short lines springing outward from a point and dying within
 * the window. One impact beat, no afterlife.
 * @param {number} x - burst center x in px
 * @param {number} y - burst center y in px
 * @param {number} prog - burst progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {number} [o.rays=9] - number of radiating lines
 * @param {number} [o.len=70] - ray length in px at full extension
 * @param {string} [o.color=#E8B93C] - ray color
 * @param {number} [o.lw=5] - ray line width in px
 * @param {string|number} [o.seed=flash] - deterministic ray jitter seed — derive from hit time
 * @returns {void}
 * @example
 *   flash(hitX, hitY, clamp01((o.t - hitT) / 0.5), { seed: `flash.${hitT}` });
 */
function flash(x, y, prog, o = {}) {
  const p = clamp01(prog);
  if (!p || !globalThis.g) return;
  const g = globalThis.g;
  const env = thereAndBack(p, 6);
  if (env <= 0.001) return;
  const { rays = 9, len = 70, color = INK_YELLOW, lw = 5, seed = 'flash' } = o;
  const ext = ease(p);
  g.save();
  g.globalAlpha = env;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  for (let k = 0; k < rays; k++) {
    const a = (k / rays) * Math.PI * 2 + (srnd(`flash.${seed}.${k}`) - 0.5) * 0.5;
    const r0 = len * 0.25 * ext + 6;
    const r1 = len * ext + 6 + srnd(`flash.l.${seed}.${k}`) * len * 0.3;
    g.beginPath();
    g.moveTo(x + r0 * Math.cos(a), y + r0 * Math.sin(a));
    g.lineTo(x + r1 * Math.cos(a), y + r1 * Math.sin(a));
    g.stroke();
  }
  g.restore();
}

/**
 * Highlighter sweep — a translucent light band crossing a region left-to-right once,
 * like a marker dragged across a line of text. Covers the band fully at mid-sweep.
 * @param {number} x - region left in px
 * @param {number} y - region top in px
 * @param {number} w - region width in px
 * @param {number} h - region height in px
 * @param {number} prog - sweep progress 0..1 (pure function input — derive it from t)
 * @param {object} [o] - options
 * @param {string} [o.color=#E8B93C] - highlight color
 * @param {number} [o.alpha=0.42] - peak highlight opacity 0..1
 * @param {number} [o.band=0.35] - sweep band width as a fraction of region width, 0..1
 * @returns {void}
 * @example
 *   passingFlash(lineX, lineY - 46, lineW, 64, clamp01((o.t - hit) / 0.9));
 */
function passingFlash(x, y, w, h, prog, o = {}) {
  const p = clamp01(prog);
  if (!p || !globalThis.g) return;
  const g = globalThis.g;
  const { color = INK_YELLOW, alpha = 0.42, band = 0.35 } = o;
  const bw = w * band;
  const bx = x - bw + (w + bw) * p;
  const env = thereAndBack(p, 7);
  g.save();
  g.beginPath();
  g.rect(x - 4, y - 4, w + 8, h + 8);
  g.clip();
  g.globalAlpha = alpha * (0.35 + 0.65 * env);
  g.fillStyle = color;
  g.fillRect(bx, y, bw, h);
  g.restore();
}

Object.assign(globalThis, { indicate, circumscribe, focusOn, flash, passingFlash });
})();
