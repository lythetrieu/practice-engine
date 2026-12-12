// The badges beyond the 14 drawn for the mockup (artdata.ts): count tiers (streaks, practice days, levels, stars,
// XP, questions, full tests, runs, perfect lessons, fixes) and two badges for each section of the pack (Starter,
// Master). They reuse the mockup's four frames and add icons drawn here in the same 120 x 120 box. A tiered badge
// shows its icon smaller with its number on a pill (Art.tsx draws the pill). The rules are in store.ts (badgeProgress).
import { pack, config } from '../pack';
import type { BadgeArt, Part, Palette } from './artdata';

const P = (d: string, fill: string, stroke = 'none', sw = 0, op = 1): Part => [d, fill, stroke, sw, op];

/** A star polygon: points around (cx, cy), outer radius R, inner radius r. */
function star(cx: number, cy: number, R: number, r: number, n = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

/** A rounded rectangle path. */
function rr(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}`
    + `L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

// ---- icons (centered near 60, 54) ----
const ICON: Record<string, Part[]> = {
  stairs: [
    P('M32 84L32 72L44 72L44 60L56 60L56 48L68 48L68 36L86 36L86 84Z', 'icon'),
    P('M78 36L78 18', 'none', 'icon', 3.5),
    P('M78 18L91 22.5L78 27Z', 'ribbon'),
    P('M32 72L44 72M44 60L56 60M56 48L68 48', 'none', 'main', 2.5, 0.35),
  ],
  pencil: [
    P('M66 36L84 54L50 88L32 70Z', 'icon'),
    P('M32 70L50 88L26 94Z', 'light'),
    P('M26 94L33.5 92.2L27.8 86.5Z', 'edge'),
    P('M66 36L72 30Q75 27 78 30L90 42Q93 45 90 48L84 54Z', 'ribbon'),
    P('M63.5 38.5L81.5 56.5', 'none', 'main', 3),
  ],
  starbig: [P(star(60, 54, 30, 13), 'icon', 'icon', 4)],
  stars3: [
    P(star(60, 40, 17, 7.5), 'icon', 'icon', 3),
    P(star(38, 68, 14, 6), 'icon', 'icon', 3),
    P(star(82, 68, 14, 6), 'icon', 'icon', 3),
  ],
  flag: [
    P('M42 24L42 88', 'none', 'icon', 6),
    P('M42 27Q56 20 68 27Q78 33 88 27L88 57Q78 63 68 57Q56 50 42 57Z', 'icon'),
    P('M55 41L62 48L75 35', 'none', 'main', 5),
  ],
  // section icons
  book: [
    P('M57.8 40.6C50.3 34.1 39.5 34.1 30.8 38.4L30.8 72.5C39.5 68.2 50.3 68.2 57.8 74.7ZM62.2 40.6C69.7 34.1 80.5 34.1 89.2 38.4L89.2 72.5C80.5 68.2 69.7 68.2 62.2 74.7Z', 'icon'),
    P('M37.3 47C42.7 44.3 48.1 44.3 52.4 47M67.6 47C71.9 44.3 77.3 44.3 82.7 47M37.3 55.6C42.7 52.9 48.1 52.9 52.4 55.6M67.6 55.6C71.9 52.9 77.3 52.9 82.7 55.6M37.3 64.2C42.7 61.5 48.1 61.5 52.4 64.2M67.6 64.2C71.9 61.5 77.3 61.5 82.7 64.2', 'none', 'main', 2.8),
  ],
  pen: [
    P('M60 88L45 60Q43 56 46 53L53 46L53 30Q53 26 57 26L63 26Q67 26 67 30L67 46L74 53Q77 56 75 60Z', 'icon'),
    P('M60 87L60 62', 'none', 'main', 3),
    P('M56 58A4 4 0 1 0 64 58A4 4 0 1 0 56 58Z', 'main'),
    P('M53 39L67 39', 'none', 'main', 2.6),
  ],
  calc: [
    P(rr(40, 22, 40, 66, 7), 'icon'),
    P(rr(46, 28, 28, 14, 3), 'main'),
    P('M60 35L70 35', 'none', 'icon', 2.4),
    ...[49, 60, 71].flatMap((y) => [48, 57, 66].map((x) => P(rr(x, y, 7, 7, 2), 'main'))),
  ],
  grid: [
    ...[0, 1, 2].flatMap((r) => [0, 1, 2].filter((c) => r * 3 + c < 8).map((c) => P(rr(33 + c * 19, 27 + r * 19, 16, 16, 3), 'icon'))),
    // a shape in each cell: rows change the shape, columns the size
    ...[0, 1, 2].flatMap((r) => [0, 1, 2].filter((c) => r * 3 + c < 8).map((c) => {
      const cx = 41 + c * 19, cy = 35 + r * 19, s = 2.5 + c * 1.2;
      const d = r === 0 ? `M${cx - s} ${cy}A${s} ${s} 0 1 0 ${cx + s} ${cy}A${s} ${s} 0 1 0 ${cx - s} ${cy}Z`
        : r === 1 ? `M${cx - s} ${cy - s}L${cx + s} ${cy - s}L${cx + s} ${cy + s}L${cx - s} ${cy + s}Z`
        : `M${cx} ${cy - s - 0.6}L${cx + s + 0.6} ${cy + s}L${cx - s - 0.6} ${cy + s}Z`;
      return P(d, 'main');
    })),
    P(rr(72.5, 65.5, 15, 15, 3), 'none', 'icon', 2.6),
    P('M77 70.5Q77 68 80 68Q83 68 83 70.6Q83 72.4 80 73.4L80 75', 'none', 'icon', 2.2),
    P('M79 77.6A1.1 1.1 0 1 0 81.2 77.6A1.1 1.1 0 1 0 79 77.6Z', 'icon', 'icon', 1),
  ],
  fold: [
    P('M34 28L62 28L86 52L86 84L34 84Z', 'icon'),
    P('M62 28L86 52L62 52Z', 'light', 'edge', 2.2),
    P('M44 70A5 5 0 1 0 54 70A5 5 0 1 0 44 70ZM64 70A5 5 0 1 0 74 70A5 5 0 1 0 64 70Z', 'main'),
  ],
  shapes: [
    P('M32 42A12 12 0 1 0 56 42A12 12 0 1 0 32 42Z', 'icon'),
    P(rr(64, 30, 24, 24, 4), 'icon'),
    P('M60 58L76 86L44 86Z', 'icon', 'icon', 3),
    P('M40 42A4 4 0 1 0 48 42A4 4 0 1 0 40 42ZM72 38L80 38L80 46L72 46ZM60 72L64 79L56 79Z', 'main'),
  ],
  globe: [
    P('M34.6 54A25.4 25.4 0 1 0 85.4 54A25.4 25.4 0 1 0 34.6 54Z', 'icon'),
    P('M70.3 54A10.3 22.6 0 1 0 49.7 54A10.3 22.6 0 1 0 70.3 54ZM36.3 54L83.7 54M39.3 42.1L80.7 42.1M39.3 65.9L80.7 65.9', 'none', 'main', 3.5),
  ],
};
export const SECTION_ICONS = ['book', 'pen', 'calc', 'grid', 'fold', 'shapes', 'globe'] as const;

// ---- frames ----
const SECTION_FRAME: Part[] = [
  P(rr(14, 16, 92, 96, 24), 'edge'),
  P(rr(14, 8, 92, 96, 24), 'main'),
  P(rr(21.5, 15.5, 77, 81, 18), 'light', 'light', 3, 0.16),
  P(rr(21.5, 15.5, 77, 81, 18), 'none', 'light', 3),
  P('M28 44L28 34Q28 26 36 25', 'none', 'white', 3.6, 0.55),
];
const CROWN: Part[] = [P(star(38, 13, 8, 3.6), 'white', 'edge', 2.2), P(star(60, 11, 10.5, 4.6), 'white', 'edge', 2.2), P(star(82, 13, 8, 3.6), 'white', 'edge', 2.2)];

const PAL: Record<string, Palette> = {
  milestone: { main: '#E3A72F', edge: '#B9821C', light: '#F6DB8E', icon: '#6B4708', ribbon: 'var(--primary)' },
  streak: { main: '#E8704F', edge: '#B9502F', light: '#F6B9A6', icon: '#FFFFFF', ribbon: 'var(--primary)' },
  skill: { main: '#7FA38F', edge: '#4F7A66', light: '#CFE0D6', icon: '#1E4D3A', ribbon: '#E8704F' },
  start: { main: '#3F6F8F', edge: '#2B516B', light: '#A9C6D8', icon: '#FFFFFF', ribbon: '#E8704F' },
  master: { main: '#E3A72F', edge: '#B9821C', light: '#F6DB8E', icon: '#6B4708', ribbon: '#FFF4D6' },
};

export interface BadgeDef { id: string; name: string; how: string; unit: [string, string]; more?: [string, string, string] }

/** The extra badges, given the mockup's 14 (their frames are reused). */
export function moreBadges(base: BadgeArt[]): BadgeArt[] {
  const by = (id: string) => base.find((b) => b.id === id)!.parts;
  const frame = { milestone: by('first-steps').slice(0, 6), streak: by('first-flame').slice(0, 5), skill: by('hot-streak').slice(0, 5) };
  const icons = {
    flame: by('first-flame').slice(5, 7), calendar: by('steady-studier').slice(5, 8), bolt: by('hot-streak').slice(5, 6),
    target: by('perfect-lesson').slice(5, 12), fixit: by('comeback-kid').slice(5, 8), map: by('full-length').slice(6, 9),
  } as Record<string, Part[]>;
  const icon = (k: string) => ICON[k] ?? icons[k];
  type Cat = 'milestone' | 'streak' | 'skill';
  const tier = (cat: Cat, id: string, name: string, how: string, ic: string, label: string, unit: [string, string], more?: [string, string, string]): BadgeArt =>
    ({ id, name, how, category: cat, palette: PAL[cat], parts: frame[cat], icon: icon(ic), label, unit, more: more ?? [unit[0], unit[1], 'to go!'] });
  const days: [string, string] = ['day', 'days'];
  const out: BadgeArt[] = [
    tier('streak', 'streak-14', 'Two-Week Torch', 'Practice 14 days in a row.', 'flame', '14', days),
    tier('streak', 'streak-60', 'Blaze Keeper', 'Practice 60 days in a row.', 'flame', '60', days),
    tier('streak', 'streak-100', 'Century Flame', 'Practice 100 days in a row.', 'flame', '100', days),
    tier('streak', 'days-10', 'Regular', 'Practice on 10 different days.', 'calendar', '10', days),
    tier('streak', 'days-50', 'Dedicated', 'Practice on 50 different days.', 'calendar', '50', days),
    tier('milestone', 'levels-10', 'Climber', 'Finish 10 levels.', 'stairs', '10', ['level', 'levels']),
    tier('milestone', 'levels-25', 'Trailblazer', 'Finish 25 levels.', 'stairs', '25', ['level', 'levels']),
    tier('milestone', 'levels-all', 'Top of the Map', 'Finish every level in the app.', 'stairs', 'ALL', ['level', 'levels']),
    tier('milestone', 'stars-50', 'Star Collector', 'Earn 50 stars on levels.', 'stars3', '50', ['star', 'stars']),
    tier('milestone', 'xp-2500', '2,500 XP Club', 'Earn 2,500 XP.', 'starbig', '2.5K', ['XP', 'XP']),
    tier('milestone', 'xp-5000', '5,000 XP Club', 'Earn 5,000 XP.', 'starbig', '5K', ['XP', 'XP']),
    tier('milestone', 'xp-10000', '10,000 XP Club', 'Earn 10,000 XP.', 'starbig', '10K', ['XP', 'XP']),
    tier('milestone', 'q-100', '100 Questions', 'Answer 100 questions.', 'pencil', '100', ['question', 'questions']),
    tier('milestone', 'q-500', '500 Questions', 'Answer 500 questions.', 'pencil', '500', ['question', 'questions']),
    tier('milestone', 'q-1000', '1,000 Questions', 'Answer 1,000 questions.', 'pencil', '1K', ['question', 'questions']),
    tier('milestone', 'q-2500', '2,500 Questions', 'Answer 2,500 questions.', 'pencil', '2.5K', ['question', 'questions']),
    tier('milestone', 'tests-3', 'Triple Test', 'Finish 3 full practice tests.', 'map', '3', ['test', 'tests']),
    tier('milestone', 'tests-10', 'Test Marathoner', 'Finish 10 full practice tests.', 'map', '10', ['test', 'tests']),
    tier('skill', 'run-10', 'On Fire', 'Get 10 answers right in a row.', 'bolt', '10', ['answer in a row', 'answers in a row'], ['answer', 'answers', 'to go!']),
    tier('skill', 'run-25', 'Sharpshooter', 'Get 25 answers right in a row.', 'bolt', '25', ['answer in a row', 'answers in a row'], ['answer', 'answers', 'to go!']),
    tier('skill', 'perfect-5', 'Flawless Five', 'Get every question right in 5 different lessons.', 'target', '5', ['perfect lesson', 'perfect lessons']),
    tier('skill', 'perfect-20', 'Perfectionist', 'Get every question right in 20 different lessons.', 'target', '20', ['perfect lesson', 'perfect lessons']),
    tier('skill', 'fixed-50', 'Mistake Mender', 'Fix 50 mistakes in Review.', 'fixit', '50', ['mistake fixed', 'mistakes fixed'], ['', '', 'to go!']),
    { id: 'checkpoint', name: 'Checkpoint', how: 'Pass your first unit check.', category: 'skill', palette: PAL.skill, parts: frame.skill, icon: icon('flag'), unit: ['unit check', 'unit checks'] },
  ];
  config.sections.filter((s) => pack.worlds.some((w) => w.section === s.id)).forEach((s, i) => {
    const ic = ICON[s.badge ?? SECTION_ICONS[i % SECTION_ICONS.length]] ?? ICON.book;
    const short = s.short ?? s.name;
    out.push({ id: `sec-${s.id}-start`, name: `${short} Starter`, how: `Finish your first ${s.name} level.`, category: 'section', palette: PAL.start,
      parts: SECTION_FRAME, icon: ic, unit: ['level', 'levels'] });
    out.push({ id: `sec-${s.id}-master`, name: `${short} Master`, how: `Finish every ${s.name} level and unit check.`, category: 'section', palette: PAL.master,
      parts: [...SECTION_FRAME, ...CROWN], icon: ic, unit: ['step', 'steps'], more: ['step', 'steps', 'to go!'] });
  });
  return out;
}
