/**
 * @file test-enumeration.test.mjs — no test file may exist without being run: node tests are directory-discovered, python tests must be enumerated in test:unit:py.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('node unit tests are glob-discovered, not enumerated', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const script = pkg.scripts['test:unit'].replaceAll('"', '');
  assert.match(script, /^node --test tests\/unit\/\*\.test\.mjs$/, 'test:unit must use glob discovery so a new test file can never silently drop out');
});

test('every python unit test file is enumerated in test:unit:py', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const onDisk = readdirSync(path.join(ROOT, 'tests', 'unit')).filter(f => f.endsWith('_test.py'));
  const missing = onDisk.filter(f => !pkg.scripts['test:unit:py'].includes(`tests/unit/${f}`));
  assert.deepEqual(missing, [], `python test files not run anywhere: ${missing.join(', ')} — add them to test:unit:py in package.json`);
});
