/**
 * @file version-sync.test.mjs — every version surface must agree: package.json, the lockfile, both README badges, and the newest CHANGELOG release heading.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => readFileSync(path.join(ROOT, f), 'utf8');

test('package.json, lockfile, README badges, and CHANGELOG all carry the same version', () => {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, pkg.version, 'package-lock.json root version drifted from package.json — regenerate the lockfile at release');
  assert.equal(lock.packages[''].version, pkg.version, 'package-lock.json package entry version drifted from package.json');

  for (const readme of ['README.md', 'README.th.md']) {
    const m = /badge\/version-(\d+\.\d+\.\d+)-blue/.exec(read(readme));
    assert.ok(m, `${readme} has no version badge`);
    assert.equal(m[1], pkg.version, `${readme} badge drifted from package.json — sync badges at release`);
  }

  const changelog = read('CHANGELOG.md');
  const headings = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\]/gm)].map(m => m[1]);
  assert.ok(headings.length, 'CHANGELOG.md has no versioned release heading');
  assert.equal(headings[0], pkg.version, `CHANGELOG newest release ${headings[0]} != package.json ${pkg.version} — release notes and version must move together`);
});
