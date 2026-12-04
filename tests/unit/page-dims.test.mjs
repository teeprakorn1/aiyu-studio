/**
 * @file page-dims.test.mjs — dimension-truth parsing and parameterized verify gates.
 * The canvas element is the single dimension truth; these tests pin the parsing contract
 * and prove the QC gates follow it for landscape as strictly as for vertical.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCanvasDims, resolvePageDims } from '../../engine/lib/page-dims.mjs';
import { evaluateChunk } from '../../engine/lib/verify.mjs';

const chunkProbe = (width, height) => ({
  streams: [{
    codec_type: 'video', codec_name: 'h264', width, height,
    avg_frame_rate: '30/1', pix_fmt: 'yuv420p',
    color_range: 'tv', color_space: 'bt709', color_primaries: 'bt709', color_transfer: 'bt709',
  }],
});

test('parseCanvasDims reads the render canvas attributes', () => {
  assert.deepEqual(parseCanvasDims('<canvas id="c" width="1080" height="1920"></canvas>'), { width: 1080, height: 1920 });
  assert.deepEqual(parseCanvasDims('<canvas id="c" width="1920" height="1080"></canvas>'), { width: 1920, height: 1080 });
  assert.deepEqual(parseCanvasDims('<canvas\n  id="c"\n  width="1920"\n  height="1080">'), { width: 1920, height: 1080 });
});

test('parseCanvasDims returns null without a sized render canvas', () => {
  assert.equal(parseCanvasDims('<p>no canvas</p>'), null);
  assert.equal(parseCanvasDims('<canvas id="c"></canvas>'), null);
  assert.equal(parseCanvasDims('<canvas id="other" width="1" height="1"></canvas>'), null);
});

test('resolvePageDims falls back to vertical delivery when the page is unreadable', () => {
  assert.deepEqual(resolvePageDims('does-not-exist.html'), { width: 1080, height: 1920 });
});

test('verify gates follow the parameterized dimension truth', () => {
  // defaults stay vertical — the delivery contract is unchanged for existing projects
  assert.deepEqual(evaluateChunk({ probe: chunkProbe(1080, 1920) }).failures, []);
  assert.ok(evaluateChunk({ probe: chunkProbe(1920, 1080) }).failures.length > 0, 'landscape must fail vertical gates');
  // parameterized: landscape passes landscape gates and vertical fails them
  assert.deepEqual(evaluateChunk({ probe: chunkProbe(1920, 1080), width: 1920, height: 1080 }).failures, []);
  assert.ok(evaluateChunk({ probe: chunkProbe(1080, 1920), width: 1920, height: 1080 }).failures.length > 0);
});
