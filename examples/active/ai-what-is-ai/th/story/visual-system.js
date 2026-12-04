globalThis.SUB_KARAOKE = true;

function bgGradient(a, b) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

const CORP = {
  wall: '#c8b894', wall2: '#b4a27e', cream: '#f0e4c8', cream2: '#dfcfaa',
  ink: '#231b16', brown: '#5c4a35', dark: '#17120f', orange: '#c96b32',
  olive: '#77713f', teal: '#3f7570', red: '#b84232', green: '#9bcf70',
  bluegray: '#687b78', gray: '#8e8878', floor: '#6b5a42', shadow: 'rgba(35,27,22,.28)',
};

function corpTXT(txt, x, y, size, color = CORP.ink, align = 'center', weight = 700) {
  TXTW(txt, x, y, size, color, align, weight);
}

function monoTXT(txt, x, y, size, color = CORP.green, align = 'left', weight = 700) {
  let p = 1;
  if (weight <= 1) { p = weight; weight = 700; }
  if (p <= 0) return;
  g.save();
  g.globalAlpha = clamp01(p);
  g.font = `${weight} ${size}px "Courier New",monospace`;
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(txt, x, y);
  g.restore();
}

function slideTXT(txt, x, y, size, color = CORP.ink, align = 'center') {
  TXT(txt, x, y, size, color, align, 800);
}

function measureMono(txt, size) {
  g.save(); g.font = `700 ${size}px "Courier New",monospace`;
  const w = g.measureText(txt).width; g.restore(); return w;
}

function corpBG(o = {}, opts = {}) {
  const top = opts.top || CORP.wall, bottom = opts.bottom || '#7a6548';
  bgGradient(top, bottom);
  const horizon = H * (opts.floorY || .72);
  g.fillStyle = opts.floor || CORP.floor;
  g.fillRect(0, horizon, W, H - horizon);
  LINE([[0, horizon], [W, horizon]], 5);
  g.save(); g.globalAlpha = .16; g.strokeStyle = '#2d241c'; g.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const x = W / 2 + (i - 9) * W * .105;
    g.beginPath(); g.moveTo(W / 2, horizon); g.lineTo(x, H); g.stroke();
  }
  g.restore();
  if (!opts.noPanels) {
    g.save(); g.globalAlpha = .18; g.strokeStyle = '#4c3e30'; g.lineWidth = 4;
    for (let x = W * .08; x < W; x += W * .18) LINE([[x, 0], [x, horizon]], 3);
    g.restore();
  }
}

function analogFinish(o, grain = .018, vig = .17) {
  g.save(); g.globalAlpha = .055; g.fillStyle = '#1a120d';
  for (let y = 1; y < H; y += 5) g.fillRect(0, y, W, 1);
  g.restore();
  grainLayer(grain);
  screenVig(vig, .5);
}

function tapeMeta(txt, x = W - 34, y = 36, p = 1, color = 'rgba(35,27,22,.72)') {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p) * .9;
  monoTXT(txt, x, y, 20, color, 'right', 700);
  g.restore();
}

function cornerSlate(txt, sub, x, y, p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  RRECT(x, y, 330, 74, 4, 'rgba(240,228,200,.76)', 4);
  monoTXT(txt, x + 18, y + 30, 20, CORP.ink, 'left', 700);
  if (sub) monoTXT(sub, x + 18, y + 57, 17, CORP.brown, 'left', 700);
  g.restore();
}

function trainingSlide(x, y, w, h, title, opts = {}) {
  const p = opts.p === undefined ? 1 : opts.p;
  if (p <= 0) return { x, y, w, h };
  g.save(); g.globalAlpha = clamp01(p);
  const sc = .94 + .06 * easeBack(clamp01(p));
  g.translate(x + w / 2, y + h / 2); g.scale(sc, sc); g.translate(-(x + w / 2), -(y + h / 2));
  RRECT(x, y, w, h, 3, opts.fill || 'rgba(240,228,200,.92)', 6);
  g.strokeStyle = opts.edge || CORP.brown; g.lineWidth = 8; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
  g.fillStyle = opts.accent || CORP.orange; g.fillRect(x + 5, y + 5, w - 10, 12);
  if (title) slideTXT(title, x + w / 2, y + 54, opts.titleSize || 38, opts.titleColor || CORP.ink);
  g.save(); g.globalAlpha = .16;
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#fff'); gr.addColorStop(.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, '#fff');
  g.fillStyle = gr; g.fillRect(x + 8, y + 8, w - 16, h - 16);
  g.restore();
  g.restore();
  return { x, y, w, h };
}

