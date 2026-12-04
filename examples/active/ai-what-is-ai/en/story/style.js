const FOOTNOTE_TEXT = 'What Is AI? — corporate-training mockumentary · landscape production reference';

defineMap({
  proj: { k: 7.2, lon0: 10, lat0: 32, cx: W / 2, cy: H * .52, latRef: 30 },
  data: MAPDATA_WORLD,
  cities: {
    dartmouth: { lon: -72.288, lat: 43.704, n: 'Hanover / Dartmouth' },
    newyork: { lon: -74.006, lat: 40.713, n: 'New York' },
    london: { lon: -0.128, lat: 51.507, n: 'London' },
    seoul: { lon: 126.978, lat: 37.566, n: 'Seoul' },
    sanfrancisco: { lon: -122.419, lat: 37.775, n: 'San Francisco' },
  },
  labels: [['NORTH AMERICA', -104, 48], ['EUROPE', 15, 52], ['ASIA', 91, 42], ['PACIFIC', -150, 18]],
  pal: { sea0: '#8d936f', sea1: '#5f674d', landHi: '#eadbb8', landLo: '#b48a55', coast: '#f1e4c3' },
});

const COLD_ZOOM = track([
  { at: atLine(0), v: 1.0 }, { at: atLine(3), v: 1.055, ease: easeInOut }, { at: atLine(4, 1), v: 1.09, ease: easeInOut },
]);
const MARKET_P = track([
  { at: atLine(16), v: 0 }, { at: atLine(18), v: .32, ease: easeInOut }, { at: atLine(19, .85), v: 1, ease: easeInOut },
]);
const CONFIDENCE_P = track([
  { at: atLine(16), v: .95 }, { at: atLine(18), v: .7, ease: easeInOut }, { at: atLine(19, .8), v: .12, ease: easeInOut },
]);
const REVIVAL_CAM_KEYS = [
  [0, 0, 0, 0, 0],
  [atLine(22) - atLine(20), 36, -8, 1.08, 0],
  [atLine(24, 1) - atLine(20), -24, 0, 1.42, 0],
];

function scColdOpen(o) {
  cam(o, { z0: COLD_ZOOM(o.t), z1: COLD_ZOOM(o.t), cx: W * .5, cy: H * .52, x0: -12, x1: 12, punch: .008, driftX: 2, driftY: 2 }, () => {
    corpBG(o, { floorY: .74 });
    trainingSlide(W * .34, H * .12, W * .56, H * .6, 'ARTIFICIAL INTELLIGENCE', { titleSize: 52, accent: CORP.orange });
    slideTXT('Questions employees should not ask in meetings', W * .62, H * .24, 29, CORP.brown);
    projectorBeam(W * .25, H * .7, W * .34, H * .14, W * .34, H * .7, rv(o, 0, 1.2));
    overheadProjector(W * .25, H * .7, .95, rv(o, 0, 1.1));
    drawTrainer07(W * .15, H * .91, .78, { t: o.t, look: 1, blink: (o.t % 4.1) < .1, mouth: mouthFor('M', o), pointing: true });
    drawToken1(W * .75, H * .56, .86, { t: o.t, mouth: mouthFor('A', o), era: 'card', label: 'NEXT', rot: -.03 });
    const cardP = rv(o, 1, 2.1);
    const labels = ['2 MONTHS', '10 PEOPLE', 'CONFIDENCE ∞'];
    const sizes = labels.map(txt => ({ w: measureTXTWidth(txt, 29) + 54, h: 66 }));
    arrangeRow(sizes, { cx: W * .62, y: H * .34, gap: 26, vanchor: 'middle' }).forEach((box, i) => {
      const p = ease(clamp01(cardP * 1.25 - i * .13));
      if (!p) return;
      acetate(labels[i], box.x + box.w / 2, box.y + box.h / 2, { p, size: 29, maxW: box.w + 20, edge: i === 2 ? CORP.red : CORP.teal, rot: (i - 1) * .018 });
    });
    acetate('DARTMOUTH\nSUMMER 1956', W * .61, H * .49, { p: rv(o, 0, 1.5), size: 34, maxW: 390, edge: CORP.orange, rot: -.018 });
    monoTXT('CONFIDENCE STATUS: ACTIVE', W * .47, H * .61, 21, CORP.red, 'left', rv(o, 2, 2.2));
    monoTXT('NEXT WORD: probably “AI”', W * .47, H * .66, 21, CORP.teal, 'left', rv(o, 4, 2.2));
  });
  cornerSlate('HCS AV DEPARTMENT', 'ORIENTATION FILM 7-B', 34, 28, 1);
  tapeMeta('REV. 1956 → 2022', W - 34, 42, 1);
  captionScrim(.32); analogFinish(o, .016, .16);
}

