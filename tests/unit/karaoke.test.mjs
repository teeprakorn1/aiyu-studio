/**
 * @file tests/unit/karaoke.test.mjs — karaoke word-mapping helpers from features/subtitles.js.
 * Run: node --test tests/unit/karaoke.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const ctx = {
  font: '',
  measureText(text) {
    const size = Number(this.font.match(/(\d+)px/)?.[1] || 52);
    return { width: String(text).length * size * 0.5 };
  },
};
globalThis.document = { getElementById: () => ({ getContext: () => ctx }) };
const env = loadScripts(['core/base.js', 'core/registry.js', 'core/motion.js', 'features/subtitles.js'], ['karaokeMap', 'karaokeActiveIdx', 'karaokeSlices', 'layoutSubs', 'usesComplexSubScript', 'subVMetrics']);
delete globalThis.document;
const { karaokeMap, karaokeActiveIdx, karaokeSlices, layoutSubs, usesComplexSubScript, subVMetrics } = env;

const WORDS = [
  { w: 'This', t0: 0.1, dur: 0.3 },
  { w: 'is', t0: 0.45, dur: 0.2 },
  { w: 'demo', t0: 0.7, dur: 0.4 },
];

test('karaokeMap assigns chars to word indexes sequentially', () => {
  const map = karaokeMap('This is demo', WORDS);
  assert.equal(map[0], 0);   // T of This
  assert.equal(map[3], 0);   // s of This
  assert.equal(map[4], -1);  // space — unmatched, follows base styling
  assert.equal(map[5], 1);   // i of is
  assert.equal(map[8], 2);   // d of demo
});

test('karaokeMap tolerates words absent from text (subword mismatch)', () => {
  const map = karaokeMap('hello world', [{ w: 'zzz', t0: 0, dur: 1 }, { w: 'world', t0: 1, dur: 1 }]);
  assert.equal(map[6], 1);  // world still found after the missing word
  assert.equal(map[0], -1);
});

test('karaokeMap repeated words advance the search position', () => {
  const map = karaokeMap('go go', [{ w: 'go', t0: 0, dur: 1 }, { w: 'go', t0: 1, dur: 1 }]);
  assert.equal(map[0], 0);
  assert.equal(map[3], 1);  // second 'go' must map to the second word, not the first
});

test('karaokeActiveIdx tracks time-in-line with a small natural lead', () => {
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.0), -1);    // before the first word
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.12), 0);    // inside This (lead 0.04)
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.5), 1);     // inside is
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.62), 1);    // gap between words keeps last active
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.67), 2);    // lead pulls the next word in slightly early — intended
  assert.equal(karaokeActiveIdx(WORDS, 0, 0.75), 2);    // inside demo
  // non-zero line start: words are absolute, tline is relative
  assert.equal(karaokeActiveIdx(WORDS, 0.1, 0.02), 0);  // w.t0 - lineT0 = 0 <= tline+lead
});

test('karaokeActiveIdx never goes backwards', () => {
  assert.ok(karaokeActiveIdx(WORDS, 0, 0.8) >= karaokeActiveIdx(WORDS, 0, 0.5));
});

test('layoutSubs balances long lines across up to four rows', () => {
  const lay = layoutSubs('alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau');
  assert.equal(lay.rows.length, 4);
  assert.equal(lay.overflow, undefined);
  assert.ok(lay.rows.every(row => row.split(' ').length > 1), `unexpected one-word row: ${lay.rows.join(' / ')}`);
});

test('layoutSubs flags text that still cannot fit in four rows', () => {
  const text = Array.from({ length: 36 }, (_, i) => `word${i}`).join(' ');
  const lay = layoutSubs(text);
  assert.equal(lay.overflow, true);
  assert.ok(lay.rows.length > 4 || lay.maxWidth > 788);
});

test('karaokeSlices: nothing spoken before the first word or below index zero', () => {
  assert.equal(karaokeSlices([0, 0, -1, 1, 1], -1), null);
  assert.equal(karaokeSlices([-1, -1, -1], 2), null, 'unmapped row never highlights');
});

test('karaokeSlices: prefix and active word bounds track the spoken region', () => {
  // row chars: [w0 w0 - w1 w1 w1 - w2 w2] with word 1 active
  const ks = karaokeSlices([0, 0, -1, 1, 1, 1, -1, 2, 2], 1);
  assert.equal(ks.hiEnd, 6, 'spoken region ends after the last active-word char');
  assert.equal(ks.actStart, 3);
  assert.equal(ks.actEnd, 6);
});

test('karaokeSlices: active word in another row leaves a flat prefix only', () => {
  const ks = karaokeSlices([0, 0, 0, -1], 2);
  assert.equal(ks.hiEnd, 3);
  assert.equal(ks.actStart, null);
  assert.equal(ks.actEnd, null);
});

test('karaokeSlices: unmatched holes inside the spoken region stay inside the prefix', () => {
  const ks = karaokeSlices([0, -1, 0, 1], 1);
  assert.equal(ks.actStart, 3);
  assert.equal(ks.hiEnd, 4);
});

test('subVMetrics gives Thai lines taller rows and pills while Latin stays unchanged', () => {
  const th = subVMetrics('ข่าวด่วน', 52);
  const la = subVMetrics('Breaking news', 52);
  assert.equal(la.lineH, Math.round(52 * 1.18), 'Latin row spacing unchanged');
  assert.equal(la.pillH, Math.round(52 * 1.12), 'Latin pill height unchanged');
  assert.ok(th.lineH > la.lineH, 'Thai rows need wider spacing for above/below marks');
  assert.ok(th.pillH > la.pillH, 'Thai pills need more height for stacked vowels');
});

test('usesComplexSubScript detects Thai for script-aware subtitle metrics', () => {
  assert.equal(usesComplexSubScript('ข่าวด่วนจากสารขัณฑ์'), true);
  assert.equal(usesComplexSubScript('Breaking news from Sarakhan'), false);
});
