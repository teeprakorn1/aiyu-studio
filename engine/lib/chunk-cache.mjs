/**
 * @file chunk-cache.mjs — content-addressed chunk skipping for publish (pure logic, unit-tested).
 * Because render(t) is a pure function, a chunk whose inputs are unchanged MUST produce the
 * same output — re-rendering it is wasted work. The cache key is deliberately CONSERVATIVE:
 * every input is hashed globally (index.html, core/, features/, story/, talk.js, the engine
 * itself, and the render page),
 * so any source edit invalidates all chunks. Correctness over hit rate — a wrong cache hit
 * would silently ship stale pixels, the worst failure a determinism-guaranteed system can have.
 * The real wins: interrupted renders resume for free, mux/pipeline iteration never re-renders,
 * and a no-change re-publish is instant. Opt-in via publish --cache; --force bypasses entirely.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

/**
 * Collect the conservative set of render input files inside a project.
 * Everything the render page can possibly read: index.html, every script in core/ and
 * features/, everything in story/ (style/srchips/segments/dialogue), and talk.js.
 * Missing files are simply absent from the list — a scaffold without srchips.js is legal.
 * @param {string} root - project root
 * @returns {string[]} absolute paths, sorted for determinism
 */
export function collectInputFiles(root) {
  const files = [];
  const add = rel => {
    const abs = path.join(root, rel);
    if (existsSync(abs) && statSync(abs).isFile()) files.push(abs);
  };
  add('index.html');
  add('talk.js');
  for (const dir of ['core', 'features', 'story']) {
    const absDir = path.join(root, dir);
    if (!existsSync(absDir)) continue;
    for (const f of readdirSync(absDir).sort()) {
      if (/\.(js|json|txt)$/.test(f)) add(path.join(dir, f));
    }
  }
  // the engine itself shapes output bytes — without it an engine upgrade would hit stale
  // cache entries, the exact incomplete-hashing failure this design exists to prevent
  for (const dir of ['engine', path.join('engine', 'lib')]) {
    const absDir = path.join(root, dir);
    if (!existsSync(absDir)) continue;
    for (const f of readdirSync(absDir).sort()) {
      if (/\.mjs$/.test(f)) add(path.join(dir, f));
    }
  }
  return files.sort();
}

/**
 * Hash the full render input set into one content address.
 * Path names are part of the hash — renaming a file is an input change.
 * @param {string} root - project root
 * @param {string[]} files - absolute paths from collectInputFiles
 * @returns {string} sha256 hex digest
 */
export function hashRenderInputs(root, files) {
  const h = createHash('sha256');
  for (const abs of files) {
    h.update(path.relative(root, abs).replaceAll('\\', '/'));
    h.update('\0');
    h.update(readFileSync(abs));
    h.update('\0');
  }
  return h.digest('hex');
}

/**
 * Content-addressed key for one chunk job — everything that can influence its output bytes.
 * @param {object} o
 * @param {string} o.inputHash - hashRenderInputs digest
 * @param {number} o.from - chunk start seconds
 * @param {number} o.to - chunk end seconds
 * @param {string} o.page - render page
 * @param {string|number} o.crf - x264 CRF
 * @param {string} o.preset - x264 preset
 * @param {string} [o.motionBlur='off'] - motion blur preset name
 * @param {string} [o.engineVersion=''] - template version — engine behavior is versioned with it (law 4)
 * @returns {string} sha256 hex digest
 */
export function chunkCacheKey(o) {
  const h = createHash('sha256');
  h.update(JSON.stringify({
    inputs: o.inputHash,
    from: o.from,
    to: o.to,
    page: o.page,
    crf: String(o.crf),
    preset: o.preset,
    motionBlur: o.motionBlur ?? 'off',
    engine: o.engineVersion ?? '',
  }));
  return h.digest('hex');
}

/**
 * Read a chunk cache manifest — missing or corrupt means empty, never an error:
 * a cache must never be able to break a render.
 * @param {string} manifestPath - absolute path of the manifest JSON
 * @returns {Object<string, string>} chunk output file name → cache key
 */
export function readCacheManifest(manifestPath) {
  try {
    const data = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return data && typeof data.chunks === 'object' && data.chunks !== null ? data.chunks : {};
  } catch {
    return {};
  }
}

/**
 * Write a chunk cache manifest atomically enough for a render artifact (write once, at the end).
 * @param {string} manifestPath - absolute path of the manifest JSON
 * @param {Object<string, string>} entries - chunk output file name → cache key
 * @returns {void}
 */
export function writeCacheManifest(manifestPath, entries) {
  mkdirSync(path.dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify({ chunks: entries }, null, 2) + '\n', 'utf8');
}

/**
 * Decide whether a chunk can be skipped: the manifest carries its exact key AND the output
 * file exists with non-zero size. Anything else re-renders — doubt always means render.
 * @param {Object<string, string>} manifest - readCacheManifest result
 * @param {string} outputName - chunk output file name (basename as written in the manifest)
 * @param {string} key - chunkCacheKey for the current job
 * @param {string} outputPath - absolute path of the chunk output file
 * @returns {boolean} true when the chunk may be skipped
 */
export function isChunkCached(manifest, outputName, key, outputPath) {
  if (manifest[outputName] !== key) return false;
  return existsSync(outputPath) && statSync(outputPath).size > 0;
}
