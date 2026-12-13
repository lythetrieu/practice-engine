// End-to-end test of what a student does after getting questions wrong, in a real browser against a running site:
// play the first level answering badly → each miss is "Saved to Review" → the answers reach the server → Home, Progress
// and Review list the mistakes → the weak skill shows under "To work on" and the practice round has questions → redo the
// mistakes right → they move to a later day.
// Skipped unless E2E_BASE is set (npm run e2e starts a dev server and sets it). Needs Chromium for playwright-core
// (npx playwright-core install chromium, once). Makes one throwaway family and deletes it at the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { family, passwordSignIn, waitUp } from './e2e-lib.mjs';

const BASE = process.env.E2E_BASE;
const opts = { skip: !BASE && 'set E2E_BASE to run (or: npm run e2e)', timeout: 240_000 };

/** The question on screen, as a key that is the same when it comes back in a redo: its choices' text. */
const keyOf = (pg) => pg.locator('.ls-choice').evaluateAll((a) => a.map((x) => x.innerText.replace(/\s+/g, ' ').trim()).join(' | '));

/**
 * Plays the round on screen to its end. pick(key) names the letter to choose, or null for the first choice.
 * Returns one row per graded question: { key, right, correct (the right letter, shown after a miss), saved }.
 */
async function playRound(pg, pick) {
  const rows = [];
  for (let n = 0; n < 40; n++) {
    await pg.locator('.ls-choice, .lv-foot .ls-cta').first().waitFor({ timeout: 15_000 });
    const choices = pg.locator('.ls-choice');
    if (!(await choices.count())) {                                                       // a teaching step
      const go = pg.locator('.lv-foot .ls-cta');
      if (!(await go.count())) break;
      await go.click();
      continue;
    }
    const key = await keyOf(pg), letter = pick(key);
    const choice = letter ? pg.getByRole('button', { name: new RegExp(`^Choice ${letter}:`) }) : choices.first();
    await choice.click();
    await pg.locator('.lv-foot .ls-cta').click();
    const sheet = pg.locator('.lv-sheet');
    await sheet.waitFor();
    const right = (await sheet.getAttribute('class')).split(' ').includes('ok');
    const text = await sheet.innerText();
    rows.push({ key, right, correct: text.match(/Correct answer: ([A-Z])/)?.[1] ?? null, saved: /Saved to Review/.test(text) });
    const last = !/^(Continue|Got it)$/.test((await sheet.locator('.ls-cta').innerText()).trim());   // "Finish level", "Done"…
    await sheet.locator('.ls-cta').click();
    if (last) break;
  }
  await pg.waitForTimeout(800);
  return rows;
}

/** Polls the child's saved progress until ok(data) holds (the app syncs a moment after a round). */
async function progressWhen(child, ok, what) {
  let data;
  for (let k = 0; k < 30; k++) {
    data = (await child('/api/me/app-progress/', null, 'GET')).body.data;
    if (data && ok(data)) return data;
    await new Promise((z) => setTimeout(z, 500));
  }
  assert.fail(`server progress never showed ${what}: ${JSON.stringify(data)?.slice(0, 400)}`);
}

