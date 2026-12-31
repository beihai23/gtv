/**
 * Pure geometry behind the edge flow markers: the direction the code flows
 * (parent commit -> child commit — the same convention the edge-click
 * overlay's marching dots follow) and the child-end arrowhead that makes
 * that direction readable without interacting.
 *
 * The flow direction is computed off the SAME tangents the Timeline's edge
 * router authors, so an arrow can never disagree with the curve it rides:
 * - 'chord'    — a straight segment; the flow points along the chord.
 * - 'diag45'   — diagCurve leaves BOTH ends at ~45° (sign-based tangents),
 *                so the arrival direction is the normalized sign vector
 *                toward the child — NOT the chord (a 100x20 hop arrives at
 *                45°, not ~11°).
 * - 'horizontal' / 'vertical' — elbowVH departs one end vertically and
 *                arrives at the other horizontally; which axis belongs to
 *                the child depends on the authoring direction (fork edges
 *                are authored parent->child and arrive horizontally, merge
 *                edges child->parent and depart the merge commit
 *                vertically — the flow into it is that reversed departure).
 */

export interface FlowVec {
  x: number;
  y: number;
}

/** A child-end arrowhead: the tip's scene position, the unit flow direction
 *  (pointing INTO the child) and the triangle's edge length in scene px. */
export interface FlowArrow {
  x: number;
  y: number;
  dx: number;
  dy: number;
  s: number;
}

/** Unit vector, or null when degenerate (coincident points). */
export function unitVec(x: number, y: number): FlowVec | null {
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : null;
}

export type FlowShape = 'chord' | 'diag45' | 'horizontal' | 'vertical';

/**
 * Unit direction the code flow ARRIVES at the child commit.
 * (cx, cy) = the child (flow sink), (ox, oy) = the other endpoint (the
 * parent the flow comes from). Null only when the two commits coincide.
 */
export function flowDirAtChild(
  shape: FlowShape,
  cx: number, cy: number,
  ox: number, oy: number,
): FlowVec | null {
  const chord = () => unitVec(cx - ox, cy - oy);
  switch (shape) {
    case 'chord':
      return chord();
    case 'diag45': {
      const sx = Math.sign(cx - ox), sy = Math.sign(cy - oy);
      return sx === 0 && sy === 0 ? null : unitVec(sx, sy);
    }
    case 'horizontal': {
      const sx = Math.sign(cx - ox);
      return sx !== 0 ? { x: sx, y: 0 } : chord();
    }
    case 'vertical': {
      const sy = Math.sign(cy - oy);
      return sy !== 0 ? { x: 0, y: sy } : chord();
    }
  }
}

/**
 * Arrowhead anchored on the child's node rim: the tip sits `r + 2` outside
 * the node center along the flow, so the glyph touches the circle it points
 * into without being swallowed by it. `width` scales the size with the
 * stroke it crowns (Direct edges get no arrow — they ride their lane bar).
 */
export function arrowAtChild(
  cx: number, cy: number, r: number,
  flow: FlowVec | null, width: number,
): FlowArrow | null {
  if (!flow) return null;
  const tip = r + 2;
  return {
    x: cx - flow.x * tip,
    y: cy - flow.y * tip,
    dx: flow.x,
    dy: flow.y,
    s: 5.5 + width * 1.3,
  };
}

/** The arrowhead's three vertices: tip, then the two back corners spread
 *  perpendicular to the flow behind it (back center = tip - dir*s). */
export function arrowPoints(a: FlowArrow): [FlowVec, FlowVec, FlowVec] {
  const bx = a.x - a.dx * a.s;
  const by = a.y - a.dy * a.s;
  const px = -a.dy * a.s * 0.42;
  const py = a.dx * a.s * 0.42;
  return [
    { x: a.x, y: a.y },
    { x: bx + px, y: by + py },
    { x: bx - px, y: by - py },
  ];
}

/**
 * Fade-in multiplier for an arrow of `sizeScene` scene px at zoom scale k.
 * Below a 2.5 CSS-px screen size the glyph is unreadable and only adds
 * noise at overview zoom (where every edge is shorter than the arrow
 * itself), so it drops out; between 2.5 and 4.5 it fades in instead of
 * popping.
 */
export function arrowAlpha(sizeScene: number, k: number): number {
  const scr = sizeScene * k;
  if (scr < 2.5) return 0;
  return Math.min(1, (scr - 2.5) / 2);
}

/**
 * '#rgb' / '#rrggbb' -> rgba() at the given alpha, for the flow-fade
 * gradient stops. Unparseable input passes through unchanged — a gradient
 * then loses its fade, never crashes.
 */
export function hexToRgba(hex: string, alpha: number): string {
  let h = hex.trim();
  if (h.startsWith('#')) h = h.slice(1);
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
