// Tests for the pack validator (src/pack/load.mjs). Run with `npm test` (node --test tests/).
// The two shipped packs must load clean; tests/fixtures/broken-pack must be rejected for each of its mistakes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { workFold } from '../src/pack/fold.mjs';
import { SCENES } from '../src/pack/schema.mjs';
import { formatProblems, htmlProblems, loadPack, numberOf, packDir, scopeSvgIds, svgProblems } from '../src/pack/load.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (name) => loadPack(packDir(ROOT, name));
const fixture = (name) => path.join(ROOT, 'tests', 'fixtures', name);

// ---------------------------------------------------------------- the shipped packs

test('packs/shsat-sample loads with no errors', () => {
  const r = load('shsat-sample');
  assert.equal(r.ok, true, formatProblems(r.errors));
  assert.equal(r.errors.length, 0);
  assert.equal(r.stats.questions, 20);
  assert.equal(r.stats.passages, 2);
  assert.equal(r.stats.worlds, 5);
  assert.equal(r.stats.lessons, 10);
  assert.deepEqual(r.pack.counts, { ela: 10, math: 10 });
  // the two lessons with teaching steps
  assert.deepEqual(Object.keys(r.bank.teach).sort(), ['ela-1-1', 'math-1-1']);
  assert.equal(r.pack.config.fullTest.sections.length, 2);
});

test('packs/demo-isee loads with no errors', () => {
  const r = load('demo-isee');
  assert.equal(r.ok, true, formatProblems(r.errors));
  assert.equal(r.errors.length, 0);
  assert.equal(r.stats.questions, 10);
  assert.equal(r.stats.passages, 1);
  assert.equal(r.stats.worlds, 4);
  assert.deepEqual(r.pack.config.formats, ['mc']);
  assert.deepEqual(r.pack.counts, { verbal: 3, quant: 3, reading: 2, math: 2 });
});

test('the same pack compiles to the same bank version every time', () => {
  assert.equal(load('demo-isee').bank.version, load('demo-isee').bank.version);
});

test('the small valid fixture loads', () => {
  const r = loadPack(fixture('valid-pack'));
  assert.equal(r.ok, true, formatProblems(r.errors));
  assert.equal(r.stats.questions, 3);
  assert.equal(r.stats.lessons, 2);
});

test('a folder with no pack.yaml is reported, not thrown', () => {
  const r = loadPack(path.join(ROOT, 'tests', 'fixtures'));
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /no pack\.yaml/);
});

// ---------------------------------------------------------------- the broken pack

const broken = loadPack(fixture('broken-pack'));
const messages = broken.errors.map((e) => e.message);
/** The error whose message matches, or a failure that lists what was reported. */
const find = (re) => {
  const hit = broken.errors.find((e) => re.test(e.message));
  assert.ok(hit, `no error matching ${re}. Got:\n${formatProblems(broken.errors)}`);
  return hit;
};

test('broken pack is rejected', () => {
  assert.equal(broken.ok, false);
  assert.ok(broken.errors.length >= 10, `expected 10 or more problems, got ${broken.errors.length}`);
  assert.equal(broken.pack, undefined);
});

