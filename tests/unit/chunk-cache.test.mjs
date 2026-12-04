/**
 * @file tests/unit/chunk-cache.test.mjs — content-addressed chunk skipping: input hashing,
 * key sensitivity, manifest roundtrip, cache-hit decisions. Wiring is e2e-covered.
 * Run: node --test tests/unit/chunk-cache.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { collectInputFiles, hashRenderInputs, chunkCacheKey, readCacheManifest, writeCacheManifest, isChunkCached } from '../../engine/lib/chunk-cache.mjs';

function scaffold() {
  const root = mkdtempSync(path.join(tmpdir(), 'aiyu-cache-'));
  mkdirSync(path.join(root, 'core'), { recursive: true });
  mkdirSync(path.join(root, 'features'), { recursive: true });
  mkdirSync(path.join(root, 'story'), { recursive: true });
  writeFileSync(path.join(root, 'index.html'), '<html></html>');
  writeFileSync(path.join(root, 'talk.js'), 'const TALK={};');
  writeFileSync(path.join(root, 'core', 'base.js'), '// base');
  writeFileSync(path.join(root, 'features', 'subtitles.js'), '// subs');
  writeFileSync(path.join(root, 'story', 'style.js'), '// style');
  writeFileSync(path.join(root, 'story', 'segments.json'), '{}');
  return root;
}

test('collectInputFiles gathers html, talk, core/features/story scripts deterministically', () => {
  const root = scaffold();
  try {
    const files = collectInputFiles(root).map(f => path.basename(f));
    for (const want of ['index.html', 'talk.js', 'base.js', 'subtitles.js', 'style.js', 'segments.json']) {
      assert.ok(files.includes(want), `missing ${want}`);
    }
    const again = collectInputFiles(root);
    assert.deepEqual(again, collectInputFiles(root), 'sorted stable order');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('hashRenderInputs changes when any input file changes', () => {
  const root = scaffold();
  try {
    const before = hashRenderInputs(root, collectInputFiles(root));
    writeFileSync(path.join(root, 'story', 'style.js'), '// style edited');
    const after = hashRenderInputs(root, collectInputFiles(root));
    assert.notEqual(before, after, 'conservative: any source edit invalidates');
    const stable = hashRenderInputs(root, collectInputFiles(root));
    assert.equal(after, stable, 'same inputs → same hash (determinism)');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('chunkCacheKey is sensitive to every render parameter', () => {
  const base = { inputHash: 'abc', from: 0, to: 10, page: 'index.html', crf: '20', preset: 'medium', motionBlur: 'off', engineVersion: '1.0.0' };
  const k = chunkCacheKey(base);
  assert.equal(chunkCacheKey(base), k, 'same params → same key');
  assert.notEqual(chunkCacheKey({ ...base, from: 0, to: 11 }), k, 'range matters');
  assert.notEqual(chunkCacheKey({ ...base, crf: '23' }), k, 'crf matters');
  assert.notEqual(chunkCacheKey({ ...base, motionBlur: 'low' }), k, 'blur preset matters');
  assert.notEqual(chunkCacheKey({ ...base, inputHash: 'def' }), k, 'input hash matters');
  assert.notEqual(chunkCacheKey({ ...base, engineVersion: '1.0.1' }), k, 'engine version matters');
});

test('manifest roundtrip + corrupt/missing manifests mean empty, never an error', () => {
  const root = scaffold();
  try {
    const mp = path.join(root, 'out', 'v1chunk-cache.json');
    assert.deepEqual(readCacheManifest(mp), {}, 'missing file → empty');
    writeCacheManifest(mp, { 'v1_0-10.mp4': 'key1' });
    assert.deepEqual(readCacheManifest(mp), { 'v1_0-10.mp4': 'key1' }, 'roundtrip');
    writeFileSync(mp, 'not json{{{');
    assert.deepEqual(readCacheManifest(mp), {}, 'corrupt → empty, no throw');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('isChunkCached: key match plus existing non-empty file, doubt always means render', () => {
  const root = scaffold();
  try {
    const out = path.join(root, 'v1_0-10.mp4');
    writeFileSync(out, 'mp4 bytes');
    assert.equal(isChunkCached({ 'v1_0-10.mp4': 'k' }, 'v1_0-10.mp4', 'k', out), true, 'hit');
    assert.equal(isChunkCached({ 'v1_0-10.mp4': 'k' }, 'v1_0-10.mp4', 'other', out), false, 'key mismatch');
    assert.equal(isChunkCached({}, 'v1_0-10.mp4', 'k', out), false, 'no manifest entry');
    assert.equal(isChunkCached({ 'v1_0-10.mp4': 'k' }, 'v1_0-10.mp4', 'k', path.join(root, 'gone.mp4')), false, 'file missing');
    writeFileSync(path.join(root, 'empty.mp4'), '');
    assert.equal(isChunkCached({ 'empty.mp4': 'k' }, 'empty.mp4', 'k', path.join(root, 'empty.mp4')), false, 'zero-size file is not a render');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