function scDartmouth(o) {
  const zoomin = lerp(.82, 1.92, easeInOut(o.p));
  focusCam(o, -72.288, 43.704, W * .42, H * .51, zoomin, zoomin, () => {
    corpBG(o, { top: '#aeb08b', bottom: '#6d674f', floorY: .78, noPanels: true });
    mapBase(o, { dim: .04, warm: .12, waves: 28, texture: 46, relief: 'hachure', coastHalo: .06, graticule: .028, grain: .06 });
    cityMark('dartmouth', rv(o, 5, 2), { capital: true }); cityMark('newyork', rv(o, 10, 1.6));
    flowPath(mapX(-72.288), mapY(43.704), mapX(-72.8), mapY(42.15), mapX(-74.006), mapY(40.713), CORP.red, 7, rv(o, 10, 1.7), o, 'hanover-ny');
    const route = arcPath(cubicPoly(mapX(-72.288), mapY(43.704), mapX(-72.8), mapY(42.15), mapX(-74.2), mapY(41.7), mapX(-74.006), mapY(40.713), 34));
    const q = rv(o, 10, 1.45);
    if (q > 0 && q < 1.02) {
      const [px, py] = route.pointAt(clamp01(q)), [tx, ty] = route.tangentAt(clamp01(q));
      g.save(); g.translate(px, py); g.rotate(Math.atan2(ty, tx)); SHAPE([[0, -10], [24, 0], [0, 10], [6, 0]], CORP.orange); g.restore();
    }
  }, { x0: -48, x1: 0, punch: .005, driftX: 1.5, driftY: 1.5 });
  trainingSlide(W * .61, H * .1, W * .33, H * .62, 'DARTMOUTH', { titleSize: 48, accent: CORP.olive });
  slideTXT('1956', W * .775, H * .32, 86, CORP.orange);
  acetate('WORKSHOP PROPOSAL\nMcCarthy · Minsky\nRochester · Shannon', W * .775, H * .43, { p: rv(o, 6, 1.7), size: 25, maxW: 400, edge: CORP.teal, rot: .012 });
  acetate('THE PROPOSAL:\nMACHINES COULD SIMULATE\nEVERY ASPECT OF LEARNING', W * .775, H * .61, { p: rv(o, 7, 1.7), size: 24, maxW: 430, edge: CORP.orange, rot: -.012 });
  filingCabinet(W * .055, H * .48, W * .15, H * .28, ['AI', '1956'], rv(o, 5, 1.6));
  drawTrainer07(W * .13, H * .92, .58, { t: o.t, look: 1, blink: (o.t % 4.3) < .1, mouth: mouthFor('M', o), pointing: true });
  drawConsultant10(W * .91, H * .91, .56, { t: o.t, look: -1, blink: (o.t % 4.6) < .1, mouth: mouthFor('E', o), gesture: true });
  drawToken1(W * .57, H * .54, .58, { t: o.t, mouth: mouthFor('A', o), era: 'card', label: 'FUND' });
  monoTXT('FUNDING REQUEST: APPROVED', W * .63, H * .68, 19, CORP.red, 'left', rv(o, 9, 2.2));
  kwEmbed(o.t, 8, ['AI'], { y: 156, size: 56 });
  captionScrim(.3); analogFinish(o, .015, .15);
}

