/**
 * @file core/camera.js — camera transforms — zoom() primitive and cam() scene-scoped zoom helper.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

/**
 * Low-level zoom transform: scale linearly from z0 to z1 across scene progress around center (cx, cy).
 * Prefer cam() for scene work — it layers punch and drift on top of this primitive.
 * @param {object} o - scene object (.p scene progress 0..1)
 * @param {function} fn - draw callback executed inside the zoom transform
 * @param {number} z0 - zoom factor at scene start (1 = none)
 * @param {number} z1 - zoom factor at scene end
 * @param {number} [cx=W/2] - zoom center x in px
 * @param {number} [cy=H*.6] - zoom center y in px
 * @returns {void}
 */
const zoom = (o, fn, z0, z1, cx = W / 2, cy = H * .6) => {
  const z = z0 + (z1 - z0) * ease(o.p);
  g.save(); g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); fn(); g.restore();
};
/**
 * Camera transform: slow zoom across the scene + punch kick on new lines + drift.
 * Wrap background and characters inside fn; keep headings/cards outside if they
 * should not move with the camera.
 * ⚠ positions inside cam are shifted by zoom: actual = cy + (val - cy) * z — see safe zones.
 * @param {object} o - scene object passed to the scene function
 * @param {object} cfg - camera configuration
 * @param {number} [cfg.z0=1.045] - zoom at scene start
 * @param {number} [cfg.z1=1.085] - zoom at scene end
 * @param {number} [cfg.cx=W/2] - zoom center x in px
 * @param {number} [cfg.cy=H*.58] - zoom center y in px (safe-zone critical)
 * @param {number} [cfg.punch=.022] - zoom kick intensity at each new line
 * @param {number} [cfg.driftX=6] - slow horizontal float amplitude in px
 * @param {number} [cfg.driftY=4] - slow vertical float amplitude in px
 * @param {number} [cfg.x0] - horizontal pan offset in px at scene start
 * @param {number} [cfg.x1] - horizontal pan offset in px at scene end
 * @param {number} [cfg.y0] - vertical pan offset in px at scene start
 * @param {number} [cfg.y1] - vertical pan offset in px at scene end
 * @param {number} [cfg.swx=.22] - horizontal drift angular frequency in rad/s
 * @param {number} [cfg.swy=.17] - vertical drift angular frequency in rad/s
 * @param {number} [cfg.phase=0] - drift phase offset in radians
 * @param {number} [cfg.punchDur=.55] - punch decay time in seconds
 * @param {function} fn - draw callback executed inside the camera transform
 * @returns {void}
 */
function cam(o, cfg, fn) {
  const q = ease(o.p), z0 = cfg.z0 ?? 1.045, z1 = cfg.z1 ?? 1.085;
  const elapsed = o.lp * ((o.line && o.line.dur) || 4);
  const punch = (cfg.punch ?? .022) * clamp01(1 - elapsed / (cfg.punchDur || .55));
  const z = lerp(z0, z1, q) + punch;
  const px = lerp(cfg.x0 ?? 0, cfg.x1 ?? 0, q) + Math.sin(o.t * (cfg.swx ?? .22) + (cfg.phase ?? 0)) * (cfg.driftX ?? 6);
  const py = lerp(cfg.y0 ?? 0, cfg.y1 ?? 0, q) + Math.cos(o.t * (cfg.swy ?? .17) + (cfg.phase ?? 0)) * (cfg.driftY ?? 4);
  const cx = cfg.cx ?? W / 2, cy = cfg.cy ?? H * .58;
  g.save(); g.translate(cx + px, cy + py); g.scale(z, z); g.translate(-cx, -cy); fn(); g.restore();
}

/**
 * World-anchored camera primitive: pin world point (wx, wy) under screen anchor
 * (ax, ay) at zoom z. This is the raw transform behind continuous camera tours —
 * the story computes time-varying poses (see mixPose) and this applies them.
 * No scene object needed; add drift/punch by offsetting the inputs.
 * @param {number} wx - world x px to pin @param {number} wy - world y px to pin
 * @param {number} z - zoom factor (1 = none)
 * @param {function} fn - draw callback executed inside the camera transform
 * @param {object} [opts] - {ax=W/2, ay=H*.58: screen anchor px, dx, dy: extra pan px}
 * @returns {void}
 */
function camAt(wx, wy, z, fn, opts = {}) {
  const ax = opts.ax ?? W / 2, ay = opts.ay ?? H * .58;
  g.save();
  g.translate(ax + (opts.dx || 0), ay + (opts.dy || 0));
  g.scale(z, z);
  g.translate(-wx, -wy);
  fn();
  g.restore();
}

/**
 * Interpolate two camera poses {x, y, z} — the building block of continuous
 * tours: compute segment progress with clamp01/easeInOut, blend with mixPose,
 * apply with camAt. Pure — safe for parallel chunk rendering.
 * @param {object} a - start pose {x, y, z} (x/y world px, z zoom)
 * @param {object} b - end pose {x, y, z}
 * @param {number} p - blend 0..1
 * @returns {object} the interpolated pose {x, y, z}
 */
function mixPose(a, b, p) {
  return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), z: lerp(a.z, b.z, p) };
}

Object.assign(globalThis, { zoom,cam, camAt, mixPose });
})();
