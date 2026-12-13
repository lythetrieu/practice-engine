// Map backgrounds for the Learn screen (390 x 696 frame, from the mockup project/Main.dc.html). Each world has a scene
// (curriculum.yaml `scene`, or one picked in turn by src/pack/load.mjs): its ground, its road and what stands beside the
// road. There are two road shapes, so the stops sit on the same 7 spots in every scene of a shape; the scenery stays
// off the road and off the stops. The road is split into one segment per stop so the dotted trail can follow progress.
import { useId, type ReactNode } from 'react';
import type { SceneId } from '../../pack/types';

export const PARK_SPOTS: [number, number][] = [[128, 154], [262, 232], [140, 311], [262, 390], [128, 469], [258, 548], [178, 627]];
export const BRIDGE_SPOTS: [number, number][] = [[140, 150], [255, 213], [140, 276], [255, 339], [140, 402], [255, 465], [190, 528]];

// 'M' start, then one cubic segment per stop (each ends on that stop's centre), then the tail off the bottom
// (it runs straight on far below the frame, for a map frame taller than the drawing on a tall screen).
const PARK_ROAD = ["M188 -40","C178 -7.7 115.7 108.7 128 154","C140.3 199.3 260 205.8 262 232","C264 258.2 140 284.7 140 311","C140 337.3 264 363.7 262 390","C260 416.3 128.7 442.7 128 469","C127.3 495.3 249.7 521.7 258 548","C266.3 574.3 190.3 591.7 178 627","C165.7 662.3 183 737.8 184 760L184 1600"];
const BRIDGE_ROAD = ["M200 -40","C190 -8.3 130.8 107.8 140 150","C149.2 192.2 255 192 255 213","C255 234 140 255 140 276","C140 297 255 318 255 339","C255 360 140 381 140 402","C140 423 246.7 444 255 465","C263.3 486 199.8 478.8 190 528","C180.2 577.2 195 721.3 196 760L196 1600"];

export type RoadShape = 'park' | 'bridge';
// path from the top edge to stop `upTo` (0-6), for the dotted trail of finished levels
export const trailPath = (road: RoadShape, upTo: number) => (road === 'park' ? PARK_ROAD : BRIDGE_ROAD).slice(0, upTo + 2).join(' ');

// ---------------------------------------------------------------- the pieces scenes are built from

const LEAF = '#A9CBA0', LEAF_HI = '#BCD8B3', LEAF_DK = '#93B88F', TRUNK = '#9C8B73', SHADOW = '#D2E2CA';