function scWinter(o) {
  cam(o, { z0: 1.0, z1: 1.045, x0: 9, x1: -9, cy: H * .54, punch: .007, driftX: 2 }, () => {
    corpBG(o, { top: '#9b9b8e', bottom: '#59564b', floorY: .75 });
    const dim = .16 + rv(o, 15, 1.4) * .2;
    g.save(); g.globalAlpha = dim; g.fillStyle = '#293038'; g.fillRect(0, 0, W, H); g.restore();
    trainingTable(W * .06, H * .62, W * .48, H * .16);
    crtTerminal(W * .09, H * .21, W * .4, H * .43, ['USER  : I FEEL SAD', 'ELIZA : WHY DO YOU FEEL SAD?', 'USER  : NO ONE LISTENS', 'ELIZA : TELL ME MORE'], rv(o, 11, 1.2));
    drawToken1(W * .41, H * .61, .5, { t: o.t, mouth: mouthFor('A', o), era: 'terminal', label: 'ELIZA' });
    acetate('ELIZA effect\nUsers felt heard\nthough the program did not understand', W * .58, H * .5, { p: rv(o, 12, 1.5), size: 24, maxW: 430, edge: CORP.teal });
    filingCabinet(W * .8, H * .37, W * .13, H * .31, ['ALPAC', '1973'], 1);
    drawConsultant10(W * .85, H * .91, .5, { t: o.t, look: -1, blink: (o.t % 3.9) < .1, mouth: mouthFor('E', o), gesture: true });
    drawTrainer07(W * .94, H * .91, .42, { t: o.t, look: -1, blink: (o.t % 4.7) < .1, mouth: 0 });
  });
  acetate('ALPAC · 1966\nMACHINE TRANSLATION\nFUNDING REVIEW', W * .53, H * .18, { p: rv(o, 14, 1.6), size: 25, maxW: 410, edge: CORP.red, rot: .015 });
  acetate('LIGHTHILL REPORT · 1973\nBASIC RESEARCH\nUNDER CRITICISM', W * .78, H * .18, { p: rv(o, 15, 1.6), size: 23, maxW: 420, edge: CORP.red, rot: -.016 });
  const lightsOut = rv(o, 15, 1.2);
  if (lightsOut) for (let i = 0; i < 3; i++) {
    g.save(); g.globalAlpha = lightsOut * .18;
    g.fillStyle = '#111'; g.fillRect(W * (.08 + i * .24), 0, W * .18, H * .12); g.restore();
  }
  monoTXT('EMPATHY: SIMULATED', W * .1, H * .16, 21, CORP.green, 'left', rv(o, 13, 2.1));
  kwEmbed(o.t, 15, ['funding'], { y: 156, size: 62 });
  cornerSlate('TRAINING ROOM B', 'FUNDING REVIEW INSERT', 34, 28, 1);
  captionScrim(.34); analogFinish(o, .018, .18);
}

function scExpertBust(o) {
  cam(o, { z0: 1.0, z1: 1.06, x0: -12, x1: 14, cy: H * .54, punch: .009, driftX: 2 }, () => {
    corpBG(o, { floorY: .75 });
    slideTXT('1987', W * .16, H * .2, 94, 'rgba(35,27,22,.18)', 'center');
    pullDownChart(W * .09, H * .18, W * .43, H * .39, ['CONFIDENCE INDEX', 'EXPERT SYSTEMS'], 1, { size: 30, drop: 1 });
    const gx = W * .13, gy = H * .32, gw = W * .31, gh = H * .18;
    LINE([[gx, gy + gh], [gx + gw, gy + gh]], 4); LINE([[gx, gy], [gx, gy + gh]], 4);
    const pts = [[gx, gy + gh * .16], [gx + gw * .3, gy + gh * .1], [gx + gw * .48, gy + gh * .36], [gx + gw * .68, gy + gh * .72], [gx + gw, gy + gh * .92]];
    const path = arcPath(pts), mp = MARKET_P(o.t);
    if (mp > 0) {
      const shown = path.slicePts(0, mp);
      g.save(); g.strokeStyle = CORP.red; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); shown.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
      const [mx, my] = path.pointAt(mp); CIRC(mx, my, 11, CORP.orange, 4);
    }
    const rules = ['IF market = hot\nTHEN confidence++', 'IF rule = missing\nTHEN hire expert', 'IF budget = gone\nTHEN winter'];
    const sizes = rules.map(() => ({ w: 262, h: 96 }));
    arrangeRow(sizes, { cx: W * .72, y: H * .24, gap: 18 }).forEach((box, i) => {
      const p = rv(o, 16 + Math.min(i, 1), 1.5);
      if (p) acetate(rules[i], box.x + box.w / 2, box.y + box.h / 2, { p, size: 20, maxW: 262, edge: i === 2 ? CORP.red : CORP.olive, rot: (i - 1) * .014 });
    });
    trainingTable(W * .58, H * .67, W * .34, H * .13);
    flipChart(W * .59, H * .38, W * .22, H * .28, ['BUSINESS', 'WILL BE', 'SMART'], rv(o, 16, 1.5), { size: 27 });
    drawConsultant10(W * .87, H * .91, .68, { t: o.t, look: -1, blink: (o.t % 4.1) < .1, mouth: mouthFor('E', o), gesture: true });
    drawToken1(W * .62, H * .63, .55, { t: o.t, mouth: mouthFor('A', o), era: 'floppy', label: 'RISK' });
    drawTrainer07(W * .08, H * .91, .55, { t: o.t, look: 1, blink: (o.t % 4.4) < .1, mouth: mouthFor('M', o) });
  });
  const needle = CONFIDENCE_P(o.t);
  acetate(`CONFIDENCE\n${Math.round(needle * 100)}%`, W * .39, H * .53, { p: 1, size: 32, maxW: 260, edge: needle < .3 ? CORP.red : CORP.orange, rot: -.02 });
  monoTXT('RISK WORD DETECTED', W * .13, H * .64, 21, CORP.red, 'left', rv(o, 18, 2.2));
  kwEmbed(o.t, 17, ['ten years'], { y: 156, size: 62 });
  cornerSlate('SALES ENABLEMENT', 'EXPERT SYSTEMS UNIT', 34, 28, 1);
  captionScrim(.33); analogFinish(o, .016, .17);
}