function acetate(txt, x, y, opts = {}) {
  const p = opts.p === undefined ? 1 : opts.p;
  if (p <= 0) return null;
  const maxW = opts.maxW || 420, size = opts.size || 28;
  const lines = String(txt).split('\n');
  const widest = Math.max(...lines.map(s => measureTXTWidth(s, size)), 80);
  const step = size * 1.5;
  const w = Math.min(maxW, widest + 64), h = lines.length * step + 48;
  g.save(); g.globalAlpha = clamp01(p) * .95;
  const sc = .94 + .06 * easeBack(clamp01(p));
  g.translate(x, y); g.rotate(opts.rot || 0); g.scale(sc, sc); g.translate(-x, -y);
  RRECT(x - w / 2, y - h / 2, w, h, 2, opts.fill || 'rgba(240,228,200,.74)', 4);
  g.strokeStyle = opts.edge || CORP.teal; g.lineWidth = 5; g.strokeRect(x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8);
  g.save(); g.globalAlpha = .35; g.fillStyle = '#fff'; g.fillRect(x - w / 2 + 10, y - h / 2 + 8, w - 20, 8); g.restore();
  lines.forEach((line, i) => TXT(line, x, y - h / 2 + 48 + i * step, size, opts.color || CORP.ink, 'center', 750));
  g.restore();
  return { x: x - w / 2, y: y - h / 2, w, h };
}

function projectorBeam(x0, y0, x1, y1, x2, y2, p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = .11 * clamp01(p);
  const gr = g.createLinearGradient(x0, y0, (x1 + x2) / 2, (y1 + y2) / 2);
  gr.addColorStop(0, '#fff2c2'); gr.addColorStop(1, 'rgba(255,242,194,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill();
  g.restore();
}

function overheadProjector(x, y, s = 1, p = 1) {
  if (p <= 0) return;
  g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = clamp01(p);
  RRECT(-92, 34, 184, 42, 6, '#4b4035', 5);
  RRECT(-72, -28, 144, 70, 6, '#81725a', 5);
  RRECT(-54, -18, 108, 42, 2, '#d6caa8', 4);
  LINE([[46, -26], [82, -128]], 12); RRECT(58, -146, 78, 38, 6, '#5e5141', 5);
  CIRC(96, -128, 18, '#211a15', 4); glow(96, -128, 52, '255,240,180', .14);
  for (const sd of [-1, 1]) LINE([[sd * 56, 76], [sd * 74, 106]], 8);
  g.restore();
}

function crtTerminal(x, y, w, h, rows = [], p = 1, opts = {}) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  RRECT(x, y, w, h, 18, '#5f594d', 7);
  RRECT(x + w * .07, y + h * .08, w * .86, h * .68, 28, '#1a2119', 6);
  const sx = x + w * .11, sy = y + h * .18, sw = w * .78, sh = h * .5;
  g.save(); g.beginPath(); g.roundRect(sx, sy, sw, sh, 24); g.clip();
  const gr = g.createRadialGradient(sx + sw / 2, sy + sh / 2, 20, sx + sw / 2, sy + sh / 2, sw * .65);
  gr.addColorStop(0, '#21351f'); gr.addColorStop(1, '#071007'); g.fillStyle = gr; g.fillRect(sx, sy, sw, sh);
  rows.slice(0, 6).forEach((row, i) => monoTXT(row, sx + 20, sy + 38 + i * 29, 20, opts.text || CORP.green, 'left', 700));
  g.fillStyle = 'rgba(156,207,112,.07)';
  for (let yy = sy + 2; yy < sy + sh; yy += 5) g.fillRect(sx, yy, sw, 1);
  g.restore();
  RRECT(x + w * .34, y + h * .8, w * .32, h * .11, 8, '#4b443a', 5);
  g.restore();
}

function flipChart(x, y, w, h, lines, p = 1, opts = {}) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  LINE([[x + w * .2, y + h], [x + w * .05, y + h + 110]], 8);
  LINE([[x + w * .8, y + h], [x + w * .95, y + h + 110]], 8);
  RRECT(x, y, w, h, 4, '#e9ddb9', 5);
  g.fillStyle = CORP.orange; g.fillRect(x, y, w, 16);
  lines.forEach((line, i) => TXTW(line, x + w / 2, y + 52 + i * 39, opts.size || 27, opts.color || CORP.ink, 'center', 750));
  g.restore();
}

function pullDownChart(x, y, w, h, lines, p = 1, opts = {}) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  LINE([[x - 20, y], [x + w + 20, y]], 9);
  const drop = h * (opts.drop || 1);
  RRECT(x, y, w, drop, 3, '#e6d5ad', 5);
  lines.forEach((line, i) => TXTW(line, x + w / 2, y + 52 + i * 42, opts.size || 30, opts.color || CORP.ink, 'center', 800));
  CIRC(x + w / 2, y + drop + 10, 13, CORP.brown, 4);
  g.restore();
}

