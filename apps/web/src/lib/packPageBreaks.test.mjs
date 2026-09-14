import assert from "node:assert/strict";
import test from "node:test";

/** Keep in sync with packPageBreaks in paginate.ts */
function packPageBreaks(heights, maxHeight) {
  const pages = [];
  let current = [];
  let used = 0;
  heights.forEach((h, i) => {
    const size = Math.max(0, h);
    if (current.length > 0 && used + size > maxHeight) {
      pages.push(current);
      current = [];
      used = 0;
    }
    current.push(i);
    used += size;
  });
  if (current.length) pages.push(current);
  return pages;
}

test("fits on one page", () => {
  assert.deepEqual(packPageBreaks([10, 20, 30], 100), [[0, 1, 2]]);
});

test("starts a new page when the next block does not fit", () => {
  assert.deepEqual(packPageBreaks([60, 60], 100), [[0], [1]]);
});

test("a block taller than the page stays alone", () => {
  assert.deepEqual(packPageBreaks([200], 100), [[0]]);
});

test("empty input", () => {
  assert.deepEqual(packPageBreaks([], 100), []);
});
