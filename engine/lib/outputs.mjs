/**
 * @file outputs.mjs — rendered and final versions are never overwritten unless --force is passed.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * Fail before any work starts when an output already exists, naming every collision relative to the project root.
 *
 * @param {string[]} files - absolute output paths the command is about to write
 * @param {object} opts
 * @param {string} opts.root - project root used for short relative names in the message
 * @param {boolean} opts.force - true when --force was passed, which allows replacing existing files
 * @returns {void}
 * @throws {Error} when any output already exists and force is false
 */
export function assertFreshOutputs(files, { root, force }) {
  const existing = files.filter(f => existsSync(f)).map(f => path.relative(root, f).split(path.sep).join('/'));
  if (existing.length && !force) throw new Error(`${existing.join(', ')} already exists — choose a new --out prefix (rendered versions are never overwritten) or pass --force`);
}