function Tree({ x, y, r = 15, shadow = SHADOW }: { x: number; y: number; r?: number; shadow?: string }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 1.53 * r} rx={0.85 * r} ry="4" fill={shadow} />
      <rect x={x - 2.5} y={y + 0.4 * r} width="5" height={1.13 * r} rx="2" fill={TRUNK} />
      <circle cx={x} cy={y} r={r} fill={LEAF} />
      <circle cx={x - 0.33 * r} cy={y - 0.33 * r} r={0.45 * r} fill={LEAF_HI} />
    </g>
  );
}
function Bush({ x, y, s = 1, fill = LEAF, hi = LEAF_HI }: { x: number; y: number; s?: number; fill?: string; hi?: string }) {
  return <g><circle cx={x - 6.7 * s} cy={y + 2 * s} r={8 * s} fill={fill} /><circle cx={x + 5.3 * s} cy={y} r={10 * s} fill={fill} /><circle cx={x + 2.3 * s} cy={y - 3 * s} r={4.5 * s} fill={hi} /></g>;
}
function Pine({ x, y, h = 44, snow = false }: { x: number; y: number; h?: number; snow?: boolean }) {
  const w = h * 0.42;
  return (
    <g>
      <ellipse cx={x} cy={y + 2} rx={w * 0.8} ry="4" fill={snow ? '#DDE3E1' : SHADOW} />
      <rect x={x - 2.5} y={y - h * 0.18} width="5" height={h * 0.2} rx="2" fill={TRUNK} />
      <path d={`M${x} ${y - h}L${x + w * 0.7} ${y - h * 0.5}H${x - w * 0.7}Z M${x} ${y - h * 0.72}L${x + w} ${y - h * 0.16}H${x - w}Z`} fill={LEAF_DK} />
      <path d={`M${x} ${y - h}L${x - w * 0.7} ${y - h * 0.5}H${x}Z M${x} ${y - h * 0.72}L${x - w} ${y - h * 0.16}H${x}Z`} fill={LEAF} />
      {snow ? <path d={`M${x} ${y - h}L${x + w * 0.32} ${y - h * 0.77}q-${w * 0.32} 5 -${w * 0.64} 0Z`} fill="#FFFFFF" /> : null}
    </g>
  );
}
function Rock({ x, y, w = 22, fill = '#CFC8BA', hi = '#DDD7CB' }: { x: number; y: number; w?: number; fill?: string; hi?: string }) {
  return <g><path d={`M${x - w / 2} ${y}q${w * 0.1} -${w * 0.55} ${w * 0.45} -${w * 0.6}q${w * 0.45} -${w * 0.05} ${w * 0.55} ${w * 0.6}Z`} fill={fill} /><path d={`M${x - w * 0.22} ${y - w * 0.3}q${w * 0.12} -${w * 0.22} ${w * 0.28} -${w * 0.24}`} fill="none" stroke={hi} strokeWidth="3" strokeLinecap="round" /></g>;
}
/** Pairs of small dots, white and accent: flowers on grass, shells on sand. */
function Dots({ at, a = 'var(--accent)', b = '#FFFFFF' }: { at: [number, number][]; a?: string; b?: string }) {
  return <g>{at.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="3.5" fill={i % 2 ? b : a} /><circle cx={x + 8} cy={y + 6} r="3" fill={i % 2 ? a : b} /></g>)}</g>;
}
/** Little "^" tufts of grass. */
const tufts = (at: [number, number][]) => at.map(([x, y]) => `M${x} ${y}l3-7 3 7`).join('');
/** Small wave strokes on water. */
const waves = (at: [number, number][], w = 18) => at.map(([x, y]) => `M${x} ${y}q${w / 2}-5 ${w} 0`).join('');
function House({ x, y, w = 44, h = 34, roof = '#D9A994' }: { x: number; y: number; w?: number; h?: number; roof?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill="#F4EEE3" stroke="#D9CEBB" strokeWidth="2" />
      <path d={`M${x - 5} ${y + 1}L${x + w / 2} ${y - h * 0.62}L${x + w + 5} ${y + 1}Z`} fill={roof} />
      <rect x={x + w / 2 - 5} y={y + h - 15} width="10" height="15" rx="1.5" fill="#C9B79C" />
      <rect x={x + 6} y={y + 8} width="8" height="8" rx="1" fill="#CFE3E0" /><rect x={x + w - 14} y={y + 8} width="8" height="8" rx="1" fill="#CFE3E0" />
    </g>
  );
}
/** A block of flats: a tall box with rows of windows. */
function Block({ x, y, w, h, fill = '#C9D3C8', win = '#E4E9E1' }: { x: number; y: number; w: number; h: number; fill?: string; win?: string }) {
  const cols = Math.max(1, Math.floor((w - 8) / 12)), rows = Math.max(1, Math.floor((h - 8) / 16));
  let d = '';
  const x0 = x + (w - cols * 12 + 6) / 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) d += `M${x0 + c * 12} ${y + 9 + r * 16}h6v8h-6Z`;
  return <g><rect x={x} y={y} width={w} height={h} rx="3" fill={fill} /><path d={d} fill={win} /></g>;
}
function Boat({ x, y, s = 1, flip = false, sail = '#FFFFFF' }: { x: number; y: number; s?: number; flip?: boolean; sail?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-18 0h36l-6 9h-24Z" fill="#B99777" />
      <path d="M-1 -3V-30" stroke="#9C8B73" strokeWidth="2" />
      <path d="M1 -28L16 -5H1Z" fill={sail} stroke="#D8CFC0" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M-3 -24L-13 -5H-3Z" fill="var(--accent)" opacity=".75" />
      <path d="M-22 13q5-3 10 0M10 13q5-3 10 0" fill="none" stroke="#E6F0EE" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}
const gulls = (at: [number, number][]) => at.map(([x, y]) => `M${x} ${y}q4-5 8 0q4-5 8 0`).join('');
function Palm({ x, y, lean = 1 }: { x: number; y: number; lean?: number }) {
  const tx = x + 10 * lean, ty = y - 46;
  return (
    <g>
      <ellipse cx={x} cy={y + 2} rx="14" ry="4" fill="#E6D6B4" />
      <path d={`M${x} ${y}Q${x + 2 * lean} ${y - 26} ${tx} ${ty}`} fill="none" stroke="#B49A78" strokeWidth="5" strokeLinecap="round" />
      {[-150, -110, -70, -30, 10].map((a, i) => <ellipse key={i} cx={tx} cy={ty} rx="17" ry="6" fill={i % 2 ? LEAF : LEAF_DK} transform={`rotate(${a} ${tx} ${ty}) translate(14 0)`} />)}
      <circle cx={tx - 2} cy={ty + 4} r="3.2" fill="#B49A78" /><circle cx={tx + 3} cy={ty + 5} r="3.2" fill="#A68B69" />
    </g>
  );
}
const BOOKS = ['#B7C9D6', '#E3B9A6', '#C9D8B8', '#E8D7A6', '#D3C2DE', '#E6C8B0', '#AFC4BC'];
/** A bookcase seen from the front: shelves of upright books (widths and colours from a fixed pattern). */
function Shelf({ x, y, w, h, seed = 0 }: { x: number; y: number; w: number; h: number; seed?: number }) {
  const rows = Math.floor((h - 8) / 34), out: ReactNode[] = [];
  let k = seed;
  for (let r = 0; r < rows; r++) {
    const base = y + 8 + (r + 1) * 34 - 4;
    let bx = x + 6;
    while (bx < x + w - 10) {
      k = (k * 7 + 3) % 31;
      const bw = 5 + (k % 4) * 2, bh = 18 + (k % 3) * 4;
      if (bx + bw > x + w - 6) break;
      out.push(<rect key={`${r}-${bx}`} x={bx} y={base - bh} width={bw} height={bh} rx="1" fill={BOOKS[k % BOOKS.length]} />);
      bx += bw + 1.5;
      if (k % 9 === 0) bx += 6;
    }
    out.push(<rect key={`s${r}`} x={x + 2} y={base} width={w - 4} height="4" fill="#B79E7E" />);
  }
  return <g><rect x={x} y={y} width={w} height={h} rx="3" fill="#CDB797" /><rect x={x + 4} y={y + 4} width={w - 8} height={h - 8} rx="2" fill="#E3D3BB" />{out}</g>;
}
function BookStack({ x, y }: { x: number; y: number }) {
  return <g><rect x={x - 16} y={y - 8} width="32" height="8" rx="1.5" fill="#B7C9D6" /><rect x={x - 13} y={y - 15} width="27" height="7" rx="1.5" fill="#E3B9A6" /><rect x={x - 15} y={y - 21} width="28" height="6" rx="1.5" fill="#E8D7A6" /><path d={`M${x - 14} ${y - 4}h28`} stroke="#FFFFFF" strokeWidth="1.2" opacity=".6" /></g>;
}
function Pencil({ x, y, a = 0, len = 70, fill = '#E8D7A6' }: { x: number; y: number; a?: number; len?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <rect x="0" y="-5" width={len} height="10" rx="1.5" fill={fill} />
      <rect x="-9" y="-5" width="10" height="10" rx="2" fill="#E3B9A6" /><rect x="-1" y="-5" width="4" height="10" fill="#C9C1B3" />
      <path d={`M${len} -5L${len + 14} 0L${len} 5Z`} fill="#EAD9C0" /><path d={`M${len + 9} -1.8L${len + 14} 0L${len + 9} 1.8Z`} fill="#5C625D" />
    </g>
  );
}
function Note({ x, y, a = 0, fill = '#F2E2A0' }: { x: number; y: number; a?: number; fill?: string }) {
  return <g transform={`translate(${x} ${y}) rotate(${a})`}><rect x="-17" y="-17" width="34" height="34" rx="2" fill={fill} /><path d="M-11 -6h20M-11 1h22M-11 8h14" stroke="#FFFFFF" strokeWidth="2" opacity=".7" strokeLinecap="round" /></g>;
}
/** Folded-paper hill: two faces, light and shaded. */
function PaperHill({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <g><path d={`M${x} ${y}L${x + w * 0.45} ${y - h}L${x + w * 0.55} ${y}Z`} fill="#F4F1EA" /><path d={`M${x + w * 0.45} ${y - h}L${x + w} ${y}H${x + w * 0.55}Z`} fill="#DED8CC" /></g>;
}
function Crane({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-20 -2L0 4L6 -16Z" fill="#F4F1EA" stroke="#D6CFC2" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M0 4L20 -2L6 -16Z" fill="#E3B9A6" stroke="#D2A592" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M-20 -2L-27 -14L-17 -4Z M20 -2L26 -12L23 -11Z" fill="#E3B9A6" />
      <path d="M-8 2L0 12L8 2" fill="#DED8CC" />
    </g>
  );
}
function PaperBoat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-18 -4h36l-7 9h-22Z" fill="#F4F1EA" stroke="#D6CFC2" strokeWidth="1.2" strokeLinejoin="round" /><path d="M-8 -4L0 -20L8 -4Z" fill="#DED8CC" stroke="#D6CFC2" strokeWidth="1.2" strokeLinejoin="round" /></g>;
}
function Plane({ x, y, a = 0, trail = 50 }: { x: number; y: number; a?: number; trail?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={`M-${trail + 18} 4q${trail / 2}-12 ${trail} 0`} fill="none" stroke="#C9C1B3" strokeWidth="1.6" strokeDasharray="4 5" strokeLinecap="round" />
      <path d="M-16 0L16 -4L-10 10Z" fill="#FFFFFF" stroke="#D6CFC2" strokeWidth="1.2" strokeLinejoin="round" /><path d="M-16 0L16 -4L-6 3Z" fill="#E9E4DA" />
    </g>
  );
}
function Topiary({ x, y, shape }: { x: number; y: number; shape: 'circle' | 'square' | 'triangle' | 'diamond' | 'hex' }) {
  const top = y - 18;
  const body = shape === 'circle' ? <circle cx={x} cy={top - 16} r="16" fill={LEAF} />
    : shape === 'square' ? <rect x={x - 15} y={top - 30} width="30" height="30" rx="4" fill={LEAF} />
    : shape === 'triangle' ? <path d={`M${x} ${top - 38}L${x + 18} ${top}H${x - 18}Z`} fill={LEAF} strokeLinejoin="round" />
    : shape === 'diamond' ? <path d={`M${x} ${top - 36}L${x + 17} ${top - 18}L${x} ${top}L${x - 17} ${top - 18}Z`} fill={LEAF} />
    : <path d={`M${x - 8} ${top - 30}h16l8 14l-8 14h-16l-8 -14Z`} fill={LEAF} />;
  return (
    <g>
      <ellipse cx={x} cy={y + 1} rx="14" ry="4" fill={SHADOW} />
      <rect x={x - 2} y={top - 2} width="4" height="8" fill={TRUNK} />
      <path d={`M${x - 11} ${y - 14}h22l-3 14h-16Z`} fill="#D9A994" /><rect x={x - 12} y={y - 17} width="24" height="5" rx="1.5" fill="#C99683" />
      {body}
      <circle cx={x - 5} cy={top - 22} r="4" fill={LEAF_HI} />
    </g>
  );
}
function Mountain({ x, y, w, h, snow = true }: { x: number; y: number; w: number; h: number; snow?: boolean }) {
  const px = x + w / 2, py = y - h;
  return (
    <g>
      <path d={`M${x} ${y}L${px} ${py}L${x + w} ${y}Z`} fill="#C8D3CF" /><path d={`M${px} ${py}L${x + w} ${y}H${px + w * 0.08}Z`} fill="#B7C4C0" />
      {snow ? <path d={`M${px} ${py}L${px + w * 0.16} ${py + h * 0.3}l-${w * 0.07} -${h * 0.06}l-${w * 0.07} ${h * 0.08}l-${w * 0.06} -${h * 0.07}l-${w * 0.1} ${h * 0.05}Z`} fill="#FFFFFF" /> : null}
    </g>
  );
}
function Lamp({ x, y }: { x: number; y: number }) {
  return <g><ellipse cx={x} cy={y + 1} rx="7" ry="2.5" fill="#CFC6B6" /><path d={`M${x} ${y}V${y - 34}`} stroke="#8F877A" strokeWidth="3" strokeLinecap="round" /><circle cx={x} cy={y - 37} r="6" fill="#F2E2A0" stroke="#8F877A" strokeWidth="2" /></g>;
}
function Fountain({ x, y }: { x: number; y: number }) {
  return <g><ellipse cx={x} cy={y} rx="30" ry="13" fill="#C9BFAE" /><ellipse cx={x} cy={y - 2} rx="25" ry="9.5" fill="#CFE3E0" /><path d={`M${x} ${y - 4}v-14`} stroke="#B2D1CC" strokeWidth="4" strokeLinecap="round" /><path d={`M${x} ${y - 18}q-9 2 -12 10M${x} ${y - 18}q9 2 12 10`} fill="none" stroke="#B2D1CC" strokeWidth="2.5" strokeLinecap="round" /><path d={waves([[x - 16, y - 1], [x + 3, y + 1]], 12)} fill="none" stroke="#E6F0EE" strokeWidth="2" strokeLinecap="round" /></g>;
}
function Lighthouse({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + 2} rx="20" ry="6" fill="#CFC8BA" />
      <path d={`M${x - 12} ${y}L${x - 8} ${y - 62}H${x + 8}L${x + 12} ${y}Z`} fill="#F4EEE3" />
      <path d={`M${x - 11.2} ${y - 12}L${x - 10.4} ${y - 24}H${x + 10.4}L${x + 11.2} ${y - 12}Z M${x - 9.6} ${y - 36}L${x - 8.8} ${y - 48}H${x + 8.8}L${x + 9.6} ${y - 36}Z`} fill="var(--accent)" opacity=".75" />
      <rect x={x - 9} y={y - 74} width="18" height="12" rx="2" fill="#F2E2A0" stroke="#8F877A" strokeWidth="2" />
      <path d={`M${x - 11} ${y - 74}L${x} ${y - 84}L${x + 11} ${y - 74}Z`} fill="#8F877A" />
    </g>
  );
}
function Umbrella({ x, y }: { x: number; y: number }) {
  return <g><path d={`M${x} ${y}V${y - 34}`} stroke="#9C8B73" strokeWidth="2.5" /><path d={`M${x - 22} ${y - 30}Q${x} ${y - 52} ${x + 22} ${y - 30}Z`} fill="var(--accent)" opacity=".8" /><path d={`M${x - 8} ${y - 30}Q${x} ${y - 50} ${x + 8} ${y - 30}Z`} fill="#FFFFFF" opacity=".85" /><rect x={x - 14} y={y - 4} width="24" height="8" rx="2" fill="#B7C9D6" transform={`rotate(-8 ${x} ${y})`} /></g>;
}
function Castle({ x, y }: { x: number; y: number }) {
  return <g fill="#E2CDA0"><rect x={x - 16} y={y - 16} width="32" height="16" /><rect x={x - 20} y={y - 26} width="10" height="26" /><rect x={x + 10} y={y - 26} width="10" height="26" /><rect x={x - 6} y={y - 30} width="12" height="14" /><path d={`M${x - 20} ${y - 26}v-4h3v4h4v-4h3v4M${x + 10} ${y - 26}v-4h3v4h4v-4h3v4`} /><path d={`M${x - 3} ${y}v-7a3 3 0 0 1 6 0v7Z`} fill="#CDB585" /><path d={`M${x} ${y - 30}v-10l7 3l-7 3`} fill="var(--accent)" stroke="#9C8B73" strokeWidth="1" /></g>;
}
function Star({ x, y, r = 7, fill = '#F2E2A0' }: { x: number; y: number; r?: number; fill?: string }) {
  const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return `${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`; }).join(' ');
  return <polygon points={p} fill={fill} />;
}
function Mushroom({ x, y }: { x: number; y: number }) {
  return <g><rect x={x - 2.5} y={y - 9} width="5" height="9" rx="2" fill="#F4EEE3" /><path d={`M${x - 9} ${y - 8}q9 -14 18 0Z`} fill="#E3A08A" /><circle cx={x - 3} cy={y - 12} r="1.6" fill="#FFFFFF" /><circle cx={x + 3} cy={y - 11} r="1.3" fill="#FFFFFF" /></g>;
}
function Log({ x, y }: { x: number; y: number }) {
  return <g><rect x={x - 22} y={y - 9} width="44" height="12" rx="6" fill="#B79E7E" /><ellipse cx={x + 21} cy={y - 3} rx="5" ry="6" fill="#D8C8AE" /><ellipse cx={x + 21} cy={y - 3} rx="2" ry="2.5" fill="#B79E7E" /></g>;
}

