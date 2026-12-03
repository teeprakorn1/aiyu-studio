/**
 * @file features/subtitles.js — subtitle layout — Thai/English word segmentation, row balancing, caching, and the subs() draw call.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

const SUB_FRAME_MAX = 840, SUB_PAD_X = 24, SUB_STROKE = 4, SUB_TEXT_MAX = SUB_FRAME_MAX - SUB_PAD_X * 2 - SUB_STROKE;
const SUB_BASE = 52, SUB_MIN = 40, SUB_MAX_ROWS = 4;
const SUB_CACHE = new Map();
/** Split subtitle text into wrappable units. Punctuation-only units merge into the
 *  preceding word so no row ever starts with a bare "," or "." — applies to all languages. */
function subUnits(txt) {
  let units = null;
  if (SEG_WORD) {
    try { units = Array.from(SEG_WORD.segment(txt), s => s.segment).filter(Boolean); } catch (e) { }
  }
  if (!units) units = txt.split(/(\s+)/).filter(Boolean);
  const out = [];
  for (const u of units) {
    if (out.length && /^[,.!?;:'"’‘—–…\)\]]+$/.test(u) && !/^\s+$/.test(out[out.length - 1])) out[out.length - 1] += u;
    else out.push(u);
  }
  return out;
}
function measureSub(txt, size) {
  g.font = `700 ${size}px ${FONT}`;
  return g.measureText(txt).width;
}
function greedySubRows(units, size) {
  const rows = [];
  let row = '';
  for (const unit of units) {
    if (!row && /^\s+$/.test(unit)) continue;
    const next = row + unit;
    if (row.trim() && measureSub(next, size) > SUB_TEXT_MAX) {
      rows.push(row.trim());
      row = /^\s+$/.test(unit) ? '' : unit;
    } else row = next;
  }
  if (row.trim()) rows.push(row.trim());
  return rows;
}
function balancedSubRows(units, count, size) {
  const n = units.length;
  const piece = (a, b) => units.slice(a, b).join('').trim();
  const scored = cuts => {
    const rows = [], widths = [];
    let at = 0;
    for (const cut of cuts.concat(n)) {
      const row = piece(at, cut);
      if (!row) return null;
      rows.push(row); widths.push(measureSub(row, size)); at = cut;
    }
    const maxWidth = Math.max(...widths), spread = maxWidth - Math.min(...widths);
    if (maxWidth > SUB_TEXT_MAX) return null;
    return { rows, widths, maxWidth, score: maxWidth + spread * .14 };
  };
  if (count === 1) return scored([]);
  let best = null;
  const keep = r => { if (r && (!best || r.score < best.score)) best = r; };
  if (count === 2) {
    for (let a = 1; a < n; a++) keep(scored([a]));
  } else if (count === 3) {
    for (let a = 1; a < n - 1; a++) for (let b = a + 1; b < n; b++) keep(scored([a, b]));
  } else if (count === 4) {
    for (let a = 1; a < n - 2; a++) for (let b = a + 1; b < n - 1; b++) for (let c = b + 1; c < n; c++) keep(scored([a, b, c]));
  }
  return best;
}
/**
 * Lay out subtitle text into balanced rows that fit the frame. Tries shrinking the font
 * from SUB_BASE to SUB_MIN until a legal layout exists; results are memoized per text.
 * @param {string} txt - subtitle text (one talk.js line)
 * @returns {{rows: string[], widths: number[], maxWidth: number, size: number, frameWidth: number, overflow?: boolean}} layout in px; overflow flag set when no legal layout exists
 */
function layoutSubs(txt) {
  if (SUB_CACHE.has(txt)) return SUB_CACHE.get(txt);
  const units = subUnits(txt);
  let out = null;
  for (let size = SUB_BASE; size >= SUB_MIN && !out; size--) {
    const natural = greedySubRows(units, size);
    if (natural.length > SUB_MAX_ROWS) continue;
    const fit = balancedSubRows(units, natural.length, size);
    if (fit) out = { ...fit, size, frameWidth: fit.maxWidth + SUB_PAD_X * 2 + SUB_STROKE };
    else {
      const widths = natural.map(row => measureSub(row, size)), maxWidth = Math.max(...widths);
      if (maxWidth <= SUB_TEXT_MAX) out = { rows: natural, widths, maxWidth, size, frameWidth: maxWidth + SUB_PAD_X * 2 + SUB_STROKE };
    }
  }
  if (!out) {
    const size = SUB_MIN, greedy = greedySubRows(units, size);
    const fit = greedy.length <= SUB_MAX_ROWS ? balancedSubRows(units, Math.min(SUB_MAX_ROWS, greedy.length), size) : null;
    const rows = fit ? fit.rows : greedy;
    const widths = rows.map(row => measureSub(row, size)), maxWidth = Math.max(...widths);
    out = { rows, widths, maxWidth, size, frameWidth: maxWidth + SUB_PAD_X * 2 + SUB_STROKE, overflow: rows.length > SUB_MAX_ROWS || maxWidth > SUB_TEXT_MAX };
  }
  SUB_CACHE.set(txt, out);
  return out;
}
/**
 * Map each character of txt to its timing-word index via sequential matching.
 * Pure function — Thai caveat: TTS/whisper tokens are subword-ish and may not cover
 * every character; unmatched chars map to -1 and simply follow the base styling.
 * @param {string} txt - the full subtitle line text
 * @param {Array<{w: string, t0: number, dur: number}>} words - word timings from talk.js
 * @returns {number[]} per-character word indexes, -1 where unmatched
 */
function karaokeMap(txt, words) {
  const map = new Array(txt.length).fill(-1);
  let pos = 0;
  words.forEach((word, wi) => {
    const w = word.w || '';
    if (!w) return;
    const at = txt.indexOf(w, pos);
    if (at === -1) return;
    for (let i = at; i < at + w.length && i < txt.length; i++) map[i] = wi;
    pos = at + w.length;
  });
  return map;
}
/**
 * Index of the word being spoken at a time inside the line.
 * @param {Array<{w: string, t0: number, dur: number}>} words - word timings from talk.js (absolute seconds)
 * @param {number} lineT0 - line start in seconds
 * @param {number} tline - time since line start in seconds
 * @returns {number} index into words, -1 before the first word (with a small intentional lead)
 */
function karaokeActiveIdx(words, lineT0, tline) {
  let idx = -1;
  for (let i = 0; i < words.length; i++) {
    if (words[i].t0 - lineT0 <= tline + 0.04) idx = i;  // small lead feels more natural
    else break;
  }
  return idx;
}
/**
 * Compute the highlight slice bounds of one subtitle row — pure logic, no drawing.
 * Word indexes along a row are non-decreasing (karaokeMap is sequential), so the spoken
 * region is one contiguous prefix and the active word one contiguous slice inside it.
 * @param {number[]} kmapRow - per-character word indexes for this row (-1 = unmatched)
 * @param {number} activeIdx - currently spoken word index (-1 before the first word)
 * @returns {{hiEnd: number, actStart: number|null, actEnd: number|null}|null} char bounds
 *   (slice semantics) or null when nothing in the row is spoken yet — actStart/actEnd are
 *   null when the active word lives in a different row
 */
function karaokeSlices(kmapRow, activeIdx) {
  if (activeIdx < 0) return null;
  let hiEnd = 0, actStart = -1, actEnd = -1;
  for (let ci = 0; ci < kmapRow.length; ci++) {
    const wi = kmapRow[ci];
    if (wi === -1 || wi > activeIdx) continue;
    hiEnd = ci + 1;
    if (wi === activeIdx) { if (actStart === -1) actStart = ci; actEnd = ci + 1; }
  }
  if (!hiEnd) return null;
  return { hiEnd, actStart: actStart === -1 ? null : actStart, actEnd: actStart === -1 ? null : actEnd };
}
/**
 * Draw the subtitle block for the current line: balanced rows on dark pills with a springy
 * entrance, plus karaoke word highlighting when word timings exist (SUB_KARAOKE opt-in).
 * Registered as overlay order 20 — never call directly from scenes.
 * @param {object} o - shot context (.line current talk.js line, .lp line progress 0..1)
 * @returns {void}
 */
function subs(o) {
  const ln = o.line;
  if (!ln || !ln.txt) return;
  const lay = layoutSubs(ln.txt);
  const a = Math.min(1, o.lp * 8);
  const size = lay.size, lineH = Math.round(size * 1.18), pillH = Math.round(size * 1.12);
  const bottomBaseline = 1490;
  const firstBaseline = bottomBaseline - (lay.rows.length - 1) * lineH;
  // entrance: spring scale pop composed over the alpha ramp — exact damped-harmonic,
  // pure function of line progress, determinism-safe
  const sc = 0.82 + 0.18 * springy(a, 170, 12);
  g.save(); g.globalAlpha = a;
  g.translate(W / 2, firstBaseline + (lay.rows.length - 1) * lineH / 2);
  g.scale(sc, sc);
  g.translate(-W / 2, -(firstBaseline + (lay.rows.length - 1) * lineH / 2));
  g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round';
  const karaokeOn = !!(globalThis.SUB_KARAOKE && ln.words && ln.words.length);
  const kmap = karaokeOn ? karaokeMap(ln.txt, ln.words) : null;
  const activeIdx = karaokeOn ? karaokeActiveIdx(ln.words, ln.t0, o.lp * ln.dur) : -1;
  const HI = '#ffd166';
  let rowSearchPos = 0;
  lay.rows.forEach((row, i) => {
    const baseline = firstBaseline + i * lineH;
    const w = lay.widths[i] + SUB_PAD_X * 2;
    const top = baseline - pillH * .78;
    RRECT(W / 2 - w / 2, top, w, pillH, pillH / 2, 'rgba(8,8,12,.66)');
    g.lineWidth = SUB_STROKE; g.strokeStyle = '#000'; g.strokeText(row, W / 2, baseline);
    g.fillStyle = '#f4f1ea'; g.fillText(row, W / 2, baseline);
    if (!karaokeOn) return;
    // highlight pass: redraw the spoken prefix and the active word as whole strings —
    // never per character, because Thai vowels/tone marks are zero-width combining
    // marks that only shape correctly inside a continuous string
    const found = ln.txt.indexOf(row, rowSearchPos);
    const rowStart = found !== -1 ? found : rowSearchPos;
    rowSearchPos = rowStart + row.length;
    const kmapRow = Array.from({ length: row.length }, (_, ci) => kmap[rowStart + ci] ?? -1);
    const ks = karaokeSlices(kmapRow, activeIdx);
    if (!ks) return;
    const x0 = W / 2 - lay.widths[i] / 2;
    g.textAlign = 'left';
    const preEnd = ks.actStart != null ? ks.actStart : ks.hiEnd;
    const pre = row.slice(0, preEnd);
    if (pre) {
      g.lineWidth = SUB_STROKE; g.strokeStyle = '#000'; g.strokeText(pre, x0, baseline);
      g.fillStyle = HI; g.fillText(pre, x0, baseline);
    }
    if (ks.actStart != null) {
      // active word pops in scale and rises a few px with an ease-out settle —
      // the papercraft caption feel; pure function of word timing, chunk-safe
      const wStart = ln.words[activeIdx].t0 - ln.t0;
      const since = (o.lp * ln.dur) - wStart;
      const rise = (1 - ease(clamp01(since / 0.15))) * 6;
      const aw = row.slice(ks.actStart, ks.actEnd);
      const ax = x0 + g.measureText(row.slice(0, ks.actStart)).width;
      const aww = g.measureText(aw).width;
      const pop = 1.12;
      g.save();
      g.translate(ax + aww / 2, baseline - size * 0.35);
      g.scale(pop, pop);
      g.translate(-(ax + aww / 2), -(baseline - size * 0.35));
      g.lineWidth = SUB_STROKE; g.strokeStyle = '#000'; g.strokeText(aw, ax, baseline + rise);
      g.fillStyle = HI; g.fillText(aw, ax, baseline + rise);
      g.restore();
    }
    g.textAlign = 'center';
  });
  g.restore();
}
/** Line-scoped reveal progress: 0 before line n, ramps 0→1 during line n, stays 1 after.
 *  Use for any element that appears at a line and must NOT re-animate on later lines —
 *  feeding o.lp directly re-triggers the animation every time the narration advances. */


/**
 * Resolve on-screen times for keyword caption picks — pure logic, no drawing.
 * Matches each pick against the line's word timings (exact first, then substring);
 * picks without a match fall back to even spacing across the line.
 * @param {object} ln - talk.js line record (.t0/.dur seconds, optional .words)
 * @param {string[]} picks - keyword strings to feature, in display order
 * @returns {Array<{txt: string, at: number}>} keyword + seconds-since-line-start rows
 */
function kwTimes(ln, picks) {
  const out = [], used = new Set();
  if (ln.words && ln.words.length) {
    picks.forEach((pick, pi) => {
      let hit = ln.words.findIndex((w, wi) => !used.has(wi) && w.w === pick);
      if (hit === -1) hit = ln.words.findIndex((w, wi) => !used.has(wi) && w.w && (w.w.includes(pick) || pick.includes(w.w)));
      if (hit !== -1) {
        used.add(hit);
        out.push({ txt: pick, at: ln.words[hit].t0 - ln.t0, pi });
      }
    });
  }
  const missing = picks.map((pick, pi) => ({ pick, pi })).filter(m => !out.some(r => r.pi === m.pi));
  missing.forEach((m, mi) => {
    out.push({ txt: m.pick, at: ln.dur * (mi + 1) / (missing.length + 1), pi: m.pi });
  });
  return out.sort((a, b) => a.pi - b.pi).map(({ txt, at }) => ({ txt, at }));
}
/**
 * Keyword caption: only the picked words of a line appear, each popping in when spoken.
 * Small italic-style editorial captions for the upper-middle zone — an alternative to
 * full-line subtitles, never both at once for the same line. Pure function of t.
 * @param {number} t - timeline seconds
 * @param {number} lineIdx - talk.js line index the keywords belong to
 * @param {string[]} picks - 1-3 keyword strings in display order
 * @param {object} [o] - options
 * @param {number} [o.y=520] - baseline y in px (upper-middle zone, clear of the subtitle block)
 * @param {number} [o.size=68] - font size in px
 * @param {string} [o.color=#1D1C1A] - ink color
 * @param {number} [o.gap=70] - horizontal gap between keywords in px
 * @returns {void}
 * @example
 *   kw(t, 3, ['สงคราม', 'ยูเครน'], { y: 480 });
 */
function kw(t, lineIdx, picks, o = {}) {
  const ln = L[lineIdx];
  if (!ln) return;
  const tl = t - ln.t0;
  if (tl < 0 || tl > ln.dur) return;
  const { y = 520, size = 68, color = '#1D1C1A', gap = 70 } = o;
  const rows = kwTimes(ln, picks);
  g.save();
  g.font = `500 ${size}px ${FONT}`;
  g.textAlign = 'center';
  const widths = rows.map(r => g.measureText(r.txt).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (rows.length - 1);
  let cx = W / 2 - total / 2;
  rows.forEach((r, i) => {
    const since = tl - r.at + 0.04;
    if (since > 0) {
      const pop = 1 + .18 * (1 - ease(clamp01(since / .18)));
      const x = cx + widths[i] / 2;
      g.save();
      g.translate(x, y - size * .35);
      g.scale(pop, pop);
      g.fillStyle = color;
      g.fillText(r.txt, 0, size * .35);
      g.restore();
    }
    cx += widths[i] + gap;
  });
  g.restore();
}

registerOverlay(20, subs);
Object.assign(globalThis, { layoutSubs, subs, karaokeMap, karaokeActiveIdx, karaokeSlices, kw, kwTimes });
})();
