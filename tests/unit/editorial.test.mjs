/**
 * @file tests/unit/editorial.test.mjs — grapheme splitting for Thai text and prog-0
 * null-canvas safety of the editorial drawing devices. Drawing itself is golden-covered.
 * Run: node --test tests/unit/editorial.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { splitGraphemes, typeBold, selHL } = loadScripts(
  ['core/base.js', 'features/editorial.js'],
  ['splitGraphemes', 'typeBold', 'selHL']
);

test('dependent vowels and tone marks stay glued to their base consonant', () => {
  assert.deepEqual(splitGraphemes('กิน'), ['กิ', 'น'], 'Unicode clusters ก+ิ together');
  assert.deepEqual(splitGraphemes('การ์ตูน'), ['ก', 'า', 'ร์', 'ตู', 'น'], 'tone mark never separates');
});

test('clusters never split combining marks anywhere in a string', () => {
  for (const txt of ['เมื่อไร', 'การ์ตูน', 'ทดสอบ', 'เสียงชู่ห์']) {
    assert.equal(splitGraphemes(txt).join(''), txt, 'joining clusters reproduces the input exactly');
    for (const ch of splitGraphemes(txt)) {
      assert.ok(!/^[ิีึืุู็่้๊๋์ํ]/.test(ch), `no cluster starts with a bare combining mark: ${JSON.stringify(ch)}`);
    }
  }
});

test('splitGraphemes is deterministic and handles empty input', () => {
  assert.deepEqual(splitGraphemes('ทดสอบ'), splitGraphemes('ทดสอบ'));
  assert.deepEqual(splitGraphemes(''), []);
});

test('typeBold with prog 0 draws nothing and never touches the null canvas', () => {
  assert.doesNotThrow(() => typeBold('หัวข้อ', 540, 700, 0));
});

test('selHL with prog 0 draws nothing and never touches the null canvas', () => {
  assert.doesNotThrow(() => selHL('วลีสำคัญ', 540, 900, 0));
});

test('negative progress is clamped to nothing', () => {
  assert.doesNotThrow(() => typeBold('หัวข้อ', 540, 700, -2));
  assert.doesNotThrow(() => selHL('วลี', 540, 900, -1));
});
