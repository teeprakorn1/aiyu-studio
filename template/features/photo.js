/**
 * @file features/photo.js — photographic evidence presentation: polaroid cards
 * with leader lines, focus-point Ken Burns fullscreen beats. Optional module —
 * pure functions of time, no asset ownership (stories pass loaded Images).
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

// cover-fit draw: fill the rect, crop the overflow, centered
function coverImg(img, x, y, w, h) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  const sx = Math.max(0, (iw - sw) / 2), sy = Math.max(0, (ih - sh) / 2);
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Which photo is on screen during a fullscreen beat, and where inside it.
 * Pure — the drawing wrappers are thin shells over this math.
 * @param {number} t - time seconds @param {number} t0 - beat start seconds
 * @param {number} t1 - beat end seconds @param {number} count - photo count
 * @returns {object} {i: photo index, lt: seconds inside this photo, len: seconds per photo,
 *   aIn: fade-in envelope 0..1, aEnd: fade-out envelope 0..1, on: inside the beat}
 */
function photoBeatAt(t, t0, t1, count) {
  if (t < t0 || t > t1 || count < 1) return { i: 0, lt: 0, len: 0, aIn: 0, aEnd: 0, on: false };
  const tEnd = t1 - .5, len = (tEnd - t0) / count;
  const i = Math.min(count - 1, Math.floor((t - t0) / len));
  const lt = t - t0 - i * len;
  return { i, lt, len, aIn: clamp01(lt / .5), aEnd: 1 - clamp01((t - tEnd) / .5), on: true };
}

/**
 * Polaroid-style evidence card: white frame, cover-cropped photo, dark caption
 * strip. Rotated and scaled around its center for the pop-in.
 * @param {Image} img - loaded image asset
 * @param {string} cap - caption text inside the strip
 * @param {object} box - {x, y, w, h px, rot degrees}
 * @param {number} pop - scale factor 1 = resting (drive with easeBack)
 * @param {number} alpha - overall opacity 0..1
 * @returns {void}
 */
function photoCard(img, cap, box, pop, alpha) {
  if (!img || alpha <= 0) return;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const captionH = box.w < 300 ? 38 : 62, labelSize = box.w < 300 ? 21 : 28;
  g.save();
  g.globalAlpha = alpha;
  g.translate(cx, cy); g.rotate((box.rot || 0) * Math.PI / 180); g.scale(pop, pop); g.translate(-cx, -cy);
  g.shadowColor = 'rgba(0,0,0,.46)'; g.shadowBlur = 26; g.shadowOffsetY = 12;
  RRECT(box.x, box.y, box.w, box.h, 10, '#fff8e7', 0);
  g.shadowColor = 'transparent';
  g.save(); g.beginPath(); g.rect(box.x + 10, box.y + 10, box.w - 20, box.h - captionH - 20); g.clip();
  coverImg(img, box.x + 10, box.y + 10, box.w - 20, box.h - captionH - 20);
  g.restore();
  g.fillStyle = 'rgba(6,20,25,.88)'; g.fillRect(box.x + 10, box.y + box.h - captionH - 10, box.w - 20, captionH);
  fitTXT(cap, box.x + box.w / 2, box.y + box.h - 20, box.w - 42, labelSize, '#ffe14a', 'center', 800);
  g.restore();
}

/**
 * Evidence leader line — connects a screen-space anchor (the map feature) to a
 * card edge, with weighted endpoint dots. Screen-space on purpose: the story
 * converts geo to screen coordinates, so this feature never depends on map.js.
 * @param {number} x1 - anchor x px @param {number} y1 - anchor y px
 * @param {number} x2 - card-edge x px @param {number} y2 - card-edge y px
 * @param {object} [opts] - {alpha, color, width px, primary: bigger anchor dot}
 * @returns {void}
 */
function leaderLine(x1, y1, x2, y2, opts = {}) {
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha * .82;
  g.strokeStyle = opts.color || 'rgba(255,248,217,.88)';
  g.lineWidth = opts.width ?? 3;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  CIRC(x1, y1, opts.primary ? 8 : 5, opts.primary ? '#e8503f' : '#ffe14a', 3);
  g.restore();
}

