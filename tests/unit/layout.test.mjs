/**
 * @file layout.test.mjs — layout algebra solver math: rows, grids, attachment, alignment.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScripts } from '../helpers/load-script.mjs';

const { arrangeRow, arrangeGrid, nextTo, alignTo } = loadScripts(['core/layout.js'], ['arrangeRow', 'arrangeGrid', 'nextTo', 'alignTo']);

test('arrangeRow centers the row footprint on cx with exact gaps', () => {
  const items = [{ w: 100, h: 40 }, { w: 200, h: 40 }, { w: 100, h: 40 }];
  const boxes = arrangeRow(items, { cx: 540, y: 800, gap: 20 });
  // total width = 400 + 40 = 440 → row starts at 540 - 220 = 320
  assert.equal(boxes[0].x, 320);
  assert.equal(boxes[1].x, 440); // 320 + 100 + 20
  assert.equal(boxes[2].x, 660); // 440 + 200 + 20
  assert.equal(boxes[0].y, 800);
  // right edge lands exactly at cx + 220
  assert.equal(boxes[2].x + boxes[2].w, 760);
});

test('arrangeRow vertical alignment uses the tallest item as the band', () => {
  const items = [{ w: 50, h: 20 }, { w: 50, h: 60 }];
  const mid = arrangeRow(items, { cx: 0, y: 100, gap: 10 });
  assert.equal(mid[0].y, 120, 'short item centered in 60px band');
  assert.equal(mid[1].y, 100, 'tallest item at band top');
  const top = arrangeRow(items, { cx: 0, y: 100, gap: 10, valign: 'top' });
  assert.equal(top[0].y, 100);
  const bottom = arrangeRow(items, { cx: 0, y: 100, gap: 10, valign: 'bottom' });
  assert.equal(bottom[0].y, 140, 'short item bottom-flush: 100+60-20');
  const vanchorMid = arrangeRow(items, { cx: 0, y: 100, gap: 10, vanchor: 'middle', valign: 'top' });
  assert.equal(vanchorMid[1].y, 70, 'band middle anchored: tallest top at y - 30');
});

test('arrangeRow is a pure function — repeated evaluation identical', () => {
  const items = [{ w: 10, h: 10 }, { w: 20, h: 20 }];
  assert.deepEqual(arrangeRow(items, { cx: 5, y: 5, gap: 5 }), arrangeRow(items, { cx: 5, y: 5, gap: 5 }));
});

test('arrangeGrid centers uneven rows independently', () => {
  const items = Array.from({ length: 5 }, () => ({ w: 100, h: 50 }));
  const boxes = arrangeGrid(items, { cx: 540, y: 200, cols: 3, gapX: 10, gapY: 20 });
  // row 0: 3 cells, width 320 → starts 540-160=380; row 1: 2 cells, width 210 → starts 540-105=435
  assert.equal(boxes[0].x, 380);
  assert.equal(boxes[1].x, 490);
  assert.equal(boxes[3].x, 435, 'short row centered in grid width');
  assert.equal(boxes[3].y, 270, 'second row after cellH + gapY');
  // smaller items center inside their cells
  const mixed = arrangeGrid([{ w: 60, h: 50 }, { w: 100, h: 50 }], { cx: 100, y: 0, cols: 2, gapX: 0, gapY: 0 });
  assert.equal(mixed[0].x, 20, 'narrow item centered in 100-wide cell — cx=100 puts the first cell at x=0');
});

test('nextTo attaches on every side with correct alignment', () => {
  const anchor = { x: 100, y: 100, w: 200, h: 80 };
  const box = { w: 50, h: 40 };
  assert.deepEqual(nextTo(box, anchor, { side: 'right', buff: 10, align: 'start' }), { x: 310, y: 100, w: 50, h: 40 });
  assert.deepEqual(nextTo(box, anchor, { side: 'left', buff: 10 }), { x: 40, y: 120, w: 50, h: 40 });
  assert.deepEqual(nextTo(box, anchor, { side: 'bottom', buff: 5, align: 'end' }), { x: 250, y: 185, w: 50, h: 40 });
  assert.deepEqual(nextTo(box, anchor, { side: 'top', buff: 5 }), { x: 175, y: 55, w: 50, h: 40 });
});

test('alignTo aligns within a frame and applies nudges', () => {
  const frame = { x: 0, y: 0, w: 1080, h: 1920 };
  const box = { w: 200, h: 100 };
  assert.deepEqual(alignTo(box, frame), { x: 440, y: 910, w: 200, h: 100 });
  assert.deepEqual(alignTo(box, frame, { h: 'right', v: 'bottom', dx: -20, dy: -30 }), { x: 860, y: 1790, w: 200, h: 100 });
  assert.deepEqual(alignTo(box, frame, { h: 'left', v: 'top' }), { x: 0, y: 0, w: 200, h: 100 });
});