function filingCabinet(x, y, w, h, labels = [], p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  RRECT(x, y, w, h, 5, '#756b5b', 6);
  labels.forEach((lab, i) => {
    const yy = y + 18 + i * (h - 26) / labels.length;
    RRECT(x + 14, yy, w - 28, (h - 52) / labels.length, 3, i ? '#665c4e' : '#827661', 4);
    RRECT(x + w / 2 - 44, yy + 10, 88, 20, 2, '#d7caa6', 2);
    monoTXT(lab, x + w / 2, yy + 25, 13, CORP.ink, 'center', 700);
    RRECT(x + w / 2 - 28, yy + 38, 56, 8, 4, '#332b24', 0);
  });
  g.restore();
}

function drawTrainer07(x, y, s, o = {}) {
  const t = o.t || 0, mouth = clamp01(o.mouth || 0), look = o.look || 1;
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s);
  g.save(); g.globalAlpha = .24; g.beginPath(); g.ellipse(0, 6, 82, 15, 0, 0, 7); g.fillStyle = '#000'; g.fill(); g.restore();
  LINE([[-30, -142], [-34, -10]], 24); LINE([[30, -142], [34, -10]], 24);
  RRECT(-52, -24, 34, 16, 3, '#2a211b', 3); RRECT(18, -24, 34, 16, 3, '#2a211b', 3);
  SHAPE([[-55, -360], [55, -360], [45, -142], [-45, -142]], '#5d5a42');
  SHAPE([[-82, -352], [-52, -366], [-50, -320], [-84, -314]], '#6f6b4b');
  SHAPE([[82, -352], [52, -366], [50, -320], [84, -314]], '#6f6b4b');
  SHAPE([[-18, -354], [18, -354], [10, -265], [0, -238], [-10, -265]], CORP.orange);
  LINE([[0, -350], [0, -150]], 4);
  const armLift = o.pointing ? -42 : 0;
  LIMB(-64, -330, -86, -226, 22, '#5d5a42'); LIMB(64, -330, 82, -226 + armLift, 22, '#5d5a42');
  CIRC(-88, -216, 15, '#c98f66'); CIRC(84, -216 + armLift, 15, '#c98f66');
  if (o.pointing) LINE([[84, -216 + armLift], [198, -286 + armLift]], 7);
  RRECT(-16, -382, 32, 28, 6, '#c98f66', 4);
  g.translate(0, -414 + Math.sin(t * .7) * .7);
  RRECT(-49, -48, 98, 96, 20, '#c98f66', 5);
  SHAPE([[-52, -50], [52, -50], [44, -18], [-44, -18]], '#2f2a24');
  RRECT(-44, -58, 88, 25, 4, '#2f2a24', 3);
  for (const sd of [-1, 1]) {
    if (o.blink) LINE([[sd * 22, -4], [sd * 39, -4]], 4);
    else { RRECT(sd * 20 - 7, -10, 16, 7, 2, '#fff1d0', 2); CIRC(sd * 20 + look * 2, -7, 3, CORP.ink, 0); }
    LINE([[sd * 12, -22], [sd * 38, -24]], 4);
  }
  RRECT(-15, 28, 30, 5 + mouth * 15, 2, '#4a1e1e', 3);
  g.restore();
}

