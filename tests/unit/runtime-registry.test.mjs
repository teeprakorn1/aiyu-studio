/**
 * @file runtime-registry.test.mjs — explicit runtime registration contract and feature decoupling.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadScripts, TEMPLATE } from '../helpers/load-script.mjs';

const api = loadScripts(['core/base.js', 'core/registry.js', 'core/motion.js', 'features/character.js'], [
  'defineCharacters', 'definePeople', 'defineScenes', 'defineSourceChips', 'setFootnote',
  'registerPortraitRenderer', 'characterOf', 'personConfigOf', 'runtimeConfig',
]);

test('character registry stores author cast and reports unknown ids clearly', () => {
  api.defineCharacters({ host: { skin: '#fff' }, guest: { skin: '#eee' } });
  assert.equal(api.characterOf('host').skin, '#fff');
  assert.throws(() => api.characterOf('missing'), /unknown character 'missing'/);
});

test('people registry stores cinematic cast entries', () => {
  api.definePeople({ elder: { skin: '#a76' } });
  assert.equal(api.personConfigOf('elder').skin, '#a76');
  assert.throws(() => api.personConfigOf('missing'), /unknown personTH character/);
});

test('scene registration validates shape', () => {
  const scene = () => {};
  api.defineScenes([[2, scene], [Infinity, scene]]);
  assert.equal(api.runtimeConfig().scenes.length, 2);
  assert.throws(() => api.defineScenes([[2, 'not-a-function']]), /defineScenes/);
  assert.throws(() => api.defineScenes([[4, scene], [2, scene], [Infinity, scene]]), /sorted/);
  assert.throws(() => api.defineScenes([[2, scene]]), /Infinity/);
});

test('story metadata registration is explicit', () => {
  api.defineSourceChips([[1, 2, 'source']]);
  api.setFootnote('note');
  assert.equal(api.runtimeConfig().sourceChips[0][2], 'source');
  assert.equal(api.runtimeConfig().footnote, 'note');
});

test('source chip layout keeps defaults and accepts deterministic overrides', () => {
  api.defineSourceChips([[1, 2, 'source']]);
  assert.equal(api.runtimeConfig().sourceChipLayout.top, 300);
  api.defineSourceChips([[1, 2, 'source']], { top: 112, step: 44, fontSize: 21, smallFontSize: 19, alpha: .6, fontWeight: 600 });
  const lay = api.runtimeConfig().sourceChipLayout;
  assert.equal(lay.top, 112);
  assert.equal(lay.step, 44);
  assert.equal(lay.fontWeight, 600);
  assert.throws(() => api.defineSourceChips([], { top: -1 }), /zero or greater/);
  assert.throws(() => api.defineSourceChips([], { bogus: 1 }), /unknown source chip layout field/);
});

test('source chip defaults derive from landscape canvas dimensions while vertical stays exact', () => {
  const base = readFileSync(path.join(TEMPLATE, 'core/base.js'), 'utf8');
  const registry = readFileSync(path.join(TEMPLATE, 'core/registry.js'), 'utf8');
  const src = `const document={getElementById:()=>({width:1920,height:1080,getContext:()=>null})};
${base}
${registry}
;return { defineSourceChips, runtimeConfig };`;
  const land = new Function(src)();
  land.defineSourceChips([[1, 2, 'source']]);
  assert.equal(land.runtimeConfig().sourceChipLayout.top, 81);
  assert.equal(land.runtimeConfig().sourceChipLayout.step, 42);
  assert.equal(api.runtimeConfig().sourceChipLayout.top, 112, 'previous override remains explicit');
});

test('character module registers its portrait renderer through the core registry', () => {
  assert.equal(typeof api.runtimeConfig().portrait, 'function');
});

test('scene boundaries must be whole dialogue line indexes of at least 1', () => {
  const scene = () => {};
  for (const bad of [0, -1, 2.5, NaN]) {
    assert.throws(() => api.defineScenes([[bad, scene], [Infinity, scene]]), /whole dialogue line index/, String(bad));
  }
  assert.doesNotThrow(() => api.defineScenes([[1, scene], [Infinity, scene]]));
});