function scRevival(o) {
  const cs = planeKeys(REVIVAL_CAM_KEYS, o.st, .15);
  corpBG(o, { floorY: .76 });
  plane(cs, 12, () => {
    trainingTable(W * .05, H * .65, W * .5, H * .15);
    corpChessboard(W * .1, H * .33, 48, 1 - rv(o, 22, 1.1) * .45);
    mainframeCabinet(W * .35, H * .23, W * .14, H * .43, 'deepblue');
    drawTrainer07(W * .77, H * .91, .5, { t: o.t, look: -1, blink: (o.t % 4.1) < .1, mouth: mouthFor('M', o) });
    drawConsultant10(W * .91, H * .91, .55, { t: o.t, look: -1, blink: (o.t % 4.3) < .1, mouth: mouthFor('E', o), gesture: true });
    drawToken1(W * .49, H * .65, .52, { t: o.t, mouth: mouthFor('A', o), era: 'chess', label: 'E4' });
  });
  const deepP = 1 - rv(o, 22, .25);
  if (deepP > 0) {
    slideTXT('1997 · DEEP BLUE', W * .3, H * .13, 42, CORP.ink);
    slideTXT('Machines do not sleep. People do.', W * .3, H * .18, 23, CORP.brown);
    acetate('200,000,000\nPOSITIONS / SECOND', W * .24, H * .25, { p: rv(o, 21, 1.6) * deepP, size: 29, maxW: 390, edge: CORP.teal, rot: .012 });
  }
  const an = rv(o, 22, 1.25);
  if (an) {
    g.save(); g.globalAlpha = an;
    trainingSlide(W * .51, H * .17, W * .4, H * .51, '2012 · ALEXNET', { titleSize: 39, accent: CORP.teal });
    slideTXT('INPUT  →  LEARN  →  RECOGNIZE', W * .71, H * .3, 24, CORP.brown);
    const cats = Array.from({ length: 8 }, (_, i) => ({ w: 68, h: 68, i }));
    arrangeGrid(cats, { cx: W * .62, y: H * .37, cols: 4, gapX: 16, gapY: 16 }).forEach((box, i) => catSlideIcon(box.x + 34, box.y + 28, .66, 'alex.' + i, ease(clamp01(an * 1.3 - i * .04))));
    const xs = [W * .76, W * .84, W * .8];
    xs.forEach((xx, li) => { for (let j = 0; j < 4; j++) CIRC(xx, H * .42 + j * 43, 9, li === 1 ? CORP.orange : CORP.teal, 3); });
    for (let j = 0; j < 4; j++) {
      attentionConnector([xs[0], H * .42 + j * 43], [xs[1], H * .42 + ((j + 1) % 4) * 43], W * .8, H * .32, an, `a${j}`);
      attentionConnector([xs[1], H * .42 + j * 43], [xs[2], H * .5], W * .82, H * .47, an, `b${j}`);
    }
    slideTXT('LEARNED FROM DATA', W * .71, H * .64, 26, CORP.ink);
    drawToken1(W * .57, H * .66, .48, { t: o.t, mouth: mouthFor('A', o), era: 'pixel', label: 'CAT' });
    g.restore();
  }
  monoTXT('CAT IMAGE: SCIENTIFICALLY IMPORTANT', W * .52, H * .72, 20, CORP.red, 'left', rv(o, 23, 2.2));
  cornerSlate('REVISED FOOTAGE', 'COMPUTE DIVISION', 34, 28, 1);
  captionScrim(.33); analogFinish(o, .017, .17);
}

