/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { imageBoxes, keepBoxes, MIN_SIDE, placeFigures, toPixels, type Box, type Ops } from './pdf-images';
import type { Block, Figure } from './model';

const ops: Ops = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, images: [6, 7] };
const fig = (n: number): Figure => ({ img: new Blob([String(n)]), w: n, h: n });
const box = (x1: number, y1: number, x2: number, y2: number): Box => ({ x1, y1, x2, y2 });

describe('imageBoxes', () => {
  test('an image is the unit square through the current transform, save and restore undo a transform', () => {
    const fns = [1, 3, 6, 2, 7];
    const args = [null, [200, 0, 0, 100, 50, 600], null, null, null];
    expect(imageBoxes(fns, args, ops)).toEqual([box(50, 600, 250, 700), box(0, 0, 1, 1)]);
  });
  test('a form XObject applies its matrix until it ends', () => {
    const fns = [4, 3, 6, 5, 6];
    const args = [[[1, 0, 0, 1, 100, 100], null], [10, 0, 0, 20, 0, 0], null, null, null];
    expect(imageBoxes(fns, args, ops)).toEqual([box(100, 100, 110, 120), box(0, 0, 1, 1)]);
  });
  test('a flipped image still gets a box with x1 < x2 and y1 < y2', () => {
    expect(imageBoxes([3, 6], [[100, 0, 0, -100, 0, 300], null], ops)).toEqual([box(0, 200, 100, 300)]);
  });
  test('other operations are ignored', () => {
    expect(imageBoxes([9, 10], [null, null], ops)).toEqual([]);
  });
});

describe('toPixels', () => {
  test('an upright page at scale 2: y turns downward from the top', () => {
    // pdf.js viewport transform of a 612 x 792 page at scale 2
    expect(toPixels([2, 0, 0, -2, 0, 1584], box(30, 500, 330, 680))).toEqual({ x: 60, y: 224, w: 600, h: 360 });
  });
  test('a page turned by 90 degrees swaps width and height', () => {
    expect(toPixels([0, 2, 2, 0, 0, 0], box(30, 500, 330, 680))).toEqual({ x: 1000, y: 60, w: 360, h: 600 });
  });
});

describe('keepBoxes', () => {
  const size: Array<[number, number]> = [[612, 792], [612, 792], [612, 792], [612, 792]];
  test('drops icons, page backgrounds and logos repeated on many pages', () => {
    const logo = box(20, 740, 120, 780);
    const pic = box(100, 300, 400, 500);
    const pages = [[logo, pic], [logo, box(0, 0, 612, 792)], [logo, box(10, 10, 10 + MIN_SIDE - 1, 200)], [logo]];
    expect(keepBoxes(pages, size)).toEqual([[pic], [], [], []]);
  });
  test('a picture drawn in overlapping pieces becomes one box', () => {
    expect(keepBoxes([[box(100, 100, 300, 200), box(250, 150, 400, 300)], [], [], []], size)[0]).toEqual([box(100, 100, 400, 300)]);
  });
  test('does not change the boxes it is given', () => {
    const a = box(100, 100, 300, 200);
    keepBoxes([[a, box(250, 150, 400, 300)], [], [], []], size);
    expect(a).toEqual(box(100, 100, 300, 200));
  });
});

describe('placeFigures', () => {
  const blocks = (): Block[] => [
    { kind: 'p', text: 'a', page: 1, y: 700 },
    { kind: 'p', text: 'b', page: 1, y: 300 },
    { kind: 'p', text: 'c', page: 3, y: 700 },
  ];
  test('goes in front of the first block below it on its page', () => {
    const b = blocks();
    placeFigures(b, [{ page: 1, top: 500, fig: fig(1) }]);
    expect(b.map((x) => x.figs?.length ?? 0)).toEqual([0, 1, 0]);
  });
  test('nothing below it on its page -> in front of the first block of a later page', () => {
    const b = blocks();
    placeFigures(b, [{ page: 1, top: 200, fig: fig(1) }, { page: 2, top: 500, fig: fig(2) }]);
    expect(b[2]!.figs?.map((f) => f.w)).toEqual([1, 2]);
  });
  test('after the last block when nothing follows, and the text never changes', () => {
    const b = blocks();
    placeFigures(b, [{ page: 4, top: 500, fig: fig(1) }]);
    expect(b[2]!.figsAfter?.length).toBe(1);
    expect(b.map((x) => x.text)).toEqual(['a', 'b', 'c']);
  });
  test('no blocks -> nothing happens', () => {
    const b: Block[] = [];
    placeFigures(b, [{ page: 1, top: 1, fig: fig(1) }]);
    expect(b).toEqual([]);
  });
});
