import { describe, it, expect } from 'vitest';
import {
  unitVec,
  flowDirAtChild,
  arrowAtChild,
  arrowPoints,
  arrowAlpha,
  hexToRgba,
  type FlowArrow,
} from './edgeflow';

const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;

describe('unitVec', () => {
  it('normalizes', () => {
    const u = unitVec(3, 4)!;
    expect(near(u.x, 0.6)).toBe(true);
    expect(near(u.y, 0.8)).toBe(true);
  });
  it('returns null for a zero-length vector', () => {
    expect(unitVec(0, 0)).toBeNull();
  });
});

describe('flowDirAtChild', () => {
  // diag45 is the load-bearing case: diagCurve arrives at 45° regardless of
  // the chord's slope, so the arrow must read the tangent, not the chord.
  it('diag45 arrives at 45° even on a shallow chord', () => {
    const f = flowDirAtChild('diag45', 100, 5, 0, 0)!;
    expect(near(f.x, Math.SQRT1_2)).toBe(true);
    expect(near(f.y, Math.SQRT1_2)).toBe(true);
  });
  it('diag45 handles axis-aligned hops', () => {
    expect(flowDirAtChild('diag45', 10, 0, 0, 0)).toEqual({ x: 1, y: 0 });
    expect(flowDirAtChild('diag45', 0, -10, 0, 0)).toEqual({ x: 0, y: -1 });
  });
  it('diag45 is null only for coincident points', () => {
    expect(flowDirAtChild('diag45', 5, 5, 5, 5)).toBeNull();
  });
  it('chord follows the segment slope', () => {
    const f = flowDirAtChild('chord', 100, 5, 0, 0)!;
    expect(near(f.x, 100 / Math.hypot(100, 5))).toBe(true);
    expect(near(f.y, 5 / Math.hypot(100, 5))).toBe(true);
  });
  it('horizontal points toward the child (fork elbow arrival)', () => {
    expect(flowDirAtChild('horizontal', 90, 30, 50, 10)).toEqual({ x: 1, y: 0 });
    expect(flowDirAtChild('horizontal', 10, 30, 50, 10)).toEqual({ x: -1, y: 0 });
  });
  it('horizontal falls back to the chord on a vertical segment', () => {
    expect(flowDirAtChild('horizontal', 50, 90, 50, 10)).toEqual({ x: 0, y: 1 });
  });
  it('vertical points toward the child (merge elbow: reversed departure)', () => {
    // child BELOW the parent: the elbow departs upward, flow arrives downward
    expect(flowDirAtChild('vertical', 50, 90, 50, 10)).toEqual({ x: 0, y: 1 });
    // child ABOVE the parent
    expect(flowDirAtChild('vertical', 50, 10, 50, 90)).toEqual({ x: 0, y: -1 });
  });
  it('vertical falls back to the chord on a horizontal segment', () => {
    expect(flowDirAtChild('vertical', 90, 30, 50, 30)).toEqual({ x: 1, y: 0 });
  });
});

describe('arrowAtChild', () => {
  it('anchors the tip r+2 outside the node rim, against the flow', () => {
    const a = arrowAtChild(100, 50, 7, { x: 1, y: 0 }, 1.8)!;
    expect(near(a.x, 91)).toBe(true);
    expect(near(a.y, 50)).toBe(true);
    expect(a.dx).toBe(1);
    expect(a.dy).toBe(0);
  });
  it('scales the size with the stroke width', () => {
    const thin = arrowAtChild(0, 0, 7, { x: 0, y: 1 }, 1.3)!;
    const fat = arrowAtChild(0, 0, 7, { x: 0, y: 1 }, 4)!;
    expect(near(thin.s, 5.5 + 1.3 * 1.3)).toBe(true);
    expect(near(fat.s, 5.5 + 4 * 1.3)).toBe(true);
  });
  it('is null without a flow direction (degenerate pairs, Direct edges)', () => {
    expect(arrowAtChild(0, 0, 7, null, 1.8)).toBeNull();
  });
});

describe('arrowPoints', () => {
  it('spreads the back corners perpendicular, behind the tip', () => {
    const a: FlowArrow = { x: 91, y: 50, dx: 1, dy: 0, s: 7.84 };
    const [tip, p1, p2] = arrowPoints(a);
    expect(near(tip.x, 91)).toBe(true);
    expect(near(tip.y, 50)).toBe(true);
    expect(near(p1.x, 91 - 7.84)).toBe(true);
    expect(near(p1.y, 50 + 7.84 * 0.42)).toBe(true);
    expect(near(p2.x, 91 - 7.84)).toBe(true);
    expect(near(p2.y, 50 - 7.84 * 0.42)).toBe(true);
  });
  it('rotates with the flow direction', () => {
    const a: FlowArrow = { x: 0, y: -10, dx: 0, dy: -1, s: 10 };
    const [, p1, p2] = arrowPoints(a);
    // flow points up: back corners sit BELOW the tip, spread on x
    expect(near(p1.x, 10 * 0.42)).toBe(true);
    expect(near(p1.y, 0)).toBe(true);
    expect(near(p2.x, -10 * 0.42)).toBe(true);
    expect(near(p2.y, 0)).toBe(true);
  });
});

describe('arrowAlpha', () => {
  it('drops out below the 2.5px screen legibility floor', () => {
    expect(arrowAlpha(7.8, 0.2)).toBe(0);
    expect(arrowAlpha(2.4, 1)).toBe(0);
  });
  it('fades in between 2.5 and 4.5 screen px, then holds', () => {
    expect(near(arrowAlpha(3.5, 1), 0.5)).toBe(true);
    expect(arrowAlpha(4.5, 1)).toBe(1);
    expect(arrowAlpha(10, 1)).toBe(1);
  });
});

describe('hexToRgba', () => {
  it('converts #rrggbb', () => {
    expect(hexToRgba('#4A90D9', 0.3)).toBe('rgba(74, 144, 217, 0.3)');
  });
  it('expands #rgb', () => {
    expect(hexToRgba('#fff', 1)).toBe('rgba(255, 255, 255, 1)');
  });
  it('tolerates a missing # and passes junk through', () => {
    expect(hexToRgba('4A90D9', 0.5)).toBe('rgba(74, 144, 217, 0.5)');
    expect(hexToRgba('not-a-color', 0.5)).toBe('not-a-color');
  });
});
