/**
 * @file page-dims.mjs — output dimension truth: the render page's canvas element.
 * The canvas width/height attributes are the single dimension truth of the whole pipeline —
 * the browser renders at exactly that size, so the QC gates must expect exactly that size.
 * Vertical 1080x1920 is the default; landscape 1920x1080 (or any future profile) is a
 * two-attribute edit in index.html + preview.html, never a fork of the engine.
 */
import { readFileSync } from 'node:fs';

/**
 * Parse canvas dimensions from render-page HTML.
 * @param {string} html - raw page HTML
 * @returns {{width: number, height: number}|null} pixel dimensions, or null when no sized canvas exists
 * @example
 *   parseCanvasDims('<canvas id="c" width="1920" height="1080"></canvas>') // { width: 1920, height: 1080 }
 */
export function parseCanvasDims(html) {
  const m = /<canvas[^>]*\bid="c"[^>]*>/i.exec(html);
  if (!m) return null;
  const w = /\bwidth="(\d+)"/.exec(m[0]);
  const h = /\bheight="(\d+)"/.exec(m[0]);
  if (!w || !h) return null;
  return { width: Number(w[1]), height: Number(h[1]) };
}

/**
 * Resolve the output dimensions a project renders at — canvas truth when readable,
 * vertical delivery default otherwise. Never throws: a missing page means the default,
 * because every scaffold since 0.9 carries an explicit vertical canvas anyway.
 * @param {string} pagePath - absolute path of the render page HTML
 * @returns {{width: number, height: number}} pixel dimensions
 */
export function resolvePageDims(pagePath) {
  try {
    return parseCanvasDims(readFileSync(pagePath, 'utf8')) ?? { width: 1080, height: 1920 };
  } catch {
    return { width: 1080, height: 1920 };
  }
}
