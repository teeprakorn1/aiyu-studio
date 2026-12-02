/**
 * @file python-resolution.test.mjs — engine/lib/python.mjs: the one Python resolution order shared by production and tests.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pythonCandidates, resolvePython } from '../../engine/lib/python.mjs';

test('windows order prefers python over the py launcher (Microsoft Store stub lesson)', () => {
  assert.deepEqual(pythonCandidates({ platform: 'win32', env: {} }), ['python', 'python3', 'py']);
});

test('posix order prefers python3', () => {
  assert.deepEqual(pythonCandidates({ platform: 'linux', env: {} }), ['python3', 'python', 'py']);
  assert.deepEqual(pythonCandidates({ platform: 'darwin', env: {} }), ['python3', 'python', 'py']);
});

test('PYTHON env wins outright', () => {
  assert.deepEqual(pythonCandidates({ platform: 'win32', env: { PYTHON: 'custom-py' } }), ['custom-py']);
});

test('resolvePython returns the first candidate that probes clean', () => {
  // node is guaranteed on PATH in this suite and stands in for a working interpreter
  const exe = resolvePython({ candidates: ['node'] });
  assert.ok(exe && exe.includes('node'), `expected a resolved node path, got ${exe}`);
});

test('resolvePython skips candidates whose probe fails', () => {
  const fail = () => ({ error: null, status: 1 });
  assert.equal(resolvePython({ candidates: ['node'], probe: fail }), null);
  const ok = () => ({ error: null, status: 0 });
  assert.ok(resolvePython({ candidates: ['node'], probe: ok }), 'second candidate probes clean');
});

test('resolvePython is null when nothing resolves', () => {
  assert.equal(resolvePython({ candidates: ['definitely-not-a-real-interpreter-aiyu'] }), null);
});
