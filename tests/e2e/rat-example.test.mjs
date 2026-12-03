/**
 * @file rat-example.test.mjs — end-to-end source-overlay coverage for the 0.9.0 flagship example.
 * Scaffolds a clean project, copies examples/active/rat-prime-minister/en over it, renders the
 * stitched-paper visual system in stub mode, and enforces the determinism law on real example scenes.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, npmInstall, npmRun, PY } from '../helpers/proc.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(here, '..', '..');
const PROJ = path.join(here, '.tmp-rat-example');
const OVERLAY = path.join(REPO, 'examples', 'active', 'rat-prime-minister', 'en');
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');

before(function () {
  rmSync(PROJ, { recursive: true, force: true });
  run(PY, [path.join(REPO, 'new-project.py'), PROJ], REPO);
  npmInstall(PROJ);
  cpSync(OVERLAY, PROJ, { recursive: true });
  npmRun('stub', [], PROJ);
});

after(() => { if (!process.env.AIYU_KEEP_WORKSPACES) rmSync(PROJ, { recursive: true, force: true }); });

test('rat-prime-minister overlay renders every major scene in a clean scaffold', () => {
  npmRun('stills', ['2,20,38,55,70,84,98,112'], PROJ);
  const sheet = path.join(PROJ, 'stills', 'sheet.jpg');
  assert.ok(existsSync(sheet));
  assert.ok(readFileSync(sheet).length > 40000, 'rat example contact sheet should be substantial rendered artwork');
});

test('rat-prime-minister visual system is deterministic across repeated renders', () => {
  const one = path.join(PROJ, 'stills', 't20.000.jpg');
  npmRun('stills', ['20'], PROJ);
  const first = sha(one);
  npmRun('stills', ['20'], PROJ);
  assert.equal(sha(one), first, 'example scenes violate the determinism law');
});

test('rat-prime-minister localized subtitles pass the width gate in stub timing', () => {
  const out = npmRun('check-subs', [], PROJ);
  assert.match(out, /subtitle width acceptance: PASS/);
});
