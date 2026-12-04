/**
 * @file determinism.test.mjs — enforces the Determinism Law of AGENTS.md: render(t) is a pure function of t.
 * Same time, same pixels, in any process and any frame set. Visual regression compares committed golden stills;
 * missing goldens fail unless AIYU_WRITE_GOLDENS=1 initializes them after an intentional visual change.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, rmSync, readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, npmInstall, npmRun, PY } from '../helpers/proc.mjs';
import { launchBrowser, resolvePlaywright } from '../../engine/lib/playwright-env.mjs';
import { openRenderPage } from '../../engine/lib/render-page.mjs';
import { shutterSamples, tapWeights, blendFrameInPage } from '../../engine/lib/motion-blur.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(here, '..', '..');
const PROJ = path.join(here, '.tmp-determinism');
const GOLDENS = path.join(here, 'fixtures', 'golden');
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const render = (...args) => run(process.execPath, ['engine/render.mjs', ...args], PROJ);
const still = t => path.join(PROJ, 'stills', `t${t.toFixed(3)}.jpg`);

async function compareJpegPair(fileA, fileB) {
  const browser = await launchBrowser(resolvePlaywright(PROJ));
  try {
    const page = await browser.newPage();
    const a = readFileSync(fileA).toString('base64'), b = readFileSync(fileB).toString('base64');
    return await page.evaluate(async ({ a, b, kind }) => {
      const load = data => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = 'data:image/' + kind + ';base64,' + data;
      });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      if (ia.width !== ib.width || ia.height !== ib.height) return { meanDiff: 999, changedFrac: 1, widthA: ia.width, widthB: ib.width };
      const cv = document.createElement('canvas');
      cv.width = ia.width; cv.height = ia.height;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(ia, 0, 0);
      const da = cx.getImageData(0, 0, cv.width, cv.height).data;
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.drawImage(ib, 0, 0);
      const db = cx.getImageData(0, 0, cv.width, cv.height).data;
      let sum = 0, changed = 0, count = 0;
      for (let i = 0; i < da.length; i += 16) { // every fourth pixel, RGB channels
        const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3;
        sum += d; count++;
        if (d > 8) changed++;
      }
      return { meanDiff: sum / count, changedFrac: changed / count };
    }, { a, b, kind: fileA.endsWith('.png') ? 'png' : 'jpeg' });
  } finally {
    await browser.close();
  }
}

const FIXTURE_STYLE = `definePeople({ walker: { skin: '#B97B50', skinShade: '#9A6340', hair: '#211B18', cloth: '#8F3F34', sash: '#D6A03D', hairStyle: 'topknot' } });
defineCharacters({ host: { skin: '#d9a06e', hair: '#7d8087', top: '#1c1c20', bot: '#25262c', hs: 'jensen', jacket: true } });
SUB_KARAOKE = true;
const GLOBE_FIX = { cx: 540, cy: 640, r: 330, spin: .18, face: [13.7, 100.5] };
function scA(o) {
  cam(o, { z0: 1.03, z1: 1.09, cy: 980, punch: .014, driftX: 4 }, () => {
    skyStops([[0, '#151B2F'], [.42, '#342D45'], [.68, '#87513C'], [.82, '#D99154']], 0, 1240);
    hillsLayer(1162, 130, 3, mixHex('#2A1E16', '#87513C', .72));
    waterBody(1244, '#243846', '#0B1720');
    ripples(1256, 1620, o.t, 5);
    motes(12, 400, 1200, o.t, 7);
    dotGlobe(GLOBE_FIX, o.t, { land: '#e8d9b0', ocean: .1, glow: '216,190,140' });
    globeArc(GLOBE_FIX, o.t, [13.75, 100.5], [35.68, 139.69], rv(o, 1), { color: '#e8a24a' });
    globeMark(GLOBE_FIX, o.t, [35.68, 139.69], rv(o, 1), { color: '#ffd166' });
    personTH('walker', { x: 540, y: 1560, scale: .9, t: o.t, walk: true, walkSpeed: 1.6, mouth: mouthFor('M', o) });
  });
  sketchArrow(200, 700, 500, 900, { seed: 9001, rough: 1.2, boil: 3, t: o.t });
  kwEmbed(o.t, 0, ['สวัสดีครับ'], { y: 420 });
  // layout algebra coverage (spec 4.5): measure-first row placement, no hand-tuned pixels
  const chips = LAYOUT_CHIPS.map(c => ({ ...c, w: measureTXTWidth(c.txt, 44, '700') + 40, h: 64 }));
  arrangeRow(chips, { cx: 540, y: 1110, gap: 28 }).forEach((b, i) => {
    RRECT(b.x, b.y, b.w, b.h, 32, 'rgba(8,8,12,.55)');
    TXT(chips[i].txt, b.x + b.w / 2, b.y + b.h / 2 + 15, 44, '#e8dcc0', 'center', '700');
  });
  const tag = alignTo({ w: 190, h: 56 }, { x: 0, y: 0, w: W, h: H }, { h: 'right', v: 'top', dx: -42, dy: 220 });
  RRECT(tag.x, tag.y, tag.w, tag.h, 28, 'rgba(216,160,61,.25)');
  captionScrim(.5);
}
const LAYOUT_CHIPS = [{ txt: 'evidence' }, { txt: '1350' }, { txt: 'อยุธยา' }];
const TREE_FIX = { name: 'root', children: [
  { name: 'alpha', sub: '1350–1369', children: [{ name: 'leaf' }, { name: 'leaf2' }] },
  { name: 'beta', children: [{ name: 'leaf3' }] },
] };
// keyframe compiler coverage (spec 4.1): keys anchored to talk.js lines/words only, and the
// ramp spans the chunk boundaries at t=2/t=4 — the seam test IS the cross-chunk keyframe e2e
const RING = track([
  { at: atLine(1), v: 30 },
  { at: atWord(1, 'karaoke'), v: 95 },
  { at: atLine(2, .5), v: 60 },
]);
// arc-length path coverage (spec 4.2): constant-speed traveler, endpoints exact
const ROUTE = arcPath(cubicPoly(180, 860, 420, 730, 660, 990, 900, 860, 24));
function scB(o) {
  cam(o, { z0: 1.04, z1: 1.09, cy: 1000, punch: .02, driftX: 4 }, () => {
    wall('#101623', '#05070d');
    rain(.07, 20, o.t);
    treeDiagram({ data: TREE_FIX, x0: 120, x1: 960, y0: 300, y1: 1000 }, rv(o, 1), { line: '#c8a24a' });
    person('host', { x: 540, y: 1600, scale: 1, t: o.t, look: 1, mouth: mouthFor('H', o) });
    const rr = RING(o.t);
    if (g) {
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(255,209,102,.85)';
      g.beginPath();
      g.arc(540, 650, rr, 0, Math.PI * 2);
      g.stroke();
    }
    const [px, py] = ROUTE.pointAt(loopP(o.t, 4));
    const [tx, ty] = ROUTE.tangentAt(loopP(o.t, 4));
    if (g) {
      g.save();
      g.translate(px, py);
      g.rotate(Math.atan2(ty, tx));
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.moveTo(18, 0); g.lineTo(-12, -11); g.lineTo(-12, 11); g.closePath();
      g.fill();
      g.restore();
    }
  });
  captionScrim(.5);
}
defineScenes([[1, scA], [Infinity, scB]]);
setFootnote('determinism fixture');
`;

function writeFixture() {
  writeFileSync(path.join(PROJ, 'story', 'style.js'), FIXTURE_STYLE);
  const env = Array.from({ length: 30 }, (_, i) => +(0.2 + 0.6 * Math.abs(Math.sin(i / 3))).toFixed(3));
  const talk = { dur: 6, lines: [
    { i: 0, spk: 'M', t0: 0, dur: 2, txt: 'สวัสดีครับ hello world', env, words: [{ w: 'สวัสดีครับ', t0: 0.2, dur: 0.8 }, { w: 'hello', t0: 1.2, dur: 0.6 }] },
    { i: 1, spk: 'H', t0: 2, dur: 2, txt: 'ทดสอบ karaoke', env, words: [{ w: 'ทดสอบ', t0: 2.2, dur: 0.7 }, { w: 'karaoke', t0: 3.0, dur: 0.8 }] },
    { i: 2, spk: 'M', t0: 4, dur: 2, txt: 'I promise transparent', env, words: [
      { w: 'I', t0: 4.1, dur: 0.12 },
      { w: 'promise', t0: 4.24, dur: 0.34 },
      { w: 'transparent', t0: 4.64, dur: 0.72 },
    ] },
  ], wave: [], waveDur: 6 };
  writeFileSync(path.join(PROJ, 'talk.js'), 'const TALK=' + JSON.stringify(talk) + ';\n');
}

before(function () {
  rmSync(PROJ, { recursive: true, force: true });
  run(PY, [path.join(REPO, 'new-project.py'), PROJ], REPO);
  npmInstall(PROJ);
  npmRun('stub', [], PROJ);
  writeFixture();  // every render in this file uses the fixture — goldens must cover the karaoke/Thai/optional-module paths, not the English stub
});

after(() => { if (!process.env.AIYU_KEEP_WORKSPACES) rmSync(PROJ, { recursive: true, force: true }); });

test('rendering the same timestamp twice yields pixel-identical output', () => {
  render('stills', '5');
  const first = sha(still(5));
  render('stills', '5');
  assert.equal(sha(still(5)), first, 'DETERMINISM LAW VIOLATION: same t rendered different pixels — check for Math.random()/Date.now() in render paths');
});

test('a frame does not depend on the frames rendered before it (no hidden render state)', () => {
  render('stills', '1.5,3');
  const inSet = sha(still(3));
  render('stills', '3');
  assert.equal(sha(still(3)), inSet, 'frame depends on previously rendered frames');
});

test('different timestamps render different content (sanity)', () => {
  render('stills', '2,8');
  assert.notEqual(sha(still(2)), sha(still(8)));
});

test('golden stills stay within tolerant pixel drift (visual regression smoke)', async () => {
  const have = existsSync(GOLDENS) && readdirSync(GOLDENS).some(f => f.endsWith('.jpg'));
  const write = process.env.AIYU_WRITE_GOLDENS === '1';
  if (!have && !write) {
    assert.fail(`no golden stills in ${path.relative(REPO, GOLDENS)} — restore them from git, or run with AIYU_WRITE_GOLDENS=1 to write them after an intentional visual change`);
  }
  render('stills', '0.5,2,5,8');  // t=0.5: mid-word highlight on สวัสดีครับ — the only golden covering active Thai karaoke
  mkdirSync(GOLDENS, { recursive: true });
  if (write) {
    for (const f of ['t0.500.jpg', 't2.000.jpg', 't5.000.jpg', 't8.000.jpg']) copyFileSync(path.join(PROJ, 'stills', f), path.join(GOLDENS, f));
    return;
  }
  for (const g of readdirSync(GOLDENS)) {
    const metric = await compareJpegPair(path.join(PROJ, 'stills', g), path.join(GOLDENS, g));
    assert.ok(
      metric.meanDiff <= 8 && metric.changedFrac <= 0.15,
      `${g} pixel drift mean=${metric.meanDiff.toFixed(2)} changed=${(metric.changedFrac * 100).toFixed(1)}% — visual output changed; verify intentional, then refresh goldens with AIYU_WRITE_GOLDENS=1`
    );
  }
});

test('optional modules, sketch annotations, and karaoke render identically across processes and frame sets', () => {
  render('stills', '1.5,3.5');
  const first = { a: sha(still(1.5)), b: sha(still(3.5)) };
  render('stills', '1.5,3.5');
  assert.equal(sha(still(1.5)), first.a, 'optional-module frame differs across processes');
  assert.equal(sha(still(3.5)), first.b, 'karaoke frame differs across processes');
  render('stills', '3.5');
  assert.equal(sha(still(3.5)), first.b, 'frame differs when rendered alone');
});

test('parallel chunk frames are pixel-aligned with one serial render across the seam', () => {
  // the seam invariant end-to-end: the first frame of chunk B must be the same pixels as the
  // same timestamp inside one continuous serial render — parallel rendering must not shift time.
  render('video', '0,1', '--out=seam-serial');
  render('video', '0,0.5', '--out=seam-a');
  render('video', '0.5,1', '--out=seam-b');
  const probeFrames = f => Number(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', f], PROJ).trim());
  const serial = path.join(PROJ, 'out', 'seam-serial_0-1.mp4');
  const chunkA = path.join(PROJ, 'out', 'seam-a_0-0.5.mp4');
  const chunkB = path.join(PROJ, 'out', 'seam-b_0.5-1.mp4');
  assert.equal(probeFrames(serial), 30, 'serial 1s render must hold 30 frames');
  assert.equal(probeFrames(chunkA) + probeFrames(chunkB), 30, 'chunk frames must sum to the serial count — no frame lost or duplicated at the seam');
  const grab = (video, n, out) => run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-vf', "select='eq(n," + n + ")'", '-vframes', '1', out], PROJ);
  const serialFrame = path.join(PROJ, 'seam-serial-f15.png');
  const chunkFrame = path.join(PROJ, 'seam-chunk-f0.png');
  grab(serial, 15, serialFrame);   // t = 0.5 inside the serial render
  grab(chunkB, 0, chunkFrame);     // t = 0.5 as the first frame of the second chunk
  return compareJpegPair(serialFrame, chunkFrame).then(metric => {
    assert.ok(
      metric.meanDiff <= 8 && metric.changedFrac <= 0.15,
      `seam frame drift mean=${metric.meanDiff.toFixed(2)} changed=${(metric.changedFrac * 100).toFixed(1)}% — chunk rendering does not align with serial rendering at t=0.5`
    );
  });
});

test('motion blur accumulation is bit-exact deterministic and visibly different from the sharp frame', async () => {
  const browser = await launchBrowser(resolvePlaywright(PROJ));
  try {
    const pg = await openRenderPage(browser, { pageFile: path.join(PROJ, 'index.html'), query: '' });
    const t = 1.5; // scene A — walking person, ripples, spinning globe: guaranteed sub-frame motion
    const offsets = shutterSamples({ fps: 30, angle: 180, samples: 4 });
    const weights = tapWeights(4);
    assert.equal(await pg.evaluate(blendFrameInPage, { t, offsets, weights }), true, 'blend must complete');
    const shotA = await pg.screenshot({ type: 'png' });
    await pg.evaluate(blendFrameInPage, { t, offsets, weights });
    const shotB = await pg.screenshot({ type: 'png' });
    assert.equal(Buffer.compare(shotA, shotB), 0, 'DETERMINISM LAW VIOLATION: identical blur inputs produced different pixels');
    await pg.evaluate(tt => window.render(tt), t);
    const sharp = await pg.screenshot({ type: 'png' });
    assert.notEqual(Buffer.compare(sharp, shotA), 0, 'blurred frame identical to the sharp frame — accumulation did nothing');
  } finally {
    await browser.close();
  }
});

test('motion blur renders end-to-end through the CLI and stays seamless across chunk boundaries', async () => {
  render('video', '0,0.5', '--motion-blur=low', '--out=blur-a', '--force');
  render('video', '0.5,1', '--motion-blur=low', '--out=blur-b', '--force');
  const chunkA = path.join(PROJ, 'out', 'blur-a_0-0.5.mp4');
  const chunkB = path.join(PROJ, 'out', 'blur-b_0.5-1.mp4');
  assert.ok(existsSync(chunkA) && statSync(chunkA).size > 0, 'blurred chunk A missing/empty');
  assert.ok(existsSync(chunkB) && statSync(chunkB).size > 0, 'blurred chunk B missing/empty');
  // the shutter window of the first frame of chunk B reaches back across the boundary into chunk A's
  // time range — because render(t) is pure, those samples are evaluable everywhere and the seam cannot exist
  render('video', '0,1', '--motion-blur=low', '--out=blur-serial', '--force');
  const serial = path.join(PROJ, 'out', 'blur-serial_0-1.mp4');
  const grab = (video, n, out) => run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-vf', "select='eq(n," + n + ")'", '-vframes', '1', out], PROJ);
  grab(serial, 15, path.join(PROJ, 'blur-serial-f15.png'));   // t = 0.5 inside the serial blurred render
  grab(chunkB, 0, path.join(PROJ, 'blur-chunk-f0.png'));       // t = 0.5 as first frame of blurred chunk B
  const metric = await compareJpegPair(path.join(PROJ, 'blur-serial-f15.png'), path.join(PROJ, 'blur-chunk-f0.png'));
  assert.ok(
    metric.meanDiff <= 8 && metric.changedFrac <= 0.15,
    `blurred seam drift mean=${metric.meanDiff.toFixed(2)} changed=${(metric.changedFrac * 100).toFixed(1)}% — motion blur breaks chunk alignment at t=0.5`
  );
});

test('motion strip renders consecutive frames and a tiled sheet around a center time', () => {
  render('strip', '3,2');
  const dir = path.join(PROJ, 'strips');
  // center t=3 radius 2 → frame 90 ± 2 = frames 88..92 on the 30fps grid
  const expected = [88, 89, 90, 91, 92].map(f => `t${(f / 30).toFixed(3)}.jpg`);
  for (const name of expected) assert.ok(existsSync(path.join(dir, name)) && statSync(path.join(dir, name)).size > 0, `strip frame ${name} missing`);
  const sheet = path.join(dir, 'strip-t3.000.jpg');
  assert.ok(existsSync(sheet) && statSync(sheet).size > 0, 'strip sheet missing');
});
