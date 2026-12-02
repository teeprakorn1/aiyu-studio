/**
 * @file outputs.test.mjs — rendered versions are never overwritten without --force.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertFreshOutputs } from '../../engine/lib/outputs.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const TMP = path.join(here, '.tmp-outputs');

before(() => {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(path.join(TMP, 'out'), { recursive: true });
});
after(() => rmSync(TMP, { recursive: true, force: true }));

test('fresh output paths pass', () => {
  assert.doesNotThrow(() => assertFreshOutputs([path.join(TMP, 'out', 'new_0-2.mp4')], { root: TMP, force: false }));
});

test('an existing output is refused unless force is passed', () => {
  const file = path.join(TMP, 'out', 'v1_0-2.mp4');
  writeFileSync(file, 'rendered');
  assert.throws(() => assertFreshOutputs([file], { root: TMP, force: false }), /out\/v1_0-2\.mp4 already exists/);
  assert.doesNotThrow(() => assertFreshOutputs([file], { root: TMP, force: true }));
});

test('every existing file is named in the refusal, relative to the project root', () => {
  const a = path.join(TMP, 'out', 'v2_0-2.mp4'), b = path.join(TMP, 'out', 'v2_2-4.mp4');
  writeFileSync(a, 'x');
  writeFileSync(b, 'y');
  assert.throws(() => assertFreshOutputs([a, b], { root: TMP, force: false }), /out\/v2_0-2\.mp4, out\/v2_2-4\.mp4 already exists/);
});
