/**
 * @file render.mjs — stills & video renderer CLI (thin shell over engine/lib/render-page.mjs + frame-renderer.mjs)
 *
 * Usage (run from the project root):
 *   node engine/render.mjs stills 1,5,9,12            → stills/t*.jpg + sheet.jpg overview (no sheet for a single time)
 *   node engine/render.mjs … --page=index.html        → render another page (query strings allowed, e.g. index.html?x=1)
 *   node engine/render.mjs video [from,to] --out=name --crf=22 → out/name.mp4 (silent); range renders only that segment
 *
 * Flags --out / --page / --crf / --preset may also be set via env OUT / PAGE / CRF / PRESET.
 * Browser override: --browser=path or env CHROME_PATH. An existing video output is never overwritten unless --force is given.
 */
import path from 'node:path';
import { parseArgs, assertKnownFlags, strFlag } from './lib/cli-args.mjs';
import { resolvePlaywright, launchBrowser } from './lib/playwright-env.mjs';
import { validateX264 } from './lib/encoding.mjs';
import { parseStillTimes, parseVideoRange, outputNameFor } from './lib/render-spec.mjs';
import { resolveInside } from './lib/paths.mjs';
import { assertFreshOutputs } from './lib/outputs.mjs';
import { deliveryEnd, DELIVERY_FPS } from './lib/delivery.mjs';
import { openRenderPage } from './lib/render-page.mjs';
import { renderStills, renderStrip, renderVideo } from './lib/frame-renderer.mjs';
import { motionBlurPreset } from './lib/motion-blur.mjs';

/** project root — engine scripts always run from the project root (npm scripts guarantee it) */
const ROOT = process.cwd();

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  assertKnownFlags(flags, ['browser', 'page', 'out', 'crf', 'preset', 'force', 'motion-blur', 'help'], 'render.mjs');
  if (flags.help) {
    console.log('Usage: node engine/render.mjs stills 1,5,9 | strip 5[,radius] | video from,to [--page=index.html] [--out=name] [--crf=20] [--preset=medium] [--browser=path] [--force] [--motion-blur=off|low|high]');
    return;
  }
  const [mode = 'stills', arg = '1,5,9,12,15,19'] = pos;
  if (!['stills', 'video', 'strip'].includes(mode)) throw new Error(`invalid mode '${mode}'; expected stills, video, or strip`);
  const outName = strFlag(flags, 'out', process.env.OUT || 'video');
  if (!outName || outName.includes('/') || outName.includes('\\')) throw new Error('--out must be a file-name prefix, not a path');
  const { crf, preset } = validateX264(strFlag(flags, 'crf', process.env.CRF || '20'), strFlag(flags, 'preset', process.env.PRESET || 'medium'));
  const motionBlur = motionBlurPreset(strFlag(flags, 'motion-blur', process.env.MOTION_BLUR || 'off'));
  const stillTimes = mode === 'stills' ? parseStillTimes(arg) : null;
  const explicitRange = mode === 'video' && pos[1] !== undefined ? parseVideoRange(pos[1]) : null;
  const outFile = path.join(ROOT, 'out', outputNameFor(outName, mode === 'video' ? pos[1] : undefined));
  if (mode === 'video') assertFreshOutputs([outFile], { root: ROOT, force: flags.force !== undefined });
  const page = strFlag(flags, 'page', process.env.PAGE || 'index.html');
  const [pageFile, query] = page.split('?');
  const pageAbs = resolveInside(ROOT, pageFile);
  const browser = await launchBrowser(resolvePlaywright(ROOT), strFlag(flags, 'browser', process.env.CHROME_PATH));
  try {
    const pg = await openRenderPage(browser, { pageFile: pageAbs, query });
    if (mode === 'stills') {
      await renderStills(pg, { times: stillTimes, root: ROOT });
    } else if (mode === 'strip') {
      if (pos[1] === undefined) throw new Error('strip needs a center time: npm run strip -- 5 or npm run strip -- 5,15 (center,radius-frames)');
      const [centerRaw, radiusRaw] = String(arg).split(',');
      const center = Number(centerRaw);
      const radius = radiusRaw === undefined ? 10 : Number(radiusRaw);
      if (!Number.isFinite(center) || center < 0) throw new Error(`invalid strip center '${centerRaw}'; expected a non-negative time in seconds`);
      if (!Number.isInteger(radius) || radius < 1 || radius > 120) throw new Error(`invalid strip radius '${radiusRaw}'; expected an integer frame count 1..120`);
      await renderStrip(pg, { center, radius, root: ROOT });
    } else {
      const total = await pg.evaluate(() => window.DURATION);
      // full-video renders end on the same frame grid publish uses — one duration policy, no path-dependent tail
      const [from, to] = explicitRange || [0, deliveryEnd(total, DELIVERY_FPS)];
      await renderVideo(pg, { outFile, from, to, crf, preset, motionBlur });
    }
  } finally {
    await browser.close();
  }
}

main().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