function scAlphaGo(o) {
  corpBG(o, { floorY: .76 });
  const mapIn = rv(o, 27, 1.2), transIn = rv(o, 28, 1.3);
  const boardA = 1 - clamp01(mapIn * 2.4);
  if (boardA > 0) {
    g.save(); g.globalAlpha = boardA;
    slideTXT('2016 · ALPHAGO', W * .38, H * .12, 44, CORP.ink);
    slideTXT('Seoul — two colors of stone, facing the future.', W * .38, H * .17, 23, CORP.brown);
    trainingTable(W * .08, H * .62, W * .52, H * .16);
    RRECT(W * .14, H * .24, 390, 390, 5, '#b7834d', 5);
    const cell = 26, bx = W * .17, by = H * .28;
    g.save(); g.strokeStyle = '#2a1b12'; g.lineWidth = 2.5;
    for (let i = 0; i < 13; i++) {
      g.beginPath(); g.moveTo(bx, by + i * cell); g.lineTo(bx + 12 * cell, by + i * cell); g.stroke();
      g.beginPath(); g.moveTo(bx + i * cell, by); g.lineTo(bx + i * cell, by + 12 * cell); g.stroke();
    }
    g.restore();
    const stones = [[3,3,0],[4,4,1],[5,5,0],[7,7,1],[8,4,0],[6,8,1],[9,9,0],[4,8,1],[10,6,0],[6,3,1]];
    stones.forEach(([cx, cy, wh], i) => corpGoStone(bx + cx * cell, by + cy * cell, wh, clamp01(rv(o, 25, 1.5) * 1.4 - i * .04)));
    const m37x = bx + 7 * cell, m37y = by + 5 * cell;
    corpGoStone(m37x, m37y, 0, rv(o, 25, 1.2));
    circumscribe(m37x - 23, m37y - 23, 46, 46, clamp01((o.t - atWord(25, 'AlphaGo')) / 1.8), { seed: 'corp.move37' });
    drawEmployee(W * .68, H * .91, .5, { t: o.t, phase: .2, look: -1 });
    drawEmployee(W * .76, H * .91, .47, { t: o.t, phase: 1.1, look: -1, alpha: .82 });
    drawConsultant10(W * .88, H * .91, .6, { t: o.t, look: -1, blink: (o.t % 4.2) < .1, mouth: mouthFor('E', o), gesture: true });
    acetate('200,000,000+\nVIEWERS', W * .65, H * .29, { p: rv(o, 26, 1.5), size: 31, maxW: 330, edge: CORP.orange, rot: .018 });
    g.restore();
  }
  if (mapIn) {
    g.save(); g.globalAlpha = mapIn;
    focusCam(o, 20, 34, W * .5, H * .52, .88, .9, () => {
      mapBase(o, { dim: .06, waves: 40, texture: 48, relief: 'hachure', coastHalo: .07, graticule: .028, grain: .08 });
      cityMark('dartmouth', 1, { capital: true }); cityMark('newyork', 1); cityMark('seoul', rv(o, 27, 1.5), { capital: true });
      flowPath(mapX(-72.288), mapY(43.704), mapX(-35), mapY(61), mapX(-74.006), mapY(40.713), CORP.red, 6, 1, o, 'corp-journey-local');
      flowPath(mapX(-74.006), mapY(40.713), mapX(10), mapY(63), mapX(126.978), mapY(37.566), CORP.orange, 8, rv(o, 27, 1.45), o, 'corp-ny-seoul');
      labelPlate('DARTMOUTH', mapX(-72.288), mapY(43.704) - 34, 21, CORP.cream, CORP.orange);
      labelPlate('NEW YORK', mapX(-74.006), mapY(40.713) + 34, 21, CORP.cream, CORP.orange);
      labelPlate('SEOUL', mapX(126.978), mapY(37.566) - 34, 21, CORP.cream, CORP.orange);
    }, { punch: .004, driftX: 1.5, driftY: 1.5 });
    acetate('GLOBAL ADOPTION ROUTE\nFUNDING · DISAPPOINTMENT\nEXPENSIVE MACHINES', W * .18, H * .2, { p: mapIn, size: 24, maxW: 390, edge: CORP.teal, rot: -.012 });
    g.restore();
  }
  if (transIn) {
    g.save(); g.globalAlpha = transIn;
    trainingSlide(W * .25, H * .16, W * .5, H * .52, '2017 · TRANSFORMER', { titleSize: 40, accent: CORP.orange });
    const tokens = ['attention', 'is', 'all', 'you', 'need'];
    const positions = arrangeRow(tokens.map(txt => ({ w: measureMono(txt, 23) + 42, h: 50 })), { cx: W * .5, y: H * .44, gap: 26, vanchor: 'middle' });
    positions.forEach((b, i) => {
      const p = ease(clamp01(transIn * 1.35 - i * .06));
      if (!p) return;
      RRECT(b.x, b.y, b.w, b.h, 5, 'rgba(240,228,200,.94)', 4);
      monoTXT(tokens[i], b.x + b.w / 2, b.y + 33, 21, CORP.ink, 'center', 700);
    });
    for (let i = 0; i < positions.length; i++) for (let j = i + 1; j < positions.length; j++) {
      const a = positions[i], b = positions[j];
      attentionConnector([a.x + a.w / 2, a.y + a.h / 2], [b.x + b.w / 2, b.y + b.h / 2], W * .5, H * .27, transIn * .75, `tr${i}${j}`);
    }
    slideTXT('Word relationships, computed in parallel', W * .5, H * .59, 25, CORP.brown);
    drawToken1(W * .5, H * .67, .56, { t: o.t, mouth: mouthFor('A', o), era: 'vector', label: 'ATTN' });
    monoTXT('TITLE PROPOSAL: PLEASE PAY ATTENTION', W * .37, H * .73, 19, CORP.red, 'left', rv(o, 29, 2.1));
    g.restore();
  }
  cornerSlate('GLOBAL SYSTEMS', 'RESEARCH INSERT', 34, 28, 1);
  captionScrim(.34); analogFinish(o, .017, .17);
}

