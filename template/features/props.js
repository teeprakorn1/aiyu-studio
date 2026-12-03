/**
 * @file features/props.js — paper-craft prop vocabulary (optional module)
 * ------------------------------------------------------------------
 * Small generic props in the handmade paper-diorama style, implemented as pure
 * Canvas 2D functions of time. Seasonal dressing (snowmen, wreaths) stays
 * story-level by design — these four props recur across many story types:
 *
 *   puff(x, y, r, {t, seed})     — smoke/steam cloud cluster, deterministic drift
 *   bulbs(x0,y0,x1,y1,n,{sag,t}) — string lights on a sagging wire, warm glow
 *   fenceRun(x, y, n, {scale})      — picket fence run, n posts wide
 *   parcel(x, y, w, h, {color})  — ribboned package
 *
 * LOAD ORDER: after core/ runtime files (needs g, OL, OW, srnd, noise2), before story/style.js.
 * Everything is a pure function of time `t` — never += accumulated state — so parallel
 * render chunks stay bit-identical. Grain/stitch dressing: compose with core/paper.js
 * (paperTex overlay, stitchPath seams) when a scene wants the full papercraft treatment.
 */

(() => {

/**
 * Smoke/steam puff cluster — a few soft overlapping circles drifting gently.
 * Drift is a pure function of t: each sub-circle orbits its seeded anchor on a slow
 * noise-driven cycle, so the cluster breathes without ever accumulating state.
 * @param {number} x - cluster center x in px
 * @param {number} y - cluster center y in px
 * @param {number} r - base puff radius in px
 * @param {object} [opts] - options
 * @param {number} [opts.t=0] - time in seconds
 * @param {number|string} [opts.seed=0] - variation seed, folded into srnd keys
 * @param {string} [opts.color='#e8ecf4'] - puff fill color
 * @param {number} [opts.alpha=.85] - overall opacity 0..1
 * @returns {void}
 * @example
 * puff(300, 700, 40, { t: o.t, seed: 12 });   // chimney smoke anchor
 */
function puff(x, y, r, opts = {}) {
  const t = opts.t || 0, seed = opts.seed || 0;
  const color = opts.color || '#e8ecf4';
  const alpha = opts.alpha === undefined ? .85 : opts.alpha;
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = clamp01(alpha);
  for (let i = 0; i < 4; i++) {
    const px = x + (srnd(`puff.${seed}.${i}.x`) - .5) * r * 2.2;
    const py = y + (srnd(`puff.${seed}.${i}.y`) - .5) * r * .9;
    const pr = r * (.55 + srnd(`puff.${seed}.${i}.r`) * .5);
    const dx = noise2(t * .22, seed * 7.3 + i * 3.1) * r * .22;
    const dy = noise2(t * .18 + 40, seed * 5.1 + i * 2.7) * r * .14;
    g.beginPath();
    g.arc(px + dx, py + dy, pr, 0, 7);
    g.fillStyle = color;
    g.fill();
  }
  g.restore();
}

/**
 * String of warm bulbs on a sagging wire — festoon lighting for evening scenes.
 * The wire sags as a sine arc between the endpoints; each bulb is a small glow disc
 * plus a bright core, twinkling gently via srnd-keyed phase (no state, chunk-safe).
 * @param {number} x0 - wire start x in px @param {number} y0 - wire start y in px
 * @param {number} x1 - wire end x in px @param {number} y1 - wire end y in px
 * @param {number} n - number of bulbs
 * @param {object} [opts] - options
 * @param {number} [opts.sag=40] - maximum wire sag in px at midpoint
 * @param {number} [opts.t=0] - time in seconds (drives the twinkle)
 * @param {string} [opts.wire='#2b2433'] - wire color
 * @param {string} [opts.color='#ffd47a'] - bulb color
 * @param {number} [opts.r=7] - bulb core radius in px
 * @returns {void}
 * @example
 * bulbs(120, 500, 960, 460, 9, { sag: 55, t: o.t });
 */
function bulbs(x0, y0, x1, y1, n, opts = {}) {
  const sag = opts.sag === undefined ? 40 : opts.sag;
  const t = opts.t || 0;
  const wire = opts.wire || '#2b2433';
  const color = opts.color || '#ffd47a';
  const r = opts.r === undefined ? 7 : opts.r;
  const at = u => [lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag];
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [px, py] = at(i / 40);
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.lineWidth = 3; g.strokeStyle = wire; g.stroke();
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1);
    const [px, py] = at(u);
    const tw = .6 + .4 * noise2(t * .8, i * 11.7);
    const gl = g.createRadialGradient(px, py + r * .8, 0, px, py + r * .8, r * 4.5);
    gl.addColorStop(0, hexA(color, .5 * tw));
    gl.addColorStop(1, hexA(color, 0));
    g.beginPath(); g.arc(px, py + r * .8, r * 4.5, 0, 7);
    g.fillStyle = gl; g.fill();
    g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + r * .7);
    g.lineWidth = 2.5; g.strokeStyle = wire; g.stroke();
    g.beginPath(); g.ellipse(px, py + r * 1.2, r * .7, r, 0, 0, 7);
    g.fillStyle = hexA(color, .55 + .45 * tw); g.fill();
  }
}

