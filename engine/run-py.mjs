#!/usr/bin/env node
/**
 * @file run-py.mjs — cross-platform Python launcher for scaffolded npm scripts.
 * Resolution order honors env PYTHON, then python/python3/py on Windows or python3/python/py elsewhere
 * (engine/lib/python.mjs — the same order the test helpers use). Candidates are resolved from PATH only.
 * Fallback happens only when the interpreter itself is missing; script failures are propagated unchanged.
 */
import { spawnSync } from 'node:child_process';
import { pythonCandidates, resolvePython } from './lib/python.mjs';

const [script, ...args] = process.argv.slice(2);
if (!script) {
  console.error('usage: node engine/run-py.mjs <script.py> [args]');
  process.exit(2);
}

const exe = resolvePython();
if (!exe) {
  console.error(`no Python interpreter found; tried: ${pythonCandidates().join(', ')}`);
  process.exit(127);
}

const r = spawnSync(exe, [script, ...args], { stdio: 'inherit' });
if (r.error) throw r.error;
process.exit(r.status ?? 1);