function scModern(o) {
  cam(o, { z0: 1.0, z1: 1.05, x0: 10, x1: -12, cy: H * .54, punch: .007, driftX: 2 }, () => {
    corpBG(o, { floorY: .75 });
    trainingSlide(W * .06, H * .15, W * .43, H * .55, 'ChatGPT · 30 NOV 2022', { titleSize: 33, accent: CORP.teal });
    const chat = [
      ['USER', 'Write my resignation email'],
      ['AI', 'Certainly. Here are seven drafts.'],
      ['USER', 'Will AI take my job?'],
      ['AI', 'Predicting your next question...'],
    ];
    chat.forEach((row, i) => {
      const p = rv(o, 30, 1.45) * clamp01((o.st - i * .42) / .35);
      if (!p) return;
      const bx = row[0] === 'AI' ? W * .15 : W * .1, by = H * .28 + i * H * .092, bw = row[0] === 'AI' ? 530 : 500;
      g.save(); g.globalAlpha = clamp01(p);
      RRECT(bx, by, bw, 52, 5, row[0] === 'AI' ? 'rgba(156,207,112,.32)' : 'rgba(63,117,112,.24)', 3);
      monoTXT(row[0], bx + 14, by + 21, 15, row[0] === 'AI' ? CORP.green : CORP.teal, 'left', 700);
      fitTXT(row[1], bx + 18, by + 43, bw - 36, 25, CORP.ink, 'left', 650);
      g.restore();
    });
    const explain = rv(o, 32, 1.3);
    trainingSlide(W * .52, H * .15, W * .3, H * .5, explain ? 'LLM MACHINE' : 'NEXT TOKEN', { titleSize: 34, accent: CORP.orange, p: .96 });
    const pts = cubicPoly(W * .55, H * .43, W * .59, H * .31, W * .71, H * .55, W * .78, H * .39, 36);
    const belt = arcPath(pts);
    g.save(); g.strokeStyle = 'rgba(201,107,50,.55)'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.restore();
    ['the', 'next', 'word'].forEach((txt, i) => {
      const q = (explain * .65 + loopP(o.t * .18 + i / 3, 1)) % 1;
      const [px, py] = belt.pointAt(q), [tx, ty] = belt.tangentAt(q);
      g.save(); g.translate(px, py); g.rotate(Math.atan2(ty, tx) * .12);
      RRECT(-38, -24, 76, 48, 4, 'rgba(240,228,200,.94)', 4);
      fitTXT(txt, 0, 8, 56, 24, CORP.ink, 'center', 800);
      g.restore();
    });
    monoTXT('context → next token → context', W * .67, H * .31, 20, CORP.teal, 'center', explain);
    drawTrainer07(W * .9, H * .91, .67, { t: o.t, look: -1, blink: (o.t % 3.7) < .1, mouth: mouthFor('M', o) });
    drawToken1(W * .72, H * .55, .64, { t: o.t, mouth: mouthFor('A', o), era: 'chat', label: 'next' });
    drawEmployee(W * .1, H * .91, .45, { t: o.t, phase: .4, alpha: .85 });
    drawEmployee(W * .18, H * .91, .43, { t: o.t, phase: 1.2, alpha: .78, flip: true });
    monoTXT('NOT TAKING YOUR JOB — PREDICTING “I QUIT”', W * .35, H * .72, 20, CORP.red, 'left', rv(o, 33, 2.2));
  });
  selHL('Will it take my job?', W * .29, H * .52, rv(o, 31, 1.5), { size: 30, color: CORP.ink });
  const endP = rv(o, 34, 1.25);
  if (endP) {
    g.save(); g.globalAlpha = endP * .82; g.fillStyle = '#2b2119'; g.fillRect(0, 0, W, H); g.restore();
    g.save(); g.globalAlpha = endP;
    trainingSlide(W * .25, H * .16, W * .5, H * .52, 'END OF ORIENTATION', { titleSize: 39, accent: CORP.red });
    slideTXT('NEW DEFINITION', W * .5, H * .39, 54, CORP.ink);
    slideTXT('DUE IN 10 YEARS', W * .5, H * .49, 62, CORP.orange);
    acetate('Training will notify you\nwhen the new definition is ready', W * .5, H * .56, { p: endP, size: 26, maxW: 430, edge: CORP.teal });
    drawToken1(W * .78, H * .57, .52, { t: o.t, mouth: mouthFor('A', o), era: 'chat', label: 'soon' });
    g.restore();
  }
  kwEmbed(o.t, 32, ['token'], { y: 156, size: 60 });
  kwEmbed(o.t, 36, ['ten years'], { y: 156, size: 62 });
  cornerSlate('FINAL REVISION', 'EMPLOYEE QUESTIONS', 34, 28, 1 - endP);
  captionScrim(.34); analogFinish(o, .018, .18);
}

