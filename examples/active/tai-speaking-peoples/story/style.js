const FOOTNOTE_LABEL = 'แผนที่เป็นแบบ schematic · ขอบเขตและช่วงเวลาเป็นการประมาณ · แผนที่ภาษาไม่ใช่แผนที่เชื้อสาย';

const PAL = {
  ink: '#18201F', sea0: '#4F6C64', sea1: '#314C46', paper: '#E9DDC3', paperHi: '#F5EBD2', paperLo: '#C9B78E',
  umber: '#72513A', teal: '#2F8F83', tealHi: '#7BC9BA', red: '#C7483A', gold: '#C79B4A', goldHi: '#E7C979',
  river: '#315F7D', riverHi: '#78A9C7', ivory: '#F2E8D5', dim: '#8B8878', greenInk: '#3E514B',
};
const PRJ = { k: 34, lon0: 100.5, lat0: 14.5, cx: 540, cy: 900, cos: Math.cos(16 * Math.PI / 180) };
const X = lon => PRJ.cx + PRJ.k * PRJ.cos * (lon - PRJ.lon0);
const Y = lat => PRJ.cy - PRJ.k * (lat - PRJ.lat0);

const LAND_P = [], COAST_P = [], RIVER_P = {}, LAND_ALL = new Path2D();
function projectedLine(line) {
  const p = new Path2D();
  line.forEach(([lo, la], i) => { const x = X(lo), y = Y(la); i ? p.lineTo(x, y) : p.moveTo(x, y); });
  return p;
}
const BASE_LAND = (typeof MAPDATA_DETAIL !== 'undefined' && MAPDATA_DETAIL.land) ? MAPDATA_DETAIL.land : MAPDATA.land;
const BASE_COAST = (typeof MAPDATA_DETAIL !== 'undefined' && MAPDATA_DETAIL.land) ? MAPDATA_DETAIL.land : MAPDATA.coast;
BASE_LAND.forEach(ring => {
  const p = projectedLine(ring); p.closePath(); LAND_P.push(p); LAND_ALL.addPath(p);
});
BASE_COAST.forEach(line => {
  const a = line[0], b = line[line.length - 1];
  const closed = Math.abs(a[0] - b[0]) < .01 && Math.abs(a[1] - b[1]) < .01;
  if (closed && line.length < 60) {
    let minLo = 1e9, maxLo = -1e9, minLa = 1e9, maxLa = -1e9;
    line.forEach(([lo, la]) => { minLo = Math.min(minLo, lo); maxLo = Math.max(maxLo, lo); minLa = Math.min(minLa, la); maxLa = Math.max(maxLa, la); });
    if ((maxLo - minLo) + (maxLa - minLa) < 1.1) return;
  }
  COAST_P.push(projectedLine(line));
});
Object.keys(MAPDATA.rivers).forEach(name => { RIVER_P[name] = MAPDATA.rivers[name].map(projectedLine); });

const BORDER_DETAIL_P = [], RIVER_DETAIL_P = [];
if (typeof MAPDATA_DETAIL !== 'undefined') {
  MAPDATA_DETAIL.borders.forEach(b => BORDER_DETAIL_P.push({ type: b.t, path: projectedLine(b.p) }));
  MAPDATA_DETAIL.rivers.forEach(r => RIVER_DETAIL_P.push({ name: r.n, rank: r.r, paths: r.p.map(projectedLine) }));
}

const RIVER_STYLE = {
  Mekong: [3.8, .58], 'Chao Phraya': [3, .5], Salween: [2.2, .38], Mun: [2.1, .38], Chi: [1.8, .32],
  Ping: [2, .36], Yom: [1.8, .32], 'Mae Klong': [1.5, .27], 'Tonle Sap': [1.5, .27],
};
const SCHEMATIC_RIVERS = [
  { pts: [[110.5, 23], [108.6, 22.7], [106.9, 22.4], [105.4, 21.8]], w: 1.7, a: .24 },
  { pts: [[106.8, 26.4], [105.4, 25.2], [103.8, 24], [102.1, 23]], w: 1.4, a: .2 },
  { pts: [[91.2, 27.4], [93, 26.8], [94.8, 26.1], [96.2, 25]], w: 1.8, a: .25 },
  { pts: [[99.4, 25.4], [100.7, 23.8], [101.8, 22.2], [102.7, 20.5]], w: 1.5, a: .2 },
];

let PAPER_CACHE = null;
function paperTexture() {
  if (PAPER_CACHE || typeof document === 'undefined') return PAPER_CACHE;
  const c = document.createElement('canvas'); c.width = 270; c.height = 480;
  const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    const n = noise2(x * .075, y * .075) + .45 * noise2(x * .22 + 17, y * .22 - 9);
    const fiber = srnd(x * 19.7 + y * 91.3) > .986 ? 34 : 0;
    const v = Math.max(0, Math.min(255, 150 + n * 34 + fiber));
    img.data[i] = v; img.data[i + 1] = v * .94; img.data[i + 2] = v * .78; img.data[i + 3] = 34 + Math.max(0, n) * 18;
  }
  ctx.putImageData(img, 0, 0); PAPER_CACHE = c; return c;
}
function paperGrain(alpha = .18) {
  const tex = paperTexture(); if (!tex) return;
  g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = 'overlay'; g.drawImage(tex, -80, -80, W + 160, H + 160); g.restore();
}

function softCircle(x, y, r, col, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function reliefPatch(lon, lat, rxDeg, ryDeg, seed, rot = 0) {
  const cx = X(lon), cy = Y(lat), rx = rxDeg * PRJ.k * PRJ.cos, ry = ryDeg * PRJ.k;
  g.save(); g.translate(cx, cy); g.rotate(rot);
  g.strokeStyle = 'rgba(38,45,39,.16)'; g.lineWidth = 1.15; g.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const q = srnd(seed + i * 2.7), r = .22 + srnd(seed + i * 4.1) * .72;
    const a = srnd(seed + i * 5.3) * Math.PI * 2;
    const x0 = Math.cos(a) * rx * r, y0 = Math.sin(a) * ry * r;
    const len = 18 + srnd(seed + i * 6.9) * 34, bend = (srnd(seed + i) - .5) * 18;
    if (q < .18) continue;
    g.beginPath(); g.moveTo(x0 - len * .5, y0); g.quadraticCurveTo(x0, y0 + bend, x0 + len * .5, y0 + bend * .35); g.stroke();
  }
  g.restore();
}
function atlasBase(o, opts = {}) {
  const gr = g.createLinearGradient(0, -400, 0, 1900);
  gr.addColorStop(0, mixHex(PAL.sea0, PAL.umber, opts.warm || .08)); gr.addColorStop(.55, PAL.sea0); gr.addColorStop(1, PAL.sea1);
  g.fillStyle = gr; g.fillRect(-1000, -800, W + 2000, H + 1600);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 66; i++) {
    const yy = -560 + i * 39 + (srnd(i * 8.7) - .5) * 18;
    const xx = -850 + srnd(i * 4.3) * 520, len = 520 + srnd(i * 6.1) * 760;
    g.strokeStyle = i % 4 ? hexA(PAL.tealHi, .07 + srnd(i) * .035) : hexA(PAL.goldHi, .045);
    g.lineWidth = .9 + srnd(i * 2.2) * 1.1;
    g.beginPath(); g.moveTo(xx, yy);
    g.quadraticCurveTo(xx + len * .42, yy - 20 + srnd(i * 3.7) * 40, xx + len, yy + (srnd(i * 5.9) - .5) * 32);
    g.stroke();
  }
  g.restore();
  g.save(); g.strokeStyle = hexA(PAL.gold, 0); g.lineWidth = 1;
  for (let lon = 88; lon <= 113; lon += 2) { g.beginPath(); g.moveTo(X(lon), -500); g.lineTo(X(lon), 1800); g.stroke(); }
  for (let lat = 4; lat <= 30; lat += 2) { g.beginPath(); g.moveTo(-600, Y(lat)); g.lineTo(1600, Y(lat)); g.stroke(); }
  g.restore();
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.fillStyle = '#17201C'; LAND_P.forEach(p => g.fill(p)); g.restore();
  g.save(); g.clip(LAND_ALL);
  const lg = g.createLinearGradient(0, Y(30), 0, Y(4));
  lg.addColorStop(0, mixHex(PAL.paper, PAL.umber, .22)); lg.addColorStop(.5, mixHex(PAL.paper, PAL.teal, .14)); lg.addColorStop(1, mixHex(PAL.paperLo, PAL.ink, .28));
  g.globalAlpha = opts.landAlpha ?? .94; g.fillStyle = lg; g.fillRect(-1000, -800, W + 2000, H + 1600); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(30,39,34,.19)'; g.lineWidth = 1.15;
  for (let i = 0; i < 82; i++) {
    const sx = -150 + srnd(i * 9.1) * 1450, sy = 260 + srnd(i * 13.7) * 1050, len = 28 + srnd(i * 5.3) * 70;
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + len * .45, sy - 8 + srnd(i) * 16, sx + len, sy + (srnd(i + 4) - .5) * 22); g.stroke();
  }
  reliefPatch(106.4, 25.2, 3.4, 2.2, 301, -.22);
  reliefPatch(104.7, 21.4, 2.7, 2.3, 302, .18);
  reliefPatch(98.5, 21.7, 2.7, 2.6, 303, -.12);
  reliefPatch(94.7, 26.1, 2.2, 1.6, 304, .25);
  RIVER_DETAIL_P.forEach(r => {
    const [w, a] = r.rank <= 2 ? [2.2, .18] : r.rank <= 4 ? [1.7, .15] : r.rank <= 6 ? [1.25, .115] : [1, .09];
    r.paths.forEach(path => {
      g.strokeStyle = hexA(PAL.riverHi, a); g.lineWidth = w; g.lineCap = 'round'; g.stroke(path);
    });
  });
  if (opts.borders !== false) BORDER_DETAIL_P.forEach(b => {
    g.save();
    if (b.type === 'd') g.setLineDash([6, 7]);
    g.strokeStyle = b.type === 'd' ? hexA(PAL.red, .24) : hexA(PAL.paperHi, .22);
    g.lineWidth = b.type === 'd' ? 1.7 : 1.25;
    g.stroke(b.path);
    g.restore();
  });
  if (opts.countryLabels !== false) {
    g.save(); g.globalAlpha = .34;
    [['จีน', 103.3, 25], ['พม่า', 96.2, 21.4], ['ลาว', 103.2, 19.2], ['ไทย', 100.7, 15.4], ['กัมพูชา', 104.9, 12.7], ['เวียดนาม', 106.3, 16.3], ['อินเดีย', 91.5, 25.2], ['มาเลเซีย', 102.1, 5.4]].forEach(([txt, lo, la]) => {
      TXT(txt, X(lo), Y(la), 24, PAL.ink, 'center', 750);
    });
    g.restore();
  }
  g.restore();
  Object.keys(RIVER_STYLE).forEach(name => {
    const [w, a] = RIVER_STYLE[name];
    (RIVER_P[name] || []).forEach(p => {
      g.lineCap = 'round'; g.strokeStyle = 'rgba(4,10,12,.55)'; g.lineWidth = w + 2.2; g.stroke(p);
      g.strokeStyle = PAL.river; g.globalAlpha = a; g.lineWidth = w; g.stroke(p); g.globalAlpha = 1;
    });
  });
  SCHEMATIC_RIVERS.forEach((r, ri) => {
    const pts = r.pts.map(([lo, la]) => [X(lo), Y(la)]);
    g.save(); g.strokeStyle = PAL.riverHi; g.globalAlpha = r.a; g.lineWidth = r.w; g.setLineDash([7, 8]); g.lineDashOffset = ri * 3;
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
  });
  g.save();
  COAST_P.forEach(p => {
    g.strokeStyle = hexA(PAL.riverHi, .12); g.lineWidth = 7; g.stroke(p);
    g.strokeStyle = hexA(PAL.paperHi, .42); g.lineWidth = 1.15; g.stroke(p);
  });
  g.restore();
  paperGrain(opts.grain ?? .16);
  if (opts.dim) { g.fillStyle = `rgba(3,5,5,${opts.dim})`; g.fillRect(-1000, -800, W + 2000, H + 1600); }
}
function paperBase(o, opts = {}) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, PAL.paperHi); gr.addColorStop(.55, PAL.paper); gr.addColorStop(1, PAL.paperLo);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (opts.rhumb) {
    g.save(); g.globalAlpha = .13;
    for (let i = 0; i < 26; i++) {
      const a = i * Math.PI * 2 / 26 + .04 * Math.sin(i);
      g.strokeStyle = i % 2 ? PAL.umber : PAL.river; g.lineWidth = i % 5 ? 1 : 1.8;
      g.beginPath(); g.moveTo(W / 2, 830); g.lineTo(W / 2 + Math.cos(a) * 1100, 830 + Math.sin(a) * 1100); g.stroke();
    }
    g.restore();
  }
  g.save(); g.globalAlpha = .08; g.translate(0, 120); g.scale(1.15, 1.15);
  COAST_P.forEach(p => { g.strokeStyle = PAL.umber; g.lineWidth = 1.4; g.stroke(p); });
  g.restore();
  paperGrain(.3);
  if (opts.dim) { g.fillStyle = `rgba(30,22,12,${opts.dim})`; g.fillRect(0, 0, W, H); }
}