test('broken pack: a question type that is not in formats', () => {
  const e = find(/type "typed" is not in this pack's formats/);
  assert.equal(e.where, 'b-format');
  assert.match(e.message, /\(mc, inline, fill\)/);
});

test('broken pack: an mc answer letter out of range', () => {
  const e = find(/answer "D" is not one of the 3 choices \(A, B, C\)/);
  assert.equal(e.where, 'b-answer-range');
});

test('broken pack: a whyWrong line at the right answer', () => {
  const e = find(/whyWrong: the line for the right answer must be null/);
  assert.equal(e.where, 'b-whywrong');
});

test('broken pack: an unknown skill', () => {
  const e = find(/skill "m\.nope" is not in skills\.yaml/);
  assert.equal(e.where, 'b-skill');
});

test('broken pack: a duplicate question id', () => {
  const e = find(/question id "b-dup" is also used in/);
  assert.equal(e.where, 'b-dup');
});

test('broken pack: an inline menu without exactly one *', () => {
  const e = find(/needs exactly one choice marked with \*/);
  assert.equal(e.where, 'b-inline');
  assert.match(e.message, /\[\[run\|runs\|running\]\]/);
});

test('broken pack: a fill whose blanks and answers do not match', () => {
  const e = find(/text has 2 blanks \(___\) but answer lists 1 tiles/);
  assert.equal(e.where, 'b-fill');
});

test('broken pack: a missing passage', () => {
  const e = find(/passage "no-such-passage" not found in passages\//);
  assert.equal(e.where, 'b-passage');
});

test('broken pack: a full test that asks for more questions than the pack has', () => {
  const e = find(/the full test asks 50 math questions but the pack has only \d+/);
  assert.equal(e.file, 'pack.yaml');
  assert.match(e.where, /fullTest\.sections\.math\.questions/);
});

test('broken pack: a logo SVG with an onload handler', () => {
  const e = find(/must not contain event handlers/);
  assert.equal(e.file, 'brand/logo.svg');
});

test('broken pack: a requires cycle in skills.yaml', () => {
  const hits = broken.errors.filter((e) => /requires form a cycle/.test(e.message));
  assert.deepEqual(hits.map((e) => e.where).sort(), ['m.a', 'm.b']);
  assert.ok(hits.every((e) => e.file === 'skills.yaml'));
});

test('broken pack: every problem names a file and prints on one line', () => {
  for (const e of broken.errors) assert.ok(e.file, `no file on: ${e.message}`);
  const lines = formatProblems(broken.errors).split('\n');
  assert.equal(lines.length, broken.errors.length);
  assert.ok(lines.every((l) => l.startsWith('  ✗ ')));
  assert.ok(messages.length > 0);
});

// ---------------------------------------------------------------- single-mistake variants of the valid fixture

/** Copies the valid fixture to a temp folder, lets `edit(dir)` change it, loads it, and cleans up. */
function mutate(edit) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pack-test-'));
  try {
    cpSync(fixture('valid-pack'), dir, { recursive: true });
    edit(dir);
    return loadPack(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const rewrite = (dir, file, fn) => writeFileSync(path.join(dir, file), fn(readFileSync(path.join(dir, file), 'utf8')));

test('an unknown key in pack.yaml is rejected', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nsurprise: true\n'));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /Unrecognized key/.test(e.message)), formatProblems(r.errors));
});

test('per-section timing needs minutes on every section', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s.replace('timing: total\n  minutes: 5', 'timing: per-section')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /per-section timing needs minutes/.test(e.message)), formatProblems(r.errors));
});

test('a scored test section needs a score scale', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s.replace('    math: { type: linear, min: 100, max: 200 }', '    other: { type: linear, min: 100, max: 200 }')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /no score scale for the test section "math"/.test(e.message)), formatProblems(r.errors));
});

test('a blueprint cannot add up to more than the section size', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s.replace('{ section: math, questions: 2 }', '{ section: math, questions: 2, skills: { m.add: 2, m.times: 1 } }')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /the blueprint adds up to 3, more than the section's 2 questions/.test(e.message)), formatProblems(r.errors));
});

test('a world holds at most 5 lessons', () => {
  const r = mutate((d) => rewrite(d, 'curriculum.yaml', (s) => s + [3, 4, 5, 6].map((n) => `      - { title: Extra ${n}, skills: [m.add] }\n`).join('')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /at most 5 lessons/.test(e.message)), formatProblems(r.errors));
});