function drawConsultant10(x, y, s, o = {}) {
  const t = o.t || 0, mouth = clamp01(o.mouth || 0), look = o.look || 1;
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s);
  const sway = Math.sin(t * 1.4) * 2;
  g.translate(sway, 0);
  g.save(); g.globalAlpha = .24; g.beginPath(); g.ellipse(0, 7, 105, 17, 0, 0, 7); g.fillStyle = '#000'; g.fill(); g.restore();
  LINE([[-46, -105], [-54, -8]], 25); LINE([[46, -105], [54, -8]], 25);
  RRECT(-73, -20, 42, 15, 3, '#261f1a', 3); RRECT(31, -20, 42, 15, 3, '#261f1a', 3);
  SHAPE([[-86, -288], [86, -288], [68, -104], [-68, -104]], '#8b6a3d');
  SHAPE([[-116, -282], [-78, -302], [-72, -246], [-118, -238]], '#9b7846');
  SHAPE([[116, -282], [78, -302], [72, -246], [118, -238]], '#9b7846');
  SHAPE([[-25, -288], [25, -288], [18, -210], [0, -180], [-18, -210]], CORP.teal);
  const gest = o.gesture ? 42 : 0;
  LIMB(-90, -260, -122, -178 - gest, 24, '#8b6a3d'); LIMB(90, -260, 126, -176 - gest * .4, 24, '#8b6a3d');
  CIRC(-126, -168 - gest, 17, '#d49b6d'); CIRC(130, -166 - gest * .4, 17, '#d49b6d');
  RRECT(-27, -332, 54, 42, 7, '#d49b6d', 4);
  g.translate(0, -356);
  RRECT(-62, -50, 124, 100, 24, '#d49b6d', 5);
  SHAPE([[-64, -52], [64, -52], [50, -25], [-50, -25]], '#3a2b20');
  for (let i = 0; i < 7; i++) RRECT(-48 + i * 13, -63, 8, 18, 1, '#3a2b20', 0);
  for (const sd of [-1, 1]) {
    RRECT(sd * 30 - 25, -14, 50, 30, 5, 'rgba(240,228,200,.18)', 5);
    if (o.blink) LINE([[sd * 30 - 12, 1], [sd * 30 + 12, 1]], 4);
    else CIRC(sd * 30 + look * 3, 0, 5, CORP.ink, 0);
    LINE([[sd * 30 - 20, -19], [sd * 30 + 20, -19]], 4);
  }
  LINE([[-4, -2], [4, -2]], 5);
  RRECT(-24, 32, 48, 7 + mouth * 18, 3, '#4a1e1e', 3);
  g.restore();
}

function drawEmployee(x, y, s, o = {}) {
  const t = o.t || 0, phase = o.phase || 0;
  g.save(); g.translate(x, y); g.scale(o.flip ? -s : s, s); g.globalAlpha = o.alpha === undefined ? .92 : o.alpha;
  const skin = o.skin || '#c9956c', shirt = o.shirt || ['#7d7653', '#3f7570', '#8b6a3d', '#706854'][Math.floor(srnd(`emp.${o.seed || x}.shirt`) * 4)];
  LINE([[-24, -88], [-27, -6]], 18); LINE([[24, -88], [27, -6]], 18);
  SHAPE([[-48, -235], [48, -235], [38, -88], [-38, -88]], shirt);
  const arm = Math.sin(t * 1.3 + phase) * 5;
  LIMB(-42, -212, -58, -128 + arm, 17, shirt); LIMB(42, -212, 58, -128 - arm, 17, shirt);
  CIRC(-59, -119 + arm, 11, skin); CIRC(59, -119 - arm, 11, skin);
  RRECT(-20, -262, 40, 32, 5, skin, 3);
  g.translate(0, -286 + Math.sin(t * .8 + phase) * 1.2);
  RRECT(-39, -38, 78, 76, 15, skin, 4);
  SHAPE([[-41, -40], [41, -40], [34, -20], [-34, -20]], o.hair || '#2c2822');
  for (const sd of [-1, 1]) CIRC(sd * 18, -2, 4, CORP.ink, 0);
  RRECT(-11, 21, 22, 3 + clamp01(o.mouth || 0) * 8, 1, '#4a1e1e', 2);
  g.restore();
}

function drawToken1(x, y, s, o = {}) {
  const t = o.t || 0, mouth = clamp01(o.mouth || 0), era = o.era || 'card';
  const bob = Math.sin(t * 2.2) * 2.5;
  g.save(); g.translate(x, y + bob); g.scale(s, s); g.rotate((o.rot || 0) + Math.sin(t * .9) * .012);
  g.save(); g.globalAlpha = .22; g.beginPath(); g.ellipse(0, 92, 82, 15, 0, 0, 7); g.fillStyle = '#000'; g.fill(); g.restore();
  const shell = {
    card: ['#e5d6ad', CORP.ink], terminal: ['#142017', CORP.green], floppy: ['#31424a', '#d7e1df'],
    chess: ['#e8d7b0', CORP.ink], pixel: ['#38443f', '#e7dec0'], go: ['#eee0bd', CORP.ink],
    vector: ['#f0e4c8', CORP.teal], chat: ['#e9f0e6', '#294238'],
  }[era] || ['#e5d6ad', CORP.ink];
  RRECT(-76, -58, 152, 116, era === 'chat' ? 24 : 8, shell[0], 5);
  if (era === 'chat') SHAPE([[-24, 54], [6, 54], [-18, 82]], shell[0]);
  if (era === 'card') for (let i = 0; i < 6; i++) RRECT(-55 + i * 20, -43, 9, 18, 2, 'rgba(35,27,22,.32)', 0);
  if (era === 'floppy') { RRECT(-48, -38, 96, 30, 3, '#1d2a30', 3); RRECT(18, 28, 34, 18, 2, '#d7e1df', 2); }
  const scan = mouth * (1 + .35 * Math.sin(t * 17));
  RRECT(-54, -20, 108, 43, 3, era === 'card' || era === 'chess' || era === 'go' || era === 'vector' || era === 'chat' ? '#22312d' : '#071007', 3);
  const label = o.label || (era === 'chat' ? 'next' : era === 'vector' ? 'attn' : 'NEXT');
  monoTXT(label, -39, 7, 22, era === 'terminal' ? CORP.green : '#9bcf70', 'left', 700);
  const caretH = 19 + scan * 17;
  RRECT(32, -12 + (19 - caretH) / 2, 13, caretH, 1, mouth > .06 ? '#e7ffb0' : CORP.green, 0);
  if (mouth > .08) for (let i = 0; i < 3; i++) {
    const yy = 31 + i * 8;
    g.save(); g.globalAlpha = mouth * (.4 + .3 * srnd(`tok.scan.${i}`)); g.fillStyle = CORP.green; g.fillRect(-48, yy, 96 * ((t * 2 + i * .31) % 1), 2); g.restore();
  }
  g.restore();
}