const SC = [
  [5, scColdOpen], [11, scDartmouth], [16, scWinter], [20, scExpertBust],
  [25, scRevival], [30, scAlphaGo], [Infinity, scModern],
];
defineScenes(SC);
defineTransitions({
  5: { type: 'flash', dur: .24, color: '240,228,200' },
  11: { type: 'ink', dur: .3, color: '120,96,62' },
  16: { type: 'flash', dur: .2, color: '240,228,200' },
  20: { type: 'flash', dur: .22, color: '201,107,50' },
  25: { type: 'ink', dur: .3, color: '90,74,53' },
  30: { type: 'flash', dur: .22, color: '156,207,112' },
});
setFootnote(FOOTNOTE_TEXT);

sfxCue('tapestop', 2, { gain: .7 });
sfxCue('flick', 5, { gain: .8 });
sfxCue('snap', 9, { gain: .7 });
sfxCue('shh', 15, { gain: .75 });
sfxCue('tapestop', 19, { gain: .8 });
sfxCue('blip', 22, { gain: .8 });
sfxWord('click', 25, 'AlphaGo', { gain: .8 });
sfxCue('whoosh-low', 27, { gain: .8 });
sfxCue('pop', 29, { gain: .8 });
sfxWord('click', 30, 'ChatGPT', { gain: .75 });
sfxCue('bell', 36, { gain: .85 });
