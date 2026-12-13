// Paper folding: the geometry behind a question's `fold` plan (pack schema) and the explanation's animation (FoldPlay.tsx).
// The sheet is a 100 x 100 square. Each fold lays the side away from `keep` onto the side with `keep`, which stays put,
// so the kept layer keeps the sheet's own coordinates. The holes are punched through every layer of the last shape.
// Unfolding reflects a hole across a fold line when the folded-over flap covered it.

const EPS = 1e-6;

/** Which side of line ab point p is on (the sign of the cross product). */
const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

/** p mirrored across the line through a and b. */
export function reflect(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return [2 * (a[0] + t * dx) - p[0], 2 * (a[1] + t * dy) - p[1]];
}

/** The part of a polygon on the same side of line ab as point `on` (empty when `on` sits on the line). */
export function clip(poly, a, b, on) {
  const s0 = side(on, a, b);
  if (Math.abs(s0) < EPS) return [];
  const sg = s0 > 0 ? 1 : -1, out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = sg * side(p, a, b), sq = sg * side(q, a, b);
    if (sp >= -EPS) out.push(p);
    if ((sp > EPS && sq < -EPS) || (sp < -EPS && sq > EPS)) {
      const t = sp / (sp - sq);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  const ded = [];
  for (const p of out) if (!ded.length || Math.hypot(p[0] - ded[ded.length - 1][0], p[1] - ded[ded.length - 1][1]) > EPS) ded.push(p);
  if (ded.length > 1 && Math.hypot(ded[0][0] - ded[ded.length - 1][0], ded[0][1] - ded[ded.length - 1][1]) < EPS) ded.pop();
  return ded.length >= 3 ? ded : [];
}

/** Twice the signed area (0 for a degenerate polygon). */
const area2 = (poly) => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);

/** Inside or on the edge of a convex polygon (every shape a fold makes from the square is convex). */
export function inside(poly, p, tol = 0.01) {
  if (poly.length < 3) return false;
  const sg = area2(poly) > 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (sg * side(p, a, b) < -tol * Math.hypot(b[0] - a[0], b[1] - a[1])) return false;
  }
  return true;
}

/** A hole mirrored across line ab (a triangle's pointing direction too). */
export function reflectHole(h, a, b) {
  const [x, y] = reflect([h.x, h.y], a, b);
  const out = { x, y, shape: h.shape || 'circle' };
  if (h.dir) {
    const o = reflect([0, 0], a, b), e = reflect(h.dir, a, b);
    out.dir = [e[0] - o[0], e[1] - o[1]];
  }
  return out;
}

export const SQUARE = [[0, 0], [100, 0], [100, 100], [0, 100]];

/**
 * Works a plan through: `shapes[k]` is the sheet before fold k (shapes[n] is the folded sheet that is punched), `flaps[k]`
 * the part fold k lays over, `holes[k]` the holes on shapes[k] once everything after fold k is unfolded (holes[n] = the
 * punch, holes[0] = the open sheet), and `flapHoles[k]` the holes on flaps[k] as it opens. `problems` lists what is wrong
 * with the plan (empty when it is fine).
 * @param {{folds: {line: number[][], keep: number[]}[], punch: {x: number, y: number, shape?: string, dir?: number[]}[]}} plan
 */
export function workFold(plan) {
  const problems = [], shapes = [SQUARE], flaps = [];
  plan.folds.forEach((f, k) => {
    const [a, b] = f.line, cur = shapes[k];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < EPS) { problems.push(`fold ${k + 1}: the line's two points are the same`); shapes.push(cur); flaps.push([]); return; }
    const kept = clip(cur, a, b, f.keep), flap = clip(cur, a, b, reflect(f.keep, a, b));
    if (!kept.length) problems.push(`fold ${k + 1}: keep is not on the sheet beside the line`);
    else if (!flap.length) problems.push(`fold ${k + 1}: the line does not cross the sheet (nothing folds over)`);
    else if (flap.some((p) => !inside(kept, reflect(p, a, b)))) problems.push(`fold ${k + 1}: the part that folds over is bigger than the part it lands on`);
    shapes.push(kept.length ? kept : cur);
    flaps.push(flap);
  });
  const n = plan.folds.length, holes = [], flapHoles = [];
  holes[n] = plan.punch.map((h) => ({ x: h.x, y: h.y, shape: h.shape || 'circle', ...(h.dir ? { dir: h.dir } : {}) }));
  holes[n].forEach((h, i) => { if (!inside(shapes[n], [h.x, h.y])) problems.push(`punch ${i + 1}: (${h.x}, ${h.y}) is not on the folded sheet`); });
  for (let k = n - 1; k >= 0; k--) {
    const [a, b] = plan.folds[k].line;
    flapHoles[k] = flaps[k].length ? holes[k + 1].map((h) => reflectHole(h, a, b)).filter((h) => inside(flaps[k], [h.x, h.y])) : [];
    holes[k] = [...holes[k + 1], ...flapHoles[k]];
  }
  return { shapes, flaps, holes, flapHoles, problems };
}