function corpChessboard(x, y, cell, p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  RRECT(x - 18, y - 18, cell * 8 + 36, cell * 8 + 36, 4, '#6b4a2d', 5);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    g.fillStyle = (r + c) % 2 ? '#7c5232' : '#e4cf9d';
    g.fillRect(x + c * cell, y + r * cell, cell, cell);
  }
  const pieces = [[1, 1, '♜', '#17120f'], [2, 2, '♛', '#17120f'], [5, 4, '♔', '#f0e4c8'], [6, 6, '♟', '#f0e4c8'], [3, 5, '♞', '#17120f']];
  pieces.forEach(([cx, cy, ch, col]) => TXT(ch, x + cx * cell + cell / 2, y + cy * cell + cell * .72, cell * .7, col, 'center', 700));
  g.restore();
}

function catSlideIcon(x, y, s, seed, p = 1) {
  if (p <= 0) return;
  g.save(); g.translate(x, y); g.scale(s * easeBack(clamp01(p)), s * easeBack(clamp01(p)));
  const col = ['#b8834d', '#777f79', '#d0b27b', '#8b5942'][Math.floor(srnd(`corp.cat.${seed}`) * 4)];
  SHAPE([[-36, -6], [-28, -38], [-9, -17], [9, -17], [28, -38], [36, -6], [30, 26], [0, 37], [-30, 26]], col);
  for (const sd of [-1, 1]) { CIRC(sd * 14, -1, 4, CORP.ink, 0); LINE([[sd * 8, 13], [sd * 34, 8]], 2); }
  LINE([[-5, 12], [0, 16], [5, 12]], 2);
  g.restore();
}

function corpGoStone(x, y, white, p = 1, r = 15) {
  if (p <= 0) return;
  const rr = r * easeBack(clamp01(p));
  CIRC(x, y, rr, white ? '#eee8d8' : '#17120f', 3);
}

function mainframeCabinet(x, y, w, h, seed = 'mainframe', p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  RRECT(x, y, w, h, 6, '#77736a', 6);
  RRECT(x + 18, y + 20, w - 36, 44, 3, '#4d4a43', 3);
  for (let r = 0; r < 5; r++) {
    const yy = y + 84 + r * (h - 118) / 5;
    RRECT(x + 18, yy, w - 36, 22, 2, '#5f5b52', 2);
    for (let i = 0; i < 4; i++) CIRC(x + 38 + i * 20, yy + 11, 4, srnd(`mf.${seed}.${r}.${i}`) < .55 ? CORP.orange : '#2f2b25', 0);
  }
  g.restore();
}

function trainingTable(x, y, w, h, p = 1) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p);
  SHAPE([[x, y], [x + w, y], [x + w - 44, y + h], [x + 44, y + h]], '#6e5033');
  for (const fx of [x + 75, x + w - 75]) LINE([[fx, y + h - 4], [fx - 18, y + h + 92]], 13);
  g.restore();
}

function attentionConnector(a, b, cx, cy, p, seed) {
  if (p <= 0) return;
  g.save(); g.globalAlpha = clamp01(p) * .72;
  g.strokeStyle = srnd(`corp.att.${seed}`) < .5 ? CORP.orange : CORP.teal;
  g.lineWidth = 3 + srnd(`corp.attw.${seed}`) * 3;
  g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(cx, cy, b[0], b[1]); g.stroke();
  g.restore();
}
