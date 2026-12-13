#!/usr/bin/env node
// Runs the browser and account tests (tests/*.e2e.test.mjs) against a local dev server of the pack:
//   npm run e2e                      starts `npm run dev` on port 4399 (local database migrated first), runs, stops it
//   E2E_BASE=http://… npm run e2e    runs against a site that is already up instead
// Needs Chromium for playwright-core once: npx playwright-core install chromium
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });

let base = process.env.E2E_BASE, pid = null;
if (!base) {
  const port = process.env.E2E_PORT || '4399';
  if (sh('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local'], { stdio: ['ignore', 'ignore', 'inherit'] }).status) process.exit(1);
  // astro dev starts in the background and prints its pid; keep it to stop that server (and only that one) afterwards
  const dev = spawn(process.execPath, ['scripts/pack.mjs', 'dev', '--port', port], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  dev.stdout.on('data', (d) => { out += d; });
  dev.stderr.on('data', (d) => { out += d; });
  await new Promise((ok) => dev.on('exit', ok));
  pid = Number(out.match(/pid (\d+)/)?.[1]) || null;
  if (!pid) { console.error(`could not start the dev server:\n${out}`); process.exit(1); }
  base = `http://localhost:${port}`;
  console.log(`dev server ${base} (pid ${pid})`);
}

// The admin-invitation test needs an admin email: the first of ADMIN_EMAILS in wrangler.jsonc, unless E2E_ADMIN is set.
const wr = path.join(ROOT, 'wrangler.jsonc');
const admin = process.env.E2E_ADMIN || (existsSync(wr) && readFileSync(wr, 'utf8').match(/"ADMIN_EMAILS"\s*:\s*"([^",]*)/)?.[1].trim()) || '';

const files = ['tests/parent-password.e2e.test.mjs', 'tests/student-flow.e2e.test.mjs'];
const r = sh(process.execPath, ['--test', '--test-concurrency=1', ...files], { env: { ...process.env, E2E_BASE: base, ...(admin ? { E2E_ADMIN: admin } : {}) } });
if (pid) try { process.kill(pid); } catch { /* already gone */ }
process.exit(r.status ?? 1);