test('student flow: miss questions, see them saved, redo them, practice the weak skill', opts, async (t) => {
  await waitUp(BASE);
  if (!(await passwordSignIn(BASE))) return t.skip('this pack signs parents in by email code: the test makes its account with a password');
  const { chromium } = await import('playwright-core');
  const fam = await family(BASE, 'FlowKid');
  const browser = await chromium.launch();
  try {
    // Reduced motion: the map's bobbing "Start" bubble never settles otherwise.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await ctx.addCookies([...fam.child.jar].map(([name, value]) => ({ name, value, url: BASE })));
    const pg = await ctx.newPage();
    const errors = [];
    pg.on('pageerror', (e) => errors.push(e.message));

    await pg.goto(BASE + '/app/');
    const skip = pg.getByRole('button', { name: /^Skip for now/ });                       // first visit: the welcome screen
    await skip.or(pg.locator('.pa-nav, nav[aria-label="Main"]')).first().waitFor();
    if (await skip.count()) await skip.click();

    let missed = [];
    await t.test('a missed question is saved to Review', async () => {
      await pg.goto(BASE + '/app/#home');
      const start = pg.locator('main a[href^="#play/"]').first();                          // CONTINUE: the first level
      const href = await start.getAttribute('href');
      assert.match(href, /^#play\/[\w-]+$/);
      for (let tries = 0; tries < 2 && !missed.length; tries++) {
        await pg.goto(BASE + '/app/' + href);
        const rows = await playRound(pg, () => null);
        assert.ok(rows.length > 0, 'the level showed no questions');
        missed = rows.filter((r) => !r.right);
        for (const r of missed) {
          assert.ok(r.correct, `a miss shows the correct answer (${r.key.slice(0, 60)})`);
          assert.ok(r.saved, `a miss says "Saved to Review" (${r.key.slice(0, 60)})`);
        }
      }
      assert.ok(missed.length > 0, 'answering the first choice every time never missed: cannot test the rest');
    });

    const keys = new Set(missed.map((r) => r.key));
    await t.test('the answers and the mistakes reach the server', async () => {
      const d = await progressWhen(fam.child, (d) => d.answered >= missed.length && (d.mistakes || []).length >= keys.size, 'the mistakes');
      assert.equal(d.mistakes.length, keys.size);
      assert.ok(d.mistakes.every((m) => m.good === 0 && m.due <= m.at), 'new mistakes are due today');
    });

    await t.test('Home, Progress and Review list the mistakes', async () => {
      await pg.goto(BASE + '/app/#home');
      await assert.doesNotReject(pg.locator(`main a[href="#play/review"]`, { hasText: `Redo ${keys.size} mistake` }).waitFor({ timeout: 10_000 }), 'Home: "Redo N mistakes"');
      assert.match(await pg.locator('nav a[href="#progress"]').innerText(), new RegExp(`${keys.size}`), 'the Progress tab counts them');
      await pg.goto(BASE + '/app/#review');
      await pg.getByRole('link', { name: new RegExp(`^Redo ${keys.size} question`) }).waitFor({ timeout: 10_000 });
    });

    await t.test('the weak skill is listed and gets a practice round', async () => {
      await pg.goto(BASE + '/app/#progress');
      await pg.getByText('To work on').waitFor({ timeout: 10_000 });
      assert.match(await pg.locator('main').innerText(), /Needs work|Learning/);
      await pg.goto(BASE + '/app/#play/practice');
      await pg.locator('.ls-choice').first().waitFor({ timeout: 15_000 });
    });

    await t.test('redo the mistakes: answered right, they come back on a later day', async () => {
      const right = new Map(missed.map((r) => [r.key, r.correct]));
      await pg.goto(BASE + '/app/#play/review');
      const rows = await playRound(pg, (key) => right.get(key) ?? null);
      assert.ok(rows.length >= keys.size, `the redo round asked ${rows.length} of ${keys.size} missed questions`);
      for (const r of rows.filter((r) => keys.has(r.key))) assert.ok(r.right, `the redo took the right answer (${r.key.slice(0, 60)})`);
      const d = await progressWhen(fam.child, (d) => (d.mistakes || []).every((m) => m.good >= 1), 'the redone mistakes');
      assert.ok(d.mistakes.every((m) => m.due > m.at), 'a redone mistake waits for a later day (two different days)');
      await pg.goto(BASE + '/app/#home');
      await pg.locator('main').waitFor();
      await pg.waitForTimeout(800);
      assert.equal(await pg.locator('main a[href="#play/review"]').count(), 0, 'Home no longer offers the redo today');
    });

    assert.deepEqual(errors, [], 'no page errors');
  } finally {
    await browser.close();
    await fam.remove();
  }
});
