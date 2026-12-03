/**
 * @file base-text.test.mjs — measured multiline text and paper-card layout contracts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const draws = [];
const calls = [];
const ctx = {
  font: '',
  measureText: text => ({ width: Array.from(text).length * Number(/(\d+)px/.exec(ctx.font)[1]) * .5 }),
  fillText: (text, x, y) => draws.push({ text, x, y, font: ctx.font }),
  save: () => calls.push('save'),
  restore: () => calls.push('restore'),
  translate: (x, y) => calls.push(['translate', x, y]),
  rotate: angle => calls.push(['rotate', angle]),
  beginPath: () => calls.push('beginPath'),
  roundRect: (...args) => calls.push(['roundRect', ...args]),
  fill: () => calls.push('fill'),
  stroke: () => calls.push('stroke'),
  setLineDash: dash => calls.push(['dash', ...dash]),
};
globalThis.document = { getElementById: () => ({ getContext: () => ctx }) };
const { measureTXTWidth, measureTXTBlock, blockTXT, paperCard } = loadScripts(
  ['core/base.js', 'core/paper.js'],
  ['measureTXTWidth', 'measureTXTBlock', 'blockTXT', 'paperCard'],
);
delete globalThis.document;

test('measureTXTBlock measures explicit rows and shrinks to fit', () => {
  const layout = measureTXTBlock('wide row\nshort', 80, 40, 700, { min: 18 });
  assert.deepEqual(layout.lines, ['wide row', 'short']);
  assert.ok(layout.size < 40);
  assert.ok(layout.width <= 80);
  assert.equal(layout.height, layout.lineH * 2);
  assert.equal(layout.fits, true);
});

test('measureTXTWidth uses the requested font size and weight', () => {
  assert.equal(measureTXTWidth('four', 20, 500), 40);
  assert.match(ctx.font, /^500 20px/);
});

test('complex scripts get more vertical room than Latin at equal font size', () => {
  const latin = measureTXTBlock('two\nrows', 500, 30);
  const thai = measureTXTBlock('ภาษา\nไทย', 500, 30);
  assert.ok(thai.lineH > latin.lineH);
  assert.equal(thai.size, latin.size);
});

test('blockTXT vertically centers every row and returns the measured layout', () => {
  draws.length = 0;
  const layout = blockTXT('top\nbottom', 100, 200, 300, 30, '#fff');
  assert.equal(draws.length, 2);
  assert.equal(draws[0].y + draws[1].y, 400);
  assert.equal(layout.lines.length, 2);
});

test('paperCard sizes around the text, applies rotation and draws multiline copy', () => {
  draws.length = 0;
  calls.length = 0;
  const card = paperCard('MINISTER OF\nHOLES', 400, 500, { maxW: 260, rot: -.02 });
  assert.ok(card.w > 0 && card.h > 0);
  assert.equal(draws.length, 2);
  assert.ok(calls.some(call => Array.isArray(call) && call[0] === 'rotate' && call[1] === -.02));
  assert.ok(calls.some(call => Array.isArray(call) && call[0] === 'dash'));
  assert.equal(calls.at(-1), 'restore');
});

test('paperCard expands instead of clipping when text exceeds maxW at minSize', () => {
  const card = paperCard('very long label', 0, 0, { size: 18, minSize: 18, maxW: 20, padX: 10, stitch: false });
  assert.ok(card.w > 40, 'card width includes the full measured label plus padding');
  assert.equal(measureTXTBlock('very long label', 20, 18, 700, { min: 18 }).fits, false);
});

test('text layout rejects invalid dimensions and missing canvas context', () => {
  assert.throws(() => measureTXTBlock('text', 0, 30), TypeError);
  assert.throws(() => measureTXTBlock('text', 100, NaN), TypeError);
  const original = globalThis.g;
  globalThis.g = null;
  assert.throws(() => measureTXTWidth('text', 30), TypeError);
  assert.throws(() => measureTXTBlock('text', 100, 30), TypeError);
  assert.throws(() => paperCard('text', 0, 0), TypeError);
  globalThis.g = original;
});
