#!/usr/bin/env node
// Checks, deploys and checks again, stopping at the first failure:
//   npm run ship             validate → unit tests → browser tests (local) → build → deploy → live smoke → live links
//                            → no test accounts left in the live database
//   npm run ship -- --check  the same without build and deploy (the live checks run against what is live now)
// The live site is the pack's site.url (pack.yaml). Deploying needs `wrangler login` on this machine.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });
const node = (...args) => run(process.execPath, args);

const url = spawnSync(process.execPath, ['scripts/pack.mjs', 'url'], { cwd: ROOT, encoding: 'utf8' });
if (url.status) { process.stderr.write(url.stderr); process.exit(1); }
const SITE = url.stdout.trim();

function leftovers() {
  const r = spawnSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--remote', '--json', '--command',
    "select count(*) n from users where email like 'e2e-%@example.com'"], { cwd: ROOT, encoding: 'utf8' });
  if (r.status) { process.stderr.write(r.stderr); return { status: 1 }; }
  const n = JSON.parse(r.stdout)[0]?.results?.[0]?.n;
  console.log(`test accounts in the live database: ${n}`);
  return { status: n === 0 ? 0 : 1 };
}

const steps = [
  ['validate the pack', () => node('scripts/pack.mjs', 'validate')],
  ['unit tests', () => run('npm', ['test'])],
  ['browser tests (local dev server)', () => node('scripts/e2e.mjs')],
  ...(checkOnly ? [] : [
    ['build', () => node('scripts/pack.mjs', 'build')],
    ['deploy', () => run('npx', ['wrangler', 'deploy'])],
  ]),
  [`live accounts (${SITE})`, () => node('scripts/smoke.mjs', SITE)],
  ['live links', () => node('scripts/linkcheck.mjs', SITE)],
  ['no test accounts left', leftovers],
];

for (const [i, [name, step]] of steps.entries()) {
  console.log(`\n▶ ${i + 1}/${steps.length} ${name}`);
  const t = Date.now(), r = step();
  if (r.status) { console.error(`\n✗ stopped at "${name}" (exit ${r.status}). Nothing after it ran.`); process.exit(1); }
  console.log(`✓ ${name} (${Math.round((Date.now() - t) / 1000)}s)`);
}
console.log(`\n✓ all ${steps.length} steps passed${checkOnly ? ' (no deploy)' : ''}`);
