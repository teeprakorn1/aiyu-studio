/**
 * @file render-page.mjs — the one browser-page setup shared by every engine script that renders or measures.
 * Opens a page at the vertical-canvas viewport, wires page-error capture, navigates, waits for readiness,
 * and corrects the viewport to the real canvas size. Duplicating this wiring in executable scripts is a defect (AGENTS.md law 3).
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { awaitPageReady } from './playwright-env.mjs';

/**
 * Open a project page in a browser, ready for rendering.
 *
 * @param {object} browser - playwright browser instance
 * @param {object} opts
 * @param {string} opts.pageFile - absolute path of the HTML file (already containment-checked)
 * @param {string} [opts.query] - query string without '?', appended to the file URL
 * @returns {Promise<object>} the ready playwright page
 * @throws {Error} when the page throws script errors during load
 */
export async function openRenderPage(browser, { pageFile, query }) {
  // initial viewport matches the vertical canvas so no resize is needed in the common case; corrected below for custom canvases
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const pageErrors = [];
  page.on('pageerror', e => { pageErrors.push(e.message); console.error('PAGE ERROR', e.message); });
  await page.goto(pathToFileURL(pageFile).href + (query ? '?' + query : ''));
  await awaitPageReady(page);
  if (pageErrors.length) throw new Error(`page script errors: ${pageErrors.join(' | ')}`);
  const vs = await page.evaluate(() => ({ width: document.getElementById('c').width, height: document.getElementById('c').height }));
  if (vs.width !== 1080 || vs.height !== 1920) await page.setViewportSize(vs);
  return page;
}
