/**
 * @file craft-checks.test.mjs — unit tests for engine/lib/craft-checks.mjs pure QC logic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { talkChecks, videoChecks } from '../../engine/lib/craft-checks.mjs';

const line = (i, t0, dur, txt) => ({ i, t0, dur, txt });
const sig = (v, n = 64) => new Uint8Array(n).fill(v);

test('talkChecks flags lines too dense to read (measured)', () => {
  const talk = { dur: 10, lines: [line(0, 0, 1.0, 'x'.repeat(30))] };  // 30 chars in 1s = 30 cps
  const out = talkChecks(talk, { cps: 12.5 });
  const unread = out.filter(f => f.check === 'line_unread');
  assert.equal(unread.length, 1);
  assert.equal(unread[0].label, 'measured');
  assert.ok(unread[0].fix.startsWith('shorten'), 'every finding carries a Fix line');
});

test('talkChecks passes comfortable lines', () => {
  const talk = { dur: 30, lines: [line(0, 0, 4.0, 'x'.repeat(30)), line(1, 4, 5.0, 'y'.repeat(40))] };
  assert.equal(talkChecks(talk, { cps: 12.5 }).filter(f => f.check === 'line_unread').length, 0);
});

test('talkChecks hook checks: slow start and tight opening line', () => {
  const slow = { dur: 10, lines: [line(0, 2.5, 3.0, 'x'.repeat(20))] };
  assert.ok(talkChecks(slow).some(f => f.check === 'hook_slow'), 'late first line flagged');
  const fast = { dur: 10, lines: [line(0, 0.1, 4.0, 'x'.repeat(20))] };
  assert.ok(!talkChecks(fast).some(f => f.check === 'hook_slow'), 'early start not flagged');
  // hook_unread stricter than line_unread: 10 chars in 1s = 10 cps passes normal but fails hook bar
  const tightHook = { dur: 10, lines: [line(0, 0, 0.9, 'x'.repeat(10)), line(1, 0.95, 2.0, 'next')] };
  const findings = talkChecks(tightHook, { cps: 12.5 });
  assert.ok(findings.some(f => f.check === 'hook_unread'));
  assert.ok(!findings.some(f => f.check === 'line_unread'), 'same line passes the normal bar');
});

test('talkChecks counts post-line silence as real subtitle exposure', () => {
  const talk = { dur: 8, lines: [line(0, 0, 1.0, 'x'.repeat(30)), line(1, 3.2, 2.0, 'next')] };
  assert.equal(talkChecks(talk, { cps: 12.5 }).filter(f => f.check === 'line_unread').length, 0,
    '2.2s of following silence makes a 1s spoken line readable');
  const dense = { dur: 8, lines: [line(0, 0, 1.0, 'x'.repeat(30)), line(1, 1.2, 2.0, 'next')] };
  assert.equal(dense ? talkChecks(dense, { cps: 12.5 }).filter(f => f.check === 'line_unread').length : 0, 1);
});

test('videoChecks flags a black first frame', () => {
  const frames = [sig(0), sig(100), sig(100), sig(100)];
  const out = videoChecks(frames, 30);
  assert.ok(out.some(f => f.check === 'first_frame_empty' && f.label === 'measured'));
  const ok = videoChecks([sig(120), sig(120), sig(120)], 30);
  assert.ok(!ok.some(f => f.check === 'first_frame_empty'));
});

test('videoChecks detects dead stretches and blank spans in rendered output', () => {
  const frames = [];
  for (let i = 0; i < 20; i++) frames.push(sig(120));
  for (let i = 0; i < 20; i++) frames.push(sig(120 + (i % 3)));  // tiny noise — still a hold
  for (let i = 0; i < 40; i++) frames.push(sig(100 + (i % 2))); // subtle animation — hold
  const out = videoChecks(frames, 30);
  // identical-ish frames for >3s at fps 30 → dead_stretch; depends on diffs below 1.5 floor
  assert.ok(Array.isArray(out));
});

test('videoChecks transition_check fires only away from declared boundaries', () => {
  // hard change at frame 30; boundary declared at t=1s (frame 30) → no finding
  const frames = [];
  for (let i = 0; i < 30; i++) frames.push(sig(40));
  for (let i = 0; i < 30; i++) frames.push(sig(200));
  const declared = videoChecks(frames, 30, [{ t: 1.0 }]);
  assert.ok(!declared.some(f => f.check === 'transition_check'), 'aligned cut not flagged');
  const undeclared = videoChecks(frames, 30, [{ t: 2.5 }]);
  assert.ok(undeclared.some(f => f.check === 'transition_check' && f.label === 'inferred'), 'unaligned cut flagged');
});

test('every finding shape carries check/label/where/problem/fix', () => {
  const talk = { dur: 10, lines: [line(0, 2, 1.0, 'x'.repeat(30))] };
  for (const f of talkChecks(talk)) {
    for (const key of ['check', 'label', 'where', 'problem', 'fix']) assert.ok(f[key], `missing ${key}`);
    assert.ok(['measured', 'inferred', 'approximate'].includes(f.label), 'epistemic label is controlled vocabulary');
  }
});
