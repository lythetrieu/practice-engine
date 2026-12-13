// Paper folding, played out under the explanation: the sheet folds (each flap turns over its fold line), the punch goes
// through every layer, then the folds open last-first and each hole the flap covered gets its mirror partner. The plan is
// the question's `fold` (src/pack/fold.mjs works it through). It starts when it scrolls into view and plays once; "Play
// again" replays it. With motion off it is a step-through: "Next step" shows each step's end, with no movement.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useApp } from './ctx';
import { workFold } from '../pack/fold.mjs';
import type { FoldHole, FoldPlan } from './levels/types';

type P = number[];
type Phase = { kind: 'fold' | 'unfold'; k: number; ms: number } | { kind: 'start' | 'punch' | 'done'; ms: number };

const PAPER = '#D8B07E', BACK = '#C4955F', INK = '#111111', GHOST = '#8A8A8A';
const FOLD_MS = 1300, PUNCH_MS = 700, PAUSE_MS = 450;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pop = (t: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const pts = (poly: P[]) => poly.map((p) => `${(p[0] + 10).toFixed(2)},${(p[1] + 10).toFixed(2)}`).join(' ');

/** The SVG matrix that squashes the plane across line ab by s (1: as is, -1: mirrored, 0: flat on the line). */
function across(a: P, b: P, s: number): string {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
  const m11 = ux * ux + s * nx * nx, m12 = ux * uy + s * nx * ny, m22 = uy * uy + s * ny * ny;
  const ax = a[0] + 10, ay = a[1] + 10;
  return `matrix(${m11} ${m12} ${m12} ${m22} ${ax - m11 * ax - m12 * ay} ${ay - m12 * ax - m22 * ay})`;
}

function Hole({ h, scale = 1, hot = false }: { h: FoldHole; scale?: number; hot?: boolean }) {
  const x = h.x + 10, y = h.y + 10, r = 4.6 * scale, stroke = hot ? 'var(--accent)' : INK, sw = hot ? 2 : 1.5;
  if (scale <= 0.01) return null;
  if (h.shape === 'square') return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />;
  if (h.shape === 'triangle' && h.dir) {
    const L = Math.hypot(h.dir[0], h.dir[1]), dx = h.dir[0] / L, dy = h.dir[1] / L, px = -dy, py = dx, R = 7.2 * scale;
    const p = [[x + dx * R, y + dy * R], [x - dx * R * 0.7 + px * R * 0.9, y - dy * R * 0.7 + py * R * 0.9], [x - dx * R * 0.7 - px * R * 0.9, y - dy * R * 0.7 - py * R * 0.9]];
    return <polygon points={p.map((q) => q.join(',')).join(' ')} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
  }
  return <circle cx={x} cy={y} r={r} fill="#FFFFFF" stroke={stroke} strokeWidth={sw} />;
}

const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`;

export function FoldPlay({ plan }: { plan: FoldPlan }) {
  const { motion } = useApp();
  const W = useMemo(() => workFold(plan as never) as { shapes: P[][]; flaps: P[][]; holes: FoldHole[][]; flapHoles: FoldHole[][]; problems: string[] }, [plan]);
  const n = plan.folds.length;
  const phases = useMemo<Phase[]>(() => [
    { kind: 'start' as const, ms: 300 },
    ...plan.folds.map((_, k) => ({ kind: 'fold' as const, k, ms: FOLD_MS })),
    { kind: 'punch' as const, ms: PUNCH_MS },
    ...plan.folds.map((_, k) => ({ kind: 'unfold' as const, k: n - 1 - k, ms: FOLD_MS })),
    { kind: 'done' as const, ms: 0 },
  ], [plan, n]);
  const [at, setAt] = useState({ i: 0, t: 0 });
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const box = useRef<HTMLElement>(null);
  const clipId = 'fp' + useId().replace(/[^a-zA-Z0-9]/g, '');

  // Play once when it first comes into view (the answer sheet may hold it hidden behind "Why?").
  useEffect(() => {
    if (!motion || started) return;
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setStarted(true); setPlaying(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setStarted(true); setPlaying(true); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [motion, started]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0, t0 = performance.now(), i = at.i;
    const tick = (now: number) => {
      const ph = phases[i];
      if (ph.kind === 'done') { setAt({ i, t: 1 }); setPlaying(false); return; }
      const t = Math.min(1, (now - t0) / ph.ms);
      setAt({ i, t });
      if (now - t0 >= ph.ms + PAUSE_MS) { i += 1; t0 = now; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, phases]);

  if (W.problems.length) return null;
  const ph = phases[at.i], t = motion ? at.t : 1;
  const done = ph.kind === 'done';

  let shape: P[] = W.shapes[0], holes: FoldHole[] = [], flap: P[] | null = null, flapHoles: FoldHole[] = [], s = 1, line: P[] | null = null, holeScale = 1;
  let caption = '';
  if (ph.kind === 'fold') {
    const k = ph.k, e = ease(Math.max(0, (t - 0.2) / 0.8));
    // before the flap moves, the whole sheet with the dashed line on it (as in the question's figure)
    if (e > 0) { shape = W.shapes[k + 1]; flap = W.flaps[k]; s = 1 - 2 * e; } else shape = W.shapes[k];
    line = plan.folds[k].line;
    caption = n > 1 ? `Fold ${k + 1} of ${n}` : 'Fold the paper';
  } else if (ph.kind === 'punch') {
    shape = W.shapes[n]; holes = W.holes[n]; holeScale = motion ? pop(t) : 1;
    caption = `Punch ${plan.punch.length === 1 ? 'the hole' : many(plan.punch.length, 'hole')} through every layer`;
  } else if (ph.kind === 'unfold') {
    const k = ph.k;
    shape = W.shapes[k + 1]; holes = W.holes[k + 1]; flap = W.flaps[k]; flapHoles = W.flapHoles[k]; s = -1 + 2 * ease(t); line = plan.folds[k].line;
    caption = `Open fold ${k + 1}` + (flapHoles.length ? (flapHoles.length === 1 ? ': the hole gets a mirror partner' : ': each hole gets a mirror partner') : '');
  } else if (ph.kind === 'start') {
    caption = 'A square sheet of paper';
  } else {
    holes = W.holes[0];
    caption = `Open: ${many(W.holes[0].length, 'hole')}`;
  }
  const summary = `Animation: the paper is folded ${n === 1 ? 'once, punched, then opened' : `${n} times, punched, then opened last fold first`}. Open, it has ${many(W.holes[0].length, 'hole')}.`;

  const next = () => {
    if (motion) { setAt({ i: 0, t: 0 }); setStarted(true); setPlaying(true); return; }
    setAt(({ i }) => ({ i: i + 1 >= phases.length ? 0 : i + 1, t: 1 }));
  };
  const label = motion ? (playing ? null : started ? 'Play again' : 'Play') : done ? 'Start over' : at.i > 0 ? 'Next step' : 'Show the folds';

  return (
    <figure className="fp" ref={box}>
      <svg viewBox="0 0 120 120" width="144" height="144" role="img" aria-label={summary}>
        <defs><clipPath id={clipId}><polygon points={pts(W.shapes[ph.kind === 'fold' || ph.kind === 'unfold' ? ph.k : 0])} /></clipPath></defs>
        <rect x="10" y="10" width="100" height="100" fill="none" stroke={GHOST} strokeWidth="1.2" strokeDasharray="5 4" />
        <polygon points={pts(shape)} fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        {holes.map((h, j) => <Hole key={'b' + j} h={h} scale={holeScale} />)}
        {flap ? (
          <g transform={across(line![0], line![1], Math.abs(s) < 0.02 ? (s < 0 ? -0.02 : 0.02) : s)}>
            <polygon points={pts(flap)} fill={s < 0 ? BACK : PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <polygon points={pts(flap)} fill="#000000" opacity={(1 - Math.abs(s)) * 0.22} />
            {flapHoles.map((h, j) => <Hole key={'f' + j} h={h} hot={ph.kind === 'unfold'} />)}
          </g>
        ) : null}
        {line ? (
          <line x1={line[0][0] + 10 - (line[1][0] - line[0][0]) * 3} y1={line[0][1] + 10 - (line[1][1] - line[0][1]) * 3}
            x2={line[1][0] + 10 + (line[1][0] - line[0][0]) * 3} y2={line[1][1] + 10 + (line[1][1] - line[0][1]) * 3}
            stroke={INK} strokeWidth="1.6" strokeDasharray="6 4" clipPath={`url(#${clipId})`} />
        ) : null}
      </svg>
      <figcaption>
        <span className="fp-cap" aria-hidden="true">{caption}</span>
        {label ? <button type="button" className="fp-btn press" onClick={next}>{label}</button> : null}
      </figcaption>
    </figure>
  );
}
