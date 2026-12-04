/**
 * @file skill-stamp.test.mjs — skill freshness logic and the template-side anti-drift guarantee:
 * the engine's embedded expectation must always match the template skills' actual stamps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPECTED_SKILL_STAMPS, parseSkillStamp, checkSkillFreshness } from '../../engine/lib/skill-stamp.mjs';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function fixtureProject(stamps) {
  const root = mkdtempSync(path.join(tmpdir(), 'aiyu-stamp-'));
  for (const [name, stamp] of Object.entries(stamps)) {
    const dir = path.join(root, 'skills', name);
    mkdirSync(dir, { recursive: true });
    const fm = stamp === null ? '---\nname: x\n---\n' : `---\naiyu-stamp: "${stamp}"\nname: x\n---\n`;
    writeFileSync(path.join(dir, 'SKILL.md'), fm);
  }
  return root;
}

test('parseSkillStamp extracts quoted and bare ISO dates, null when absent', () => {
  assert.equal(parseSkillStamp('---\naiyu-stamp: "2026-12-04"\n---'), '2026-12-04');
  assert.equal(parseSkillStamp('---\naiyu-stamp: 2026-01-30\n---'), '2026-01-30');
  assert.equal(parseSkillStamp('---\nname: x\n---'), null);
  assert.equal(parseSkillStamp(''), null);
});

test('checkSkillFreshness is silent when every copy is current', () => {
  const root = fixtureProject({ 'aiyu-authoring': '2026-12-04', 'aiyu-pipeline': '2026-12-04', 'aiyu-cinematic': '2026-12-04' });
  assert.deepEqual(checkSkillFreshness(root), []);
  // newer than expected is fine too — project ahead of engine is not drift
  const ahead = fixtureProject({ 'aiyu-authoring': '2027-01-01', 'aiyu-pipeline': '2026-12-04', 'aiyu-cinematic': '2026-12-04' });
  assert.deepEqual(checkSkillFreshness(ahead), []);
});

test('checkSkillFreshness warns for stale, unstamped, and missing copies — never throws', () => {
  const stale = fixtureProject({ 'aiyu-authoring': '2026-01-01', 'aiyu-pipeline': null, 'aiyu-cinematic': '2026-12-04' });
  const w = checkSkillFreshness(stale);
  assert.equal(w.length, 2);
  assert.match(w[0], /aiyu-authoring.*stale/);
  assert.match(w[1], /aiyu-pipeline.*no aiyu-stamp/);
  const empty = mkdtempSync(path.join(tmpdir(), 'aiyu-stamp-empty-'));
  const missing = checkSkillFreshness(empty);
  assert.equal(missing.length, 3, 'all three skills missing');
  assert.match(missing[0], /missing/);
});

test('TEMPLATE SYNC: embedded expectation matches the actual template skill stamps', () => {
  // this test makes drift inside the template impossible — editing a skill without bumping
  // its stamp, or bumping without updating the engine map, fails the suite
  for (const [name, expected] of Object.entries(EXPECTED_SKILL_STAMPS)) {
    const text = readFileSync(path.join(REPO, 'template', 'skills', name, 'SKILL.md'), 'utf8');
    assert.equal(parseSkillStamp(text), expected, `template skill ${name} stamp != engine expectation — bump both together`);
  }
});
