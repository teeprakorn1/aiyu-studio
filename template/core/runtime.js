/**
 * @file core/runtime.js — composition root — sourceChips, footnote, shot() scene runner, render() entry point.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {


let legacyAdopted = false;
function adoptLegacyConfig() {
  if (legacyAdopted) return;
  legacyAdopted = true;
  const st = runtimeConfig();
  if (!Object.keys(st.characters).length && typeof CH !== 'undefined') defineCharacters(CH);
  if (typeof PCH !== 'undefined') definePeople(PCH);
  if (!st.scenes && typeof SC !== 'undefined') defineScenes(SC);
  if (!st.sourceChips.length && typeof SRCCHIPS !== 'undefined') defineSourceChips(SRCCHIPS);
  if (!st.footnote && typeof FOOTNOTE_TEXT !== 'undefined') setFootnote(FOOTNOTE_TEXT);
}

/**
 * Draw the active source-citation chips (up to 2 rows) for the current line.
 * Rows come from defineSourceChips(); each chip fades in/out over .45 s at its line range edges.
 * @param {object} o - shot context (.t seconds, .i current line index)
 * @returns {void}
 */
function sourceChips(o) {
  const { sourceChips: rows, sourceChipLayout: lay } = runtimeConfig();
  if (!rows.length) return;
  const active = rows.filter(r => Array.isArray(r) && o.i >= r[0] && o.i <= r[1] && r[2]).slice(0, 2);
  if (!active.length) return;
  active.forEach(([from, to, label], k) => {
    const start = L[from] ? L[from].t0 : o.t, endLine = L[to] || L[from] || { t0: o.t, dur: 0 };
    const end = endLine.t0 + endLine.dur;
    const fade = clamp01(Math.min((o.t - start) / .45, (end - o.t) / .45, 1));
    if (fade <= 0) return;
    let txt = String(label), size = lay.fontSize;
    g.font = `${lay.fontWeight} ${size}px ${FONT}`;
    const chipTextMax = W * 820 / 1080, chipFrameMax = W * 840 / 1080, chipPillMax = W * 900 / 1080;
    if (g.measureText(txt).width > chipTextMax) size = lay.smallFontSize;
    g.font = `${lay.fontWeight} ${size}px ${FONT}`;
    while (g.measureText(txt).width > chipFrameMax && txt.length > 4) {
      const parts = SEG_GRAPH ? Array.from(SEG_GRAPH.segment(txt), s => s.segment) : Array.from(txt);
      txt = parts.slice(0, -2).join('') + '…';
    }
    const w = Math.min(chipPillMax, g.measureText(txt).width + lay.widthPad), y = lay.top + k * lay.step;
    g.save(); g.globalAlpha = lay.alpha * fade;
    RRECT(W / 2 - w / 2, y - lay.pillHeight / 2, w, lay.pillHeight, lay.pillHeight / 2, 'rgba(10,11,15,.72)', 4);
    CIRC(W / 2 - w / 2 + lay.dotOffset, y, lay.dotRadius, '#e8b84c', 0);
    TXT(txt, W / 2 + lay.textOffsetX, y + lay.textOffsetY, size, '#d8d4ca', 'center', lay.fontWeight);
    g.restore();
  });
}
/**
 * Draw the footnote line at the top safe zone. Set text in story/style.js via setFootnote() (empty = hidden).
 * @returns {void}
 */
function footnote() {
  const txt = runtimeConfig().footnote;
  if (!txt) return;
  const y = W > H ? Math.max(28, Math.round(H * .035)) : 268;
  TXT(txt, W / 2, y, W > H ? 18 : 22, 'rgba(255,255,255,.42)', 'center', 500);
}

/**
 * Resolve the render state at time t: active dialogue line, line progress, scene function,
 * scene progress, and the mouth envelope sample. Scenes come from defineScenes():
 * [[nextSceneFirstLine, sceneFn], ...] sorted ascending, ending with Infinity — scene bounds
 * derive from talk.js line start times, never from hand-authored seconds.
 * @param {number} t - time in seconds
 * @returns {{t: number, p: number, i: number, lp: number, line: object|null, em: number, fn: Function, st: number, sd: number}} shot context passed to the scene function — st = seconds since scene start, sd = scene duration in seconds
 * @throws {Error} when no scenes are registered
 */
function shot(t) {
  let li = 0, lp = 0, line = null, inside = false;
  for (let i = 0; i < L.length; i++) {
    if (t >= L[i].t0 && t < L[i].t0 + L[i].dur) { li = i; line = L[i]; lp = (t - L[i].t0) / L[i].dur; inside = true; break; }
    if (t >= L[i].t0) { li = i; line = L[i]; lp = 1; }
  }
  const SC = runtimeConfig().scenes;
  if (!SC) throw new Error('no scenes registered — call defineScenes() in story/style.js');
  const k = SC.findIndex(([till]) => li < till);
  const from = k === 0 ? 0 : SC[k - 1][0];
  const g0 = L[from].t0, g1 = SC[k][0] < L.length ? L[SC[k][0]].t0 : TALK.dur;
  const p = Math.min(1, Math.max(0, (t - g0) / (g1 - g0)));
  const em = inside && line && line.env ? line.env[Math.min(line.env.length - 1, Math.floor(lp * line.env.length))] : 0;
  return { t, p, i: li, lp, line, em, fn: SC[k][1], st: t - g0, sd: g1 - g0 };
}
/**
 * Render one frame: clear to black, run the active scene, then source chips, registered
 * overlays in order, and the footnote. The single entry point shared by production render
 * and preview — there is no second render path.
 * @param {number} t - time in seconds
 * @returns {void}
 */
function render(t) {
  adoptLegacyConfig();
  g.save();
  try {
    g.beginPath();
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.__t = t;
    const s = shot(t);
    s.fn(s);
    sourceChips(s);
    runtimeConfig().overlays.forEach(({ fn }) => fn(s));
    footnote();
  } finally { g.restore(); }
}

Object.assign(globalThis, { sourceChips,footnote,shot,render });
})();
