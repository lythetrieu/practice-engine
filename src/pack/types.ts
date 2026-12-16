// The compiled pack as the app receives it (src/pack/load.mjs builds it; src/pack/vite.mjs serves it as
// `virtual:pack` and `virtual:pack-bank`). The pack's own file format is in src/pack/schema.mjs.
import type { Step, LearnStep } from '../practice/levels/types';

export interface PackSection { id: string; name: string; short?: string; description?: string; page?: string; badge?: 'book' | 'pen' | 'calc' | 'grid' | 'fold' | 'shapes' | 'globe' }
export type SectionScale = { type: 'linear'; min: number; max: number } | { type: 'table'; table: [number, number][] };
export interface PackConfig {
  id: string; name: string; exam: string; examFull?: string; tagline: string;
  audience?: { label: string; options: { value: number; label: string }[] };
  brand: { logo: string; colors: { primary: string; primaryDark?: string; accent: string; reward?: string; background?: string; frame?: string } };
  mascot: { name: string; image?: string };
  accounts: { parentSignIn: 'code' | 'password' };
  legal?: { operator: string; contactEmail: string; address?: string; governingLaw?: string; effectiveDate: string };
  plan?: {
    name: string; priceLabel?: string; months: number; refundDays: number; supportEmail?: string; freeUntil?: string;
    limits: { freeDays: number; newLessonsPerDay?: number; fullTests?: number };
    benefits: string[];
  };
  sections: PackSection[];
  formats: string[];
  practice: { dailyGoal: number; lessonQuestions: number; reviewRound: number; checkPass: number };
  /** Choice letter sets, taking turns by the question's place (src/practice/letters.ts). */
  choiceLetters: string[];
  fullTest: {
    title: string; intro: string; timing: 'total' | 'per-section'; minutes?: number; sectionOrder: 'choose' | 'fixed';
    /** Fixed form ids (their questions are in the bank's `forms`); `mix`: also offer a test drawn from the pack. */
    forms?: string[]; mix: boolean;
    sections: { section: string; questions: number; minutes?: number; allowBack: boolean; skills?: Record<string, number> }[];
    timeOptions: { id: string; label: string; note?: string; factor: number | null }[];
    rules: string[];
  };
  scoring: {
    label: string; disclaimer: string; sections: Record<string, SectionScale>;
    composite: 'sum' | 'average' | 'none'; compositeLabel: string; margin: number; round: number;
    benchmarks: { label: string; score: number }[];
  };
  tips: Record<string, string[]>;
  testDates: { date: string; label: string; who?: string; grades?: number[] }[];
  site: { url?: string; title: string; description: string; heroTitle: string; heroText: string; features: { title: string; text: string; icon?: string }[]; faq: { q: string; a: string }[]; disclaimer: string; noindex: boolean; ctaLabel: string; steps: { title: string; text: string }[]; showcase?: string };
}
export interface PackLesson { id: string; section: string; world: number; level: number; title: string; skills: string[]; icon?: string }
export type SceneId = 'park' | 'river' | 'forest' | 'town' | 'beach' | 'harbor' | 'mountains' | 'garden' | 'plaza' | 'library' | 'notebook' | 'paper';
export interface PackWorld { section: string; n: number; name: string; unit: string; scene: SceneId; lessons: PackLesson[] }
export interface Pack {
  config: PackConfig;
  /** The logo, an SVG document checked by the validator. */
  logo: string;
  /** The mascot, an SVG document ('' = the engine's own bird). */
  mascot: string;
  skills: Record<string, { id: string; name: string; section: string; requires: string[] }>;
  worlds: PackWorld[];
  /** Scored questions per section. */
  counts: Record<string, number>;
  /** The home page's product preview: one multiple-choice question from the bank (pack.yaml site.showcase). */
  showcase?: { section: string; step: import('../practice/levels/types').McStep };
}

/** A question of the pack, compiled to the step the engine plays. */
export interface BankItem { id: string; section: string; skill: string; d: number; pid?: string; step: Step }
export interface BankPassage { id: string; title?: string; genre?: string; kind?: string; intro?: string; paras?: string[]; src?: string; nonum?: boolean; tbl?: { caption?: string; cols: string[]; rows: string[][] }; tblAfter?: number }
export interface Teach { warmup?: Step; learn: LearnStep; guided: Step[]; mistake?: Step }
/** A fixed form of the full test: test section → question ids in order. */
export type BankForm = Record<string, string[]>;
export interface Bank { version: string; items: BankItem[]; passages: Record<string, BankPassage>; teach: Record<string, Teach>; forms?: Record<string, BankForm> }

/** A guide page from pages/*.md: served at `path` (with the trailing slash), Markdown body, checked front matter. */
export interface PackPage {
  path: string;
  file: string;
  body: string;
  meta: {
    title: string; h1: string; description: string; updated: string; eyebrow?: string; home?: number;
    parent?: { name: string; path: string }; cta?: { text: string; button: string; href: string };
    faq: { q: string; a: string }[]; noindex: boolean;
  };
}
