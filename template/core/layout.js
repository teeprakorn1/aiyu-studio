/**
 * @file core/layout.js — pure layout algebra: position solvers that turn measured sizes into
 * placed boxes, ending per-pixel trial-and-error. Not an object graph — canvas is immediate
 * mode, so these return plain {x, y, w, h} boxes for the caller to draw. Pure functions of
 * their inputs: recompute every frame if positions animate; the cost is trivial arithmetic.
 * Pairs with measureTXTWidth/measureTXTBlock (measure first, then place) and with the
 * indication devices — a solver's output box is exactly what circumscribe/focusOn consume.
 * Part of the aiyu template runtime. Layer rules: core ← features ← story.
 */

(() => {

/**
 * Sum of item widths plus inter-item gaps — the footprint a row will occupy.
 * @param {object[]} items - measured sizes, each { w, h } in px
 * @param {number} gap - horizontal spacing in px
 * @returns {number} total row width in px
 */
const rowWidth = (items, gap) => items.reduce((a, it) => a + it.w, 0) + gap * Math.max(0, items.length - 1);

/**
 * Place items in a horizontal row centered on cx, vertically anchored at y.
 * Vertical alignment inside the row is per-item against the tallest item, so mixed
 * heights line up deliberately instead of by accident.
 * @param {object[]} items - measured sizes, each { w, h } in px, in left-to-right order
 * @param {object} opts - options
 * @param {number} opts.cx - horizontal center of the whole row in px
 * @param {number} opts.y - vertical anchor in px — meaning depends on opts.vanchor
 * @param {number} opts.gap - horizontal spacing between items in px
 * @param {string} [opts.valign=middle] - item alignment within the row: top | middle | bottom
 * @param {string} [opts.vanchor=top] - what opts.y refers to: top | middle | bottom of the row band
 * @returns {object[]} placed boxes { x, y, w, h } in px, same order as items
 * @example
 *   const sizes = chips.map(c => ({ w: measureTXTWidth(c, 34), h: 56 }));
 *   for (const [b, c] of arrangeRow(sizes, { cx: 540, y: 800, gap: 24 }).map((b, i) => [b, chips[i]])) drawChip(c, b);
 */
function arrangeRow(items, opts) {
  const { cx, y, gap } = opts;
  const valign = opts.valign || 'middle';
  const maxH = items.reduce((a, it) => Math.max(a, it.h), 0);
  const bandTop = opts.vanchor === 'middle' ? y - maxH / 2 : opts.vanchor === 'bottom' ? y - maxH : y;
  let x = cx - rowWidth(items, gap) / 2;
  return items.map(it => {
    const dy = valign === 'top' ? 0 : valign === 'bottom' ? maxH - it.h : (maxH - it.h) / 2;
    const box = { x, y: bandTop + dy, w: it.w, h: it.h };
    x += it.w + gap;
    return box;
  });
}

/**
 * Place items in a fixed-column grid centered on cx, rows flowing downward from y.
 * Cell size is the max item size so every cell aligns; uneven rows center themselves.
 * @param {object[]} items - measured sizes, each { w, h } in px, in reading order
 * @param {object} opts - options
 * @param {number} opts.cx - horizontal center of the grid in px
 * @param {number} opts.y - top edge of the grid in px
 * @param {number} opts.cols - column count, positive integer
 * @param {number} opts.gapX - horizontal cell spacing in px
 * @param {number} opts.gapY - vertical cell spacing in px
 * @param {string} [opts.valign=middle] - item vertical alignment inside its cell: top | middle | bottom
 * @returns {object[]} placed boxes { x, y, w, h } in px, same order as items
 */
function arrangeGrid(items, opts) {
  const { cx, y, cols, gapX, gapY } = opts;
  const valign = opts.valign || 'middle';
  const cellW = items.reduce((a, it) => Math.max(a, it.w), 0);
  const cellH = items.reduce((a, it) => Math.max(a, it.h), 0);
  return items.map((it, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const rowCount = Math.min(cols, items.length - row * cols);
    const rowW = cellW * rowCount + gapX * (rowCount - 1);
    const cellX = cx - rowW / 2 + col * (cellW + gapX);
    const cellY = y + row * (cellH + gapY);
    const dy = valign === 'top' ? 0 : valign === 'bottom' ? cellH - it.h : (cellH - it.h) / 2;
    return { x: cellX + (cellW - it.w) / 2, y: cellY + dy, w: it.w, h: it.h };
  });
}

/**
 * Place a box adjacent to an anchor box on one side, aligned along the shared axis.
 * @param {object} box - measured size { w, h } in px of the box to place
 * @param {object} anchor - placed box { x, y, w, h } in px to attach to
 * @param {object} opts - options
 * @param {string} opts.side - which side of the anchor: right | left | top | bottom
 * @param {number} [opts.buff=16] - spacing between the boxes in px
 * @param {string} [opts.align=center] - alignment along the shared axis: start | center | end
 * @returns {object} placed box { x, y, w, h } in px
 * @example
 *   const label = nextTo({ w: lw, h: 44 }, photoBox, { side: 'right', buff: 20, align: 'start' });
 */
function nextTo(box, anchor, opts) {
  const { side } = opts;
  const buff = opts.buff === undefined ? 16 : opts.buff;
  const align = opts.align || 'center';
  let x, y;
  if (side === 'right' || side === 'left') {
    x = side === 'right' ? anchor.x + anchor.w + buff : anchor.x - buff - box.w;
    y = align === 'start' ? anchor.y : align === 'end' ? anchor.y + anchor.h - box.h : anchor.y + (anchor.h - box.h) / 2;
  } else {
    y = side === 'bottom' ? anchor.y + anchor.h + buff : anchor.y - buff - box.h;
    x = align === 'start' ? anchor.x : align === 'end' ? anchor.x + anchor.w - box.w : anchor.x + (anchor.w - box.w) / 2;
  }
  return { x, y, w: box.w, h: box.h };
}

/**
 * Align a box inside a frame (safe zone, card, full canvas) with optional nudge offsets.
 * @param {object} box - measured size { w, h } in px
 * @param {object} frame - containing box { x, y, w, h } in px
 * @param {object} [opts] - options
 * @param {string} [opts.h=center] - horizontal alignment: left | center | right
 * @param {string} [opts.v=middle] - vertical alignment: top | middle | bottom
 * @param {number} [opts.dx=0] - horizontal nudge in px after alignment
 * @param {number} [opts.dy=0] - vertical nudge in px after alignment
 * @returns {object} placed box { x, y, w, h } in px
 */
function alignTo(box, frame, opts = {}) {
  const h = opts.h || 'center', v = opts.v || 'middle';
  const dx = opts.dx || 0, dy = opts.dy || 0;
  const x = h === 'left' ? frame.x : h === 'right' ? frame.x + frame.w - box.w : frame.x + (frame.w - box.w) / 2;
  const y = v === 'top' ? frame.y : v === 'bottom' ? frame.y + frame.h - box.h : frame.y + (frame.h - box.h) / 2;
  return { x: x + dx, y: y + dy, w: box.w, h: box.h };
}

Object.assign(globalThis, { arrangeRow, arrangeGrid, nextTo, alignTo });
})();
