/**
 * @file features/depth.js — multiplane parallax depth: layered 2D scenes with a
 * dolly/pan camera that moves near layers more than far ones, plus baked static
 * layers carrying haze (atmospheric depth) and blur (depth of field) at bake time.
 * Part of the aiyu template runtime. Layer rules: core <- features <- story.
 * Everything is a pure function of the camera state the story derives from t —
 * no module-level mutable camera, no clocks, no randomness.
 */

(() => {

const Z0 = 10;

// per-layer transform for a camera state — the heart of the multiplane look
const lx = (camS, Z) => {
  const d = Math.max(.05, Z - (camS.z || 0));
  const s = Z / d, k = Z0 / d;
  return [s, W / 2 - W / 2 * s - (camS.x || 0) * k, H / 2 - H / 2 * s - (camS.y || 0) * k];
};

/**
 * Evaluate camera keyframes into a plain camera state.
 * @param {Array<Array>} keys - [[lt, x, y, z, rot], ...] ascending in lt; x/y pan px, z dolly, rot radians
 * @param {number} lt - scene-local time in seconds
 * @param {number} [shake=0] - handheld amount added on top (0 = locked off)
 * @returns {{x: number, y: number, z: number, rot: number}} camera state for plane()/planePt()
 * @example
 *   const cs = planeKeys([[0, 0, 0, 0, 0], [4, 0, -30, 2.2, 0]], st, .8);
 */
function planeKeys(keys, lt, shake = 0) {
  if (!Array.isArray(keys) || !keys.length) throw new TypeError('planeKeys: keys must be a non-empty array');
  const lerpN = (a, b, u) => lerp(a, b, u);
  let v;
  if (lt <= keys[0][0]) v = keys[0].slice(1);
  else if (lt >= keys[keys.length - 1][0]) v = keys[keys.length - 1].slice(1);
  else {
    let i = 0;
    while (keys[i + 1][0] < lt) i++;
    const [t0, ...a] = keys[i], [t1, ...b] = keys[i + 1];
    const u = easeInOut((lt - t0) / (t1 - t0));
    v = a.map((av, j) => lerpN(av, b[j], u));
  }
  const camS = { x: v[0], y: v[1], z: v[2], rot: v[3] || 0 };
  if (shake) {
    const h = handheld(lt, shake);
    camS.x += h.dx; camS.y += h.dy; camS.rot += h.dr;
  }
  return camS;
}

/**
 * Run draw inside the multiplane transform of depth layer Z.
 * Layers are authored in reference-camera screen pixels (1080x1920); Z0 = 10 is the
 * character plane — smaller Z is closer to the camera and scales/pans MORE on a dolly.
 * Draw far to near yourself; this helper only sets the transform.
 * @param {object} camS - camera state from planeKeys() or {x, y, z, rot}
 * @param {number} Z - layer depth (smaller = nearer; must stay above camS.z + .05)
 * @param {function} fn - draw callback
 * @returns {void}
 * @example
 *   plane(cs, 16, () => farHills()); plane(cs, 10, () => hero()); plane(cs, 6, () => blurredForeground());
 */
function plane(camS, Z, fn) {
  const [s, tx, ty] = lx(camS, Z);
  g.save();
  if (camS.rot) { g.translate(W / 2, H / 2); g.rotate(camS.rot); g.translate(-W / 2, -H / 2); }
  g.transform(s, 0, 0, s, tx, ty);
  fn();
  g.restore();
}

/**
 * Project an authored point to screen coordinates — anchor overlays to layer content.
 * @param {object} camS - camera state
 * @param {number} x - authored x in px @param {number} y - authored y in px
 * @param {number} Z - layer depth
 * @returns {[number, number, number]} screen x, y in px and the layer scale
 */
function planePt(camS, x, y, Z) {
  const [s, tx, ty] = lx(camS, Z);
  return [x * s + tx, y * s + ty, s];
}

const BAKED = new Map();
/**
 * Bake a static layer once per production process: draw into an offscreen canvas
 * with margin, then apply haze and blur at bake time — never again per frame.
 * Cached by key; deterministic drawing makes every chunk process bake identical bytes.
 * The callback runs inside withCtx(), so every core primitive (SHAPE/TXT/CIRC/...) and
 * every feature helper (skyStops/hillsLayer/...) targets the bake canvas automatically;
 * use the passed cx only for raw state ops (save/translate/clip).
 * WARNING: memory is ~(W+2m)(H+2m)q^2x4 bytes per layer (4-17 MB) — bake truly static
 * content only, never close over t; moving things belong in dynamic layers.
 * @param {string} key - unique cache key per visual (reusing a key reuses the FIRST bake)
 * @param {function} draw - painting callback, run once in authored px translated by (m, m)
 * @param {object} [opts] - options
 * @param {number} [opts.m=150] - margin in px around the frame for camera travel
 * @param {number} [opts.q=1] - resolution scale 0..1 (use .5 for heavily blurred layers)
 * @param {Array} [opts.haze] - [hexColor, alpha] flat tint, or [hexColor, [[y, a], ...]] vertical gradient stops in authored px — painted source-atop so only drawn pixels tint
 * @param {number} [opts.blur=0] - depth-of-field blur in px, applied once at bake
 * @returns {{c: object, m: number, q: number}} baked layer for drawBaked(); c is null without a DOM
 */
function bakeLayer(key, draw, opts = {}) {
  if (BAKED.has(key)) return BAKED.get(key);
  const { m = 150, q = 1, haze = null, blur = 0 } = opts;
  let out = { c: null, m, q };
  if (typeof document !== 'undefined') {
    const cw = Math.round((W + 2 * m) * q), ch = Math.round((H + 2 * m) * q);
    let c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const cx = c.getContext('2d');
    cx.setTransform(q, 0, 0, q, m * q, m * q);
    withCtx(cx, () => draw(cx));
    cx.setTransform(1, 0, 0, 1, 0, 0);
    if (haze) {
      const [col, spec] = haze;
      cx.globalCompositeOperation = 'source-atop';
      if (Array.isArray(spec)) {
        const y0 = spec[0][0], y1 = spec[spec.length - 1][0];
        const gr = cx.createLinearGradient(0, (y0 + m) * q, 0, (y1 + m) * q);
        for (const [y, a] of spec) gr.addColorStop(Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), hexA(col, a));
        cx.fillStyle = gr;
      } else {
        cx.globalAlpha = spec;
        cx.fillStyle = col;
      }
      cx.fillRect(0, 0, cw, ch);
      cx.globalAlpha = 1;
      cx.globalCompositeOperation = 'source-over';
    }
    if (blur) {
      const c2 = document.createElement('canvas');
      c2.width = cw; c2.height = ch;
      const g2 = c2.getContext('2d');
      g2.filter = `blur(${blur * q}px)`;
      g2.drawImage(c, 0, 0);
      c = c2;
    }
    out = { c, m, q };
  }
  BAKED.set(key, out);
  return out;
}

/**
 * Blit a baked layer in the current transform (inside plane() or at frame level).
 * @param {object} baked - result of bakeLayer()
 * @param {number} [x] - left edge in authored px (default -baked.m)
 * @param {number} [y] - top edge in authored px (default -baked.m)
 * @returns {void}
 */
function drawBaked(baked, x, y) {
  if (!baked || !baked.c) return;
  const bx = x == null ? -baked.m : x, by = y == null ? -baked.m : y;
  g.drawImage(baked.c, bx, by, baked.c.width / baked.q, baked.c.height / baked.q);
}

Object.assign(globalThis, { planeKeys, plane, planePt, bakeLayer, drawBaked });
})();
