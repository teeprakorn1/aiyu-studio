/**
 * @file encoding.test.mjs — the delivery color graph every render chunk passes through exactly once.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BT709_LIMITED_VF, chunkConcatVideoGraph } from '../../engine/lib/encoding.mjs';

test('delivery color graph maps full-range BT.601 JPEG frames to limited-range BT.709 4:2:0', () => {
  assert.equal(BT709_LIMITED_VF, 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709');
});

test('chunkConcatVideoGraph converts only the legacy inputs and concatenates in order', () => {
  const g = chunkConcatVideoGraph({ states: ['delivery', 'legacy', 'legacy'] });
  assert.match(g, /^\[0:v\]null\[cv0\]/);
  assert.match(g, /\[1:v\]scale=in_range=pc.*\[cv1\]/);
  assert.match(g, /\[2:v\]scale=in_range=pc.*\[cv2\]/);
  assert.match(g, /\[cv0\]\[cv1\]\[cv2\]concat=n=3:v=1:a=0\[v\]$/);
});

test('chunkConcatVideoGraph never double-converts an all-delivery set', () => {
  const g = chunkConcatVideoGraph({ states: ['delivery', 'delivery'] });
  assert.equal((g.match(/scale=in_range/g) || []).length, 0);
  assert.match(g, /concat=n=2:v=1:a=0\[v\]$/);
});
