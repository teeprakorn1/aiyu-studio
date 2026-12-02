#!/usr/bin/env node
/**
 * @file sfx-cues.mjs — extract declared SFX cues from the page into sfx-cues.json.
 *
 * Opens the project page headless, waits for readiness, and evaluates the pure
 * `sfxCues()` resolver against talk.js — the same value every production run sees.
 * Cues are data declared in story/style.js (`sfxCue`/`sfxWord`); nothing plays
 * during render, so extraction is the only place resolution happens.
 *
 * Usage (run from the project root):
 *   node engine/sfx-cues.mjs [--out=sfx-cues.json] [--page=index.html] [--browser=path]
 *
 * Output JSON: [[timeSeconds, name, gain], ...] sorted by time — consumed by
 * engine/sfx-build.py. An empty array means the story declares no cues; that is
 * a valid result, not an error.
 */
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { parseArgs, assertKnownFlags, strFlag } from './lib/cli-args.mjs';
import { resolvePlaywright, launchBrowser } from './lib/playwright-env.mjs';
import { resolveInside } from './lib/paths.mjs';
import { openRenderPage } from './lib/render-page.mjs';

const ROOT = process.cwd();

async function main() {
  const { flags } = parseArgs(process.argv.slice(2));
  assertKnownFlags(flags, ['out', 'page', 'browser', 'help'], 'sfx-cues.mjs');
  if (flags.help) {
    console.log('Usage: node engine/sfx-cues.mjs [--out=sfx-cues.json] [--page=index.html] [--browser=path]');
    return;
  }
  const out = path.resolve(ROOT, strFlag(flags, 'out', 'sfx-cues.json'));
  const [pageFile, query] = strFlag(flags, 'page', 'index.html').split('?');
  const pageAbs = resolveInside(ROOT, pageFile);

  const browser = await launchBrowser(resolvePlaywright(ROOT), strFlag(flags, 'browser', process.env.CHROME_PATH));
  try {
    const pg = await openRenderPage(browser, { pageFile: pageAbs, query });
    const json = await pg.evaluate(() => {
      if (typeof sfxCues !== 'function') return null;
      return JSON.stringify(sfxCues());
    });
    if (json === null) throw new Error('sfxCues() not found — the project template predates core/sfx.js; re-scaffold or update the template');
    const cues = JSON.parse(json);
    for (const c of cues) {
      if (!Array.isArray(c) || c.length !== 3 || !Number.isFinite(c[0]) || typeof c[1] !== 'string' || !Number.isFinite(c[2])) {
        throw new Error(`sfxCues() returned malformed cue: ${JSON.stringify(c)}`);
      }
    }
    writeFileSync(out, JSON.stringify(cues));
    console.log(`sfx cues: ${cues.length} -> ${path.relative(ROOT, out)}`);
  } finally {
    await browser.close();
  }
}

main().catch(err => { console.error(err.message); process.exit(1); });
