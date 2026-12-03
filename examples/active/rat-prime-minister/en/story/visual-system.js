/**
 * @file story/visual-system.js — original "stitched paper state broadcast" visual system
 * for the fictional rat-prime-minister production. Shared verbatim by the Thai and English overlays.
 * Pure-function-of-t only: every pose, scrap, jitter, and crowd beat derives from t plus srnd keys.
 *
 * v2 layout law: all text containers are measure-first — the text is measured before the
 * chip/poster/doc is sized, so no copy in either language can overflow its frame. Multiline
 * copy uses \n and Thai-aware line spacing. Scene compositions respect vertical 9:16 zones
 * and keep every prop inside safe margins.
 */
(() => {

const P = {
  bg: '#e4d3ae', bgHi: '#f0e2c4', floor: '#c9ad78', floorDark: '#a9824f',
  ink: '#24303a', inkSoft: '#5d5347', paper: '#f2e5c8', paper2: '#d7bf91',
  cheese: '#e8b84c', cheeseHi: '#f5d477', cheeseDark: '#a96728', red: '#b63a32',
  redDark: '#772821', teal: '#4f7c76', navy: '#263646', fur: '#80766a', furHi: '#b7a897',
  furDark: '#50483f', glass: 'rgba(167,207,210,.25)', white: '#f6f0df', black: '#151414',
};

/* Keep story copy on shared runtime layout helpers; localize only the label styling. */
function chip(txt, x, y, opts = {}) {
  return paperCard(txt, x, y, {
    size: opts.size === undefined ? 27 : opts.size,
    minSize: opts.min === undefined ? 18 : opts.min,
    maxW: opts.maxW === undefined ? 620 : opts.maxW,
    padX: opts.padX === undefined ? 30 : opts.padX,
    padY: opts.padY === undefined ? 15 : opts.padY,
    weight: opts.weight === undefined ? 800 : opts.weight,
    lineH: opts.lineH === undefined ? 1.34 : opts.lineH,
    rot: opts.rot || 0,
    fill: opts.fill || P.paper,
    color: opts.color || P.ink,
    outlineWidth: 6,
    stitch: opts.stitch !== false,
    stitchColor: opts.stitchColor || 'rgba(246,240,223,.66)',
    stitchWidth: opts.stitchWidth || 2.2,
    dash: opts.dash || 9,
    gap: opts.gap || 7,
  });
}

function vignette(a = .2, cx = W / 2, cy = H * .46) {
  const grad = g.createRadialGradient(cx, cy, H * .3, cx, cy, H * .78);
  grad.addColorStop(0, 'rgba(18,12,8,0)');
  grad.addColorStop(1, `rgba(18,12,8,${a})`);
  g.save();
  g.fillStyle = grad;
  g.fillRect(-40, -40, W + 80, H + 80);
  g.restore();
}

function lightShaft(x, w, alpha = .1, color = '255,238,196') {
  g.save();
  const grad = g.createLinearGradient(0, 0, 0, 1350);
  grad.addColorStop(0, `rgba(${color},${alpha})`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(x - w * .28, -40);
  g.lineTo(x + w * .28, -40);
  g.lineTo(x + w * .62, 1350);
  g.lineTo(x - w * .62, 1350);
  g.closePath();
  g.fill();
  g.restore();
}

function texOverlayPath(pts, kind = 'paper') {
  const tex = paperTex(kind);
  if (!tex) return;
  PATH(pts);
  g.fillStyle = tex;
  g.fill();
}

function paperPoly(pts, fill, opts = {}) {
  SHAPE(pts, fill);
  texOverlayPath(pts, opts.tex || 'paper');
  if (opts.stitch !== false) {
    stitchPath(pts, {
      inset: opts.inset === undefined ? 9 : opts.inset,
      color: opts.stitchColor || 'rgba(246,240,223,.72)',
      w: opts.stitchWidth || 2.2,
      dash: opts.dash || 9,
      gap: opts.gap || 7,
      alpha: opts.stitchAlpha === undefined ? .85 : opts.stitchAlpha,
    });
  }
}

function ellipse(x, y, rx, ry, fill, lw = 0, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (lw) { g.lineWidth = lw; g.strokeStyle = OL; g.stroke(); }
}

function rotated(x, y, rot, fn) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  fn();
  g.restore();
}

function roughRect(x, y, w, h, r, fill, opts = {}) {
  RRECT(x, y, w, h, r, fill, opts.lw === undefined ? OW : opts.lw);
  if (opts.stitch !== false) {
    g.save();
    g.setLineDash([opts.dash || 9, opts.gap || 7]);
    g.lineWidth = opts.stitchWidth || 2.2;
    g.strokeStyle = opts.stitchColor || 'rgba(246,240,223,.66)';
    g.beginPath();
    g.roundRect(x + 8, y + 8, Math.max(4, w - 16), Math.max(4, h - 16), Math.max(2, r - 5));
    g.stroke();
    g.restore();
  }
}

function tape(x, y, w, rot = 0, alpha = .72) {
  rotated(x, y, rot, () => {
    g.save();
    g.globalAlpha = alpha;
    roughRect(-w / 2, -13, w, 26, 4, '#d8c995', { lw: 0, stitch: false });
    g.restore();
  });
}

function shadow(x, y, rx, ry, a = .18) {
  g.save();
  g.globalAlpha = a;
  ellipse(x, y, rx, ry, '#2b2118', 0);
  g.restore();
}

function stitchedThread(y, phase = 0, fray = 0) {
  g.save();
  const pts = [];
  for (let x = -30; x <= W + 30; x += 54) {
    const yy = y + Math.sin(x * .018 + phase) * 12;
    pts.push([x, yy]);
  }
  stitchPath(pts, { close: false, inset: 0, dash: 16, gap: 11, w: 6, color: P.red, alpha: .72 });
  if (fray > 0) {
    g.globalAlpha = .75 * fray;
    for (let i = 0; i < 5; i++) {
      const x0 = 850 + i * 34;
      g.beginPath();
      g.moveTo(x0, y + Math.sin(x0 * .018 + phase) * 12);
      g.quadraticCurveTo(x0 + 30, y - 30 + i * 12, x0 + 78, y - 8 + i * 8);
      g.lineWidth = 3.5;
      g.stroke();
    }
  }
  g.restore();
}

function paintBase(key, floorY = 1290, mood = 'warm') {
  return bakeLayer(key, () => {
    g.fillStyle = mood === 'dark' ? '#32414a' : P.bg;
    g.fillRect(-180, -180, W + 360, H + 360);
    const tex = paperTex('paper');
    if (tex) {
      g.save();
      g.globalAlpha = mood === 'dark' ? .13 : .2;
      g.fillStyle = tex;
      g.fillRect(-180, -180, W + 360, H + 360);
      g.restore();
    }
    g.save();
    g.globalAlpha = mood === 'dark' ? .18 : .28;
    for (let y = 330; y < floorY - 80; y += 92) {
      LINE([[-80, y + Math.sin(y) * 4], [W + 80, y + Math.cos(y) * 5]], 2.2);
    }
    g.restore();
    const floorPts = [[-180, floorY], [W + 180, floorY - 34], [W + 180, H + 180], [-180, H + 180]];
    paperPoly(floorPts, mood === 'dark' ? '#6e5a42' : P.floor, { stitchColor: 'rgba(80,55,32,.32)', inset: 22, stitchAlpha: .45 });
    g.save();
    g.globalAlpha = .12;
    for (let x = -80; x < W + 100; x += 112) LINE([[x, floorY + 22], [x + 70, H + 40]], 2);
    g.restore();
  }, { m: 170, q: .72 });
}

function drawBase(key, floorY, mood) {
  drawBaked(paintBase(key, floorY, mood));
}

function cheeseWedge(x, y, w, h, rot = 0, opts = {}) {
  rotated(x, y, rot, () => {
    const pts = [[0, 0], [w, -h], [w, h * .42], [0, h * .5]];
    paperPoly(pts, opts.fill || P.cheese, { stitchColor: 'rgba(105,65,24,.55)', inset: 8 });
    const holes = opts.holes === undefined ? 4 : opts.holes;
    for (let i = 0; i < holes; i++) {
      const hx = w * (.32 + srnd(`cheese.hole.${w}.${i}.x`) * .5);
      const hy = -h * .38 + srnd(`cheese.hole.${w}.${i}.y`) * h * .55;
      const hr = Math.min(w, h) * (.08 + srnd(`cheese.hole.${w}.${i}.r`) * .07);
      ellipse(hx, hy, hr, hr * .78, P.cheeseDark, 4);
    }
  });
}

function docSheet(x, y, w, h, rot = 0, opts = {}) {
  rotated(x, y, rot, () => {
    roughRect(-w / 2, -h / 2, w, h, 7, opts.fill || P.white, { lw: 6, stitch: false });
    if (opts.title) blockTXT(opts.title, 0, -h / 2 + 34, w - 30, 27, opts.titleColor || P.ink, 'center', 800, { lineH: 1.2 });
    const rows = opts.rows === undefined ? 5 : opts.rows;
    g.save();
    g.strokeStyle = opts.lineColor || 'rgba(36,48,58,.42)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (let i = 0; i < rows; i++) {
      const yy = -h / 2 + 68 + i * 34;
      if (yy > h / 2 - 24) break;
      g.beginPath();
      g.moveTo(-w / 2 + 26, yy);
      g.lineTo(w / 2 - 30 - (i % 3) * 28, yy + Math.sin(i) * 2);
      g.stroke();
    }
    g.restore();
    if (opts.bites) {
      g.save();
      g.fillStyle = P.floor;
      for (const [bx, by, br] of opts.bites) ellipse(bx, by, br, br * .82, P.floor, 0);
      g.restore();
    }
  });
}

function crumb(x, y, s, seed = 0, rot = 0) {
  const pts = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const r = s * (.62 + srnd(`crumb.${seed}.${i}`) * .42);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  rotated(x, y, rot, () => paperPoly(pts, '#c69042', { inset: 3, stitchWidth: 1.2, dash: 5, gap: 4 }));
}

function paperPerson(x, y, s, opts = {}) {
  const seed = opts.seed || 0;
  const lean = opts.lean || 0;
  rotated(x, y, lean, () => {
    g.save();
    g.scale(s, s);
    shadow(0, 4, 42, 10, .12);
    const body = [[-35, -5], [-29, -76], [-14, -112], [18, -110], [34, -72], [38, -4]];
    paperPoly(body, opts.color || '#8f846f', { inset: 6, stitchWidth: 1.8, stitchAlpha: .5 });
    ellipse(0, -128, 28, 31, opts.head || '#bca98b', 6);
    g.save();
    g.globalAlpha = .5;
    LINE([[-10, -139], [10, -139]], 4);
    g.restore();
    if (opts.armUp) {
      LIMB(22, -82, 58, -128, 13, opts.color || '#8f846f');
      ellipse(60, -132, 9, 9, '#bca98b', 4);
    }
    if (opts.seed !== undefined) {
      g.save();
      g.globalAlpha = .28;
      LINE([[-18, -76], [18, -74]], 3);
      g.restore();
    }
    g.restore();
  });
}

function limbIK(sx, sy, tx, ty, bend, color) {
  const l1 = 43, l2 = 39;
  const r = ikSolve(sx, sy, tx, ty, l1, l2, bend);
  const ex = sx + Math.sin(r.a1) * l1;
  const ey = sy + Math.cos(r.a1) * l1;
  const dir = r.a1 + bend * (Math.PI - r.a2);
  const hx = ex + Math.sin(dir) * l2;
  const hy = ey + Math.cos(dir) * l2;
  LIMB(sx, sy, ex, ey, 15, P.navy);
  LIMB(ex, ey, hx, hy, 13, P.navy);
  ellipse(hx, hy, 10, 9, P.furHi, 4);
}

/* The paper-puppet prime minister. opts.face: neutral | smug | shock | nervous | grin —
 * expressions are built from paper-simple shapes: lids, brow angles, pupil size, sweat. */
function ratPM(x, y, s, o, opts = {}) {
  const t = o === undefined ? 0 : o.t;
  const tq = stepT(t || 0, .1);
  const mouth = opts.mouth || 0;
  const pose = opts.pose || 'idle';
  const face = opts.face || 'neutral';
  const seed = opts.seed || 0;
  const bob = pose === 'run' ? Math.abs(Math.sin(tq * 8)) * -11 : Math.sin(tq * 2.4 + seed) * 3;
  const lean = (opts.rot || 0) + Math.sin(tq * 1.7 + seed) * .018 + (pose === 'guilty' ? -.04 : 0);
  const blink = face !== 'shock' && ((tq + seed * .37) % 3.9) < .12;
  g.save();
  g.translate(x, y + bob);
  g.rotate(lean);
  g.scale(s * breath(t || 0, { rate: 1.35, amt: .008, phase: seed }), s);
  shadow(0, 4, 72, 15, .2);

  g.save();
  g.lineCap = 'round';
  g.lineWidth = 17;
  g.strokeStyle = OL;
  g.beginPath();
  g.moveTo(-44, -48);
  g.bezierCurveTo(-112, -24, -128, 32, -74, 45 + Math.sin(tq * 2.2) * 7);
  g.stroke();
  g.lineWidth = 10;
  g.strokeStyle = P.fur;
  g.stroke();
  g.restore();

  const body = [[-52, -148], [-34, -166], [34, -166], [56, -145], [65, -70], [43, -8], [-43, -6], [-66, -70]];
  paperPoly(body, P.navy, { inset: 8, stitchColor: 'rgba(238,228,204,.55)' });
  const shirt = [[-21, -154], [22, -154], [10, -75], [-8, -75]];
  paperPoly(shirt, P.white, { inset: 5, stitch: false });
  g.save();
  g.rotate(-.08);
  g.fillStyle = P.red;
  g.fillRect(-42, -142, 20, 126);
  g.lineWidth = 4;
  g.strokeStyle = OL;
  g.strokeRect(-42, -142, 20, 126);
  g.restore();

  const earL = [-48, -274], earR = [48, -274];
  const earDroop = face === 'nervous' || pose === 'guilty' ? 8 : 0;
  ellipse(earL[0], earL[1] + earDroop, 32, 39, P.fur, 7, -.25 - earDroop * .012);
  ellipse(earR[0], earR[1] + earDroop, 32, 39, P.fur, 7, .25 + earDroop * .012);
  ellipse(earL[0] + 2, earL[1] + 2 + earDroop, 18, 24, '#c59d91', 0, -.25);
  ellipse(earR[0] - 2, earR[1] + 2 + earDroop, 18, 24, '#c59d91', 0, .25);

  const head = [[-59, -239], [-42, -272], [0, -286], [43, -272], [61, -238], [53, -199], [24, -169], [-22, -169], [-53, -199]];
  paperPoly(head, P.furHi, { inset: 8, stitchColor: 'rgba(82,68,56,.5)' });
  ellipse(0, -190, 34, 25, '#c9b8a5', 5);
  ellipse(0, -194, 10, 7, '#3b2525', 0);

  const eyeRx = face === 'shock' ? 18 : 15, eyeRy = face === 'shock' ? 20 : 17;
  const pupilR = face === 'shock' ? 4.5 : face === 'nervous' ? 5 : 6;
  const dart = face === 'nervous' ? Math.sin(tq * 5.2 + seed) * 2.6 : 0;
  for (const side of [-1, 1]) {
    const ex = side * 28, ey = -228;
    if (blink) LINE([[ex - 14, ey], [ex + 14, ey]], 5);
    else if (face === 'grin') {
      g.save();
      g.lineWidth = 5;
      g.strokeStyle = OL;
      g.beginPath();
      g.arc(ex, ey + 4, 13, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
      g.restore();
    } else {
      ellipse(ex, ey, eyeRx, eyeRy, '#fff8ea', 5);
      if (face === 'smug') {
        ellipse(ex + side * 2 + dart, ey + 5, pupilR, pupilR + 1, P.black, 0);
        g.save();
        g.fillStyle = P.furHi;
        g.beginPath();
        g.ellipse(ex, ey - eyeRy - 3, eyeRx + 4, eyeRy, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        LINE([[ex - eyeRx, ey - 3], [ex + eyeRx, ey - 5]], 4);
      } else {
        ellipse(ex + side * 2 + dart, ey + 2, pupilR, pupilR + 1, P.black, 0);
        ellipse(ex - 2 + dart, ey - 3, 2, 2, '#fff', 0);
      }
    }
    LINE([[side * 7, -190], [side * 62, -202 + Math.sin(tq * 4 + side) * 2]], 3);
    LINE([[side * 7, -187], [side * 64, -184]], 3);
    LINE([[side * 7, -184], [side * 58, -168]], 3);
  }

  if (face === 'shock') {
    LINE([[-38, -256], [-10, -250]], 5);
    LINE([[38, -256], [10, -250]], 5);
  } else if (face === 'nervous') {
    LINE([[-36, -252], [-12, -244]], 5);
    LINE([[36, -252], [12, -244]], 5);
  } else if (face === 'smug') {
    LINE([[-37, -246], [-12, -242]], 5);
    LINE([[36, -250], [13, -244]], 5);
  } else {
    LINE([[-35, -248], [-12, -244]], 5);
    LINE([[35, -248], [13, -244]], 5);
  }

  if (face === 'nervous') {
    const sy = -262 + (tq * 30 % 26);
    g.save();
    g.globalAlpha = .85 - (tq * 30 % 26) / 40;
    ellipse(52, sy, 6, 8, '#8fc3c9', 3);
    g.restore();
  }

  const mh = 4 + mouth * 20;
  if (mouth > .03) {
    ellipse(0, -169, 16, mh, '#4b1e20', 4);
    g.fillStyle = '#fff8ea';
    g.fillRect(-7, -173, 6, 8);
    g.fillRect(2, -173, 6, 8);
  } else if (face === 'shock') {
    ellipse(0, -168, 10, 12, '#4b1e20', 4);
  } else if (face === 'smug') {
    g.save();
    g.lineWidth = 4.5;
    g.strokeStyle = OL;
    g.beginPath();
    g.moveTo(-12, -172);
    g.quadraticCurveTo(4, -163, 16, -173);
    g.stroke();
    g.restore();
  } else if (face === 'nervous') {
    g.save();
    g.lineWidth = 4;
    g.strokeStyle = OL;
    g.beginPath();
    g.moveTo(-12, -169);
    g.quadraticCurveTo(-6, -173, 0, -169);
    g.quadraticCurveTo(6, -165, 12, -169);
    g.stroke();
    g.restore();
  } else if (face === 'grin') {
    g.save();
    g.lineWidth = 4.5;
    g.strokeStyle = OL;
    g.beginPath();
    g.arc(0, -176, 14, Math.PI * .15, Math.PI * .85);
    g.stroke();
    g.restore();
  } else {
    LINE([[-11, -169], [10, -169]], 4);
  }

  if (pose === 'podium') {
    limbIK(-43, -128, -52, -73, -1, P.navy);
    limbIK(43, -128, 52, -73, 1, P.navy);
  } else if (pose === 'point') {
    LIMB(-43, -124, -67, -58, 15, P.navy);
    ellipse(-68, -55, 10, 9, P.furHi, 4);
    LIMB(43, -126, 94, -174 + Math.sin(tq * 3) * 4, 15, P.navy);
    ellipse(98, -177 + Math.sin(tq * 3) * 4, 10, 9, P.furHi, 4);
  } else if (pose === 'guilty') {
    LIMB(-43, -124, -19, -82, 15, P.navy);
    LIMB(43, -124, 19, -82, 15, P.navy);
    ellipse(-18, -80, 10, 9, P.furHi, 4);
    ellipse(18, -80, 10, 9, P.furHi, 4);
  } else if (pose === 'run') {
    const k = Math.sin(tq * 8) > 0 ? 1 : -1;
    LIMB(-43, -124, -74, -80 + k * 15, 15, P.navy);
    LIMB(43, -124, 74, -80 - k * 15, 15, P.navy);
    ellipse(-76, -78 + k * 15, 10, 9, P.furHi, 4);
    ellipse(76, -78 - k * 15, 10, 9, P.furHi, 4);
  } else if (pose === 'wave') {
    LIMB(-43, -124, -67, -58, 15, P.navy);
    ellipse(-68, -55, 10, 9, P.furHi, 4);
    LIMB(43, -126, 69, -190, 15, P.navy);
    LIMB(69, -190, 88 + Math.sin(tq * 5) * 8, -224, 12, P.navy);
    ellipse(88 + Math.sin(tq * 5) * 8, -227, 10, 9, P.furHi, 4);
  } else if (pose === 'shrug') {
    LIMB(-43, -124, -86, -116, 15, P.navy);
    LIMB(43, -124, 86, -116, 15, P.navy);
    ellipse(-89, -118, 10, 9, P.furHi, 4);
    ellipse(89, -118, 10, 9, P.furHi, 4);
  } else {
    LIMB(-43, -124, -63, -58, 15, P.navy);
    LIMB(43, -124, 63, -58, 15, P.navy);
    ellipse(-64, -55, 10, 9, P.furHi, 4);
    ellipse(64, -55, 10, 9, P.furHi, 4);
  }

  ellipse(-28, -3, 25, 10, P.furDark, 5);
  ellipse(30, -3, 25, 10, P.furDark, 5);
  g.restore();
}

function approvedStamp(o, line, x, y, rot = -.12, offset = .25) {
  const t0 = L[line] ? L[line].t0 + offset : o.t;
  const st = stampIn(o.t, t0, { dur: .24, from: 2.1, rot: -.12 });
  if (st.alpha <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(rot + st.rot);
  g.scale(st.k, st.k);
  g.globalAlpha = st.alpha;
  g.lineWidth = 8;
  g.strokeStyle = P.red;
  g.fillStyle = 'rgba(182,58,50,.08)';
  g.beginPath();
  g.roundRect(-150, -50, 300, 100, 10);
  g.fill();
  g.stroke();
  fitTXT(COPY.approved, 0, 12, 250, 44, P.red, 'center', 900);
  g.restore();
}

function ballotBox(x, y, s = 1, opts = {}) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  shadow(0, 12, 150, 22, .2);
  const box = [[-135, -160], [130, -172], [150, 0], [-150, 8]];
  paperPoly(box, opts.fill || '#8b6b48', { inset: 12, stitchColor: 'rgba(238,220,180,.55)' });
  roughRect(-92, -206, 184, 48, 8, '#6c4e34', { lw: 7, stitch: false });
  RRECT(-54, -198, 108, 12, 5, '#2c2118', 4);
  chip(opts.label || COPY.ballot, 0, -70, { size: 27, fill: '#e8d9b6', maxW: 240 });
  g.restore();
}

function whiskerRuler(x, y, w, prog, label) {
  if (prog <= 0) return;
  g.save();
  g.globalAlpha = prog;
  const ww = w * ease(prog);
  roughRect(x - ww / 2, y - 18, ww, 36, 4, '#e8d284', { lw: 5, stitch: false });
  g.strokeStyle = P.ink;
  g.lineWidth = 3;
  for (let px = x - ww / 2 + 16; px < x + ww / 2 - 8; px += 28) {
    g.beginPath(); g.moveTo(px, y - 16); g.lineTo(px, y - 3); g.stroke();
  }
  chip(label, x, y - 66, { size: 24, maxW: 360 });
  g.restore();
}

function speechGlass(x, y, w, h, prog, label) {
  if (prog <= 0) return;
  g.save();
  g.globalAlpha = .25 + prog * .65;
  roughRect(x - w / 2, y - h / 2, w, h, 12, 'rgba(167,207,210,.16)', { lw: 6, stitch: false });
  g.strokeStyle = 'rgba(230,250,250,.58)';
  g.lineWidth = 5;
  // Keep glass glare in the top band so it never crosses an office notice.
  LINE([[x - w * .34, y - h * .38], [x - w * .04, y - h * .12]], 5);
  LINE([[x + w * .08, y - h * .4], [x + w * .34, y - h * .18]], 4);
  g.restore();
  if (label) chip(label, x, y + h / 2 + 44, { size: 24, maxW: w + 90 });
}

function scatterScraps(o, seed, n, y0 = 460, y1 = 1340, prog = 1) {
  if (prog <= 0) return;
  for (let i = 0; i < n; i++) {
    const x = 90 + srnd(`scrap.${seed}.${i}.x`) * 900;
    const y = y0 + srnd(`scrap.${seed}.${i}.y`) * (y1 - y0);
    const drift = noise2(o.t * .22 + i, seed) * 20;
    const rot = (srnd(`scrap.${seed}.${i}.r`) - .5) * 1.2 + noise2(o.t * .35, i + seed) * .08;
    const a = (.16 + srnd(`scrap.${seed}.${i}.a`) * .25) * prog;
    g.save();
    g.globalAlpha = a;
    rotated(x + drift, y + noise2(o.t * .18, seed + i) * 12, rot, () => {
      roughRect(-18, -11, 36, 22, 3, i % 3 ? P.paper : '#d6c092', { lw: 3, stitch: false });
    });
    g.restore();
  }
}

function wallPoster(x, y, w, h, rot, title, small, opts = {}) {
  rotated(x, y, rot, () => {
    roughRect(-w / 2, -h / 2, w, h, 8, opts.fill || '#ead9b7', { lw: 7, stitch: true });
    tape(-w * .34, -h / 2 - 7, 92, -.18);
    tape(w * .34, -h / 2 - 7, 92, .18);
    if (opts.icon !== false) {
      g.save();
      g.translate(0, -h * .18);
      g.scale(.48, .48);
      ratPM(0, 104, 1, { t: 0 }, { mouth: 0, pose: 'wave', seed: 8, face: 'grin' });
      g.restore();
    }
    blockTXT(title, 0, h * .14, w - 44, opts.size || 40, opts.color || P.red, 'center', 900, { lineH: 1.22 });
    if (small) blockTXT(small, 0, h * .36, w - 50, opts.smallSize || 23, P.inkSoft, 'center', 600, { lineH: 1.24 });
  });
}

/* ---------- scenes ---------- */

function sceneCold(o) {
  const cs = planeKeys([[0, 0, 0, 0, 0], [Math.max(1, o.sd), 0, -22, 1.1, 0]], o.st, .24);
  plane(cs, 16, () => {
    drawBase('rat.cold.base', 1330, 'dark');
    lightShaft(540, 620, .12);
    for (let i = 0; i < 5; i++) {
      rotated(140 + i * 200, 560 + (i % 2) * 85, (i - 2) * .045, () => {
        roughRect(-70, -96, 140, 192, 6, i % 2 ? '#d7c093' : '#c4ad83', { lw: 5, stitchAlpha: .3 });
      });
    }
  });
  plane(cs, 10, () => {
    stitchedThread(1305, 1.2, rv(o, 2) * .2);
    ballotBox(540, 1340, 1.15, { label: COPY.ballot });
    const enter = easeBack(rv(o, 0, 1.25));
    if (enter > 0) {
      g.save();
      g.translate(0, (1 - enter) * 180);
      ratPM(540, 1196, 1.06, o, {
        mouth: mouthFor('R', o),
        pose: o.i >= 1 ? 'wave' : 'idle',
        face: o.i >= 1 ? 'smug' : 'neutral',
        seed: 1,
      });
      g.restore();
    }
    speechGlass(238, 870, 230, 210, rv(o, 1, 1.4), COPY.emptyGovernment);
    if (rv(o, 1) > 0) chip(COPY.transparentShort, 610, 805, { size: 24, maxW: 400 });
    whiskerRuler(760, 905, 320, rv(o, 2, 1.5), COPY.whiskerMargin);
  });
  plane(cs, 6, () => scatterScraps(o, 11, 12, 560, 1300, .9));
  typeBold(COPY.breaking, W / 2, 392, clamp01((o.st - .1) / 1.1), { size: COPY.lang === 'th' ? 78 : 68, color: P.paper });
  if (rv(o, 0) > .2) fitTXT(COPY.liveFrom, W / 2, 456, 760, 30, '#dfc892', 'center', 700);
  scanlines(.045);
  halftone(.055);
  vignette(.26);
  captionScrim(.48);
}

function sceneCampaign(o) {
  cam(o, { z0: 1.015, z1: 1.055, cy: 1000, punch: .012, driftX: 4, driftY: 3, x0: -12, x1: 14 }, () => {
    drawBase('rat.campaign.base', 1305, 'warm');
    stitchedThread(1280, 2.1, 0);
    bulbs(120, 420, 960, 400, 8, { sag: 46, t: o.t, color: '#f0c76b', r: 6 });
    wallPoster(300, 745, 400, 490, -.035, COPY.campaignTitle, COPY.campaignSmall, { size: COPY.lang === 'th' ? 44 : 36 });
    wallPoster(800, 700, 290, 370, .055, COPY.secondPoster, COPY.secondPosterSmall, { size: 34, smallSize: 22, fill: '#dfc998' });
    for (let i = 0; i < 3; i++) cheeseWedge(140 + i * 96, 1265 - i * 9, 120, 82, (i - 1) * .06, { holes: 2 + i });
    rotated(610, 1330, -.015, () => {
      roughRect(-190, -116, 380, 116, 9, '#9d6c37', { lw: 8 });
      LINE([[-188, -64], [188, -64]], 5);
      blockTXT(COPY.crateLabel, 0, -32, 330, 29, '#f0dfb6', 'center', 800, { lineH: 1.2 });
    });
    ratPM(650, 1200, .94, o, {
      mouth: mouthFor('R', o),
      pose: o.i >= 5 ? 'point' : 'idle',
      face: o.i >= 5 ? 'grin' : 'smug',
      seed: 2,
    });
    const pair = rv(o, 5, 1.4);
    if (pair > 0) {
      g.save();
      g.globalAlpha = pair;
      cheeseWedge(830, 1038, 150, 98, .12, { holes: 4 });
      cheeseWedge(905, 1118, 112, 74, -.08, { holes: 3 });
      chip(COPY.lonelyHoles, 880, 938, { size: 21, rot: .03, maxW: 260, padX: 12, padY: 8 });
      g.restore();
    }
    if (rv(o, 3) > 0) {
      docSheet(205, 1090, 230, 140, -.08, { title: COPY.localDemocracy, rows: 2 });
    }
  });
  vignette(.16);
  captionScrim(.46);
}

function sceneElection(o) {
  cam(o, { z0: 1.025, z1: 1.07, cy: 990, punch: .016, driftX: 3, driftY: 2 }, () => {
    drawBase('rat.election.base', 1320, 'warm');
    stitchedThread(1290, .6, 0);
    ballotBox(400, 1315, 1.12, { label: COPY.ballot });
    const door = rv(o, 6, 1.4);
    if (door > 0) {
      g.save();
      g.globalAlpha = door;
      rotated(528, 1258, .015, () => {
        roughRect(-38, -92, 76, 116, 38, '#3c2b21', { lw: 7, stitch: false });
        chip(COPY.ratDoor, 4, -146, { size: 22, fill: '#e6d6ae', maxW: 300 });
      });
      g.restore();
    }
    whiskerRuler(400, 830, 400, rv(o, 6, 1.2), COPY.accessMeasure);
    if (rv(o, 8) > 0) {
      docSheet(760, 730, 260, 180, .08, { title: COPY.blankDocument, rows: 0, fill: 'rgba(246,240,223,.62)' });
      selHL(COPY.nothingWritten, 755, 950, rv(o, 8, 1.5), { size: COPY.lang === 'th' ? 33 : 30, color: P.red });
    }
    approvedStamp(o, 6, 738, 600, -.11, .55);
    ratPM(795, 1300, .85, o, {
      mouth: mouthFor('R', o),
      pose: o.i >= 8 ? 'point' : 'idle',
      face: o.i >= 8 ? 'grin' : 'neutral',
      seed: 3,
    });
    const cab = rv(o, 7, 1.35);
    if (cab > 0) {
      g.save();
      g.globalAlpha = cab;
      rotated(218, 1025, -.025, () => {
        roughRect(-95, -128, 190, 210, 7, COPY.cabinetKind === 'fridge' ? '#b9c6bd' : '#8a613b', { lw: 7 });
        LINE([[-90, -20], [90, -20]], 4);
        chip(COPY.cabinetSeat, 0, 152, { size: 22, maxW: 330 });
      });
      for (let i = 0; i < 4; i++) crumb(280 + i * 42, 1158 - (i % 2) * 18, 15 + i * 2, `coalition.${i}`, i * .2);
      g.restore();
    }
  });
  vignette(.15);
  captionScrim(.47);
}

function sceneCabinet(o) {
  cam(o, { z0: 1.02, z1: 1.055, cy: 960, punch: .011, driftX: 3, driftY: 2, x0: 8, x1: -10 }, () => {
    drawBase('rat.cabinet.base', 1328, 'warm');
    stitchedThread(1295, 1.8, .1);
    const tablePts = [[130, 1050], [950, 1024], [1005, 1235], [85, 1262]];
    paperPoly(tablePts, '#80552f', { inset: 15, stitchColor: 'rgba(235,207,153,.4)' });
    cheeseWedge(255, 1105, 230, 100, -.03, { holes: 5 });
    cheeseWedge(560, 1080, 280, 116, .025, { holes: 6 });
    for (let i = 0; i < 5; i++) {
      const x = 210 + i * 160;
      paperPerson(x, 1002 + (i % 2) * 24, .62, { seed: i, lean: (i - 2) * .025, color: i % 2 ? '#80715e' : '#998464', armUp: i === 3 && rv(o, 10) > .4 });
    }
    ratPM(540, 992, .9, o, {
      mouth: mouthFor('R', o),
      pose: o.i >= 11 ? 'guilty' : 'podium',
      face: o.i >= 11 ? 'nervous' : 'smug',
      seed: 4,
    });
    if (rv(o, 9) > 0) {
      /* ministry nameplates sit ON the table in front of their ministers — measured
       * first, so neither language can overflow the plate or collide with a head */
      chip(COPY.minHoles, 195, 1187, { size: 22, rot: -.02, maxW: 300 });
      chip(COPY.depCrumbs, 470, 1196, { size: 22, rot: .015, maxW: 300 });
      chip(COPY.responsibilityVacant, 808, 1187, { size: 21, rot: .02, fill: '#e2c3b8', maxW: 340 });
      g.save();
      g.globalAlpha = .7;
      roughRect(868, 872, 104, 140, 9, '#b9a17b', { lw: 6 });
      blockTXT(COPY.emptyChair, 920, 945, 88, 22, P.redDark, 'center', 800);
      g.restore();
    }
    if (rv(o, 10) > 0) {
      docSheet(750, 1090, 240, 150, -.1, {
        title: COPY.motionTitle,
        rows: 3,
        bites: [[108, -42, 24], [112, -10, 18], [100, 22, 21]],
      });
      chip(COPY.classifiedBecauseUnreadable, 620, 815, { size: 23, rot: -.02, fill: '#e6d0bd', maxW: 480 });
    }
    for (let i = 0; i < 5; i++) crumb(320 + i * 72, 1245 + (i % 2) * 12, 14, `cabinet.${i}`, i * .15);
  });
  vignette(.15);
  captionScrim(.48);
}

function scenePolicy(o) {
  const cs = planeKeys([[0, 0, 0, 0, 0], [Math.max(1, o.sd), 0, -14, 1.1, 0]], o.st, .18);
  plane(cs, 16, () => {
    drawBase('rat.policy.base', 1340, 'dark');
    lightShaft(540, 700, .13);
    for (const x of [92, 988]) {
      rotated(x, 735, x < 500 ? -.02 : .02, () => {
        roughRect(-82, -310, 164, 620, 10, '#7e342e', { lw: 8, stitchColor: 'rgba(246,220,190,.35)' });
        g.save();
        g.globalAlpha = .28;
        for (const fx of [-42, 0, 42]) LINE([[fx, -285], [fx + (x < 500 ? 18 : -18), 285]], 5);
        g.restore();
      });
    }
  });
  plane(cs, 10, () => {
    stitchedThread(1300, .4, 0);
    rotated(540, 1290, 0, () => {
      roughRect(-220, -150, 440, 180, 10, '#65472d', { lw: 8 });
      chip(COPY.officialPodium, 0, -62, { size: 27, fill: '#dfc998', maxW: 380 });
    });
    ratPM(540, 1158, 1.0, o, {
      mouth: mouthFor('R', o),
      pose: 'podium',
      face: o.i >= 14 ? 'shock' : 'smug',
      seed: 5,
    });
    if (rv(o, 12) > 0) {
      g.save();
      g.globalAlpha = rv(o, 12);
      rotated(258, 890, -.025, () => {
        roughRect(-150, -185, 300, 330, 8, '#dcc79c', { lw: 7 });
        blockTXT(COPY.tunnelMap, 0, -140, 250, 31, P.ink, 'center', 900, { lineH: 1.2 });
        g.strokeStyle = P.red;
        g.lineWidth = 8;
        g.setLineDash([12, 9]);
        g.beginPath();
        g.moveTo(-95, 38);
        g.bezierCurveTo(-40, -48, 35, 86, 98, -20);
        g.stroke();
        g.setLineDash([]);
        for (const [x, y] of [[-95, 38], [98, -20]]) CIRC(x, y, 12, P.cheese, 4);
      });
      const infraSize = COPY.lang === 'th' ? 30 : 27;
      const infraX = 128 + measureTXTWidth(COPY.infrastructure, infraSize, 500) / 2;
      selHL(COPY.infrastructure, infraX, 1155, rv(o, 12, 1.25), { size: infraSize, color: P.paper });
      g.restore();
    }
    if (rv(o, 13) > 0) {
      g.save();
      g.globalAlpha = rv(o, 13);
      docSheet(836, 850, 150, 110, .05, { title: COPY.tinyForm, rows: 2 });
      CIRC(836, 850, 92, 'rgba(167,207,210,.16)', 8);
      LINE([[898, 912], [962, 980]], 12);
      chip(COPY.tooSmall, 800, 1062, { size: 23, rot: .025, maxW: 400 });
      g.restore();
    }
    if (rv(o, 14) > 0) {
      rotated(836, 1255, -.08 + Math.sin(stepT(o.t) * 8) * .025, () => {
        const pts = [[-64, -42], [64, -42], [44, 42], [-44, 42]];
        paperPoly(pts, P.paper, { inset: 7 });
        LINE([[-44, -39], [42, 39]], 4);
      });
      for (const side of [-1, 1]) {
        LINE([[836 + side * 86, 1214], [836 + side * 122, 1176]], 4);
        LINE([[836 + side * 92, 1255], [836 + side * 138, 1250]], 4);
      }
    }
  });
  plane(cs, 6, () => scatterScraps(o, 55, 9, 500, 1280, .75));
  typeBold(COPY.hundredDays, W / 2, 396, clamp01((o.st - .15) / .9), { size: COPY.lang === 'th' ? 82 : 76, color: P.paper });
  vignette(.26);
  captionScrim(.48);
}

function sceneTransparency(o) {
  cam(o, { z0: 1.018, z1: 1.06, cy: 965, punch: .012, driftX: 4, driftY: 2, x0: -10, x1: 12 }, () => {
    drawBase('rat.transparency.base', 1318, 'warm');
    stitchedThread(1290, 2.8, .16);
    speechGlass(330, 905, 380, 400, 1, null);
    if (rv(o, 15) > 0) {
      chip(COPY.transparencyOffice, 330, 654, { size: 27, rot: -.02, maxW: 430 });
      chip(COPY.emptyInventory, 330, 935, {
        size: 24, min: 19, maxW: 300, padX: 12, padY: 10,
      });
    }
    const audit = rv(o, 16, 1.3);
    if (audit > 0) {
      g.save();
      g.globalAlpha = audit;
      docSheet(745, 915, 330, 360, .025, {
        title: COPY.budgetLedger,
        rows: 7,
        bites: [[142, -105, 24], [146, -68, 18], [136, -28, 22], [144, 16, 17]],
      });
      sketchCircle(800, 868, 92, { seed: 606, rough: 1.25, boil: 2, t: o.t, color: P.red, width: 6 });
      sketchArrow(628, 720, 772, 822, { seed: 607, rough: 1.1, boil: 2, t: o.t, color: P.red, width: 5 });
      chip(COPY.biteShapedLeak, 745, 640, { size: 23, rot: .02, fill: '#e5c7b7', maxW: 380 });
      g.restore();
    }
    ratPM(795, 1300, .84, o, {
      mouth: mouthFor('R', o),
      pose: o.i >= 17 ? 'guilty' : 'idle',
      face: o.i >= 17 ? 'nervous' : 'neutral',
      seed: 6,
    });
    if (rv(o, 17) > 0) {
      rotated(240, 1185, -.04, () => {
        roughRect(-82, -50, 164, 100, 12, '#f1e8d5', { lw: 6 });
        g.fillStyle = '#fff8ea';
        g.fillRect(-42, -24, 28, 42);
        g.fillRect(8, -24, 28, 42);
        g.lineWidth = 4;
        g.strokeStyle = OL;
        g.strokeRect(-42, -24, 28, 42);
        g.strokeRect(8, -24, 28, 42);
      });
      chip(COPY.teethMeeting, 245, 1052, { size: 23, rot: -.03, maxW: 400 });
    }
  });
  vignette(.15);
  captionScrim(.48);
}

function sceneInquiry(o) {
  cam(o, { z0: 1.025, z1: 1.07, cy: 980, punch: .015, driftX: 4, driftY: 3 }, () => {
    drawBase('rat.inquiry.base', 1322, 'warm');
    lightShaft(540, 560, .1);
    stitchedThread(1292, .9, .28);
    ellipse(540, 1015, 285, 155, '#79512f', 8);
    ellipse(540, 1000, 245, 122, '#a8743e', 0);
    const spin = stepT(o.t, .16) * .65;
    const chase = rv(o, 18, 1.2);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + spin * chase;
      const x = 540 + Math.cos(a) * 310;
      const y = 1010 + Math.sin(a) * 145;
      paperPerson(x, y, .52, { seed: i + 20, lean: Math.sin(a) * .08, color: i % 2 ? '#887258' : '#9c8464', armUp: chase > .2 && i % 2 === 0 });
    }
    if (rv(o, 18) > 0) {
      chip(COPY.inquiryLunch, 540, 700, { size: 24, rot: -.015, fill: '#e5c7b7', maxW: 560 });
      sketchArrow(270, 885, 390, 790, { seed: 707, rough: 1.2, boil: 3, t: o.t, color: P.red, width: 5 });
      sketchArrow(810, 1110, 690, 1195, { seed: 708, rough: 1.2, boil: 3, t: o.t, color: P.red, width: 5 });
    }
    const poll = rv(o, 19, 1.3);
    if (poll > 0) {
      g.save();
      g.globalAlpha = poll;
      rotated(212, 858, -.025, () => {
        roughRect(-132, -155, 264, 286, 8, '#dcc79c', { lw: 7 });
        blockTXT(COPY.pollTitle, 0, -112, 224, 29, P.ink, 'center', 900, { lineH: 1.2 });
        g.fillStyle = P.red;
        g.fillRect(-82, -30, 54, 118);
        g.fillStyle = P.cheese;
        g.fillRect(32, -96, 54, 184);
        blockTXT(COPY.catsDown, -55, 108, 104, 20, P.redDark, 'center', 700, { lineH: 1.15 });
        blockTXT(COPY.pantryUp, 59, 108, 112, 20, P.ink, 'center', 700, { lineH: 1.15 });
      });
      g.restore();
    }
    docSheet(848, 930, 220, 150, .1, {
      title: COPY.motionTitle,
      rows: 2,
      bites: [[96, -40, 24], [100, -5, 18], [90, 28, 20]],
    });
    ratPM(805, 1310, .86, o, {
      mouth: mouthFor('R', o),
      pose: o.i >= 20 ? 'point' : 'run',
      face: o.i >= 20 ? 'shock' : 'nervous',
      seed: 7,
    });
    scatterScraps(o, 77, 10, 610, 1240, rv(o, 18));
  });
  vignette(.17);
  captionScrim(.5);
}

function bigMammalShoe(x, y, s, flip = 1) {
  g.save();
  g.translate(x, y);
  g.scale(flip * s, s);
  const pts = [[-80, 0], [64, 0], [92, 34], [74, 58], [-72, 56], [-96, 28]];
  paperPoly(pts, '#51463e', { inset: 8, stitchColor: 'rgba(230,216,190,.35)' });
  g.restore();
}

function sceneClosing(o) {
  cam(o, { z0: 1.018, z1: 1.05, cy: 1030, punch: .009, driftX: 2, driftY: 2, x0: 8, x1: -8 }, () => {
    drawBase('rat.closing.base', 1335, 'warm');
    stitchedThread(1100, 1.6, rv(o, 21, 1.1));
    if (rv(o, 22) > 0) {
      bigMammalShoe(212, 1305, 1.3, 1);
      bigMammalShoe(872, 1300, 1.4, -1);
      bigMammalShoe(330, 1210, .9, 1);
    }
    /* the rat pops out of the box FIRST, then the box front draws over his lower body —
     * he is inside the power box, and the box copy stays fully readable */
    const pop = easeBack(rv(o, 21, 1.25));
    if (pop > 0) {
      g.save();
      g.translate(0, (1 - pop) * 120);
      ratPM(540, 1145, .82, o, {
        mouth: mouthFor('R', o),
        pose: o.i >= 23 ? 'wave' : 'guilty',
        face: o.i >= 23 ? 'grin' : 'nervous',
        seed: 8,
      });
      g.restore();
    }
    rotated(540, 1300, -.01, () => {
      const boxPts = [[-190, -150], [190, -150], [170, 30], [-170, 30]];
      paperPoly(boxPts, '#a96f38', { inset: 13, stitchColor: 'rgba(238,213,170,.45)' });
      paperPoly([[-190, -150], [-282, -225], [-190, -205], [-170, -150]], '#bd8145', { inset: 8 });
      paperPoly([[190, -150], [282, -225], [190, -205], [170, -150]], '#bd8145', { inset: 8 });
      blockTXT(COPY.powerBox, 0, -58, 330, COPY.lang === 'th' ? 30 : 25, '#f0dfb6', 'center', 900, { lineH: 1.28 });
    });
    if (rv(o, 22) > 0) {
      chip(COPY.normalService, 540, 700, { size: COPY.lang === 'th' ? 27 : 24, rot: -.015, maxW: 640 });
      approvedStamp(o, 22, 318, 802, .06, .45);
    }
    if (rv(o, 23) > 0) {
      const spin = stepT(o.t, .12) * .55;
      rotated(830, 1010, spin, () => {
        CIRC(0, 0, 92, P.cheese, 8);
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2;
          ellipse(Math.cos(a) * 42, Math.sin(a) * 42, 15, 12, P.cheeseDark, 3);
        }
        LINE([[0, -92], [0, 92]], 4);
      });
      chip(COPY.cheeseTurns, 820, 845, { size: 24, rot: .025, fill: '#ead9b7', maxW: 420 });
    }
    scatterScraps(o, 88, 7, 620, 1250, .5);
  });
  vignette(.18);
  captionScrim(.5);
}

function ratCoverArt(variant, t = 0) {
  const o = { t, i: 23, lp: 1, line: null, em: 0, p: 1, st: 1, sd: 1 };
  drawBase(`rat.cover.${variant}`, 1340, variant === '1' ? 'dark' : 'warm');
  stitchedThread(1190, .8, variant === '1' ? .35 : .12);
  if (variant === '1') {
    wallPoster(540, 790, 620, 760, -.018, COPY.coverTitle, COPY.coverSubtitle, { size: COPY.lang === 'th' ? 62 : 48, smallSize: COPY.lang === 'th' ? 31 : 25, icon: false });
    ratPM(540, 1215, 1.16, o, { mouth: 0, pose: 'wave', seed: 9, face: 'grin' });
    ballotBox(785, 1380, .62, { label: COPY.ballot });
    approvedStamp({ t, i: 22 }, 22, 284, 1010, -.12, -99);
    scanlines(.035);
    halftone(.045);
    vignette(.24);
  } else {
    ballotBox(492, 1295, 1.28, { label: COPY.ballot });
    ratPM(540, 1125, 1.05, o, { mouth: 0, pose: 'guilty', seed: 10, face: 'nervous' });
    cheeseWedge(755, 1058, 190, 120, .1, { holes: 5 });
    scatterScraps(o, 99, 15, 480, 1320, 1);
    typeBold(COPY.coverTitle, W / 2, 430, 1, { size: COPY.lang === 'th' ? 74 : 58, color: P.ink });
    fitTXT(COPY.coverSubtitle, W / 2, 505, 820, COPY.lang === 'th' ? 32 : 27, P.redDark, 'center', 800);
    vignette(.16);
  }
}

function registerRatPrimeMinister() {
  defineScenes([
    [3, sceneCold],
    [6, sceneCampaign],
    [9, sceneElection],
    [12, sceneCabinet],
    [15, scenePolicy],
    [18, sceneTransparency],
    [21, sceneInquiry],
    [Infinity, sceneClosing],
  ]);
  defineTransitions({
    3: { type: 'ink' },
    6: { type: 'flash', dur: .2, peak: .55 },
    9: { type: 'ink', dur: .26, peak: .6 },
    12: { type: 'ink', dur: .3, peak: .7 },
    15: { type: 'flash', dur: .22, peak: .5 },
    18: { type: 'ink', dur: .28, peak: .65 },
    21: { type: 'ink', dur: .34, peak: .8 },
  });
  setFootnote(COPY.footnote);
  globalThis.SUB_KARAOKE = true;
  sfxCue('pop', 0, { offset: .45, gain: .7 });
  sfxCue('paper', 3, { offset: .2, gain: .75 });
  sfxCue('stamp', 6, { offset: .55, gain: .85 });
  sfxCue('whoosh-low', 10, { offset: .35, gain: .55 });
  sfxCue('click', 13, { offset: .65, gain: .55 });
  sfxCue('pencil', 16, { offset: .55, gain: .55 });
  sfxCue('paper', 18, { offset: .25, gain: .8 });
  sfxCue('bell', 21, { offset: .65, gain: .55 });
  sfxCue('pop', 23, { offset: .7, gain: .6 });
}

Object.assign(globalThis, { registerRatPrimeMinister, ratCoverArt });
})();