/**
 * Picket fence run — vertical slats with two horizontal rails, paper-cutout style.
 * Drawn in the core outline idiom (fill + heavy OL stroke) so it sits naturally
 * next to SHAPE-based scene geometry.
 * @param {number} x - left edge x in px (first slat center)
 * @param {number} y - ground baseline y in px
 * @param {number} n - number of slats
 * @param {object} [opts] - options
 * @param {number} [opts.scale=1] - size multiplier
 * @param {string} [opts.color='#e9c9a0'] - slat color
 * @param {string} [opts.rail='#c9a777'] - rail color
 * @returns {void}
 * @example
 * fenceRun(140, 1500, 12, { scale: 1.2 });
 */
function fenceRun(x, y, n, opts = {}) {
  const s = opts.scale || 1;
  const color = opts.color || '#e9c9a0';
  const rail = opts.rail || '#c9a777';
  const gap = 46 * s, slatW = 26 * s, slatH = 92 * s;
  for (const [ry, rh] of [[-slatH * .62, 12 * s], [-slatH * .3, 12 * s]]) {
    RRECT(x - slatW, y + ry - rh / 2, n * gap + slatW, rh, rh / 2, rail, 5);
  }
  for (let i = 0; i < n; i++) {
    const px = x + i * gap;
    SHAPE([
      [px - slatW / 2, y], [px - slatW / 2, y - slatH + 12 * s],
      [px, y - slatH], [px + slatW / 2, y - slatH + 12 * s], [px + slatW / 2, y],
    ], color);
  }
}

/**
 * Ribboned parcel — a wrapped package with a crossing ribbon, paper-cutout style.
 * @param {number} x - center x in px
 * @param {number} y - bottom baseline y in px
 * @param {number} w - width in px
 * @param {number} h - height in px
 * @param {object} [opts] - options
 * @param {string} [opts.color='#c9a777'] - wrapping paper color
 * @param {string} [opts.ribbon='#d63a3a'] - ribbon color
 * @returns {void}
 * @example
 * parcel(760, 1420, 130, 100, { color: '#8fb8d9', ribbon: '#f4f1ea' });
 */
function parcel(x, y, w, h, opts = {}) {
  const color = opts.color || '#c9a777';
  const ribbon = opts.ribbon || '#d63a3a';
  RRECT(x - w / 2, y - h, w, h, Math.min(8, h * .08), color);
  const rw = Math.max(8, w * .09);
  g.fillStyle = ribbon;
  g.fillRect(x - rw / 2, y - h, rw, h);
  g.fillRect(x - w / 2, y - h / 2 - rw / 2, w, rw);
  g.lineWidth = 4; g.strokeStyle = OL;
  g.strokeRect(x - rw / 2, y - h, rw, h);
  g.strokeRect(x - w / 2, y - h / 2 - rw / 2, w, rw);
}

Object.assign(globalThis, { puff, bulbs, fenceRun, parcel });
})();