test('a lesson skill must belong to the world\'s section', () => {
  const r = mutate((d) => {
    rewrite(d, 'pack.yaml', (s) => s.replace('sections:\n  - { id: math, name: Mathematics, short: Math }', 'sections:\n  - { id: math, name: Mathematics, short: Math }\n  - { id: ela, name: English }'));
    rewrite(d, 'curriculum.yaml', (s) => s.replace('section: math', 'section: ela'));
  });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /belongs to section "math", not "ela"/.test(e.message)), formatProblems(r.errors));
});

test('html: true allows only a few inline tags', () => {
  const r = mutate((d) => rewrite(d, 'questions/math.yaml', (s) => s.replace('prompt: What is 10 + 15?', 'html: true\n  prompt: "What is <script>10</script> + <b onclick=\\"x()\\">15</b>?"')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /tag <script> is not allowed/.test(e.message)), formatProblems(r.errors));
  assert.ok(r.errors.some((e) => /tag <b> must not have attributes/.test(e.message)), formatProblems(r.errors));
});

test('a teach file that does not exist is reported', () => {
  const r = mutate((d) => rewrite(d, 'curriculum.yaml', (s) => s.replace('{ title: Adding, skills: [m.add] }', '{ title: Adding, skills: [m.add], teach: teach/missing.yaml }')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /teach file not found: teach\/missing\.yaml/.test(e.message)), formatProblems(r.errors));
});

test('YAML gotcha: an unquoted comma inside { ... } splits the value and gives "Unrecognized key"', () => {
  const r = mutate((d) => {
    rewrite(d, 'pack.yaml', (s) => s.replace('formats: [mc, typed, inline]', 'formats: [mc, typed, inline, classify]'));
    rewrite(d, 'questions/math.yaml', (s) => s + `
- id: t-sort-1
  skill: m.add
  type: classify
  prompt: Sort the sentences.
  buckets: [Opening phrase, List]
  cards:
    - { text: After lunch, we left., bucket: Opening phrase }
    - { text: "We bought milk, eggs, and bread.", bucket: List }
  explanation: A test.
`);
  });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /Unrecognized key: "we left\."/.test(e.message)), formatProblems(r.errors));
});

test('an unquoted # color is a YAML comment, so the color is missing', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s.replace('primary: "#1E4D3A"', 'primary: #1E4D3A')));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.where === 'brand.colors.primary'), formatProblems(r.errors));
});

// ---------------------------------------------------------------- helpers

test('numberOf reads whole numbers, decimals, fractions and mixed numbers', () => {
  assert.equal(numberOf(52), 52);
  assert.equal(numberOf('-2.5'), -2.5);
  assert.equal(numberOf('3/4'), 0.75);
  assert.equal(numberOf('1 1/2'), 1.5);
  assert.equal(numberOf('-1 1/2'), -1.5);
  assert.ok(Number.isNaN(numberOf('abc')));
  assert.ok(Number.isNaN(numberOf('1/0')));
});

test('svgProblems rejects scripts and event handlers, accepts a plain svg', () => {
  assert.deepEqual(svgProblems('<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>'), []);
  assert.ok(svgProblems('<svg><script>x()</script></svg>').length > 0);
  assert.ok(svgProblems('<svg><rect onclick="x()"/></svg>').length > 0);
  assert.ok(svgProblems('<svg><a href="javascript:x()"/></svg>').length > 0);
  assert.ok(svgProblems('<div></div>').length > 0);
});

test('htmlProblems allows b i u em strong sub sup br only', () => {
  assert.deepEqual(htmlProblems('x<sup>2</sup> + <b>y</b><br>and <em>z</em>'), []);
  assert.ok(htmlProblems('<a href="x">link</a>').length > 0);
  assert.ok(htmlProblems('<b class="big">x</b>').length > 0);
});

// ---------------------------------------------------------------- choice figures, choice letters, fixed forms, passages

