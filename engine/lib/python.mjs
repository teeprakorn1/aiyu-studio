/**
 * @file python.mjs — the one Python-interpreter resolution order shared by production scripts and tests.
 * Windows prefers `python` because the `py` launcher can resolve to the Microsoft Store stub on machines
 * without Python registered; POSIX prefers `python3`. Candidates resolve from PATH only, never cwd.
 */
import { spawnSync } from 'node:child_process';
import { resolveExecutable } from './exec.mjs';

/**
 * Ordered Python command candidates for the current environment.
 *
 * @param {object} [opts]
 * @param {string} [opts.platform=process.platform] - platform override for tests
 * @param {object} [opts.env=process.env] - environment override; PYTHON wins outright when set
 * @returns {string[]} bare command names in resolution order
 */
export function pythonCandidates({ platform = process.platform, env = process.env } = {}) {
  if (env.PYTHON) return [env.PYTHON];
  return platform === 'win32' ? ['python', 'python3', 'py'] : ['python3', 'python', 'py'];
}

/**
 * Resolve the first working Python interpreter from PATH.
 *
 * @param {object} [opts]
 * @param {string[]} [opts.candidates] - override candidate list; defaults to pythonCandidates()
 * @param {Function} [opts.probe=spawnSync] - spawn implementation injectable for tests
 * @returns {string|null} absolute path of the interpreter, or null when none of the candidates runs
 */
export function resolvePython({ candidates = pythonCandidates(), probe = spawnSync } = {}) {
  for (const cmd of candidates) {
    let exe;
    try { exe = resolveExecutable(cmd); } catch { continue; }
    const r = probe(exe, ['--version'], { stdio: 'ignore' });
    if (!r.error && r.status === 0) return exe;
  }
  return null;
}
