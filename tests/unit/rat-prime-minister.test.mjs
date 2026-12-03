/**
 * @file rat-prime-minister.test.mjs — structural tests for the bilingual v0.9.0 example overlay.
 * The overlay must stay rebuildable without media and the two language editions must remain
 * beat-compatible even though their jokes are adapted rather than translated literally.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EX = path.join(ROOT, 'examples', 'active', 'rat-prime-minister');
const LANGS = ['th', 'en'];
const read = (...parts) => readFileSync(path.join(...parts), 'utf8');
const rowsOf = lang => read(EX, lang, 'story', 'dialogue.txt')
  .trim().split('\n').map(row => {
    const [i, spk, txt] = row.split('|', 3);
    return { i: Number(i), spk, txt };
  });

test('both language editions have 24 contiguous lines and the same speaker sequence', () => {
  const byLang = Object.fromEntries(LANGS.map(lang => [lang, rowsOf(lang)]));
  for (const lang of LANGS) {
    assert.equal(byLang[lang].length, 24, `${lang} line count`);
    assert.deepEqual(byLang[lang].map(r => r.i), Array.from({ length: 24 }, (_, i) => i), `${lang} indexes`);
    assert.ok(byLang[lang].every(r => r.txt.trim().length >= 20), `${lang} dialogue rows must be real lines`);
  }
  assert.deepEqual(byLang.th.map(r => r.spk), byLang.en.map(r => r.spk), 'speaker sequence parity');
  assert.deepEqual(byLang.th.map(r => r.spk).filter(s => s === 'R').length, 8, 'rat punchline count');
});

test('segments are exact one-line mappings and cover every line in order', () => {
  for (const lang of LANGS) {
    const spec = JSON.parse(read(EX, lang, 'story', 'segments.json'));
    assert.equal(spec.segments.length, 24, `${lang} segment count`);
    assert.deepEqual(spec.segments.map(([, a]) => a), Array.from({ length: 24 }, (_, i) => i));
    for (const [file, a, b] of spec.segments) {
      assert.equal(a, b, `${lang} ${file} must be one line per file`);
      assert.match(file, /^(n\d{3}-\d{3}|c\d{3}_[A-Z0-9])\.wav$/, `${lang} ${file} naming`);
    }
    assert.ok(spec.settings.gap >= 0.28, `${lang} needs real inter-line pauses for comic timing and bed QC`);
  }
});

test('tts configs cover exactly the speakers used in dialogue', () => {
  for (const lang of LANGS) {
    const cfg = JSON.parse(read(EX, lang, 'story', 'tts.json'));
    const speakers = new Set(rowsOf(lang).map(r => r.spk));
    assert.deepEqual([...speakers].sort(), ['M', 'R']);
    for (const spk of speakers) {
      assert.equal(cfg.speakers[spk].provider, 'edge');
      assert.ok(cfg.speakers[spk].voice.includes(lang === 'th' && spk === 'M' ? 'th-TH' : 'en-US'), `${lang}/${spk} voice locale`);
    }
  }
});

test('the shared visual system is byte-identical across self-contained language overlays', () => {
  const th = read(EX, 'th', 'story', 'visual-system.js');
  const en = read(EX, 'en', 'story', 'visual-system.js');
  assert.equal(th.length > 10000, true, 'visual system should be substantial, not a stub');
  assert.equal(th, en, 'visual-system.js copies diverged');
  assert.doesNotMatch(th, /Math\.random|Date\.now|new Date\(/, 'render paths must obey the determinism law');
});

test('both render pages load the visual system before the localized style file', () => {
  for (const lang of LANGS) {
    for (const page of ['index.html', 'preview.html']) {
      const src = read(EX, lang, page);
      const visual = src.indexOf('story/visual-system.js');
      const style = src.indexOf('story/style.js');
      assert.ok(visual !== -1 && style !== -1 && visual < style, `${lang}/${page} script order`);
    }
    assert.ok(existsSync(path.join(EX, lang, 'cover.html')), `${lang} cover page`);
  }
});

test('fictional and synthetic-media disclosures ship in every language edition', () => {
  for (const lang of LANGS) {
    const style = read(EX, lang, 'story', 'style.js');
    const posting = read(EX, lang, 'distribution', 'posting-package.md');
    const needle = lang === 'th' ? /สมมติ|เทียม/ : /fictional/i;
    const synthetic = lang === 'th' ? /สังเคราะห์/ : /synthetic|AI-generated/i;
    assert.match(style, needle, `${lang} video footnote disclosure`);
    assert.match(style, synthetic, `${lang} synthetic media disclosure`);
    assert.match(posting, needle, `${lang} posting disclosure`);
  }
});

test('source overlays carry no generated audio/video media', () => {
  const walk = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });
  const files = LANGS.flatMap(lang => walk(path.join(EX, lang)).map(f => `${lang}/${f}`));
  assert.deepEqual(files.filter(f => /\.(mp4|wav|mp3|mov|webm)$/i.test(f)), []);
});