const SVG = (id) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><pattern id="${id}" width="2" height="2"/></defs><rect width="10" height="10" fill="url(#${id})"/></svg>`;
const addFigs = (d, files = ['a', 'b', 'c']) => {
  mkdirSync(path.join(d, 'fig'), { recursive: true });
  for (const f of files) writeFileSync(path.join(d, 'fig', `${f}.svg`), SVG('stripes'));
};
const withChoiceFigs = (list) => (s) => s.replace('  answer: B\n', `  answer: B\n  choiceFigures: [${list}]\n`);

test('choiceFigures: one checked figure per choice, inlined with ids of its own', () => {
  const r = mutate((d) => { addFigs(d); rewrite(d, 'questions/math.yaml', withChoiceFigs('fig/a.svg, fig/b.svg, fig/c.svg')); });
  assert.equal(r.ok, true, formatProblems(r.errors));
  const st = r.bank.items.find((x) => x.id === 't-add-1').step;
  assert.equal(st.optFigs.length, 3);
  assert.equal(st.opts[0], '6');                       // the text stays, as the picture's alt text
  assert.doesNotMatch(st.optFigs[0], /id="stripes"/);   // scoped
  assert.match(st.optFigs[0], /url\(#f[0-9a-f]{6}-stripes\)/);
});

test('choiceFigures: a count that does not match the choices, or a missing or unsafe file, is an error', () => {
  const few = mutate((d) => { addFigs(d); rewrite(d, 'questions/math.yaml', withChoiceFigs('fig/a.svg, fig/b.svg')); });
  assert.match(few.errors.map((e) => e.message).join('\n'), /choiceFigures has 2 files for 3 choices/);
  const missing = mutate((d) => { addFigs(d); rewrite(d, 'questions/math.yaml', withChoiceFigs('fig/a.svg, fig/b.svg, fig/zzz.svg')); });
  assert.match(missing.errors.map((e) => e.message).join('\n'), /figure not found: fig\/zzz\.svg/);
  const unsafe = mutate((d) => { addFigs(d); writeFileSync(path.join(d, 'fig', 'c.svg'), '<svg onload="x()"></svg>'); rewrite(d, 'questions/math.yaml', withChoiceFigs('fig/a.svg, fig/b.svg, fig/c.svg')); });
  assert.match(unsafe.errors.map((e) => e.message).join('\n'), /event handlers/);
});

test('choiceLetters: defaults to one set, and every set needs a letter per choice', () => {
  assert.deepEqual(loadPack(fixture('valid-pack')).pack.config.choiceLetters, ['ABCDEF']);
  const ok = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nchoiceLetters: [ABCD, JKLM]\n'));
  assert.equal(ok.ok, true, formatProblems(ok.errors));
  assert.deepEqual(ok.pack.config.choiceLetters, ['ABCD', 'JKLM']);
  const short = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nchoiceLetters: [AB, JK]\n'));
  assert.match(short.errors.map((e) => e.message).join('\n'), /3 choices, but a set in choiceLetters has only 2 letters/);
  const twice = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nchoiceLetters: [ABA]\n'));
  assert.equal(twice.ok, false);
});

const withForms = (forms) => (s) => s.replace('  sections:\n    - { section: math, questions: 2 }', `  forms: ${forms}\n  sections:\n    - { section: math, questions: 2 }`);

test('fullTest.forms: a form file is read; the bank carries the forms and the config only their ids', () => {
  const r = mutate((d) => {
    writeFileSync(path.join(d, 'forms.json'), JSON.stringify({ 'form-a': { math: ['t-add-2', 't-add-1'] }, 'form-b': { math: ['t-times-1'] } }));
    rewrite(d, 'pack.yaml', withForms('forms.json'));
  });
  assert.equal(r.ok, true, formatProblems(r.errors));
  assert.deepEqual(r.pack.config.fullTest.forms, ['form-a', 'form-b']);
  assert.deepEqual(r.bank.forms['form-a'].math, ['t-add-2', 't-add-1']);
  assert.equal(r.pack.config.fullTest.mix, true);
});

test('fullTest.forms: unknown questions, wrong sections, repeats and a missing section are errors', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', withForms(`{ f1: { math: [t-add-1, t-add-1, nope] }, f2: { verbal: [t-add-1] } }`)));
  const all = r.errors.map((e) => e.message).join('\n');
  assert.match(all, /question "t-add-1" is in this form twice/);
  assert.match(all, /question "nope" is not in the pack/);
  assert.match(all, /section "verbal" is not a section of the full test/);
  assert.match(all, /no questions for the section "math"/);
  const nofile = mutate((d) => rewrite(d, 'pack.yaml', withForms('nothing-here.json')));
  assert.match(nofile.errors.map((e) => e.message).join('\n'), /file not found: nothing-here\.json/);
});

test('passages: <u> underlines, numbered: false, and other tags are errors', () => {
  const ok = mutate((d) => {
    mkdirSync(path.join(d, 'passages'), { recursive: true });
    writeFileSync(path.join(d, 'passages', 'p.yaml'), 'id: p1\nnumbered: false\nparagraphs: ["(1) We <u>was</u> late. (2) It rained."]\n');
    rewrite(d, 'questions/math.yaml', (s) => s.replace('  answer: B\n', '  answer: B\n  passage: p1\n'));
  });
  assert.equal(ok.ok, true, formatProblems(ok.errors));
  assert.equal(ok.bank.passages.p1.nonum, true);
  assert.match(ok.bank.passages.p1.paras[0], /<u>was<\/u>/);
  const bad = mutate((d) => {
    mkdirSync(path.join(d, 'passages'), { recursive: true });
    writeFileSync(path.join(d, 'passages', 'p.yaml'), 'id: p1\nparagraphs: ["A <b>bold</b> move."]\n');
  });
  assert.match(bad.errors.map((e) => e.message).join('\n'), /tag <b> would show as text/);
});

test('scopeSvgIds leaves an svg with no ids alone and rewrites only references to its own ids', () => {
  assert.equal(scopeSvgIds('<svg><rect/></svg>'), '<svg><rect/></svg>');
  const out = scopeSvgIds('<svg><path id="a"/><use href="#a"/><use href="#other"/><rect fill="url(#a)"/></svg>');
  assert.match(out, /id="f[0-9a-f]{6}-a"/);
  assert.match(out, /href="#f[0-9a-f]{6}-a"/);
  assert.match(out, /href="#other"/);
});

// ---------------------------------------------------------------- guide pages (pages/*.md)

const page = (front, body = '## Section\n\nText.') => `---\n${front}\n---\n${body}\n`;
const FRONT = 'title: A guide\nh1: A guide\ndescription: What the guide says.\nupdated: "2026-12-12"';
const addPage = (d, rel, text) => { const f = path.join(d, 'pages', rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };

test('pages: a Markdown file becomes a page at its path, and links between pages are checked', () => {
  const r = mutate((d) => {
    addPage(d, 'dates.md', page(`${FRONT}\nhome: 1`, '## When\n\nSee [the format](/test/format/), [practice](/app/#/learn) and [home](/).'));
    addPage(d, 'test/format.md', page(`${FRONT}\nparent: { name: Test, path: /test/ }`));
    addPage(d, 'test/index.md', page(FRONT));
  });
  assert.equal(r.ok, true, formatProblems(r.errors));
  assert.deepEqual(r.pages.map((p) => p.path), ['/dates/', '/test/format/', '/test/']);
  assert.equal(r.pages[0].meta.home, 1);
  assert.equal(r.stats.pages, 3);
});

test('pages: broken links, a # heading, bad front matter and engine paths are errors', () => {
  const msgs = (fn) => mutate(fn).errors.map((e) => `${e.where} ${e.message}`).join('\n');
  assert.match(msgs((d) => addPage(d, 'a.md', page(FRONT, 'Go to [nowhere](/nope/).'))), /link "\/nope\/" reaches no page/);
  assert.match(msgs((d) => addPage(d, 'a.md', page(FRONT, 'Go [here](/a).'))), /page links end with \//);
  assert.match(msgs((d) => addPage(d, 'a.md', page(FRONT, '# Second h1'))), /already has its h1/);
  assert.match(msgs((d) => addPage(d, 'a.md', page('title: x'))), /h1/);
  assert.match(msgs((d) => addPage(d, 'a.md', page(`${FRONT.replace('A guide', 'x'.repeat(80))}`))), /70 characters/);
  assert.match(msgs((d) => addPage(d, 'app.md', page(FRONT))), /belongs to the engine/);
  assert.match(msgs((d) => addPage(d, 'Bad_Name.md', page(FRONT))), /lowercase/);
  assert.match(msgs((d) => addPage(d, 'a.md', 'no front matter')), /front matter/);
});

test('accounts.parentSignIn: email codes by default, "password" when asked, anything else is an error', () => {
  assert.equal(loadPack(fixture('valid-pack')).pack.config.accounts.parentSignIn, 'code');
  const pw = mutate((d) => rewrite(d, 'pack.yaml', (s) => `${s}\naccounts: { parentSignIn: password }\n`));
  assert.equal(pw.ok, true, formatProblems(pw.errors));
  assert.equal(pw.pack.config.accounts.parentSignIn, 'password');
  const bad = mutate((d) => rewrite(d, 'pack.yaml', (s) => `${s}\naccounts: { parentSignIn: sms }\n`));
  assert.equal(bad.ok, false);
});

// ---------------------------------------------------------------- paper folding (src/pack/fold.mjs)

test('workFold: a half fold, a punch, and the hole mirrored back when it opens', () => {
  const w = workFold({ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 70, y: 30 }] });
  assert.deepEqual(w.problems, []);
  assert.equal(w.shapes.length, 2);
  assert.ok(w.shapes[1].every(([x]) => x >= 50 - 1e-9));                 // the right half stays
  assert.deepEqual(w.holes[0].map((h) => [Math.round(h.x), Math.round(h.y)]).sort(), [[30, 30], [70, 30]]);
});

test('workFold: two folds give 4 holes; a hole the flap did not cover stays single', () => {
  const two = workFold({ folds: [{ line: [[0, 0], [100, 100]], keep: [70, 30] }, { line: [[100, 0], [0, 100]], keep: [80, 50] }], punch: [{ x: 90, y: 50 }] });
  assert.deepEqual(two.problems, []);
  assert.equal(two.holes[0].length, 4);
  // a strip fold: the top quarter folds onto the next quarter; a hole low on the sheet is punched through one layer
  const strip = workFold({ folds: [{ line: [[-1, 25], [101, 25]], keep: [50, 60] }], punch: [{ x: 50, y: 40 }, { x: 50, y: 80 }] });
  assert.deepEqual(strip.problems, []);
  assert.deepEqual(strip.holes[0].map((h) => Math.round(h.y)).sort((a, b) => a - b), [10, 40, 80]);
  // a triangle turns over with its fold
  const tri = workFold({ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 70, y: 30, shape: 'triangle', dir: [1, 0] }] });
  assert.deepEqual(tri.holes[0][1].dir.map(Math.round), [-1, 0]);
});

test('workFold: a punch off the folded sheet, a flap bigger than its landing, and a line off the sheet are problems', () => {
  assert.match(workFold({ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 20, y: 20 }] }).problems.join(), /punch 1/);
  assert.match(workFold({ folds: [{ line: [[-1, 75], [101, 75]], keep: [50, 90] }], punch: [{ x: 50, y: 90 }] }).problems.join(), /bigger than the part it lands on/);
  assert.match(workFold({ folds: [{ line: [[120, -1], [120, 101]], keep: [50, 50] }], punch: [{ x: 50, y: 50 }] }).problems.join(), /does not cross the sheet/);
});

const withFold = (fold) => (s) => s.replace('  answer: B\n', `  answer: B\n  fold: ${fold}\n`);

test('fold: a good plan rides on the step; a bad one is an error naming the fold', () => {
  const ok = mutate((d) => rewrite(d, 'questions/math.yaml', withFold('{ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 70, y: 30 }] }')));
  assert.equal(ok.ok, true, formatProblems(ok.errors));
  assert.equal(ok.bank.items.find((x) => x.id === 't-add-1').step.fold.folds.length, 1);
  const off = mutate((d) => rewrite(d, 'questions/math.yaml', withFold('{ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 20, y: 30 }] }')));
  assert.match(off.errors.map((e) => e.message).join('\n'), /fold: punch 1/);
  const tri = mutate((d) => rewrite(d, 'questions/math.yaml', withFold('{ folds: [{ line: [[50, -1], [50, 101]], keep: [75, 50] }], punch: [{ x: 70, y: 30, shape: triangle }] }')));
  assert.match(tri.errors.map((e) => e.message).join('\n'), /a triangle needs dir/);
});

test('worlds: a scene can be named; without one each world gets the next scene in turn; an unknown scene is an error', () => {
  const plain = loadPack(fixture('valid-pack'));
  assert.deepEqual(plain.pack.worlds.map((w) => w.scene), plain.pack.worlds.map((_, i) => SCENES[i % SCENES.length]));
  const named = mutate((d) => rewrite(d, 'curriculum.yaml', (s) => s.replace(/(\n {4}name: [^\n]+\n)/, '$1    scene: harbor\n')));
  assert.equal(named.ok, true, formatProblems(named.errors));
  assert.equal(named.pack.worlds[0].scene, 'harbor');
  const bad = mutate((d) => rewrite(d, 'curriculum.yaml', (s) => s.replace(/(\n {4}name: [^\n]+\n)/, '$1    scene: moon\n')));
  assert.equal(bad.ok, false);
});

// ---------------------------------------------------------------- the optional paid plan (docs/payments.md)

test('the shipped packs have no paid plan, so payments stay off', () => {
  assert.equal(load('shsat-sample').pack.config.plan, undefined);
  assert.equal(load('demo-isee').pack.config.plan, undefined);
});

test('a plan block loads with its defaults', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nplan:\n  supportEmail: help@example.com\n  limits: { newLessonsPerDay: 2, fullTests: 1 }\n'));
  assert.equal(r.ok, true, formatProblems(r.errors));
  const p = r.pack.config.plan;
  assert.equal(p.name, 'Pro');
  assert.equal(p.months, 12);
  assert.equal(p.refundDays, 14);
  assert.deepEqual(p.limits, { freeDays: 0, newLessonsPerDay: 2, fullTests: 1 });
  assert.deepEqual(p.benefits, []);
});

test('a plan needs a support address (plan.supportEmail or legal.contactEmail)', () => {
  const r = mutate((d) => rewrite(d, 'pack.yaml', (s) => s.replace(/\nlegal:[\s\S]*?(?=\n\S|$)/, '') + '\nplan:\n  name: Plus\n'));
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => /support address/.test(e.message)), formatProblems(r.errors));
});

test('a plan with a bad freeUntil date or an unknown key is rejected', () => {
  const bad = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nplan:\n  supportEmail: help@example.com\n  freeUntil: next year\n'));
  assert.equal(bad.ok, false);
  const extra = mutate((d) => rewrite(d, 'pack.yaml', (s) => s + '\nplan:\n  supportEmail: help@example.com\n  price: 49\n'));
  assert.equal(extra.ok, false);
  assert.ok(extra.errors.some((e) => /Unrecognized key/.test(e.message)), formatProblems(extra.errors));
});