// ---------------------------------------------------------------- roads

type RoadLook = 'dirt' | 'plank' | 'stone' | 'sand' | 'carpet' | 'paper' | 'snow' | 'tile' | 'boardwalk';
function Road({ d, look, trail }: { d: string; look: RoadLook; trail: string }) {
  const lines: [string, number, string?, ('butt' | 'round')?][] = {
    dirt: [['#D8C8AE', 40], ['#F7F0E3', 32], ['#E2D3BA', 3, '3 12']],
    plank: [['#9C8B73', 42], ['#E2D3BA', 34], ['#CDBB9E', 34, '2.5 9', 'butt']],
    boardwalk: [['#A8987F', 42], ['#E9DCC4', 34], ['#D3C2A5', 34, '2 11', 'butt'], ['#C4B293', 2, '1 0']],
    stone: [['#C4BBAC', 40], ['#ECE6DA', 32], ['#DCD3C4', 7, '0.1 13']],
    sand: [['#E2CFA6', 40], ['#FAF1DE', 32], ['#EADBB9', 4, '2 11']],
    carpet: [['#BF8F7E', 40], ['#E3C3B4', 33], ['#F1DDD3', 25], ['#E3C3B4', 21]],
    paper: [['#D6CFC2', 40], ['#FFFFFF', 34], ['#C9C1B3', 1.6, '7 6']],
    snow: [['#D3D9D7', 40], ['#FBFCFB', 32], ['#E4E9E7', 3, '2 12']],
    tile: [['#CDBFA8', 40], ['#F3ECDF', 32], ['#DDD0BA', 32, '1.5 14', 'butt']],
  }[look] as [string, number, string?, ('butt' | 'round')?][];
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {lines.map(([c, w, dash, cap], i) => <path key={i} d={d} stroke={c} strokeWidth={w} strokeDasharray={dash} strokeLinecap={cap} />)}
      <path d={trail} stroke="var(--sage)" strokeWidth="5" strokeDasharray="1 13" />
    </g>
  );
}