/**
 * Focus-point Ken Burns: fullscreen image zooming out from a normalized focus
 * point toward the full frame as e runs 0..1. The focus is what makes archival
 * photos feel directed rather than randomly zoomed.
 * @param {Image} img - loaded image asset
 * @param {number} e - zoom-out progress 0..1 (feed easeInOut of local progress)
 * @param {Array} focus - [fx, fy] normalized 0..1 point of interest in the image
 * @returns {void}
 */
function photoKenBurns(img, e, focus = [.5, .45]) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(W / iw, H / ih);
  const cw = W / s / lerp(1.32, 1, e), ch = H / s / lerp(1.32, 1, e);
  const cx = lerp(focus[0] * iw, iw / 2, e), cy = lerp(focus[1] * ih, ih / 2, e);
  const sx = Math.min(iw - cw, Math.max(0, cx - cw / 2));
  const sy = Math.min(ih - ch, Math.max(0, cy - ch / 2));
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, cw, ch, 0, 0, W, H);
}

/**
 * Fullscreen photo beat: splits t0..t1 evenly across entries, crossfades
 * between photos, Ken Burns inside each, caption with bottom scrim.
 * @param {object} o - scene object (uses o.t)
 * @param {Array} entries - [{img, cap, focus?}] — img is a loaded Image, cap the caption
 * @param {number} t0 - beat start seconds @param {number} t1 - beat end seconds
 * @param {object} [opts] - {scrim: draw bottom gradient, caption: false to hide}
 * @returns {void}
 */
function photoFullscreen(o, entries, t0, t1, opts = {}) {
  const b = photoBeatAt(o.t, t0, t1, entries.length);
  if (!b.on) return;
  const paint = (entry, e, a) => {
    if (!entry || !entry.img || a <= 0) return;
    g.save(); g.globalAlpha = a;
    photoKenBurns(entry.img, e, entry.focus || [.5, .45]);
    if (opts.scrim !== false) {
      const grad = g.createLinearGradient(0, 1400, 0, 1920);
      grad.addColorStop(0, 'rgba(4,14,18,0)'); grad.addColorStop(1, 'rgba(4,14,18,.8)');
      g.fillStyle = grad; g.fillRect(0, 1400, W, 520);
    }
    g.restore();
  };
  if (b.i > 0 && b.lt < .5) paint(entries[b.i - 1], 1, b.aEnd);
  const cur = entries[b.i];
  paint(cur, easeInOut(clamp01(b.lt / b.len)), b.aIn * b.aEnd);
  if (opts.caption !== false && cur.cap) {
    const a = b.aIn * b.aEnd;
    strokeFitC(cur.cap, 540, 1668, 860, 46, a);
    const uw = Math.min(cur.cap.length * 24 + 60, 540) * easeInOut(clamp01(b.lt / .55));
    g.save(); g.globalAlpha = a; g.fillStyle = '#ffe14a'; g.fillRect(540 - uw / 2, 1704, uw, 6); g.restore();
  }
}

// stroked caption centered — kept local so photo.js depends on nothing but core
function strokeFitC(txt, x, y, maxW, size, alpha) {
  let sz = size;
  g.font = `800 ${sz}px ${FONT}`;
  while (g.measureText(txt).width > maxW && sz > 22) { sz -= 2; g.font = `800 ${sz}px ${FONT}`; }
  g.save();
  g.globalAlpha = alpha; g.textAlign = 'center'; g.lineJoin = 'round';
  g.lineWidth = Math.max(6, sz * .16); g.strokeStyle = 'rgba(3,13,18,.82)'; g.strokeText(txt, x, y);
  g.fillStyle = '#ffffff'; g.fillText(txt, x, y);
  g.restore();
}

Object.assign(globalThis, { photoBeatAt, photoCard, leaderLine, photoKenBurns, photoFullscreen });
})();