function frameFX(v = .34) {
  const gr = g.createRadialGradient(W / 2, H * .48, H * .18, W / 2, H * .48, H * .72);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.72, 'rgba(0,0,0,.08)'); gr.addColorStop(1, `rgba(0,0,0,${v})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function captionScrim(a = .34) {
  const gr = g.createLinearGradient(0, 1230, 0, 1660);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, `rgba(2,5,5,${a * .65})`); gr.addColorStop(1, `rgba(2,5,5,${a})`);
  g.fillStyle = gr; g.fillRect(0, 1180, W, 560);
}
function transitionVeil(o) {
  const a = Math.max(1 - clamp01(o.p / .07), clamp01((o.p - .93) / .07));
  if (a > 0) { g.fillStyle = `rgba(3,5,5,${a * .32})`; g.fillRect(0, 0, W, H); }
}
function finishScene(o, scrim = .28, vig = .28) { captionScrim(scrim); frameFX(vig); transitionVeil(o); }
function focusCam(o, lon, lat, sx, sy, z0, z1, fn, extra = {}) {
  const cx = X(lon), cy = Y(lat);
  cam(o, {
    z0, z1, cx, cy,
    x0: sx - cx + (extra.x0 || 0), x1: sx - cx + (extra.x1 || 0),
    y0: sy - cy + (extra.y0 || 0), y1: sy - cy + (extra.y1 || 0),
    punch: extra.punch ?? .01, driftX: extra.driftX ?? 1.8, driftY: extra.driftY ?? 1.4,
  }, fn);
}

function measureText(txt, size, weight = 700) { g.font = `${weight} ${size}px ${FONT}`; return g.measureText(txt).width; }
function pill(txt, x, y, p, col = PAL.gold, opts = {}) {
  if (p <= 0) return;
  const a = clamp01(p), size = opts.size || 25, pad = opts.pad || 16, maxW = opts.maxW || 330;
  const tw = Math.min(maxW, measureText(txt, size, opts.weight || 700)), w = tw + pad * 2, h = size * 1.55;
  g.save(); g.globalAlpha = a * (opts.alpha ?? .92); g.translate(x, y + (1 - ease(clamp01(p))) * (opts.rise ?? 14));
  RRECT(-w / 2, -h / 2, w, h, h / 2, opts.bg || 'rgba(10,14,13,.76)', 0);
  g.strokeStyle = hexA(col, .65); g.lineWidth = 1.6; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.stroke();
  fitTXT(txt, 0, size * .36, maxW, size, opts.fg || PAL.ivory, 'center', opts.weight || 700); g.restore();
}
function tagLL(lon, lat, txt, p, col = PAL.gold, dx = 0, dy = -34, opts = {}) {
  const x = X(lon) + dx, y = Y(lat) + dy;
  if (p > 0 && opts.leader !== false) {
    g.save(); g.globalAlpha = clamp01(p) * .5; g.strokeStyle = col; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(X(lon), Y(lat)); g.lineTo(x, y + 12); g.stroke(); g.restore();
  }
  pill(txt, x, y, p, col, opts);
}
function bigTitle(lines, p, y = 365, base = PAL.ivory) {
  if (p <= 0) return;
  const pp = clamp01(p), rise = (1 - ease(pp)) * 20;
  const dims = lines.map(ln => ({ ...ln, size: ln.size || 46, width: Math.min(ln.maxW || 920, measureText(ln.t, ln.size || 46, ln.weight || 800)) }));
  const first = dims[0];
  let bottom = -Infinity;
  dims.forEach((ln, i) => { const yy = y + 40 + i * (ln.gap || 58); bottom = Math.max(bottom, yy + ln.size * .28); });
  const top = y + 40 - first.size * .95, panelW = Math.min(1000, Math.max(...dims.map(d => d.width)) + 92);
  g.save(); g.globalAlpha = pp; g.translate(0, rise);
  RRECT(W / 2 - panelW / 2, top - 18, panelW, bottom - top + 36, 18, 'rgba(7,12,11,.58)', 0);
  g.strokeStyle = 'rgba(241,229,205,.18)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(W / 2 - panelW / 2, top - 18, panelW, bottom - top + 36, 18); g.stroke();
  const accent = dims[0].color && dims[0].color !== PAL.ink ? dims[0].color : PAL.gold;
  g.strokeStyle = hexA(accent, .62); g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(W / 2 - panelW / 2 + 24, top + 2); g.lineTo(W / 2 - panelW / 2 + 24, bottom - 2); g.stroke();
  dims.forEach((ln, i) => {
    const yy = y + 40 + i * (ln.gap || 58);
    if (ln.glow) { g.shadowColor = hexA(ln.color || PAL.gold, .38); g.shadowBlur = 18; } else g.shadowBlur = 0;
    const textCol = !ln.color || ln.color === PAL.ink ? PAL.ivory : ln.color;
    fitTXT(ln.t, W / 2 + 12, yy, ln.maxW || 920, ln.size, textCol, 'center', ln.weight || 800);
  });
  g.restore();
}function notePlate(txt, y, p, col = PAL.teal, opts = {}) {
  if (p <= 0) return;
  const size = opts.size || 30, tw = Math.min(opts.maxW || 880, measureText(txt, size, 700)), w = tw + 54, h = size * 1.75;
  g.save(); g.globalAlpha = clamp01(p) * (opts.alpha || .96);
  RRECT(W / 2 - w / 2, y - h / 2, w, h, 12, opts.bg || 'rgba(14,18,17,.78)', 0);
  g.strokeStyle = hexA(col, .55); g.lineWidth = 1.8; g.beginPath(); g.roundRect(W / 2 - w / 2, y - h / 2, w, h, 12); g.stroke();
  fitTXT(txt, W / 2, y + size * .34, w - 50, size, opts.fg || PAL.ivory, 'center', 700); g.restore();
}

function ptsLL(coords) { return coords.map(([lo, la]) => [X(lo), Y(la)]); }
function pathLen(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; }
function pointAt(pts, u) {
  if (!pts.length) return [0, 0]; if (u <= 0) return pts[0]; if (u >= 1) return pts[pts.length - 1];
  let target = pathLen(pts) * u;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (target <= d) { const q = d ? target / d : 0; return [lerp(a[0], b[0], q), lerp(a[1], b[1], q)]; }
    target -= d;
  }
  return pts[pts.length - 1];
}
function partialPts(pts, p) {
  if (p >= 1) return pts;
  const total = pathLen(pts), target = total * clamp01(p), out = [pts[0]];
  let done = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (done + d >= target) { const q = d ? (target - done) / d : 0; out.push([lerp(a[0], b[0], q), lerp(a[1], b[1], q)]); return out; }
    out.push(b); done += d;
  }
  return out;
}
function strokeSmooth(pts, col, w, alpha = 1, dash = null) {
  if (pts.length < 2) return;
  g.save(); g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1]; g.lineTo(last[0], last[1]); g.stroke(); g.restore();
}
function threadScreen(pts, col, p, w = 4, o = null, seed = 0, opts = {}) {
  if (p <= 0) return;
  const pp = ease(clamp01(p)), part = partialPts(pts, pp);
  if (opts.outline) strokeSmooth(part, 'rgba(4,8,8,.72)', w + 4.5, .82 * Math.min(1, pp * 1.4));
  if (opts.glow !== false) strokeSmooth(part, hexA(col, .13), w + 7, Math.min(1, pp * 1.4));
  strokeSmooth(part, col, w, .86 * Math.min(1, pp * 1.4), opts.dash || null);
  strokeSmooth(part, PAL.paperHi, Math.max(.8, w * .2), .12 * Math.min(1, pp * 1.4));
  if (o && opts.particles !== false) {
    const n = opts.count || 5;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < n; k++) {
      const u = (k / n + o.t * (opts.speed || .035) + seed * .017) % 1;
      if (u > pp) continue;
      const [x, y] = pointAt(pts, u);
      softCircle(x, y, Math.max(7, w * 1.3), col, .11 * (1 - u * .35));
      g.save(); g.translate(x, y); g.rotate(seed + u * 5); g.beginPath(); g.ellipse(0, 0, Math.max(2.1, w * .48), Math.max(1.5, w * .32), 0, 0, Math.PI * 2); g.fillStyle = hexA(col, .32 * (1 - u * .35)); g.fill(); g.restore();
    }
    g.restore();
  }
}
function threadLL(coords, col, p, w, o, seed, opts = {}) { threadScreen(ptsLL(coords), col, p, w, o, seed, opts); }
function clusterLL(lon, lat, rxDeg, ryDeg, col, p, seed, count = 70, rot = 0) {
  if (p <= 0) return;
  const cx = X(lon), cy = Y(lat), rx = rxDeg * PRJ.k, ry = ryDeg * PRJ.k, pp = ease(clamp01(p));
  const strokeCol = col === PAL.tealHi ? PAL.teal : col === PAL.goldHi ? PAL.gold : col;
  g.save(); g.translate(cx, cy); g.rotate(rot);
  softCircle(0, 0, Math.max(rx, ry) * 1.38, col, .075 * pp);
  const blobPath = (scale, seedOff) => {
    g.beginPath();
    const n = 44;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2;
      const wob = 1 + .13 * Math.sin(a * 3 + seed * .07 + seedOff) + .07 * Math.sin(a * 5 - seed * .11 + seedOff * 2);
      const x = Math.cos(a) * rx * scale * wob, y = Math.sin(a) * ry * scale * wob;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  blobPath(1, 0); g.fillStyle = hexA(col, .12 * pp); g.fill();
  [1, .78, .55].forEach((scale, ri) => {
    blobPath(scale, ri * 1.7);
    g.strokeStyle = hexA(strokeCol, (.62 - ri * .1) * pp); g.lineWidth = ri ? 1.35 : 2.1; g.setLineDash(ri === 1 ? [8, 7] : []); g.stroke(); g.setLineDash([]);
  });
  g.save(); g.beginPath(); g.ellipse(0, 0, rx * .92, ry * .92, 0, 0, Math.PI * 2); g.clip();
  g.strokeStyle = hexA(strokeCol, .25 * pp); g.lineWidth = 1.25; g.lineCap = 'round';
  for (let x = -rx - ry; x < rx + ry; x += 13) { g.beginPath(); g.moveTo(x, -ry); g.quadraticCurveTo(x + ry * .42, 0, x + ry * 1.1, ry); g.stroke(); }
  const marks = Math.min(16, Math.max(6, Math.floor(count / 7)));
  for (let i = 0; i < marks; i++) {
    const q = (i + 1) / marks; if (q > pp) continue;
    const r = Math.sqrt(srnd(seed * 37 + i * 2.1)) * .78, a = srnd(seed * 53 + i * 3.7) * Math.PI * 2;
    const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r, len = 6 + srnd(seed + i) * 13;
    g.save(); g.translate(x, y); g.rotate(a + (srnd(seed + i * 11) - .5) * 1.4);
    g.strokeStyle = hexA(strokeCol, (.46 + srnd(seed + i * 7) * .28) * pp); g.lineWidth = 1.8 + srnd(seed + i * 5) * 1.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-len * .5, 0); g.quadraticCurveTo(0, (srnd(seed + i * 13) - .5) * 5, len * .5, 0); g.stroke(); g.restore();
  }
  g.restore();
  g.restore();
}
function regionBlobLL(lon, lat, rxDeg, ryDeg, col, p, seed, rot = 0) {
  const pp = ease(clamp01(p)); if (pp <= 0) return;
  const rx = rxDeg * PRJ.k, ry = ryDeg * PRJ.k;
  g.save(); g.translate(X(lon), Y(lat)); g.rotate(rot); g.globalAlpha = pp;
  const makePath = scale => {
    const path = new Path2D();
    for (let i = 0; i <= 42; i++) {
      const a = i / 42 * Math.PI * 2;
      const wob = 1 + .12 * Math.sin(a * 3 + seed * .37) + .07 * Math.sin(a * 5 - seed * .19);
      const x = Math.cos(a) * rx * wob * scale, y = Math.sin(a) * ry * wob * scale;
      i ? path.lineTo(x, y) : path.moveTo(x, y);
    }
    path.closePath(); return path;
  };
  const outer = makePath(1);
  softCircle(0, 0, Math.max(rx, ry) * 1.25, col, .11);
  g.fillStyle = hexA(col, .12); g.fill(outer);
  g.strokeStyle = hexA(col, .68); g.lineWidth = 2.8; g.stroke(outer);
  g.strokeStyle = hexA(col, .24); g.lineWidth = 1.4; g.stroke(makePath(.82));
  g.save(); g.clip(outer); g.strokeStyle = hexA(col, .13); g.lineWidth = 1.2;
  for (let x = -rx - ry; x < rx + ry; x += 24) { g.beginPath(); g.moveTo(x, -ry); g.lineTo(x + ry * .8, ry); g.stroke(); }
  g.restore(); g.restore();
}
function hatchLL(lon, lat, rxDeg, ryDeg, col, p, seed = 1, rot = -.25) {
  if (p <= 0) return;
  const cx = X(lon), cy = Y(lat), rx = rxDeg * PRJ.k, ry = ryDeg * PRJ.k, pp = clamp01(p);
  g.save(); g.translate(cx, cy); g.rotate(rot); g.globalAlpha = pp;
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.clip();
  g.strokeStyle = hexA(col, .32); g.lineWidth = 1.5;
  for (let x = -rx - ry; x < rx + ry; x += 15) { g.beginPath(); g.moveTo(x, -ry); g.lineTo(x + ry * 1.2, ry); g.stroke(); }
  g.restore();
  g.save(); g.translate(cx, cy); g.rotate(rot); g.strokeStyle = hexA(col, .55 * pp); g.lineWidth = 2; g.setLineDash([9, 9]);
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.restore();
}

function inkFigure(x, y, s, col, p, o, seed = 1, opts = {}) {
  const pp = clamp01(p); if (pp <= 0) return;
  const flip = opts.flip ? -1 : 1, role = opts.role || 'traveler';
  const step = opts.walk ? Math.sin(o.t * 5.4 + seed) : 0;
  const bob = Math.sin(o.t * 2 + seed) * 1.2;
  g.save(); g.translate(x, y + bob); g.scale(flip * s, s); g.globalAlpha = pp * (opts.alpha ?? .95);
  g.beginPath(); g.ellipse(0, 4, 25, 7, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill();
  const ink = opts.ink || PAL.ink, accent = col;
  const leg = (x1, y1, x2, y2, w) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = ink; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); };
  leg(-9, -35, -13 - step * 7, -2, 8); leg(9, -35, 13 + step * 7, -2, 8);
  g.beginPath(); g.moveTo(-18, -72); g.quadraticCurveTo(0, -82, 18, -72); g.lineTo(14, -34); g.quadraticCurveTo(0, -26, -14, -34); g.closePath(); g.fillStyle = ink; g.fill();
  g.beginPath(); g.arc(0, -89, 13, 0, Math.PI * 2); g.fill();
  const costume = opts.costume || 'plain';
  if (costume !== 'plain') {
    const cloth = hexA(accent, .86), dark = hexA(PAL.ink, .95);
    if (costume === 'yuan') {
      g.fillStyle = cloth; g.beginPath(); g.ellipse(0, -101, 16, 7, -.08, 0, Math.PI * 2); g.fill();
      g.strokeStyle = hexA(PAL.paperHi, .42); g.lineWidth = 2; g.beginPath(); g.moveTo(-13, -103); g.quadraticCurveTo(0, -97, 13, -103); g.stroke();
      g.strokeStyle = cloth; g.lineWidth = 4; g.beginPath(); g.moveTo(-14, -70); g.lineTo(15, -42); g.stroke();
    } else if (costume === 'siam') {
      g.fillStyle = dark; g.beginPath(); g.arc(0, -104, 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = cloth; g.lineWidth = 3; g.beginPath(); g.moveTo(-12, -97); g.quadraticCurveTo(0, -101, 12, -97); g.stroke();
      g.strokeStyle = cloth; g.lineWidth = 5; g.beginPath(); g.moveTo(-15, -72); g.lineTo(15, -36); g.stroke();
    } else if (costume === 'khun') {
      g.fillStyle = cloth; g.beginPath(); g.ellipse(0, -105, 13, 8, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(1, -114, 10, 7, .08, 0, Math.PI * 2); g.fill();
      g.strokeStyle = hexA(PAL.paperHi, .34); g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -110); g.quadraticCurveTo(1, -105, 12, -111); g.stroke();
      g.fillStyle = hexA(accent, .55); g.fillRect(-14, -40, 28, 7);
    } else if (costume === 'yai') {
      g.fillStyle = cloth; g.beginPath(); g.ellipse(0, -103, 20, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = hexA(PAL.paperHi, .32); g.beginPath(); g.ellipse(-5, -106, 9, 4, -.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = hexA(accent, .5); g.fillRect(-16, -41, 32, 8);
    } else if (costume === 'lue') {
      g.fillStyle = dark; g.beginPath(); g.ellipse(0, -101, 23, 8, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = cloth; g.lineWidth = 3; g.beginPath(); g.moveTo(-18, -101); g.quadraticCurveTo(0, -108, 18, -101); g.stroke();
      g.strokeStyle = cloth; g.lineWidth = 4; g.beginPath(); g.moveTo(14, -72); g.lineTo(-13, -38); g.stroke();
    } else if (costume === 'dam') {
      g.fillStyle = dark; g.beginPath(); g.arc(7, -103, 6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = cloth; g.lineWidth = 3; g.beginPath(); g.moveTo(-11, -97); g.lineTo(12, -97); g.stroke();
      g.fillStyle = hexA(accent, .62); g.fillRect(-16, -43, 32, 6);
      g.strokeStyle = hexA(PAL.paperHi, .34); g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-13 + i * 8, -43); g.lineTo(-13 + i * 8, -37); g.stroke(); }
    }
  }
  g.strokeStyle = hexA(accent, .82); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-13, -68); g.quadraticCurveTo(3, -58, 15, -68); g.stroke();
  if (role === 'merchant') {
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-33, -70); g.lineTo(35, -78); g.stroke();
    [-36, 38].forEach((xx, i) => { g.beginPath(); g.moveTo(xx, -72 - i * 6); g.lineTo(xx, -48); g.stroke(); g.beginPath(); g.ellipse(xx, -40, 10, 13, 0, 0, Math.PI * 2); g.fillStyle = hexA(accent, .72); g.fill(); });
  } else if (role === 'warrior') {
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(23, -90); g.lineTo(36, -7); g.stroke(); g.beginPath(); g.moveTo(23, -90); g.lineTo(33, -99); g.stroke();
  } else if (role === 'refugee') {
    g.beginPath(); g.ellipse(-19, -64, 13, 18, -.25, 0, Math.PI * 2); g.fillStyle = hexA(accent, .55); g.fill();
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(-16, -67); g.lineTo(11, -52); g.stroke();
  } else if (role === 'elder') {
    g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(20, -52); g.lineTo(27, -1); g.stroke();
  } else if (role === 'scribe') {
    g.fillStyle = hexA(PAL.paperHi, .9); g.fillRect(12, -59, 22, 15); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(10, -62); g.lineTo(31, -70); g.stroke();
  } else if (role === 'speaker') {
    g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(14, -67); g.lineTo(31, -83); g.stroke(); g.beginPath(); g.arc(33, -85, 4, 0, Math.PI * 2); g.fillStyle = ink; g.fill();
  }
  if (opts.child) {
    g.beginPath(); g.arc(23, -57, 8, 0, Math.PI * 2); g.fillStyle = ink; g.fill(); g.beginPath(); g.moveTo(18, -48); g.lineTo(29, -22); g.lineTo(16, -22); g.closePath(); g.fill();
  }
  g.strokeStyle = hexA(PAL.paperHi, .24); g.lineWidth = 2.2; g.beginPath(); g.moveTo(-8, -96); g.quadraticCurveTo(-18, -72, -10, -38); g.stroke();
  g.restore();
}

function sc01ArchiveMyth(o) {
  paperBase(o, { dim: .05 });
  const p0 = rv(o, 0, 1.5), p1 = rv(o, 1, 1.4);
  g.save(); g.translate(W / 2, 820); g.rotate(-.035);
  g.save(); g.translate(20, 16); g.rotate(.045);
  RRECT(-365, -492, 730, 866, 16, 'rgba(178,143,94,.16)', 0);
  g.strokeStyle = 'rgba(88,58,32,.16)'; g.lineWidth = 2; g.beginPath(); g.roundRect(-365, -492, 730, 866, 16); g.stroke(); g.restore();
  g.save(); g.translate(-18, 8); g.rotate(-.055);
  RRECT(-350, -478, 700, 842, 16, 'rgba(245,232,198,.18)', 0);
  g.strokeStyle = 'rgba(88,58,32,.12)'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-350, -478, 700, 842, 16); g.stroke(); g.restore();
  RRECT(-380, -510, 760, 900, 14, 'rgba(245,232,198,.42)', 0);
  g.strokeStyle = 'rgba(88,58,32,.42)'; g.lineWidth = 3; g.strokeRect(-380, -510, 760, 900);
  g.strokeStyle = 'rgba(88,58,32,.16)'; g.lineWidth = 1;
  for (let i = 0; i < 11; i++) { g.beginPath(); g.moveTo(-360 + i * 72, -500); g.lineTo(-410 + i * 88, 390); g.stroke(); }
  g.save();
  g.beginPath(); g.rect(-360, -490, 720, 860); g.clip();
  g.globalAlpha = .18;
  BASE_COAST.forEach(line => {
    g.beginPath();
    line.forEach(([lo, la], i) => {
      const x = -20 + (lo - 102) * 28, y = 80 - (la - 16) * 28;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.strokeStyle = PAL.umber; g.lineWidth = 1.35; g.stroke();
  });
  g.globalAlpha = .22;
  for (let i = 0; i < 9; i++) {
    const x = -285 + srnd(50 + i) * 570, y = -80 + srnd(80 + i) * 390;
    g.strokeStyle = i % 2 ? PAL.red : PAL.teal; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.stroke();
    g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x, y + 11); g.stroke();
  }
  g.save();
  // Archive ruler along the left edge.
  g.strokeStyle = hexA(PAL.umber, .28); g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-344, -466); g.lineTo(-344, 350); g.stroke();
  for (let i = 0; i < 9; i++) {
    const yy = -430 + i * 92;
    g.beginPath(); g.moveTo(-354, yy); g.lineTo(-334, yy); g.stroke();
  }
  // Compass rose: orientation, but deliberately schematic.
  g.save(); g.translate(-260, 252); g.globalAlpha = .62;
  softCircle(0, 0, 66, PAL.gold, .08);
  g.strokeStyle = hexA(PAL.umber, .48); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, len = i % 2 ? 29 : 43;
    g.strokeStyle = i === 0 ? hexA(PAL.red, .58) : hexA(PAL.umber, .42); g.lineWidth = i % 2 ? 1.4 : 2.2;
    g.beginPath(); g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke();
  }
  fitTXT('N', 0, -54, 42, 18, PAL.umber, 'center', 800); g.restore();
  // Myth route inherited from the old story: dashed, uncertain, and later visually corrected.
  if (p0) {
    const mp = ease(p0);
    g.save(); g.globalAlpha = .72 * mp; g.strokeStyle = hexA(PAL.red, .46); g.lineWidth = 3.2; g.setLineDash([9, 10]); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-304, -118); g.quadraticCurveTo(-144, -188, 20, -76); g.quadraticCurveTo(142, 12, 246, 112); g.stroke(); g.setLineDash([]);
    fitTXT('เส้นทางในความจำเดิม?', -116, -146, 330, 21, PAL.red, 'center', 800);
    fitTXT('อัลไต?', -284, -134, 130, 23, PAL.umber, 'center', 850);
    g.restore();
  }
  // Magnifier gives the page a clear investigative focal point.
  if (p0) {
    const mp = ease(p0);
    g.save(); g.translate(258, 252); g.rotate(-.18); g.globalAlpha = .82 * mp;
    g.fillStyle = 'rgba(238,232,205,.16)'; g.beginPath(); g.arc(0, 0, 58, 0, Math.PI * 2); g.fill();
    g.strokeStyle = hexA(PAL.ink, .58); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 58, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = hexA(PAL.umber, .72); g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(43, 43); g.lineTo(92, 96); g.stroke();
    g.strokeStyle = hexA(PAL.paperHi, .52); g.lineWidth = 3; g.beginPath(); g.arc(-13, -15, 28, -2.5, -1); g.stroke();
    g.restore();
  }
  // Small archival tape strips.
  [[-302, -486, -.08], [286, -486, .09]].forEach(([tx, ty, rr], i) => {
    g.save(); g.translate(tx, ty); g.rotate(rr); RRECT(-42, -12, 84, 24, 4, 'rgba(221,198,151,.5)', 0); g.restore();
  });
  g.restore();
  const scribeP = Math.max(p0 * .48, p1);
  if (scribeP) inkFigure(285, 295, .58, PAL.teal, scribeP, o, 12, { role: 'scribe', flip: true, alpha: .82 });
  g.restore();
  if (p0) {
    const e = ease(p0); g.save(); g.globalAlpha = e; g.translate(0, (1 - e) * 22);
    RRECT(-290, -370, 580, 150, 10, 'rgba(111,67,35,.18)', 0);
    g.strokeStyle = hexA(PAL.umber, .7); g.lineWidth = 2.5; g.strokeRect(-290, -370, 580, 150);
    fitTXT('ทฤษฎีเดิม', 0, -318, 400, 35, PAL.umber, 'center', 800);
    fitTXT('“อพยพมาจากอัลไต”', 0, -250, 500, 55, PAL.ink, 'center', 900); g.restore();
  }
  if (p1) {
    const e = ease(p1);
    g.save(); g.globalCompositeOperation = 'multiply'; g.strokeStyle = hexA(PAL.red, .56 * e); g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-280, -330); g.lineTo(280, -250); g.stroke(); g.beginPath(); g.moveTo(-245, -245); g.lineTo(255, -330); g.stroke(); g.restore();
    threadScreen([[-250, -90], [-90, -10], [80, -60], [250, 45]], PAL.teal, e, 5, o, 11, { count: 4, speed: .025 });
    threadScreen([[-220, 120], [-40, 55], [105, 150], [260, 95]], PAL.gold, e * .9, 4, o, 12, { count: 4, speed: .03 });
    pill('เขียนทับด้วยหลักฐานชั้นใหม่', 0, 285, e, PAL.teal, { size: 29, bg: 'rgba(239,221,190,.82)', fg: PAL.ink, maxW: 500 });
  }
  g.restore();
  bigTitle([{ t: 'ความจำเดิมในหนังสือเรียน', size: 48 }, { t: 'ไม่ใช่คำตอบสุดท้าย', size: 62, color: PAL.red, gap: 82, glow: true }], p1, 325);
  finishScene(o, .22, .22);
}

function sc02Scope(o) {
  focusCam(o, 101.6, 20.5, 540, 800, 1.22, 1.34, () => {
    atlasBase(o, { dim: .08, grain: .18 });
    const p = rv(o, 2, 1.5);
    threadLL([[107.8, 23.6], [104.2, 21.2], [101, 17]], PAL.teal, p, 3.6, o, 21, { count: 4, speed: .018 });
    threadLL([[101, 17], [97.2, 20.5], [93.8, 26.3]], PAL.gold, p * .92, 3.2, o, 22, { count: 4, speed: .018 });
    threadLL([[107.8, 23.6], [105.8, 20.8], [104.5, 12.2]], PAL.red, p * .82, 2.7, o, 23, { count: 3, speed: .016 });
    clusterLL(107.8, 23.6, 2, 1.7, PAL.teal, p, 201, 45, -.15);
    clusterLL(102.5, 17.3, 3, 3.6, PAL.gold, p * .9, 202, 55, .05);
    clusterLL(93.8, 26.3, 1.7, 1.2, PAL.red, p * .85, 203, 42, .1);
    tagLL(107.8, 23.6, 'จีนตอนใต้', p, PAL.teal, 20, -58, { size: 26 });
    tagLL(102.2, 16.2, 'เอเชียตะวันออกเฉียงใต้', p, PAL.gold, 15, 78, { size: 25, maxW: 420 });
    tagLL(93.8, 26.3, 'อินเดียตะวันออกเฉียงเหนือ', p, PAL.red, 92, -44, { size: 24, maxW: 420 });
    inkFigure(X(105.6), Y(21.4) + 38, .36, PAL.tealHi, p, o, 221, { role: 'traveler', walk: true, costume: 'yuan' });
    inkFigure(X(100.6), Y(17.3) + 42, .34, PAL.goldHi, p * .92, o, 222, { role: 'merchant', walk: true, flip: true, costume: 'lue' });
    inkFigure(X(96.4), Y(24.6) + 42, .34, PAL.red, p * .86, o, 223, { role: 'elder', walk: true, costume: 'yai' });
    stiltHouse(X(102.6), Y(16.6) + 34, .34, PAL.gold, p * .9, o, 224, { lamp: true });
  }, { punch: .01, driftX: 1.6 });
  const scopeP = rv(o, 2, 1.4);
  if (scopeP) {
    const lp = ease(scopeP);
    g.save(); g.globalAlpha = .9 * lp; g.translate(0, (1 - lp) * 16);
    g.restore();

    g.save(); g.translate(908, 1046); g.globalAlpha = .72 * lp;
    softCircle(0, 0, 68, PAL.tealHi, .07);
    g.strokeStyle = hexA(PAL.paperHi, .46); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 45, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, len = i % 2 ? 28 : 42;
      g.strokeStyle = i === 0 ? hexA(PAL.red, .7) : hexA(PAL.paperHi, .48); g.lineWidth = i % 2 ? 1.3 : 2.1;
      g.beginPath(); g.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke();
    }
    TXT('N', 0, -52, 18, PAL.paperHi, 'center', 800);
    g.restore();
  }
  bigTitle([{ t: 'ภาษากลุ่มไทไม่ได้อยู่แค่ในประเทศไทย', size: 47, maxW: 940 }], rv(o, 2, 1.4), 365);
  finishScene(o, .3, .3);
}

function ledgerSlat(x, y, w, h, col, p, seed) {
  if (p <= 0) return;
  const e = ease(clamp01(p));
  g.save(); g.globalAlpha = e; g.translate(x + (srnd(seed) - .5) * 14 * (1 - e), y + (1 - e) * 26); g.rotate((srnd(seed + 2) - .5) * .035);
  RRECT(-w / 2, -h / 2, w, h, 10, 'rgba(229,214,180,.82)', 0);
  g.strokeStyle = hexA(col, .55); g.lineWidth = 2; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 10); g.stroke();
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const yy = -9 + i * 10;
    g.strokeStyle = `rgba(33,35,30,${.18 + srnd(seed + i) * .08})`; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(-w * .33, yy); g.lineTo(w * (.02 + srnd(seed + i * 7) * .26), yy); g.stroke();
  }
  g.restore();
}
function stiltHouse(x, y, s, col, p, o, seed, opts = {}) {
  const pp = clamp01(p); if (pp <= 0) return;
  const e = ease(pp);
  g.save(); g.translate(x, y + (1 - e) * 24); g.scale(s * (0.92 + .08 * e), s); g.globalAlpha = pp * (opts.alpha ?? .9);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(0, 44, 58, 10, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = hexA(PAL.ink, .9); g.lineWidth = 5; g.lineCap = 'round';
  [-30, 0, 30].forEach(xx => { g.beginPath(); g.moveTo(xx, 7); g.lineTo(xx + (xx ? Math.sign(xx) * 5 : 0), 44); g.stroke(); });
  g.fillStyle = 'rgba(66,47,31,.92)'; g.fillRect(-43, -28, 86, 42);
  g.strokeStyle = hexA(PAL.paperHi, .22); g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-36 + i * 22, -25); g.lineTo(-36 + i * 22, 10); g.stroke(); }
  g.beginPath(); g.moveTo(-57, -24); g.lineTo(0, -68); g.lineTo(57, -24); g.closePath(); g.fillStyle = hexA(col, .8); g.fill();
  g.strokeStyle = hexA(PAL.ink, .82); g.lineWidth = 4; g.stroke();
  g.strokeStyle = hexA(PAL.paperHi, .28); g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const xx = -43 + i * 21; g.beginPath(); g.moveTo(xx, -31); g.lineTo(0, -65); g.stroke(); }
  if (opts.awning) {
    g.fillStyle = hexA(PAL.paperHi, .78); g.fillRect(-37, -5, 74, 18);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? hexA(col, .62) : hexA(PAL.paperHi, .74); g.fillRect(-37 + i * 18.5, -5, 18.5, 18); }
  }
  if (opts.lamp) softCircle(27, -4, 15, PAL.goldHi, .28 * pp);
  g.restore();
}
function speechRibbon(x, y, w, col, p, seed, flip = false) {
  const pp = clamp01(p); if (pp <= 0) return;
  const e = ease(pp);
  g.save(); g.translate(x + (flip ? -1 : 1) * (1 - e) * 26, y); g.scale(flip ? -e : e, e); g.globalAlpha = pp;
  RRECT(-w / 2, -26, w, 52, 22, hexA(PAL.paperHi, .66), 0);
  g.strokeStyle = hexA(col, .62); g.lineWidth = 2.4; g.beginPath(); g.roundRect(-w / 2, -26, w, 52, 22); g.stroke();
  g.strokeStyle = hexA(PAL.ink, .54); g.lineWidth = 2.7; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const xx = -w * .31 + i * w * .077;
    const hh = 5 + srnd(seed + i * 2.7) * 13;
    g.beginPath(); g.moveTo(xx, -hh / 2); g.lineTo(xx, hh / 2); g.stroke();
  }
  g.restore();
}
function cityLifeLayer(p, o) {
  const e = clamp01(p); if (e <= 0) return;
  g.save(); g.globalAlpha = e;
  g.beginPath(); g.moveTo(-50, 1110); g.bezierCurveTo(250, 1018, 565, 1088, 1130, 1012); g.lineTo(1130, 1300); g.lineTo(-50, 1300); g.closePath();
  g.fillStyle = 'rgba(58,66,55,.22)'; g.fill();
  g.strokeStyle = hexA(PAL.umber, .38); g.lineWidth = 3; g.beginPath(); g.moveTo(-30, 1108); g.bezierCurveTo(250, 1018, 565, 1088, 1110, 1012); g.stroke();
  g.strokeStyle = hexA(PAL.riverHi, .42); g.lineWidth = 14; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-30, 1248); g.bezierCurveTo(245, 1195, 440, 1268, 690, 1208); g.bezierCurveTo(820, 1178, 925, 1200, 1110, 1162); g.stroke();
  g.strokeStyle = hexA(PAL.river, .58); g.lineWidth = 8; g.beginPath(); g.moveTo(-30, 1248); g.bezierCurveTo(245, 1195, 440, 1268, 690, 1208); g.bezierCurveTo(820, 1178, 925, 1200, 1110, 1162); g.stroke();
  stiltHouse(142, 1085, .78, PAL.red, e, o, 341, { lamp: true });
  stiltHouse(292, 1055, .62, PAL.gold, clamp01(e * 1.2), o, 342, { awning: true });
  stiltHouse(762, 1058, .68, PAL.teal, clamp01(e * 1.15), o, 343, { lamp: true });
  stiltHouse(920, 1035, .56, PAL.goldHi, clamp01(e * 1.05), o, 344, { awning: true });
  inkFigure(455, 1118, .48, PAL.red, e, o, 345, { role: 'merchant', walk: true });
  inkFigure(535, 1138, .43, PAL.teal, clamp01(e * 1.15), o, 346, { role: 'traveler', walk: true, flip: true, child: true });
  inkFigure(655, 1107, .45, PAL.goldHi, clamp01(e * 1.08), o, 347, { role: 'elder', walk: true });
  inkFigure(840, 1117, .4, PAL.red, clamp01(e * .95), o, 348, { role: 'speaker', flip: true });
  for (let i = 0; i < 8; i++) {
    const x = 95 + srnd(360 + i) * 880, y = 1170 + srnd(380 + i) * 70;
    g.strokeStyle = hexA(PAL.ink, .28); g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 18 - srnd(i) * 18, x + 15, y); g.stroke();
    g.fillStyle = hexA(i % 2 ? PAL.teal : PAL.gold, .32); g.beginPath(); g.ellipse(x + 14, y - 20, 9, 5, .5, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
function taxonomyColumn(x, label, col, p, o, type) {
  const e = ease(clamp01(p));
  if (e <= 0) return;
  g.save(); g.globalAlpha = e;
  g.translate(x + (type - 1) * 12 * (1 - e), (1 - e) * 28);
  fitTXT(label, 0, 478, 265, 31, PAL.ink, 'center', 600);
  g.fillStyle = hexA(col, .68); g.fillRect(-92, 522, 184, 8);
  RRECT(-116, 548, 232, 404, 18, 'rgba(238,222,188,.44)', 0);
  g.strokeStyle = hexA(col, .44); g.lineWidth = 2.2; g.beginPath(); g.roundRect(-116, 548, 232, 404, 18); g.stroke();
  if (type === 0) {
    for (let i = 0; i < 4; i++) {
      const yy = 610 + i * 86, q = clamp01((p - i * .07) / .9);
      ledgerSlat((srnd(390 + i) - .5) * 18, yy, 172, 54, col, q, 390 + i);
      if (q) { g.fillStyle = hexA(PAL.red, .58); g.beginPath(); g.arc(72, yy - 13, 8, 0, Math.PI * 2); g.fill(); }
    }
  } else if (type === 1) {
    const q = clamp01((p - .05) / .9);
    stiltHouse(0, 682, .55, col, q, o, 410, { lamp: true });
    inkFigure(-42, 828, .34, PAL.red, q, o, 411, { role: 'traveler' });
    inkFigure(34, 836, .32, PAL.teal, q, o, 412, { role: 'elder', flip: true, child: true });
    inkFigure(0, 920, .3, PAL.goldHi, q, o, 413, { role: 'merchant', walk: true });
    for (let i = 0; i < 3; i++) softCircle(-38 + i * 38, 755 + Math.sin(i) * 13, 30, col, .08 * q);
  } else {
    speechRibbon(0, 632, 170, col, clamp01((p - .02) / .92), 430);
    speechRibbon(-8, 735, 184, col, clamp01((p - .10) / .9), 431, true);
    speechRibbon(5, 842, 160, col, clamp01((p - .18) / .9), 432);
    for (let i = 0; i < 4; i++) {
      const yy = 606 + i * 80;
      g.strokeStyle = hexA(col, .18 + i * .04); g.lineWidth = 2; g.beginPath(); g.arc(0, yy, 38 + i * 7, -.5, .9); g.stroke();
    }
  }
  g.restore();
}
function sc03Counting(o) {
  paperBase(o, { dim: .08 });
  const p3 = rv(o, 3, 1.5), p4 = rv(o, 4, 1.3);
  cityLifeLayer(clamp01((p4 - .08) / .92), o);
  bigTitle([{ t: 'นับเป็นเลขเดียวได้ยาก', size: 62, color: PAL.ink, weight: 500 }], p3, 342);
  taxonomyColumn(232, 'ชื่อกลุ่ม', PAL.red, p4, o, 0);
  taxonomyColumn(540, 'ชาติพันธุ์', PAL.gold, p4 * .96, o, 1);
  taxonomyColumn(848, 'ภาษาที่ใช้พูด', PAL.teal, p4 * .92, o, 2);
  if (p4) {
    threadScreen([[232, 676], [358, 742], [540, 704], [700, 768], [848, 704]], PAL.red, p4, 4, o, 31, { count: 3, speed: .018 });
    threadScreen([[232, 844], [405, 906], [540, 842], [700, 915], [848, 835]], PAL.teal, p4 * .95, 4, o, 32, { count: 3, speed: .02 });
    threadScreen([[232, 970], [390, 1020], [540, 948], [710, 1018], [848, 955]], PAL.gold, p4 * .85, 3.2, o, 33, { count: 2, speed: .016, dash: [5, 8] });
  }
  const q = clamp01((p4 - .35) / .65);
  if (q) {
    softCircle(W / 2, 1168, 94, PAL.red, .13 * q);
    fitTXT('?', W / 2, 1195, 180, 112, PAL.red, 'center', 900);
    notePlate('ชื่อกลุ่ม ชาติพันธุ์ และภาษาที่พูด ไม่ได้ล็อกกันเสมอไป', 1286, q, PAL.red, { fg: PAL.ink, bg: 'rgba(239,221,190,.88)', size: 28, maxW: 900 });
  }
  finishScene(o, .14, .18);
}
function sc04MeaningTai(o) {
  paperBase(o, { dim: .05 });
  const p = rv(o, 5, 1.35);
  const e = ease(clamp01(p));
  const split = clamp01((p - .34) / .66);
  const se = easeBack(split);
  g.save(); g.translate(W / 2, 760); g.rotate(-.018);
  if (e > 0) {
    g.save(); g.globalAlpha = e; g.translate(0, (1 - e) * 28);
    g.shadowColor = 'rgba(40,24,10,.28)'; g.shadowBlur = 28; g.shadowOffsetY = 16;
    RRECT(-430, -360, 860, 650, 18, 'rgba(246,233,203,.9)', 0);
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = 'rgba(88,58,32,.42)'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(-430, -360, 860, 650, 18); g.stroke();
    g.strokeStyle = 'rgba(88,58,32,.12)'; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) { const yy = -238 + i * 58; g.beginPath(); g.moveTo(-380, yy); g.lineTo(380, yy + Math.sin(i) * 3); g.stroke(); }
    g.strokeStyle = 'rgba(49,95,125,.12)'; for (let i = 0; i < 5; i++) { const xx = -320 + i * 160; g.beginPath(); g.moveTo(xx, -320); g.lineTo(xx + 18, 250); g.stroke(); }
    fitTXT('การพิสูจน์คำเรียก', -270, -302, 280, 24, PAL.umber, 'center', 800);
    g.fillStyle = hexA(PAL.red, .72); g.fillRect(-386, -316, 228, 5);

    g.save(); g.globalAlpha = .1 * e; fitTXT('ไทย', 55, 106, 700, 258, PAL.umber, 'center', 900); g.restore();
    fitTXT('ไท', -92, 82, 560, 300, PAL.ink, 'center', 900);

    if (split) {
      g.save(); g.translate(174 + se * 112, 76 - se * 36); g.rotate(.08 * se); fitTXT('ย', 0, 0, 190, 152, PAL.red, 'center', 900); g.restore();
      g.save(); g.globalAlpha = .72 * split; g.strokeStyle = PAL.red; g.lineWidth = 3.2; g.setLineDash([9, 8]); g.beginPath(); g.arc(288, 38, 86, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(238, -12); g.lineTo(338, 86); g.stroke(); g.beginPath(); g.moveTo(338, -12); g.lineTo(238, 86); g.stroke(); g.restore();
      g.strokeStyle = hexA(PAL.red, .75 * split); g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(112, -94); g.quadraticCurveTo(215, -168, 306, -132); g.stroke(); g.setLineDash([]);
      pill('ไม่มี ย ยักษ์', 305, -198, split, PAL.red, { size: 30, bg: 'rgba(239,221,190,.94)', fg: PAL.ink });
    }

    if (e > .35) {
      const mp = clamp01((e - .35) / .65);
      g.save(); g.globalAlpha = .78 * mp; g.translate(-76, 24); g.rotate(-.12);
      const glass = g.createRadialGradient(0, 0, 20, 0, 0, 156);
      glass.addColorStop(0, 'rgba(123,201,186,.03)'); glass.addColorStop(.72, 'rgba(123,201,186,.09)'); glass.addColorStop(1, 'rgba(123,201,186,.02)');
      g.fillStyle = glass; g.beginPath(); g.arc(0, 0, 156, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(24,32,31,.72)'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 156, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = hexA(PAL.tealHi, .55); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 148, -.55, 1.1); g.stroke();
      g.strokeStyle = 'rgba(24,32,31,.78)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(108, 112); g.lineTo(200, 204); g.stroke();
      g.restore();
    }

    g.save(); g.translate(-338, 214); g.rotate(-.08); RRECT(0, 0, 206, 62, 8, 'rgba(199,72,58,.1)', 0); g.strokeStyle = hexA(PAL.red, .55); g.lineWidth = 2; g.strokeRect(0, 0, 206, 62); fitTXT('กลุ่มภาษา', 103, 42, 180, 28, PAL.red, 'center', 900); g.restore();
    inkFigure(326, 244, .5, PAL.teal, e, o, 44, { role: 'scribe', flip: true, alpha: .9, costume: 'yuan' });
    g.restore();
  }
  g.restore();
  notePlate('ใช้เรียก “กลุ่มภาษา” ไม่ได้หมายถึงประเทศไทยโดยตรง', 1228, p, PAL.teal, { fg: PAL.ink, bg: 'rgba(239,221,190,.9)', size: 30, maxW: 920 });
  threadScreen([[210, 1300], [390, 1260], [550, 1305], [760, 1255], [890, 1295]], PAL.teal, p * .85, 4, o, 41, { count: 5, speed: .02, outline: true });
  finishScene(o, .13, .17);
}
function sc05RiverTree(o) {
  focusCam(o, 104.5, 21.2, 540, 800, 1.38, 1.5, () => {
    atlasBase(o, { dim: .14, grain: .18 });
    const p6 = rv(o, 6, 1.5), p7 = rv(o, 7, 1.3);

    clusterLL(106.15, 23.05, 2.2, 1.38, PAL.gold, p6, 501, 95, -.08);
    hatchLL(106.15, 23.05, 2, 1.18, PAL.gold, p6 * .55, 502, -.08);
    tagLL(106.2, 23.75, 'ตระกูลคราได', p6, PAL.gold, -116, -56, { size: 25, maxW: 260 });

    const joint = [106.2, 22.5];
    const jx = X(joint[0]), jy = Y(joint[1]);
    routeEndpoint(jx, jy, PAL.goldHi, p6, 55);
    if (p6 > .45) {
      const qp = clamp01((p6 - .45) / .55);
      TXT('ไท', jx, jy + 7, 22, PAL.ink, 'center', 900, qp);
    }

    const branches = [
      {
        pts: [joint, [106.75, 23.15], [107.45, 24.35], [108.25, 25.8]],
        c: PAL.tealHi, seed: 52, label: 'แขนงเหนือ · จ้วงเหนือ', lon: 108.25, lat: 25.8, dx: 42, dy: -48,
        size: 22, maxW: 330, delay: 0, rx: .58, ry: .5,
      },
      {
        pts: [joint, [106.65, 22.15], [107.05, 21.85], [107.4, 21.75]],
        c: PAL.red, seed: 53, label: 'แขนงกลาง · ตั่ย/นุง · ยังถกเถียง', lon: 107.4, lat: 21.75, dx: 52, dy: 54,
        size: 20, maxW: 410, delay: .08, dash: [8, 7], rx: .5, ry: .45,
      },
      {
        pts: [joint, [105.35, 22.05], [104.15, 21.2], [102.9, 20], [101.65, 18.55], [100.55, 16.55]],
        c: PAL.goldHi, seed: 54, label: 'ตะวันตกเฉียงใต้ · ไท/ลาว/ชาน', lon: 100.55, lat: 16.55, dx: -75, dy: -8,
        size: 21, maxW: 390, delay: .04, rx: 1.55, ry: 1.55,
      },
    ];

    branches.forEach((b, bi) => {
      const q = clamp01((p7 - b.delay) / (1 - b.delay));
      threadLL(b.pts, b.c, q, 5.1, o, b.seed, { count: 3, speed: .012, dash: b.dash || null, glow: false, particles: false, outline: true });
      if (q > .18) {
        const eq = clamp01((q - .18) / .82);
        clusterLL(b.lon, b.lat, b.rx, b.ry, b.c, eq, 610 + bi, bi === 2 ? 58 : 28, bi === 0 ? .25 : bi === 1 ? -.12 : -.58);
        if (bi === 2) hatchLL(b.lon, b.lat, b.rx * .9, b.ry * .88, b.c, eq * .34, 684, -.58);
      }
      if (q > .62) {
        const [ex, ey] = ptsLL([b.pts[b.pts.length - 1]])[0];
        if (bi !== 2) routeEndpoint(ex, ey, b.c, clamp01((q - .62) / .38), 60 + bi);
      }
      tagLL(b.lon, b.lat, b.label, q, b.c, b.dx, b.dy, { size: b.size, maxW: b.maxW, alpha: .9, pad: 9 });
    });

    const detailP = clamp01((p7 - .48) / .52);
    if (detailP) {
      stiltHouse(X(100.65), Y(16.65) + 46, .3, PAL.goldHi, detailP, o, 674, { lamp: true });
      stiltHouse(X(101.15), Y(17.05) + 42, .22, PAL.gold, detailP * .85, o, 675, {});
      inkFigure(X(100.2), Y(16.2) + 40, .25, PAL.goldHi, detailP, o, 676, { role: 'traveler', walk: true, costume: 'siam' });
    }
    inkFigure(X(107.15) + 8, Y(24.1) + 42, .27, PAL.tealHi, p7, o, 671, { role: 'traveler', walk: true, costume: 'yuan' });
    inkFigure(X(107.15) - 12, Y(21.65) + 44, .27, PAL.red, p7 * .94, o, 672, { role: 'merchant', walk: true, costume: 'dam', flip: true });
    inkFigure(X(102.8) - 12, Y(19.85) + 44, .27, PAL.goldHi, p7 * .9, o, 673, { role: 'elder', walk: true, costume: 'khun' });
  }, { punch: .008, driftX: 1.1, driftY: .9 });
  bigTitle([{ t: 'ภาษาไทเป็นแขนงหนึ่งของคราได', size: 49, maxW: 930 }], rv(o, 6, 1.4), 340);
  notePlate('การแบ่งสาขาเป็นการจัดความสัมพันธ์ของภาษา ไม่ใช่เส้นแบ่งประเทศหรือเส้นทางอพยพ', 1225, rv(o, 7, 1.2), PAL.teal, { size: 25, maxW: 940 });
  finishScene(o, .22, .25);
}

function sc06ManyNames(o) {
  focusCam(o, 101.4, 20.2, 540, 760, 1.18, 1.28, () => {
    atlasBase(o, { dim: .16, grain: .18 });
    const p = rv(o, 9, 1.15);
    const items = [
      ['จ้วง', 107.8, 23.5, PAL.tealHi, 58, -38], ['ปู้อี', 106.5, 25.7, PAL.tealHi, 90, -20], ['ไต', 101.5, 23.6, PAL.tealHi, -58, -42],
      ['ตั่ย', 105.2, 21.8, PAL.red, -68, -28], ['นุง', 106.3, 22.2, PAL.red, 62, -38],
      ['ไทดำ', 104, 20.8, PAL.goldHi, -68, 42], ['ไทขาว', 103.4, 21.2, PAL.goldHi, -68, -40], ['ไทแดง', 104.7, 20.4, PAL.goldHi, 34, 74],
      ['ลาว', 102.7, 18.2, PAL.teal, -52, 40], ['ไทลื้อ', 100.6, 21.6, PAL.teal, -64, -34],
      ['ผู้ไท', 103.8, 18.4, PAL.teal, 70, -52], ['ไทใหญ่', 97.5, 22, PAL.gold, -72, -24], ['ไทเขิน', 99.6, 21.2, PAL.gold, 60, 44],
      ['ไทยกลาง', 100.5, 14, PAL.goldHi, -80, -20], ['อีสาน', 103.2, 16.2, PAL.goldHi, 62, -34], ['คำเมือง', 99, 18.5, PAL.goldHi, -68, -32],
      ['ไทคำตี้', 94.4, 27, PAL.red, -30, 8], ['ไทอาหม', 93.7, 26.2, PAL.red, -58, 36], ['ไทคำยัง', 94.9, 26, PAL.red, 62, 34], ['ไทพ่าเก', 94, 27.3, PAL.red, -68, -42],
    ];

    threadLL([[107.8, 23.5], [105.2, 21.8], [103.8, 18.4], [100.5, 14]], PAL.tealHi, p * .55, 2.2, o, 641, { count: 2, speed: .012, dash: [7, 9], glow: false });
    threadLL([[106.5, 25.7], [101.5, 23.6], [97.5, 22], [94.4, 27]], PAL.goldHi, p * .48, 2.1, o, 642, { count: 2, speed: .011, dash: [7, 9], glow: false });
    items.forEach((it, i) => {
      const q = clamp01((p - i * .022) * 2.5);
      clusterLL(it[1], it[2], .38, .28, it[3], q, 600 + i, 12, .1);
      const dx = it[4], dy = it[5];
      tagLL(it[1], it[2], it[0], q, it[3], dx, dy, { size: 20, leader: Math.abs(dx) + Math.abs(dy) > 55, alpha: .84, pad: 9 });
    });
    inkFigure(X(105.1), Y(21.5) + 32, .31, PAL.red, p, o, 643, { role: 'traveler', walk: true, costume: 'yuan' });
    inkFigure(X(100.2), Y(21.2) + 34, .31, PAL.tealHi, p * .92, o, 644, { role: 'merchant', walk: true, flip: true, costume: 'lue' });
    inkFigure(X(96.2), Y(25.9) + 35, .3, PAL.goldHi, p * .86, o, 645, { role: 'elder', walk: true, costume: 'yai' });
  }, { punch: .01, driftX: 1.5 });
  const castP = rv(o, 9, 1.15);
  if (castP) {
    const e = ease(clamp01((castP - .18) / .82));
    if (e > 0) {
      g.save(); g.globalAlpha = .9 * e; g.translate(0, (1 - e) * 24);
      RRECT(48, 1052, 984, 190, 22, 'rgba(238,222,188,.84)', 0);
      g.strokeStyle = 'rgba(72,49,30,.34)'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(48, 1052, 984, 190, 22); g.stroke();
      const cast = [
        ['ไทยวน', 'yuan', PAL.goldHi, 126], ['สยาม', 'siam', PAL.red, 280], ['ไทเขิน', 'khun', PAL.tealHi, 434],
        ['ไทใหญ่', 'yai', PAL.gold, 604], ['ไทลื้อ', 'lue', PAL.teal, 768], ['ไทดำ', 'dam', PAL.red, 928],
      ];
      cast.forEach(([label, costume, col, x], i) => {
        const q = clamp01((e - i * .055) / .9);
        inkFigure(x, 1170, .68, col, q, o, 720 + i, { role: i === 1 ? 'warrior' : i === 3 ? 'elder' : 'traveler', costume, alpha: .96 });
        fitTXT(label, x, 1224, 132, 21, PAL.ink, 'center', 850);
      });
      fitTXT('ตัวอย่างซิลูเอตการแต่งกายที่ใช้เป็นหมึกอ้างอิง ไม่ใช่เครื่องแบบตายตัว', 540, 1078, 900, 18, 'rgba(58,48,34,.74)', 'center', 600);
      g.restore();
    }
  }
  bigTitle([{ t: 'หลายสิบชื่อ', size: 72, color: PAL.goldHi, glow: true }, { t: 'แต่ไม่ใช่หลายสิบเขตแดนที่ตายตัว', size: 35, gap: 82 }], rv(o, 9, 1.3), 350);
  finishScene(o, .32, .3);
}

function sc07SouthChina(o) {
  focusCam(o, 106.1, 24.3, 540, 770, 1.28, 1.42, () => {
    atlasBase(o, { dim: .1, grain: .16 });
    const p = rv(o, 10, 1.2), pZ = rvw(o, 10, 'จ้วง', 1.8) * p, pB = rvw(o, 10, 'ปู้อี', 1.8) * p, pD = rvw(o, 10, 'ไต', 1.8) * p;
    clusterLL(107.8, 23.3, 1.55, 1.55, PAL.tealHi, pZ, 701, 100, -.1);
    clusterLL(106.7, 26.1, 1.1, 1, PAL.gold, pB, 702, 72, .1);
    clusterLL(101.8, 23.8, 1.3, 1.5, PAL.red, pD, 703, 80, -.15);
    tagLL(107.8, 23.3, 'จ้วง · กว่างซี', pZ, PAL.tealHi, 22, -58, { size: 27 });
    tagLL(106.7, 26.1, 'ปู้อี · กุ้ยโจว', pB, PAL.gold, -8, -48, { size: 26 });
    tagLL(101.8, 23.8, 'ไต · ยูนนาน', pD, PAL.red, 10, 70, { size: 26 });
    threadLL([[107.8, 23.3], [106.8, 24.7], [106.7, 26.1]], PAL.gold, Math.min(pZ, pB), 2.4, o, 71, { count: 2, speed: .015 });
    threadLL([[107.8, 23.3], [104.8, 23.2], [101.8, 23.8]], PAL.red, Math.min(pZ, pD), 2.4, o, 72, { count: 2, speed: .015 });
  }, { punch: .009, driftX: 1.2 });
  bigTitle([{ t: 'จีนตอนใต้', size: 55, color: PAL.tealHi, glow: true }, { t: 'กลุ่มใหญ่สามเขตย่อย', size: 35, gap: 72 }], rv(o, 10, 1.2), 350);
  finishScene(o, .31, .28);
}

function sc08NorthVietnam(o) {
  const p11 = rv(o, 11, 1.35), p12 = rv(o, 12, 1.35);
  focusCam(o, 105.1, 21.4, 540, 790, 1.78, 1.96, () => {
    atlasBase(o, { dim: .08, grain: .18 });

    const regionBlob = (lon, lat, rxDeg, ryDeg, col, p, seed, rot = 0) => {
      const pp = ease(clamp01(p)); if (pp <= 0) return;
      const rx = rxDeg * PRJ.k, ry = ryDeg * PRJ.k;
      g.save(); g.translate(X(lon), Y(lat)); g.rotate(rot); g.globalAlpha = pp;
      const makePath = scale => {
        const path = new Path2D();
        for (let i = 0; i <= 42; i++) {
          const a = i / 42 * Math.PI * 2;
          const wob = 1 + .12 * Math.sin(a * 3 + seed * .37) + .07 * Math.sin(a * 5 - seed * .19);
          const x = Math.cos(a) * rx * wob * scale, y = Math.sin(a) * ry * wob * scale;
          i ? path.lineTo(x, y) : path.moveTo(x, y);
        }
        path.closePath(); return path;
      };
      const outer = makePath(1);
      softCircle(0, 0, Math.max(rx, ry) * 1.25, col, .11);
      g.fillStyle = hexA(col, .12); g.fill(outer);
      g.strokeStyle = hexA(col, .68); g.lineWidth = 2.8; g.stroke(outer);
      g.strokeStyle = hexA(col, .24); g.lineWidth = 1.4; g.stroke(makePath(.82));
      g.save(); g.clip(outer); g.strokeStyle = hexA(col, .13); g.lineWidth = 1.2;
      for (let x = -rx - ry; x < rx + ry; x += 24) { g.beginPath(); g.moveTo(x, -ry); g.lineTo(x + ry * .8, ry); g.stroke(); }
      g.restore(); g.restore();
    };
    const markLL = (lon, lat, col, p, seed) => {
      const pp = clamp01(p); if (pp <= 0) return;
      const x = X(lon), y = Y(lat);
      softCircle(x, y, 24, col, .16 * pp);
      g.save(); g.translate(x, y); g.globalAlpha = pp; g.rotate(srnd(seed) * .6 - .3);
      g.fillStyle = hexA(col, .72); g.strokeStyle = hexA(PAL.ink, .62); g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(0, 0, 8.5, 6.4, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
    };

    threadLL([[104.15, 23.05], [104.55, 22.55], [105.05, 21.95], [105.55, 21.45], [106.15, 20.9], [106.75, 20.45]], PAL.riverHi, Math.max(p11, p12) * .78, 2.4, o, 80, { glow: false, particles: false });
    tagLL(106.15, 20.9, 'แม่น้ำแดง', Math.max(p11, p12) * .75, PAL.riverHi, 54, 38, { size: 13, alpha: .72, pad: 6, leader: false });

    regionBlob(103.85, 21.05, 1.3, 1.5, PAL.gold, p12, 801, -.38);
    regionBlob(106.05, 22.2, 1.05, .82, PAL.red, p11, 803, .04);
    markLL(105.55, 22.45, PAL.red, p11, 811);
    markLL(106.55, 22, PAL.tealHi, p11, 812);

    tagLL(105.55, 22.45, 'ตั่ย', p11, PAL.red, -36, -54, { size: 18, alpha: .9, leader: false });
    tagLL(106.55, 22, 'นุง', p11, PAL.tealHi, 68, -16, { size: 18, alpha: .9, leader: false });
    tagLL(106.05, 22.65, 'แขนงกลาง', p11, PAL.red, 75, -65, { size: 17, maxW: 230, alpha: .88, leader: false });
    tagLL(103.85, 21.05, 'ไทดำ · ไทขาว · ไทแดง', p12, PAL.goldHi, -112, 48, { size: 16, maxW: 350, alpha: .9, leader: false });
    tagLL(103.65, 20.55, 'แขนงตะวันตกเฉียงใต้', p12, PAL.goldHi, -118, 124, { size: 16, maxW: 350, alpha: .88, leader: false });

    stiltHouse(X(103.55), Y(20.82) + 42, .23, PAL.goldHi, p12, o, 821, { lamp: true });
    stiltHouse(X(104.08), Y(21.12) + 40, .19, PAL.gold, p12 * .9, o, 822, {});
    inkFigure(X(103.38), Y(21.32) + 40, .22, PAL.goldHi, p12, o, 823, { role: 'traveler', walk: true, costume: 'dam' });
    inkFigure(X(105.42), Y(22.05) + 38, .21, PAL.red, p11, o, 824, { role: 'merchant', walk: true, costume: 'siam' });
    inkFigure(X(106.7), Y(21.82) + 38, .21, PAL.tealHi, p11 * .94, o, 825, { role: 'elder', walk: true, costume: 'yuan', flip: true });

    if (p12) {
      g.save(); g.globalAlpha = .3 * p12; g.strokeStyle = hexA(PAL.gold, .58); g.lineWidth = 1.15;
      for (let r = 0; r < 5; r++) {
        g.beginPath();
        g.arc(X(103.9), Y(20.72) + 18, 30 + r * 10, Math.PI * .05, Math.PI * .86);
        g.stroke();
      }
      g.restore();
    }
  }, { punch: .007, driftX: .9, driftY: .75 });
  bigTitle([{ t: 'เวียดนามเหนือ', size: 55, color: PAL.red, glow: true }, { t: 'เส้นสายใกล้กัน แต่ไม่ใช่เส้นเดียวกัน', size: 34, gap: 72 }], rv(o, 11, 1.2), 350);
  finishScene(o, .32, .3);
}

function sc09LaosMekong(o) {
  const p13 = rv(o, 13, 1.35), p14 = rv(o, 14, 1.3);
  focusCam(o, 102.9, 19.1, 540, 795, 1.84, 2.02, () => {
    atlasBase(o, { dim: .08, grain: .18 });

    regionBlobLL(103.5, 20.68, 1.02, .82, PAL.gold, p13, 901, -.24);
    regionBlobLL(103.16, 18.45, .9, 1.1, PAL.tealHi, p13, 902, .12);
    regionBlobLL(102.05, 17.9, .52, .6, PAL.teal, p13 * .86, 903, .08);
    regionBlobLL(104.95, 20.12, .55, .68, PAL.red, p14 * .72, 904, -.12);

    const mekong = ptsLL([[103.45, 21.8], [103.05, 21.05], [102.55, 20.1], [102.05, 19.15], [102.12, 18.25], [103.05, 17.55], [104.05, 16.7]]);
    const rp = Math.max(p13, p14);
    strokeSmooth(mekong, PAL.riverHi, 6.2, .26 * rp);
    strokeSmooth(mekong, PAL.river, 2.7, .62 * rp);
    strokeSmooth(mekong, PAL.paperHi, .8, .16 * rp);
    tagLL(102.15, 18.55, 'แม่น้ำโขง', rp * .75, PAL.riverHi, -62, 30, { size: 12, alpha: .72, pad: 6, leader: false });

    tagLL(103.5, 20.68, 'ไทดำ · ไทลื้อ', p13, PAL.goldHi, -68, -40, { size: 14, maxW: 300, alpha: .9, leader: false });
    tagLL(103.16, 18.45, 'ลาว · ผู้ไท', p13, PAL.tealHi, -72, 58, { size: 16, alpha: .9, leader: false });
    tagLL(104.95, 20.12, 'ลาวเทิง / ลาวสูง', p14, PAL.red, 44, -52, { size: 15, maxW: 310, alpha: .88, leader: false });
    tagLL(104.95, 19.68, 'ส่วนใหญ่ไม่ได้พูดภาษากลุ่มไท', p14, PAL.red, 56, 68, { size: 11, maxW: 330, alpha: .84, leader: false, pad: 7 });

    if (p14) {
      const hp = ease(clamp01(p14));
      g.save(); g.globalAlpha = hp; g.strokeStyle = hexA(PAL.red, .62); g.lineWidth = 1.4; g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const x = X(104.75) + (i - 1) * 11, y = Y(20.02) + (i % 2) * 5;
        g.beginPath(); g.moveTo(x - 7, y + 5); g.lineTo(x, y - 6 - i); g.lineTo(x + 8, y + 5); g.stroke();
      }
      g.restore();
    }

    stiltHouse(X(103.0), Y(18.16) + 35, .15, PAL.tealHi, p13, o, 921, { lamp: true });
    inkFigure(X(102.22), Y(17.86) + 33, .14, PAL.tealHi, p13, o, 922, { role: 'traveler', walk: true, costume: 'lue' });
    inkFigure(X(103.5), Y(18.78) + 33, .14, PAL.teal, p13 * .92, o, 923, { role: 'merchant', walk: true, costume: 'siam', flip: true });
    inkFigure(X(103.55), Y(20.42) + 32, .14, PAL.goldHi, p13 * .9, o, 924, { role: 'elder', walk: true, costume: 'dam' });
    stiltHouse(X(103.72), Y(20.84) + 32, .13, PAL.gold, p13 * .86, o, 925, {});
  }, { punch: .006, driftX: .75, driftY: .65 });
  bigTitle([{ t: 'สองฝั่งโขง', size: 57, color: PAL.tealHi, glow: true }], rv(o, 13, 1.3), 355);
  finishScene(o, .33, .3);
}

function sc10Shan(o) {
  paperBase(o, { dim: .08, grain: .12 });
  const p = rv(o, 15, 1.25), pYai = rvw(o, 15, 'ไทใหญ่', 1.2) * p, pLue = rvw(o, 15, 'ไทลื้อ', 1.2) * p, pKhun = rvw(o, 15, 'ไทเขิน', 1.2) * p, pChiang = rvw(o, 15, 'เชียงตุง', 1.3) * p;
  cam(o, { z0: 1, z1: 1.03, cx: 540, cy: 850, punch: .005, driftX: .8, driftY: .5 }, () => {
    const sky = g.createLinearGradient(0, 0, 0, 1920);
    sky.addColorStop(0, '#DCCDA6'); sky.addColorStop(.34, '#BEB68F'); sky.addColorStop(.62, '#687C6F'); sky.addColorStop(1, '#263B35');
    g.fillStyle = sky; g.fillRect(-90, 0, 1260, 1920);
    softCircle(806, 500, 160, PAL.goldHi, .18 * p);
    g.save(); g.globalAlpha = .5 * p; g.fillStyle = hexA(PAL.goldHi, .72); g.beginPath(); g.arc(806, 500, 42, 0, Math.PI * 2); g.fill(); g.restore();

    const ridge = (base, amp, col, alpha, seed) => {
      const pts = [];
      for (let i = 0; i <= 15; i++) pts.push([-110 + i * 92, base - (.3 + srnd(seed + i) * .7) * amp - Math.sin(i * 1.31 + seed) * amp * .1]);
      g.save(); g.globalAlpha = alpha; g.fillStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
      g.lineTo(1260, 1430); g.lineTo(-110, 1430); g.closePath(); g.fill(); g.restore();
    };
    ridge(610, 145, '#7B8C7E', .32, 41); ridge(705, 190, '#536B60', .48, 53); ridge(830, 140, '#354C45', .72, 67);

    g.save(); g.globalAlpha = .2 * p; g.fillStyle = PAL.paperHi;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(150 + i * 240, 660 + (i % 2) * 34, 175 + i * 18, 25 + i * 3, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.save(); g.strokeStyle = hexA(PAL.ink, .45); g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = 190 + i * 116 + srnd(70 + i) * 28, y = 425 + srnd(90 + i) * 52, r = 6 + srnd(i) * 4;
      g.beginPath(); g.arc(x - r, y, r, Math.PI * 1.08, Math.PI * 1.85); g.stroke();
      g.beginPath(); g.arc(x + r, y, r, Math.PI * 1.15, Math.PI * 1.92); g.stroke();
    }
    g.restore();

    g.save(); g.fillStyle = '#263B35'; g.beginPath(); g.moveTo(-90, 940);
    g.quadraticCurveTo(160, 865, 390, 920); g.quadraticCurveTo(620, 975, 820, 900); g.quadraticCurveTo(990, 850, 1170, 940); g.lineTo(1170, 1920); g.lineTo(-90, 1920); g.closePath(); g.fill(); g.restore();

    const house = (x, y, sc, col, pp, seed, opts = {}) => {
      const q = ease(clamp01(pp)); if (!q) return;
      g.save(); g.translate(x, y + (1 - q) * 18); g.scale(sc, sc); g.globalAlpha = q * (opts.alpha ?? .94);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, 54, 76, 11, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#171B19'; g.lineWidth = 4.5; g.lineCap = 'round';
      [-38, -10, 18, 42].forEach(xx => { g.beginPath(); g.moveTo(xx, 5); g.lineTo(xx + (xx ? Math.sign(xx) * 4 : 0), 54); g.stroke(); });
      g.fillStyle = 'rgba(72,50,32,.94)'; g.beginPath(); g.moveTo(-49, -22); g.lineTo(49, -22); g.lineTo(44, 15); g.lineTo(-44, 15); g.closePath(); g.fill();
      g.fillStyle = hexA(col, opts.dim ? .4 : .66);
      g.beginPath(); g.moveTo(-68, -18); g.lineTo(-36, -48); g.lineTo(0, -64); g.lineTo(38, -48); g.lineTo(68, -18); g.lineTo(50, -13); g.lineTo(0, -44); g.lineTo(-50, -13); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(16,20,18,.86)'; g.lineWidth = 3.5; g.stroke();
      if (opts.lamp) { softCircle(15, -3, 28, PAL.goldHi, .24 * q); g.fillStyle = hexA(PAL.goldHi, .7 * q); g.fillRect(8, -9, 12, 15); }
      if (opts.smoke) { g.strokeStyle = 'rgba(226,221,198,.24)'; g.lineWidth = 2; g.beginPath(); g.moveTo(25, -64); g.quadraticCurveTo(40 + Math.sin(o.t + seed) * 7, -92, 28, -118); g.stroke(); }
      g.restore();
    };
    const tree = (x, y, sc, pp, seed, alpha = .82) => {
      const q = ease(clamp01(pp)); if (!q) return;
      g.save(); g.translate(x, y); g.scale(sc, sc); g.globalAlpha = q * alpha;
      g.strokeStyle = 'rgba(24,24,20,.86)'; g.lineCap = 'round'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-6, -45, 5, -88); g.stroke();
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(1, -45); g.quadraticCurveTo(-28, -68, -45, -94); g.stroke();
      g.beginPath(); g.moveTo(3, -56); g.quadraticCurveTo(30, -76, 48, -102); g.stroke();
      const cols = ['rgba(67,96,85,.84)', 'rgba(82,112,96,.8)', 'rgba(55,82,74,.84)'];
      for (let i = 0; i < 8; i++) {
        const cx = [-45, -20, 7, 36, 52, -5, 23, 43][i], cy = [-94, -120, -133, -118, -88, -98, -105, -106][i];
        g.fillStyle = cols[i % 3]; g.beginPath(); g.ellipse(cx, cy, 28 + srnd(seed + i) * 13, 20 + srnd(seed + i * 2) * 10, (srnd(seed + i * 5) - .5) * .5, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    };

    house(238, 872, .58, PAL.gold, p * .9, 111, { lamp: true, smoke: true, alpha: .78 });
    house(370, 838, .76, PAL.goldHi, p, 112, { lamp: true, smoke: true });
    house(540, 812, 1.02, PAL.goldHi, p, 113, { lamp: true, smoke: true });
    house(706, 844, .72, PAL.tealHi, p * .95, 114, { lamp: true, smoke: true });
    house(838, 888, .52, PAL.teal, p * .88, 115, { lamp: true, alpha: .78 });

    g.save(); g.globalAlpha = .92 * p;
    g.fillStyle = 'rgba(82,78,64,.9)';
    [92, 668].forEach(x0 => {
      g.fillRect(x0, 932, 320, 74);
      g.strokeStyle = 'rgba(25,28,25,.5)'; g.lineWidth = 2;
      for (let x = x0 + 18; x < x0 + 310; x += 42) { g.beginPath(); g.moveTo(x, 936); g.lineTo(x - 8, 1002); g.stroke(); }
      for (let x = x0 + 10; x < x0 + 310; x += 52) g.fillRect(x, 918, 32, 18);
    });
    g.fillStyle = 'rgba(70,64,53,.96)'; g.fillRect(452, 898, 176, 112);
    g.fillStyle = 'rgba(31,35,31,.96)'; g.beginPath(); g.moveTo(486, 1010); g.lineTo(486, 956); g.quadraticCurveTo(540, 910, 594, 956); g.lineTo(594, 1010); g.closePath(); g.fill();
    g.fillStyle = hexA(PAL.gold, .58); g.beginPath(); g.moveTo(438, 902); g.lineTo(540, 842); g.lineTo(642, 902); g.lineTo(612, 895); g.lineTo(540, 858); g.lineTo(468, 895); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(16,20,18,.8)'; g.lineWidth = 4; g.stroke();
    g.restore();

    strokeSmooth([[522, 1390], [500, 1280], [540, 1180], [510, 1080], [540, 990], [540, 918]], 'rgba(207,178,123,.5)', 76, .8);
    strokeSmooth([[522, 1390], [500, 1280], [540, 1180], [510, 1080], [540, 990], [540, 918]], 'rgba(77,55,35,.34)', 8, .48);
    g.save(); g.strokeStyle = 'rgba(232,207,157,.2)'; g.lineWidth = 2;
    for (let i = 0; i < 15; i++) {
      const yy = 1005 + i * 25, xx = 508 + Math.sin(i * .9) * 20;
      g.beginPath(); g.moveTo(xx - 24 - i, yy); g.quadraticCurveTo(xx, yy + 6, xx + 24 + i, yy + 1); g.stroke();
    }
    g.restore();

    const canal = [[852, 928], [820, 1000], [858, 1086], [812, 1170], [846, 1264], [800, 1360]];
    strokeSmooth(canal, 'rgba(15,30,30,.5)', 24, .72);
    strokeSmooth(canal, 'rgba(70,132,132,.52)', 15, .76);
    strokeSmooth(canal, 'rgba(184,219,205,.28)', 3.5, .55);

    const stall = (x, y, sc, col, pp, flip = false) => {
      const q = ease(clamp01(pp)); if (!q) return;
      g.save(); g.translate(x, y); g.scale(flip ? -sc : sc, sc); g.globalAlpha = q * .94;
      g.strokeStyle = '#191d1b'; g.lineWidth = 4; g.lineCap = 'round';
      [-48, 48].forEach(xx => { g.beginPath(); g.moveTo(xx, -18); g.lineTo(xx, 56); g.stroke(); });
      g.fillStyle = 'rgba(78,53,32,.9)'; g.fillRect(-58, 18, 116, 18);
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? hexA(col, .72) : 'rgba(232,207,157,.82)'; g.fillRect(-62 + i * 25, -36, 25, 30); }
      g.strokeStyle = 'rgba(16,20,18,.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-66, -34); g.lineTo(66, -34); g.stroke();
      g.fillStyle = hexA(PAL.goldHi, .65); g.beginPath(); g.ellipse(-24, 13, 15, 8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = hexA(PAL.red, .58); g.beginPath(); g.ellipse(18, 12, 17, 9, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    };
    stall(270, 1112, .82, PAL.gold, p, false);
    stall(742, 1150, .78, PAL.tealHi, p * .95, true);

    tree(94, 1050, 1.12, p, 141, .84);
    tree(948, 1062, .9, p, 142, .78);
    tree(358, 938, .46, p * .9, 143, .56);
    tree(676, 934, .44, p * .9, 144, .54);

    if (p) {
      g.save(); g.globalAlpha = .72 * p; g.strokeStyle = 'rgba(25,28,25,.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(300, 970); g.quadraticCurveTo(520, 930, 770, 968); g.stroke();
      [[350, PAL.gold, pYai], [468, PAL.teal, pLue], [592, PAL.tealHi, pKhun], [700, PAL.red, p * .8]].forEach(([x, col, q], i) => {
        if (!q) return;
        g.fillStyle = hexA(col, .62 * q); g.beginPath(); g.moveTo(x, 954 + (i % 2) * 5); g.lineTo(x + 30, 958 + (i % 2) * 5); g.lineTo(x + 25, 1002 + (i % 2) * 5); g.lineTo(x + 3, 998 + (i % 2) * 5); g.closePath(); g.fill();
      });
      g.restore();
    }

    if (pChiang) {
      const q = ease(pChiang);
      g.save(); g.translate(650, 1034); g.globalAlpha = q;
      g.strokeStyle = '#181c1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 56); g.stroke();
      RRECT(-68, -42, 136, 42, 7, 'rgba(91,63,38,.92)', 0);
      g.strokeStyle = hexA(PAL.paperHi, .26); g.lineWidth = 1.5; g.beginPath(); g.roundRect(-68, -42, 136, 42, 7); g.stroke();
      fitTXT('เชียงตุง', 0, -14, 120, 22, PAL.paperHi, 'center', 850);
      g.restore();
    }

    inkFigure(458, 1198, .5, PAL.goldHi, Math.max(pYai, p * .45), o, 121, { role: 'traveler', walk: true, costume: 'yai' });
    inkFigure(536, 1168, .47, PAL.teal, Math.max(pLue, p * .38), o, 122, { role: 'merchant', walk: true, flip: true, costume: 'lue' });
    inkFigure(612, 1206, .46, PAL.tealHi, Math.max(pKhun, p * .34), o, 123, { role: 'elder', walk: true, costume: 'khun' });
    inkFigure(304, 1178, .42, PAL.gold, p * .85, o, 124, { role: 'merchant', costume: 'yai' });
    inkFigure(762, 1210, .4, PAL.tealHi, p * .8, o, 125, { role: 'traveler', flip: true, costume: 'lue' });

    g.save(); g.strokeStyle = 'rgba(17,24,22,.44)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 38; i++) {
      const x = 28 + srnd(200 + i) * 1024, y = 1280 + srnd(230 + i) * 150, h = 11 + srnd(260 + i) * 26;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (srnd(i) - .5) * 9, y - h * .55, x + (srnd(i * 3) - .5) * 15, y - h); g.stroke();
    }
    g.restore();
  });
  bigTitle([{ t: 'สู่รัฐฉาน', size: 58, color: PAL.goldHi, glow: true }, { t: 'เมืองและผู้คนในหุบเขา', size: 34, gap: 72 }], p, 350);
  finishScene(o, .18, .2);
}

function sc11ThailandMosaic(o) {
  focusCam(o, 100.9, 15.1, 540, 815, 1.45, 1.62, () => {
    atlasBase(o, { dim: .1, grain: .16 });
    const p = rv(o, 16, 1.25);
    clusterLL(100.5, 14, .75, 1.05, PAL.goldHi, p, 1101, 76, 0); clusterLL(103, 16.2, 1, .85, PAL.tealHi, p * .94, 1102, 72, .08);
    clusterLL(99.1, 18.4, .75, .9, PAL.red, p * .9, 1103, 60, -.1); clusterLL(100.1, 8.7, .55, 1.55, PAL.gold, p * .86, 1104, 68, .05);
    tagLL(100.5, 14, 'ไทยกลาง', p, PAL.goldHi, -20, 56, { size: 25 }); tagLL(103, 16.2, 'อีสาน', p, PAL.tealHi, 36, -42, { size: 25 });
    tagLL(99.1, 18.4, 'คำเมือง', p, PAL.red, -32, -42, { size: 25 }); tagLL(100.1, 8.7, 'ไทยถิ่นใต้', p, PAL.gold, 35, 68, { size: 25 });
    threadLL([[99.1, 18.4], [100.2, 16.3], [100.5, 14], [100.1, 8.7]], PAL.gold, p * .65, 2.2, o, 111, { count: 3, speed: .018, dash: [6, 8] });
  }, { punch: .008, driftX: 1.1 });
  bigTitle([{ t: 'ในประเทศไทยเองก็เป็น mosaic', size: 49, maxW: 940 }], rv(o, 16, 1.25), 350);
  notePlate('ภาษาถิ่นซ้อนและไหลเข้ากัน ไม่ใช่ช่องสีที่ตัดขาด', 1170, rv(o, 16, 1.1), PAL.tealHi, { size: 29, maxW: 760 });
  finishScene(o, .32, .3);
}

function sc12Assam(o) {
  focusCam(o, 95.8, 25.7, 540, 790, 1.32, 1.48, () => {
    atlasBase(o, { dim: .13, grain: .17 });
    const p = rv(o, 17, 1.25);
    threadLL([[99.4, 24.8], [97, 25.7], [94, 26.5]], PAL.red, p, 3.1, o, 121, { count: 4, speed: .018, dash: [8, 9] });
    [['ไทคำตี้', 94.6, 27.1, PAL.tealHi], ['ไทพ่าเก', 93.9, 26.6, PAL.gold], ['ไทอ่ายตน', 94.9, 26, PAL.teal], ['ไทคำยัง', 93.5, 26.2, PAL.red], ['ไทอาหม', 94.2, 25.7, PAL.goldHi]].forEach(([n, lo, la, c], i) => {
      const q = clamp01((p - i * .07) * 1.8);
      clusterLL(lo, la, .35, .28, c, q, 1201 + i, 30, .1);
      tagLL(lo, la, n, q, c, (i - 2) * 14, i % 2 ? 48 : -42, { size: 22, leader: false, pad: 10 });
    });
  }, { punch: .008, driftX: 1.2, x0: 55, x1: -25 });
  bigTitle([{ t: 'ไกลถึงอินเดียตะวันออกเฉียงเหนือ', size: 46, maxW: 940 }, { t: 'หมู่เกาะของภาษา ไม่ใช่แผ่นดินต่อเนื่อง', size: 33, gap: 70, color: PAL.goldHi }], rv(o, 17, 1.2), 350);
  finishScene(o, .32, .3);
}

function pulseColumn(x, y, h, col, p, seed, o, label) {
  if (p <= 0) return;
  const pp = clamp01(p);
  g.save(); g.globalAlpha = pp; g.strokeStyle = hexA(col, .52); g.lineWidth = 2.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.stroke();
  for (let i = 0; i < 8; i++) {
    const q = (i + 1) / 8; if (q > pp) continue;
    const yy = y + h * q, amp = 20 + srnd(seed + i) * 44, ph = Math.sin(o.t * 2.2 + seed + i) * .5 + .5;
    g.strokeStyle = hexA(col, .45 + .4 * ph); g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(x - amp * (.35 + ph * .65), yy); g.quadraticCurveTo(x, yy - 10 - ph * 8, x + amp * (.35 + ph * .65), yy); g.stroke();
  }
  pill(label, x, y - 36, pp, col, { size: 23, pad: 12 }); g.restore();
}
function sc14Origin(o) {
  const p19 = rv(o, 18, 1.5), p20 = rv(o, 19, 1.2);
  focusCam(o, 106.9, 24.8, 540, 800, 1.32, 1.48, () => {
    atlasBase(o, { dim: .12, grain: .17 });
    hatchLL(107.1, 24.8, 2.15, 1.85, PAL.goldHi, p20, 141, -.18);
    clusterLL(107.8, 23.4, .65, .55, PAL.tealHi, p20 * .8, 1401, 34, 0); clusterLL(106.5, 26, .55, .5, PAL.red, p20 * .75, 1402, 28, 0);
    [[108.2, 24.7], [106.3, 25], [107.2, 23.2], [105.8, 25.8]].forEach(([lo, la], i) => {
      const q = clamp01((p20 - i * .08) * 2); if (!q) return;
      const x = X(lo), y = Y(la); CIRC(x, y, 6, i % 2 ? PAL.red : PAL.tealHi, 0);
      g.save(); g.globalAlpha = .55 * q; g.strokeStyle = i % 2 ? PAL.red : PAL.tealHi; g.setLineDash([4, 6]);
      g.beginPath(); g.arc(x, y, 18 + 9 * Math.sin(o.t * 1.7 + i), 0, Math.PI * 2); g.stroke(); g.restore();
    });
  }, { punch: .009, driftX: 1.2 });
  pill('แพร่ไปไกลขนาดนี้ได้อย่างไร', 540, 525, p19, PAL.gold, { size: 31, maxW: 560 });
  pill('ยังไม่มีจุดกำเนิดที่ฟันธง', 540, 1110, p20, PAL.red, { size: 31, maxW: 540 });
  bigTitle([{ t: 'ต้นกำเนิดไม่ใช่หมุดเดียว', size: 55, color: PAL.goldHi, glow: true }], rv(o, 19, 1.15), 350);
  notePlate('กว่างซี–กุ้ยโจวคือบริเวณที่หลักฐานชี้ไป ไม่ใช่คำตอบสุดท้าย', 1200, rv(o, 19, 1.1), PAL.goldHi, { size: 27, maxW: 900 });
  finishScene(o, .32, .3);
}

function sedimentTexture(yy, hh, col, p, seed) {
  if (p <= 0) return;
  g.save(); g.beginPath(); g.rect(0, yy, 700, hh); g.clip();
  const wash = g.createLinearGradient(0, yy, 700, yy + hh);
  wash.addColorStop(0, hexA(col, .1 * p)); wash.addColorStop(.55, hexA(col, .025 * p)); wash.addColorStop(1, hexA(PAL.ink, .045 * p));
  g.fillStyle = wash; g.fillRect(0, yy, 700, hh);
  g.lineCap = 'round';
  for (let y = yy + 18; y < yy + hh - 8; y += 25) {
    g.strokeStyle = hexA(PAL.ink, .075 * p); g.lineWidth = 1.15;
    g.beginPath(); g.moveTo(-20, y);
    for (let x = 0; x <= 720; x += 72) g.lineTo(x, y + noise2(x * .025, seed + y * .01) * 7);
    g.stroke();
  }
  const grains = Math.floor(hh / 7);
  for (let i = 0; i < grains; i++) {
    const x = 24 + srnd(seed + i * 2.3) * 650, y = yy + 12 + srnd(seed + i * 4.7) * (hh - 24);
    const len = 4 + srnd(seed + i * 6.1) * 12;
    g.save(); g.translate(x, y); g.rotate((srnd(seed + i * 8.9) - .5) * 1.8);
    g.strokeStyle = hexA(srnd(seed + i) > .72 ? PAL.paperHi : PAL.ink, (.08 + srnd(seed + i * 3) * .1) * p); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); g.restore();
  }
  g.restore();
}

function sc15TimeSediment(o) {
  paperBase(o, { dim: .1 });
  const p21 = rv(o, 20, 1.15), p22 = rv(o, 21, 1.15), p = Math.max(p21, p22);
  cam(o, { z0: 1.0, z1: 1.025, cx: 540, cy: 840, y0: 12, y1: -16, punch: .006, driftX: .6, driftY: .5 }, () => {
    g.save();
    RRECT(64, 452, 952, 820, 30, 'rgba(24,32,31,.34)', 0);
    RRECT(88, 474, 904, 776, 24, 'rgba(238,222,188,.86)', 0);
    g.strokeStyle = 'rgba(72,49,30,.32)'; g.lineWidth = 2; g.beginPath(); g.roundRect(88, 474, 904, 776, 24); g.stroke();
    g.strokeStyle = 'rgba(72,49,30,.07)'; g.lineWidth = 1;
    for (let x = 150; x < 960; x += 90) { g.beginPath(); g.moveTo(x, 500); g.lineTo(x, 1225); g.stroke(); }
    for (let y = 550; y < 1220; y += 82) { g.beginPath(); g.moveTo(112, y); g.lineTo(968, y); g.stroke(); }

    const x0 = 180, x1 = 900, yAxis = 604;
    const cx = c => x0 + (c - 13) * (x1 - x0) / 6;
    fitTXT('พุทธศตวรรษ', 540, 532, 320, 24, 'rgba(58,48,34,.78)', 'center', 800);
    g.strokeStyle = hexA(PAL.ink, .55); g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0 - 22, yAxis); g.lineTo(x1 + 22, yAxis); g.stroke();
    for (let c = 13; c <= 19; c++) {
      const xx = cx(c), major = c === 13 || c === 16 || c === 19;
      g.strokeStyle = hexA(PAL.ink, major ? .72 : .38); g.lineWidth = major ? 3.2 : 2;
      g.beginPath(); g.moveTo(xx, yAxis - (major ? 16 : 10)); g.lineTo(xx, yAxis + (major ? 16 : 10)); g.stroke();
      fitTXT(String(c), xx, yAxis + 40, 50, major ? 23 : 18, major ? PAL.ink : 'rgba(58,48,34,.58)', 'center', major ? 900 : 650);
    }

    if (p21 && p22) {
      const xx = cx(16), q = ease(Math.min(p21, p22));
      g.save(); g.globalAlpha = .55 * q; g.strokeStyle = hexA(PAL.tealHi, .72); g.lineWidth = 2.5; g.setLineDash([8, 9]);
      g.beginPath(); g.moveTo(xx, 635); g.lineTo(xx, 1032); g.stroke(); g.setLineDash([]);
      g.fillStyle = hexA(PAL.goldHi, .75); g.beginPath(); g.moveTo(xx, 812); g.lineTo(xx + 15, 832); g.lineTo(xx, 852); g.lineTo(xx - 15, 832); g.closePath(); g.fill();
      fitTXT('ช่วงทับซ้อน', xx, 1058, 150, 20, 'rgba(58,48,34,.72)', 'center', 800);
      g.restore();
    }

    const tornRibbon = (xa, y, xb, h, col, pp, seed) => {
      const q = ease(clamp01(pp)); if (!q) return 0;
      const len = (xb - xa) * q;
      g.save(); g.globalAlpha = .96;
      g.fillStyle = hexA(col, .48); g.beginPath(); g.moveTo(xa, y + noise2(seed, 1) * 4);
      for (let x = 0; x <= len; x += 55) g.lineTo(xa + x, y + noise2(x * .03, seed) * 7);
      g.lineTo(xa + len, y + h); g.lineTo(xa, y + h); g.closePath(); g.fill();
      g.strokeStyle = hexA(PAL.ink, .38); g.lineWidth = 2; g.stroke();
      g.strokeStyle = hexA(PAL.paperHi, .18); g.lineWidth = 1.4;
      for (let yy = y + 20; yy < y + h - 8; yy += 18) {
        g.beginPath(); g.moveTo(xa + 10, yy); g.lineTo(xa + Math.max(0, len - 12), yy + noise2(yy * .04, seed) * 3); g.stroke();
      }
      CIRC(xa, y + h / 2, 8, col, 0); CIRC(xa + len, y + h / 2, 8, col, 0);
      g.restore();
      return len;
    };

    if (p21) {
      const len = tornRibbon(cx(13), 682, cx(16), 82, PAL.teal, p21, 181);
      const xe = cx(13) + len;
      fitTXT('คำยืมภาษาจีน', (cx(13) + xe) / 2, 724, 330, 32, PAL.ink, 'center', 900);
      if (len > 160) fitTXT('หลักฐานเชิงเสียงและคำศัพท์', (cx(13) + xe) / 2, 755, 320, 18, 'rgba(58,48,34,.72)', 'center', 700);
      pill('พุทธศตวรรษที่ 13–16', 356, 806, p21, PAL.teal, { size: 24, bg: 'rgba(239,221,190,.9)', fg: PAL.ink, maxW: 360 });
    }

    if (p22) {
      const len = tornRibbon(cx(16), 872, cx(19), 82, PAL.gold, p22, 197);
      const xe = cx(16) + len;
      fitTXT('ลายลักษณ์อักษร', (cx(16) + xe) / 2, 914, 330, 32, PAL.ink, 'center', 900);
      if (len > 160) fitTXT('หลักฐานจากจารึกและตำรา', (cx(16) + xe) / 2, 945, 320, 18, 'rgba(58,48,34,.72)', 'center', 700);
      pill('พุทธศตวรรษที่ 16–19', 724, 994, p22, PAL.gold, { size: 24, bg: 'rgba(239,221,190,.9)', fg: PAL.ink, maxW: 360 });
    }

    if (p21) {
      const q = ease(p21);
      g.save(); g.translate(250, 1118); g.globalAlpha = q;
      for (let i = 0; i < 4; i++) {
        g.save(); g.translate((i - 1.5) * 46, (i % 2) * 9); g.rotate((i - 1.5) * .08);
        RRECT(-34, -55, 68, 110, 7, 'rgba(232,207,157,.9)', 0);
        g.strokeStyle = hexA(PAL.umber, .52); g.lineWidth = 1.4; g.beginPath(); g.roundRect(-34, -55, 68, 110, 7); g.stroke();
        g.strokeStyle = hexA(PAL.teal, .58); g.lineWidth = 2; g.lineCap = 'round';
        for (let r = 0; r < 4; r++) {
          const yy = -28 + r * 18; g.beginPath(); g.moveTo(-20, yy);
          for (let k = 0; k < 5; k++) g.quadraticCurveTo(-14 + k * 8, yy - 7 + (k % 2) * 13, -10 + k * 8, yy);
          g.stroke();
        }
        g.restore();
      }
      fitTXT('ร่องรอยคำยืม', 0, 82, 210, 20, 'rgba(58,48,34,.76)', 'center', 800);
      g.restore();
      inkFigure(142, 1205, .44, PAL.tealHi, p21, o, 211, { role: 'merchant', walk: true, costume: 'yai' });
    }

    if (p22) {
      const q = ease(p22);
      g.save(); g.translate(760, 1112); g.globalAlpha = q;
      g.save(); g.translate(18, 4); g.rotate(.055);
      RRECT(-62, -70, 124, 140, 8, 'rgba(232,207,157,.62)', 0);
      g.strokeStyle = hexA(PAL.umber, .4); g.lineWidth = 1.6; g.beginPath(); g.roundRect(-62, -70, 124, 140, 8); g.stroke();
      g.restore();
      g.save(); g.rotate(-.035);
      g.fillStyle = 'rgba(64,66,59,.92)'; g.beginPath(); g.moveTo(-62, 58); g.lineTo(-65, -56); g.lineTo(-38, -72); g.lineTo(52, -66); g.lineTo(64, -42); g.lineTo(58, 58); g.closePath(); g.fill();
      g.strokeStyle = hexA(PAL.ink, .76); g.lineWidth = 3; g.stroke();
      g.strokeStyle = 'rgba(232,207,157,.48)'; g.lineWidth = 2; g.lineCap = 'round';
      for (let c = -1; c <= 1; c++) for (let r = 0; r < 5; r++) {
        const xx = c * 25, yy = -48 + r * 20;
        g.beginPath(); g.moveTo(xx - 7, yy); g.quadraticCurveTo(xx + 3, yy - 8, xx + 8, yy + 2); g.stroke();
      }
      g.fillStyle = 'rgba(232,207,157,.82)'; g.fillRect(-70, 58, 140, 12);
      g.restore();
      g.strokeStyle = hexA(PAL.ink, .65); g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(64, -20); g.lineTo(91, 8); g.stroke();
      g.strokeStyle = hexA(PAL.goldHi, .7); g.lineWidth = 3; g.beginPath(); g.arc(53, -31, 21, 0, Math.PI * 2); g.stroke();
      fitTXT('จารึก/ตำรา', 0, 96, 190, 20, 'rgba(58,48,34,.76)', 'center', 800);
      g.restore();
      inkFigure(880, 1210, .45, PAL.goldHi, p22, o, 212, { role: 'scribe', flip: true, costume: 'khun' });
    }

    fitTXT('หลักฐานสองชุด ให้ช่วงเวลาไม่เหมือนกัน', 540, 1232, 700, 22, 'rgba(58,48,34,.72)', 'center', 800);
    g.restore();
  });
  bigTitle([{ t: 'เวลาไม่ได้วางเป็นชั้นเดียว', size: 50, color: PAL.ink }], p, 350);
  finishScene(o, .15, .18);
}

function routeEndpoint(x, y, col, p, seed = 1) {
  const pp = clamp01(p); if (pp <= 0) return;
  softCircle(x, y, 42, col, .15 * pp);
  g.save(); g.translate(x, y); g.globalAlpha = pp;
  g.beginPath();
  const n = 30;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2;
    const r = 21 + Math.sin(a * 3 + seed) * 1.2 + Math.sin(a * 5 - seed * .7) * .8;
    const xx = Math.cos(a) * r, yy = Math.sin(a) * r * .88;
    i ? g.lineTo(xx, yy) : g.moveTo(xx, yy);
  }
  g.closePath();
  g.fillStyle = hexA(col, .42); g.fill();
  g.strokeStyle = hexA(PAL.ink, .68); g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = hexA(col, .9); g.lineWidth = 1.4; g.stroke();
  g.strokeStyle = hexA(PAL.paperHi, .68); g.lineWidth = 1.8; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-6, 2); g.lineTo(6, 2); g.stroke();
  g.beginPath(); g.moveTo(-3, -3); g.lineTo(-3, 2); g.moveTo(3, -3); g.lineTo(3, 2); g.stroke();
  g.restore();
}
function sc16WavesContact(o) {
  const p23 = rv(o, 22, 1.1), p24 = rv(o, 23, 1.15);
  focusCam(o, 103.2, 20.1, 540, 790, 1.18, 1.3, () => {
    atlasBase(o, { dim: .1, grain: .17, landAlpha: .82 });
    const centerP = clamp01(p23 * 1.45);
    const inlandP = clamp01((p23 - .08) / .82);
    const islandP = clamp01((p23 - .22) / .78);
    const lateP = clamp01((p23 - .38) / .72);
    if (centerP) {
      softCircle(X(107.1), Y(22.9), 118, PAL.tealHi, .1 * centerP);
      clusterLL(107.1, 22.9, 1.02, .74, PAL.tealHi, centerP, 160, 40, -.08);
      tagLL(107.1, 22.9, 'จุดกระจายตัวโดยประมาณ', centerP, PAL.tealHi, -20, -88, { size: 21, maxW: 330 });
      pill('> 4,000 BP', X(107.1) + 142, Y(22.9) - 116, centerP, PAL.tealHi, { size: 21, maxW: 220 });
      tagLL(106.9, 24.9, 'จีน', centerP, PAL.tealHi, 205, 0, { size: 20, leader: false, alpha: .84, maxW: 120 });
    }
    const inlandRoutes = [
      { pts: [[106.6, 23.3], [105.5, 23.65], [104.4, 23.75], [103.3, 23.55], [102.2, 23.25], [101.1, 22.95], [100.1, 22.8], [98.8, 22.3], [97.7, 21.8]], c: PAL.goldHi, s: 171, d: 0, w: 4.4 },
      { pts: [[106.8, 22.5], [105.5, 21.9], [104.3, 20.8], [102.8, 19], [101.8, 17]], c: PAL.tealHi, s: 172, d: .08, w: 4.2 },
      { pts: [[108, 22.8], [107.5, 21.8], [106.6, 20.5], [105.4, 18.7], [103.9, 16.7]], c: PAL.red, s: 173, d: .15, w: 4 },
    ];
    inlandRoutes.forEach((r, i) => {
      const q = clamp01((inlandP - r.d) / (1 - r.d));
      threadLL(r.pts, r.c, q, r.w, o, r.s, { count: 4, speed: .018 + i * .002, outline: true });
      if (q > .68) {
        const end = r.pts[r.pts.length - 1];
        const ex = X(end[0]), ey = Y(end[1]);
        routeEndpoint(ex, ey, r.c, clamp01((q - .68) / .32), r.s);
      }
    });
    const islandRoutes = [
      { pts: [[107.8, 22.2], [108.6, 21.3], [109.1, 20.1], [109.6, 19.1]], c: PAL.tealHi, s: 175, d: 0 },
    ];
    islandRoutes.forEach((r, i) => {
      const q = clamp01((islandP - r.d) / (1 - r.d));
      threadLL(r.pts, r.c, q, 3.5 - i * .25, o, r.s, { count: 3, speed: .017, dash: [8, 7], outline: true });
    });
    if (islandP) {
      clusterLL(109.7, 19, .58, .64, PAL.tealHi, islandP, 181, 36, .05);
      tagLL(109.7, 19, 'เส้นทางสู่เกาะ/ชายฝั่ง', islandP, PAL.tealHi, 42, 76, { size: 20, maxW: 300 });
    }
    const lateRoutes = [];

    lateRoutes.forEach((r, i) => {
      const q = clamp01((lateP - r.d) / (1 - r.d));
      threadLL(r.pts, r.c, q * .56, 2.45, o, r.s, { count: 2, speed: .013, glow: false, outline: true, dash: [7, 8] });
    });

    const contactP = Math.max(p24, p23 * .28);
    hatchLL(100.6, 15.4, 1.15, 1.35, PAL.umber, contactP, 161, .08);
    hatchLL(103.9, 14, 1, 1.1, PAL.umber, contactP, 162, -.12);
    hatchLL(103.4, 19.5, .9, .8, PAL.umber, contactP * .9, 163, -.18);
    hatchLL(101.7, 18.2, .75, .7, PAL.umber, contactP * .85, 164, .12);
    const people = [
      ['ครอบครัว', X(105) - 28, Y(22.1) + 44, .62, PAL.tealHi, 'traveler', 'yuan', 0, true],
      ['พ่อค้า', X(102.2) + 24, Y(18) + 46, .58, PAL.goldHi, 'merchant', 'lue', .08, false],
      ['นักรบ', X(99.3) + 22, Y(22) + 46, .62, PAL.red, 'warrior', 'siam', .16, false],
      ['ผู้ลี้ภัย', X(103.9) - 22, Y(15.8) + 48, .58, PAL.teal, 'refugee', 'dam', .24, true],
    ];
    people.forEach(([txt, x, y, sc, col, role, costume, delay, flip], i) => {
      const q = clamp01((p23 - delay) / (1 - delay));
      inkFigure(x, y, sc, col, q, o, 176 + i, { role, walk: true, flip, child: i === 0, costume });
    });
  }, { punch: .008, driftX: 1.5 });
  if (p23) {
    const lp = ease(clamp01((p23 - .28) / .72));
    if (lp) {
      g.save(); g.globalAlpha = .92 * lp; g.translate(0, (1 - lp) * 18);
      RRECT(72, 1072, 936, 126, 22, 'rgba(8,13,12,.76)', 0);
      g.strokeStyle = 'rgba(233,221,195,.2)'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(72, 1072, 936, 126, 22); g.stroke();
      fitTXT('หลัง 2,000 ปี · กระจายเข้าสู่ mainland Southeast Asia', 540, 1104, 850, 21, PAL.goldHi, 'center', 750);
      const legend = [['ครอบครัว', PAL.tealHi, 180], ['พ่อค้า', PAL.goldHi, 405], ['นักรบ', PAL.red, 615], ['ผู้ลี้ภัย', PAL.teal, 835]];
      legend.forEach(([txt, col, x]) => {
        g.fillStyle = hexA(col, .86); g.beginPath(); g.ellipse(x - 58, 1150, 8, 8, 0, 0, Math.PI * 2); g.fill();
        fitTXT(txt, x, 1157, 160, 22, PAL.ivory, 'center', 800);
      });
      g.restore();
    }
  }
  bigTitle([{ t: 'ไม่ใช่ขบวนเดียว', size: 60, color: PAL.goldHi, glow: true }, { t: 'หลายเส้นทาง หลายช่วงเวลา และไม่ใช่พื้นที่ว่าง', size: 34, gap: 76, maxW: 940 }], Math.max(p23, rv(o, 23, 1.1)), 350);
  finishScene(o, .3, .28);
}

function sc18Finale(o) {
  focusCam(o, 101.1, 20, 540, 800, .78, .91, () => {
    atlasBase(o, { dim: .08, grain: .18 });
    const p27 = rv(o, 24, 1.15), p28 = rv(o, 25, 1.15);
    [
      ['จ้วง', 107.8, 23.5, PAL.tealHi], ['ปู้อี', 106.7, 26, PAL.teal], ['ไต', 101.8, 23.8, PAL.teal], ['ตั่ย · นุง', 105.5, 21.7, PAL.red],
      ['ไทดำ · ไทขาว · ไทแดง', 103.9, 20.5, PAL.goldHi], ['ลาว · ผู้ไท', 102.8, 18.3, PAL.tealHi], ['ไทใหญ่ · ไทเขิน', 98.4, 21.7, PAL.gold],
      ['ไทย · อีสาน · คำเมือง', 100.8, 15.2, PAL.goldHi], ['ไทอาหม · ไทคำตี้', 94.1, 26.4, PAL.red],
    ].forEach(([n, lo, la, c], i) => {
      const q = clamp01((p27 - i * .035) * 1.8);
      clusterLL(lo, la, .55, .48, c, q, 2101 + i, 32, .08);
      if (![1, 4, 6].includes(i)) tagLL(lo, la, n, q, c, (i % 3 - 1) * 18, i % 2 ? 42 : -38, { size: 20, leader: false, pad: 9, alpha: .78 });
    });
    threadLL([[107.8, 23.5], [105.5, 21.7], [102.8, 18.3], [100.8, 15.2]], PAL.tealHi, p28, 3.3, o, 211, { count: 5, speed: .018 });
    threadLL([[107.8, 23.5], [103.7, 22], [98.4, 21.7], [94.1, 26.4]], PAL.goldHi, p28 * .92, 3, o, 212, { count: 5, speed: .016 });
    threadLL([[105.5, 21.7], [103.9, 20.5], [100.8, 15.2]], PAL.red, p28 * .9, 2.8, o, 213, { count: 4, speed: .017 });
    inkFigure(X(103.7), Y(18.7) + 34, .46, PAL.tealHi, p28, o, 214, { role: 'traveler', walk: true, child: true, costume: 'yuan' });
    inkFigure(X(101.8), Y(17.1) + 38, .42, PAL.goldHi, p28 * .92, o, 215, { role: 'merchant', walk: true, flip: true, costume: 'lue' });
    inkFigure(X(98.6), Y(21.5) + 34, .4, PAL.red, p28 * .88, o, 216, { role: 'elder', walk: true, costume: 'yai' });
  }, { punch: .007, driftX: 1.4, x0: 18, x1: -16, y0: 8, y1: -10 });
  const p28 = rv(o, 25, 1.1);
  bigTitle([{ t: 'การเดินทางและการผสมผสาน', size: 56, color: PAL.goldHi, glow: true }, { t: 'ยาวนานกว่าพันปี', size: 76, gap: 92, glow: true }], p28, 365);
  notePlate('แผนที่ภาษายังมีชีวิต และยังขยับอยู่เสมอ', 1205, clamp01((p28 - .35) / .65), PAL.tealHi, { size: 30, maxW: 700 });
  finishScene(o, .34, .34);
  const endFade = clamp01((o.p - .965) / .035);
  if (endFade) { g.fillStyle = `rgba(0,0,0,${endFade * .65})`; g.fillRect(0, 0, W, H); }
}

defineScenes([
  [2, sc01ArchiveMyth], [3, sc02Scope], [5, sc03Counting], [6, sc04MeaningTai], [8, sc05RiverTree], [10, sc06ManyNames],
  [11, sc07SouthChina], [13, sc08NorthVietnam], [15, sc09LaosMekong], [16, sc10Shan], [17, sc11ThailandMosaic], [18, sc12Assam],
  [20, sc14Origin], [22, sc15TimeSediment], [24, sc16WavesContact], [Infinity, sc18Finale],
]);
setFootnote('');
registerOverlay(30, () => {
  g.save(); g.globalAlpha = .92;
  RRECT(72, 24, 936, 50, 25, 'rgba(10,14,13,.62)', 0);
  g.strokeStyle = 'rgba(233,221,195,.22)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(72, 24, 936, 50, 25); g.stroke();
  TXT(FOOTNOTE_LABEL, W / 2, 57, 21, 'rgba(245,238,220,.88)', 'center', 600);
  g.restore();
});