// ---------------------------------------------------------------- scenes

interface Scene { road: RoadShape; look: RoadLook; bg: string; under: (id: string) => ReactNode; over?: ReactNode }

const PARK_UNDER = (<><g fill="#DDEBD5">
      <ellipse cx="40" cy="300" rx="84" ry="56" />
      <ellipse cx="356" cy="420" rx="84" ry="62" />
      <ellipse cx="350" cy="168" rx="70" ry="44" />
      <ellipse cx="70" cy="520" rx="74" ry="44" />
      <ellipse cx="260" cy="660" rx="96" ry="40" />
      </g>
      <ellipse cx="72" cy="628" rx="50" ry="25" fill="#CFE3E0" stroke="#B2D1CC" strokeWidth="3" />
      <path d="M50 624q8-5 16 0M76 634q8-5 16 0" fill="none" stroke="#E6F0EE" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M118 616v-12M123 618v-17M128 617v-10" fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinecap="round" /></>);
const PARK_OVER = (<><ellipse cx="40" cy="248" rx="14.4" ry="4" fill="#D2E2CA" /><rect x="37.5" y="228.8" width="5" height="19.2" rx="2" fill="#9C8B73" /><circle cx="40" cy="222" r="17" fill="#A9CBA0" /><circle cx="34.4" cy="216.4" r="7.7" fill="#BCD8B3" /><ellipse cx="352" cy="322" rx="14.4" ry="4" fill="#D2E2CA" /><rect x="349.5" y="302.8" width="5" height="19.2" rx="2" fill="#9C8B73" /><circle cx="352" cy="296" r="17" fill="#A9CBA0" /><circle cx="346.4" cy="290.4" r="7.7" fill="#BCD8B3" /><ellipse cx="30" cy="428" rx="12.8" ry="4" fill="#D2E2CA" /><rect x="27.5" y="410" width="5" height="18" rx="2" fill="#9C8B73" /><circle cx="30" cy="404" r="15" fill="#A9CBA0" /><circle cx="25.1" cy="399.1" r="6.8" fill="#BCD8B3" /><ellipse cx="358" cy="499" rx="13.6" ry="4" fill="#D2E2CA" /><rect x="355.5" y="480.4" width="5" height="18.6" rx="2" fill="#9C8B73" /><circle cx="358" cy="474" r="16" fill="#A9CBA0" /><circle cx="352.7" cy="468.7" r="7.2" fill="#BCD8B3" /><ellipse cx="346" cy="667" rx="15.3" ry="4" fill="#D2E2CA" /><rect x="343.5" y="647.2" width="5" height="19.8" rx="2" fill="#9C8B73" /><circle cx="346" cy="640" r="18" fill="#A9CBA0" /><circle cx="340.1" cy="634.1" r="8.1" fill="#BCD8B3" /><ellipse cx="236" cy="154" rx="11" ry="4" fill="#D2E2CA" /><rect x="233.5" y="137.2" width="5" height="16.8" rx="2" fill="#9C8B73" /><circle cx="236" cy="132" r="13" fill="#A9CBA0" /><circle cx="231.7" cy="127.7" r="5.9" fill="#BCD8B3" /><ellipse cx="20" cy="582" rx="11" ry="4" fill="#D2E2CA" /><rect x="17.5" y="565.2" width="5" height="16.8" rx="2" fill="#9C8B73" /><circle cx="20" cy="560" r="13" fill="#A9CBA0" /><circle cx="15.7" cy="555.7" r="5.9" fill="#BCD8B3" /><circle cx="308.3" cy="332.2" r="8.8" fill="#A9CBA0" /><circle cx="321.5" cy="330" r="11" fill="#A9CBA0" /><circle cx="318.2" cy="326.7" r="5" fill="#BCD8B3" /><circle cx="63" cy="332" r="8" fill="#A9CBA0" /><circle cx="75" cy="330" r="10" fill="#A9CBA0" /><circle cx="72" cy="327" r="4.5" fill="#BCD8B3" /><circle cx="293" cy="612" r="8" fill="#A9CBA0" /><circle cx="305" cy="610" r="10" fill="#A9CBA0" /><circle cx="302" cy="607" r="4.5" fill="#BCD8B3" /><circle cx="205.7" cy="471.8" r="7.2" fill="#A9CBA0" /><circle cx="216.5" cy="470" r="9" fill="#A9CBA0" /><circle cx="213.8" cy="467.3" r="4" fill="#BCD8B3" /><circle cx="64" cy="160" r="3.5" fill="var(--accent)" /><circle cx="72" cy="166" r="3" fill="#FFFFFF" /><circle cx="326" cy="232" r="3.5" fill="#FFFFFF" /><circle cx="334" cy="238" r="3" fill="var(--accent)" /><circle cx="40" cy="470" r="3.5" fill="#FFFFFF" /><circle cx="48" cy="476" r="3" fill="var(--accent)" /><circle cx="330" cy="548" r="3.5" fill="var(--accent)" /><circle cx="338" cy="554" r="3" fill="#FFFFFF" /><circle cx="238" cy="662" r="3.5" fill="#FFFFFF" /><circle cx="246" cy="668" r="3" fill="var(--accent)" /><circle cx="196" cy="404" r="3.5" fill="var(--accent)" /><circle cx="204" cy="410" r="3" fill="#FFFFFF" /><path d="M24 290l3-7 3 7M80 252l3-7 3 7M300 196l3-7 3 7M366 380l3-7 3 7M204 560l3-7 3 7M110 556l3-7 3 7M300 520l3-7 3 7M60 690l3-7 3 7M262 300l3-7 3 7M90 112l3-7 3 7" fill="none" stroke="#C6DABE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>);
const RIVER_UNDER = (<><path d="M74 0C58 110 98 230 70 350S92 590 66 696V1600H324V696C346 580 300 460 326 340S302 110 322 0Z" fill="#CFE3E0" stroke="#B2D1CC" strokeWidth="3" />
      <path d="M96 196q9-5 18 0M290 260q9-5 18 0M88 452q9-5 18 0M286 560q9-5 18 0M300 410q9-5 18 0M100 330q9-5 18 0" fill="none" stroke="#E6F0EE" strokeWidth="3" strokeLinecap="round" />
      <rect x="0" y="214" width="38" height="96" rx="3" fill="#C9D3C8" /><path d="M10 223h6v8h-6ZM22 223h6v8h-6ZM10 239h6v8h-6ZM22 239h6v8h-6ZM10 255h6v8h-6ZM22 255h6v8h-6ZM10 271h6v8h-6ZM22 271h6v8h-6ZM10 287h6v8h-6ZM22 287h6v8h-6Z" fill="#E4E9E1" /><rect x="8" y="322" width="48" height="78" rx="3" fill="#C9D3C8" /><path d="M17 331h6v8h-6ZM29 331h6v8h-6ZM41 331h6v8h-6ZM17 347h6v8h-6ZM29 347h6v8h-6ZM41 347h6v8h-6ZM17 363h6v8h-6ZM29 363h6v8h-6ZM41 363h6v8h-6ZM17 379h6v8h-6ZM29 379h6v8h-6ZM41 379h6v8h-6Z" fill="#E4E9E1" /><rect x="0" y="412" width="54" height="120" rx="3" fill="#C9D3C8" /><path d="M12 421h6v8h-6ZM24 421h6v8h-6ZM36 421h6v8h-6ZM12 437h6v8h-6ZM24 437h6v8h-6ZM36 437h6v8h-6ZM12 453h6v8h-6ZM24 453h6v8h-6ZM36 453h6v8h-6ZM12 469h6v8h-6ZM24 469h6v8h-6ZM36 469h6v8h-6ZM12 485h6v8h-6ZM24 485h6v8h-6ZM36 485h6v8h-6ZM12 501h6v8h-6ZM24 501h6v8h-6ZM36 501h6v8h-6ZM12 517h6v8h-6ZM24 517h6v8h-6ZM36 517h6v8h-6Z" fill="#E4E9E1" /><rect x="14" y="544" width="40" height="60" rx="3" fill="#C9D3C8" /><path d="M25 553h6v8h-6ZM37 553h6v8h-6ZM25 569h6v8h-6ZM37 569h6v8h-6ZM25 585h6v8h-6ZM37 585h6v8h-6Z" fill="#E4E9E1" /><rect x="336" y="200" width="54" height="104" rx="3" fill="#C9D3C8" /><path d="M348 209h6v8h-6ZM360 209h6v8h-6ZM372 209h6v8h-6ZM348 225h6v8h-6ZM360 225h6v8h-6ZM372 225h6v8h-6ZM348 241h6v8h-6ZM360 241h6v8h-6ZM372 241h6v8h-6ZM348 257h6v8h-6ZM360 257h6v8h-6ZM372 257h6v8h-6ZM348 273h6v8h-6ZM360 273h6v8h-6ZM372 273h6v8h-6ZM348 289h6v8h-6ZM360 289h6v8h-6ZM372 289h6v8h-6Z" fill="#E4E9E1" /><rect x="330" y="316" width="44" height="86" rx="3" fill="#C9D3C8" /><path d="M337 325h6v8h-6ZM349 325h6v8h-6ZM361 325h6v8h-6ZM337 341h6v8h-6ZM349 341h6v8h-6ZM361 341h6v8h-6ZM337 357h6v8h-6ZM349 357h6v8h-6ZM361 357h6v8h-6ZM337 373h6v8h-6ZM349 373h6v8h-6ZM361 373h6v8h-6ZM337 389h6v8h-6ZM349 389h6v8h-6ZM361 389h6v8h-6Z" fill="#E4E9E1" /><rect x="346" y="410" width="44" height="132" rx="3" fill="#C9D3C8" /><path d="M353 419h6v8h-6ZM365 419h6v8h-6ZM377 419h6v8h-6ZM353 435h6v8h-6ZM365 435h6v8h-6ZM377 435h6v8h-6ZM353 451h6v8h-6ZM365 451h6v8h-6ZM377 451h6v8h-6ZM353 467h6v8h-6ZM365 467h6v8h-6ZM377 467h6v8h-6ZM353 483h6v8h-6ZM365 483h6v8h-6ZM377 483h6v8h-6ZM353 499h6v8h-6ZM365 499h6v8h-6ZM377 499h6v8h-6ZM353 515h6v8h-6ZM365 515h6v8h-6ZM377 515h6v8h-6Z" fill="#E4E9E1" /><rect x="332" y="552" width="58" height="60" rx="3" fill="#C9D3C8" /><path d="M340 561h6v8h-6ZM352 561h6v8h-6ZM364 561h6v8h-6ZM376 561h6v8h-6ZM340 577h6v8h-6ZM352 577h6v8h-6ZM364 577h6v8h-6ZM376 577h6v8h-6ZM340 593h6v8h-6ZM352 593h6v8h-6ZM364 593h6v8h-6ZM376 593h6v8h-6Z" fill="#E4E9E1" /><ellipse cx="34" cy="174" rx="12.8" ry="4" fill="#D2E2CA" /><rect x="31.5" y="156" width="5" height="18" rx="2" fill="#9C8B73" /><circle cx="34" cy="150" r="15" fill="#A9CBA0" /><circle cx="29.1" cy="145.1" r="6.8" fill="#BCD8B3" /><ellipse cx="40" cy="662" rx="11" ry="4" fill="#D2E2CA" /><rect x="37.5" y="645.2" width="5" height="16.8" rx="2" fill="#9C8B73" /><circle cx="40" cy="640" r="13" fill="#A9CBA0" /><circle cx="35.7" cy="635.7" r="5.9" fill="#BCD8B3" /><ellipse cx="360" cy="652" rx="11" ry="4" fill="#D2E2CA" /><rect x="357.5" y="635.2" width="5" height="16.8" rx="2" fill="#9C8B73" /><circle cx="360" cy="630" r="13" fill="#A9CBA0" /><circle cx="355.7" cy="625.7" r="5.9" fill="#BCD8B3" /></>);

export const SCENES: Record<SceneId, Scene> = {
  // World 1 of the mockup: a park with a pond
  park: { road: 'park', look: 'dirt', bg: 'var(--frame)', under: () => PARK_UNDER, over: PARK_OVER },
  // World 2 of the mockup: a river between city blocks, the road a bridge
  river: { road: 'bridge', look: 'plank', bg: '#E1E5DC', under: () => RIVER_UNDER },
  // open water on both sides of a wooden pier: boats, a lighthouse, gulls
  harbor: {
    road: 'bridge', look: 'boardwalk', bg: '#CFE3E0',
    under: () => (<>
      <path d="M0 0H62C50 120 70 260 52 400S66 610 50 696V1600H0Z" fill="#EADFC8" /><path d="M0 0H62C50 120 70 260 52 400S66 610 50 696" fill="none" stroke="#DCCCAB" strokeWidth="3" />
      <path d={waves([[96, 196], [300, 250], [92, 330], [290, 420], [300, 560], [100, 470], [86, 610], [296, 640], [318, 170]])} fill="none" stroke="#E6F0EE" strokeWidth="3" strokeLinecap="round" />
      <Boat x={330} y={300} s={1.1} /><Boat x={92} y={250} s={0.9} flip /><Boat x={326} y={500} s={0.95} flip sail="#F2E2A0" /><Boat x={95} y={560} s={0.8} />
      <circle cx="300" cy="610" r="6" fill="var(--accent)" opacity=".8" /><path d="M296 606h8" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="104" cy="408" r="5" fill="#FFFFFF" /><path d="M100 404h8" stroke="var(--accent)" strokeWidth="2" />
      <path d={gulls([[300, 120], [322, 140], [80, 150], [340, 420]])} fill="none" stroke="#8FA9A4" strokeWidth="2" strokeLinecap="round" />
    </>),
    over: (<><Lighthouse x={28} y={250} /><Rock x={26} y={470} w={26} /><Rock x={36} y={640} w={20} /><Bush x={24} y={360} s={0.9} /><Bush x={30} y={560} s={0.8} /></>),
  },
  // sand, a sea along the right side, palms, an umbrella and a sandcastle
  beach: {
    road: 'park', look: 'sand', bg: '#F2E8D2',
    under: () => (<>
      <path d="M318 0C300 120 336 230 316 340S330 560 312 696V1600H390V0Z" fill="#CFE3E0" />
      <path d="M318 0C300 120 336 230 316 340S330 560 312 696" fill="none" stroke="#FFFFFF" strokeWidth="5" opacity=".8" />
      <path d={waves([[340, 200], [352, 300], [340, 440], [350, 520], [342, 640]])} fill="none" stroke="#E6F0EE" strokeWidth="3" strokeLinecap="round" />
      <path d={tufts([[24, 290], [80, 560], [210, 560], [60, 690], [236, 140]])} fill="none" stroke="#DCC79C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>),
    over: (<>
      <Palm x={40} y={270} /><Palm x={28} y={470} lean={-1} /><Boat x={356} y={430} s={0.8} />
      <Umbrella x={60} y={600} /><Castle x={226} y={684} /><Boat x={362} y={190} s={0.75} flip />
      <Star x={74} y={370} r={7} fill="#E3B9A6" /><Star x={208} y={478} r={6} fill="#E8D7A6" /><Star x={300} y={612} r={6} fill="#E3B9A6" />
      <Dots at={[[64, 160], [196, 404], [22, 650]]} a="#E3B9A6" />
      <path d={gulls([[300, 140], [330, 160]])} fill="none" stroke="#8FA9A4" strokeWidth="2" strokeLinecap="round" />
    </>),
  },
  // tall pines, mushrooms and a fallen log
  forest: {
    road: 'park', look: 'dirt', bg: '#D9E6D0',
    under: () => (<><g fill="#CFDFC5"><ellipse cx="44" cy="330" rx="80" ry="70" /><ellipse cx="350" cy="450" rx="80" ry="80" /><ellipse cx="60" cy="600" rx="74" ry="56" /></g><path d={tufts([[80, 252], [300, 196], [204, 560], [110, 556], [262, 300], [90, 112]])} fill="none" stroke="#BCD2B2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>),
    over: (<>
      <Pine x={34} y={250} h={58} /><Pine x={68} y={276} h={40} /><Pine x={352} y={316} h={60} /><Pine x={330} y={196} h={42} /><Pine x={28} y={430} h={52} />
      <Pine x={362} y={500} h={56} /><Pine x={40} y={590} h={48} /><Pine x={350} y={670} h={54} /><Pine x={238} y={150} h={36} /><Pine x={70} y={680} h={36} />
      <Mushroom x={74} y={346} /><Mushroom x={84} y={350} /><Mushroom x={318} y={612} /><Log x={344} y={404} /><Log x={210} y={480} /><Rock x={196} y={414} w={18} />
    </>),
  },
  // houses with coloured roofs, lamps and trees along a cobbled street
  town: {
    road: 'bridge', look: 'stone', bg: '#E7E2D6',
    under: () => (<><g fill="#DCE7D5"><rect x="0" y="0" width="78" height="1600" /><rect x="312" y="0" width="78" height="1600" /></g><path d={tufts([[30, 330], [360, 420], [40, 520], [350, 270]])} fill="none" stroke="#C6DABE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>),
    over: (<>
      <House x={14} y={210} roof="#D9A994" /><House x={330} y={170} roof="#B7C9D6" /><House x={18} y={380} w={48} roof="#C9D8B8" /><House x={326} y={300} w={50} roof="#E8D7A6" />
      <House x={330} y={452} roof="#D3C2DE" /><House x={14} y={556} roof="#B7C9D6" /><House x={326} y={600} w={48} roof="#D9A994" />
      <Lamp x={92} y={300} /><Lamp x={300} y={410} /><Lamp x={92} y={480} /><Lamp x={300} y={560} />
      <Tree x={40} y={150} r={14} /><Tree x={44} y={300} r={13} /><Tree x={356} y={400} r={14} /><Tree x={44} y={650} r={13} />
      <Bush x={356} y={548} s={0.8} /><Bush x={44} y={500} s={0.8} />
    </>),
  },
  // a reading room: bookcases down both sides, a rug, lamps, stacks of books, a red carpet for the road
  library: {
    road: 'park', look: 'carpet', bg: '#EFE5D3',
    under: () => (<>
      <path d={Array.from({ length: 40 }, (_, i) => `M0 ${i * 40 + 20}H390`).join('')} stroke="#E6DAC4" strokeWidth="2" />
      <ellipse cx="200" cy="400" rx="70" ry="26" fill="#E3D3BB" opacity=".7" />
    </>),
    over: (<>
      <Shelf x={0} y={170} w={64} h={150} seed={1} /><Shelf x={0} y={360} w={60} h={150} seed={5} /><Shelf x={0} y={560} w={66} h={136} seed={9} />
      <Shelf x={326} y={260} w={64} h={150} seed={3} /><Shelf x={330} y={450} w={60} h={150} seed={7} />
      <BookStack x={236} y={150} /><BookStack x={74} y={540} /><BookStack x={300} y={640} /><BookStack x={354} y={200} />
      <Lamp x={208} y={488} /><Lamp x={318} y={440} />
      <g><path d="M300 352h28l-3 14h-22Z" fill="#D9A994" /><Bush x={314} y={340} s={0.8} /></g>
    </>),
  },
  // lined notebook paper: pencils, sticky notes and a paper clip
  notebook: {
    road: 'park', look: 'paper', bg: '#F7F3EA',
    under: () => (<>
      <path d={Array.from({ length: 56 }, (_, i) => `M0 ${i * 28 + 14}H390`).join('')} stroke="#DCE6EE" strokeWidth="1.6" />
      <path d="M56 0V1600" stroke="#EBC6BD" strokeWidth="2" />
      <g fill="#E9E2D4">{[160, 320, 480, 640].map((y) => <circle key={y} cx="24" cy={y} r="7" />)}</g>
    </>),
    over: (<>
      <Pencil x={300} y={300} a={70} len={62} /><Pencil x={22} y={420} a={-72} len={58} fill="#B7C9D6" /><Pencil x={250} y={676} a={-12} len={56} fill="#C9D8B8" />
      <Note x={350} y={190} a={8} /><Note x={70} y={250} a={-6} fill="#E3B9A6" /><Note x={354} y={520} a={-5} fill="#C9D8B8" /><Note x={76} y={600} a={7} />
      <path d="M340 380v-26a7 7 0 0 1 14 0v32a11 11 0 0 1 -22 0v-28" fill="none" stroke="#9FA6A2" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="196" y="460" width="26" height="14" rx="3" fill="#E3B9A6" transform="rotate(-14 209 467)" /><rect x="196" y="460" width="9" height="14" rx="2" fill="#B7C9D6" transform="rotate(-14 209 467)" />
      <path d="M222 132l9 9m0-9l-9 9M188 404q8-10 16 0t16 0" fill="none" stroke="#B9C7D2" strokeWidth="2.5" strokeLinecap="round" />
    </>),
  },
  // a tiled square: a checkerboard floor, a fountain, square planters
  plaza: {
    road: 'bridge', look: 'stone', bg: '#ECE5D8',
    under: (id) => (<>
      <defs><pattern id={id} width="44" height="44" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#E4DCCB" /><rect x="22" y="22" width="22" height="22" fill="#E4DCCB" /></pattern></defs>
      <rect width="390" height="1600" fill={`url(#${id})`} />
    </>),
    over: (<>
      <Fountain x={44} y={330} /><Fountain x={346} y={560} />
      <g><rect x="18" y="200" width="44" height="30" rx="3" fill="#C9BFAE" /><Bush x={40} y={198} s={0.9} /></g>
      <g><rect x="328" y="230" width="44" height="30" rx="3" fill="#C9BFAE" /><Bush x={350} y={228} s={0.9} /></g>
      <g><rect x="20" y="470" width="44" height="30" rx="3" fill="#C9BFAE" /><Bush x={42} y={468} s={0.9} /></g>
      <g><rect x="326" y="400" width="44" height="30" rx="3" fill="#C9BFAE" /><Bush x={348} y={398} s={0.9} /></g>
      <Tree x={40} y={640} r={14} /><Tree x={350} y={150} r={14} /><Lamp x={96} y={420} /><Lamp x={298} y={300} /><Lamp x={96} y={590} />
      <g fill="#FFFFFF" opacity=".7"><Star x={40} y={410} r={6} fill="#E8D7A6" /><Star x={350} y={660} r={6} fill="#E3B9A6" /></g>
    </>),
  },
  // folded paper: paper hills, cranes, paper boats on a pond, paper planes, and a strip of paper with a fold line for road
  paper: {
    road: 'park', look: 'paper', bg: '#ECEEE7',
    under: () => (<>
      <ellipse cx="62" cy="628" rx="54" ry="26" fill="#DDE9E7" stroke="#C9DAD7" strokeWidth="3" />
      <path d={waves([[38, 624], [70, 636]], 16)} fill="none" stroke="#F1F6F5" strokeWidth="2.5" strokeLinecap="round" />
    </>),
    over: (<>
      <PaperHill x={0} y={300} w={86} h={70} /><PaperHill x={304} y={420} w={86} h={84} /><PaperHill x={312} y={250} w={70} h={52} /><PaperHill x={0} y={500} w={74} h={58} /><PaperHill x={300} y={690} w={90} h={66} />
      <Crane x={52} y={200} /><Crane x={340} y={320} s={0.9} flip /><Crane x={210} y={474} s={0.8} /><Crane x={44} y={400} s={0.85} flip />
      <PaperBoat x={50} y={626} s={0.9} /><PaperBoat x={84} y={636} s={0.7} />
      <Plane x={330} y={160} a={-12} /><Plane x={240} y={140} a={10} trail={30} /><Plane x={330} y={560} a={-20} trail={40} />
    </>),
  },
  // a garden of hedges clipped into shapes
  garden: {
    road: 'park', look: 'stone', bg: '#DCE9D5',
    under: () => (<>
      <g fill="#D0E2C8"><rect x="6" y="180" width="70" height="500" rx="20" /><rect x="314" y="160" width="70" height="520" rx="20" /></g>
      <Dots at={[[30, 196], [340, 176], [30, 664], [350, 668], [196, 404]]} />
    </>),
    over: (<>
      <Topiary x={40} y={270} shape="circle" /><Topiary x={350} y={250} shape="triangle" /><Topiary x={40} y={400} shape="square" /><Topiary x={348} y={372} shape="diamond" />
      <Topiary x={40} y={530} shape="triangle" /><Topiary x={350} y={500} shape="hex" /><Topiary x={44} y={650} shape="diamond" /><Topiary x={350} y={630} shape="circle" />
      <Bush x={211} y={470} s={0.9} /><Bush x={300} y={612} s={0.8} />
    </>),
  },
  // snowy peaks, pines with snow, rocks and a snow trail
  mountains: {
    road: 'park', look: 'snow', bg: '#E3EAE7',
    under: () => (<>
      <Mountain x={-40} y={330} w={140} h={150} /><Mountain x={300} y={300} w={140} h={130} /><Mountain x={290} y={560} w={130} h={120} /><Mountain x={-30} y={590} w={120} h={110} />
      <g fill="#F4F7F6"><ellipse cx="44" cy="400" rx="60" ry="22" /><ellipse cx="350" cy="420" rx="56" ry="20" /><ellipse cx="60" cy="690" rx="70" ry="22" /></g>
    </>),
    over: (<>
      <Pine x={70} y={370} h={40} snow /><Pine x={34} y={460} h={48} snow /><Pine x={360} y={470} h={46} snow /><Pine x={330} y={360} h={34} snow />
      <Pine x={70} y={630} h={38} snow /><Pine x={346} y={660} h={50} snow /><Pine x={238} y={150} h={34} snow />
      <Rock x={326} y={400} w={22} fill="#C8D3CF" hi="#DDE4E2" /><Rock x={210} y={478} w={20} fill="#C8D3CF" hi="#DDE4E2" /><Rock x={64} y={520} w={24} fill="#C8D3CF" hi="#DDE4E2" />
      <path d={gulls([[300, 130], [80, 120]])} fill="none" stroke="#9FB0AB" strokeWidth="2" strokeLinecap="round" />
    </>),
  },
};

/** The map of one world: its scene's ground, road (with the dotted trail of finished stops) and scenery; a light wash
    over a world that is still closed. */
export function WorldMap({ scene, trail, fog }: { scene: SceneId; trail: string; fog: boolean }) {
  const sc = SCENES[scene] ?? SCENES.park;
  const id = 'ln' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg className="ln-bg" width="390" height="696" viewBox="0 0 390 696" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <rect width="390" height="1600" fill={sc.bg} />
      {sc.under(id)}
      <Road d={(sc.road === 'park' ? PARK_ROAD : BRIDGE_ROAD).join(' ')} look={sc.look} trail={trail} />
      {sc.over ?? null}
      {fog ? <rect width="390" height="1600" fill="var(--bg)" opacity=".38" /> : null}
    </svg>
  );
}

// Drifting clouds over a closed world (positions are the mockup's: they sit beside the road, never on a stop).
export function FogClouds() {
  return (
    <svg className="ln-fog-svg" width="390" height="696" viewBox="0 0 390 696" aria-hidden="true">
      <g fill="#FFFFFF" opacity=".82">
        <ellipse cx="22" cy="268" rx="46" ry="16" /><ellipse cx="56" cy="258" rx="30" ry="14" />
        <ellipse cx="372" cy="372" rx="48" ry="16" /><ellipse cx="338" cy="364" rx="28" ry="13" />
        <ellipse cx="30" cy="500" rx="50" ry="17" /><ellipse cx="68" cy="510" rx="28" ry="12" />
        <ellipse cx="364" cy="214" rx="40" ry="14" />
        <ellipse cx="360" cy="566" rx="44" ry="15" />
      </g>
      <g fill="#FFFFFF" opacity=".42">
        <ellipse cx="200" cy="244" rx="40" ry="10" />
        <ellipse cx="196" cy="372" rx="44" ry="11" />
        <ellipse cx="204" cy="498" rx="40" ry="10" />
      </g>
    </svg>
  );
}
