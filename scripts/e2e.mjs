#!/usr/bin/env node
// Runs the browser and account tests (tests/*.e2e.test.mjs) against a local dev server of the pack:
//   npm run e2e                      starts a dev server on port 4399 (local database migrated first), runs, stops it
//   E2E_BASE=http://… npm run e2e    runs against a site that is already up instead
// Needs Chromium for playwright-core once: npx playwright-core install chromium
import { spawnSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });

let base = process.env.E2E_BASE, dev = null;
const stop = () => { if (dev) { try { process.kill(-dev.pid); } catch { /* already gone */ } dev = null; } };
process.on('SIGINT', () => { stop(); process.exit(130); });
if (!base) {
  const port = process.env.E2E_PORT || '4399';
  // Astro moves to the next free port when this one is taken, and the tests would then talk to the wrong server.
  if (await fetch(`http://localhost:${port}/`).then(() => true, () => false)) {
    console.error(`Port ${port} is already in use. Stop what runs there, or pick another: E2E_PORT=4398 npm run e2e`);
    process.exit(1);
  }
  if (sh('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local'], { stdio: ['ignore', 'ignore', 'inherit'] }).status) process.exit(1);
  // In the foreground (--ignore-lock also stops Astro from moving itself to the background when an AI agent runs it, and
  // lets it run next to your own dev server), in a process group of its own so that stop() ends it and only it.
  dev = spawn(process.execPath, ['scripts/pack.mjs', 'dev', '--port', port, '--ignore-lock'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let out = '', gone = false;
  dev.stdout.on('data', (d) => { out += d; });
  dev.stderr.on('data', (d) => { out += d; });
  dev.on('exit', () => { gone = true; });
  base = `http://localhost:${port}`;
  let up = false;
  for (let k = 0; k < 120 && !gone && !up; k++) {
    try { up = (await fetch(base + '/', { redirect: 'manual' })).status < 500; } catch { await new Promise((z) => setTimeout(z, 1000)); }
  }
  if (!up) { stop(); console.error(`the dev server did not start on ${base}:\n${out.slice(-2000)}`); process.exit(1); }
  console.log(`dev server ${base}`);
}

// The admin-invitation test needs an admin email: the first of ADMIN_EMAILS in wrangler.jsonc, unless E2E_ADMIN is set.
const wr = path.join(ROOT, 'wrangler.jsonc');
const admin = process.env.E2E_ADMIN || (existsSync(wr) && readFileSync(wr, 'utf8').match(/"ADMIN_EMAILS"\s*:\s*"([^",]*)/)?.[1].trim()) || '';

const files = ['tests/parent-password.e2e.test.mjs', 'tests/student-flow.e2e.test.mjs'];
const r = sh(process.execPath, ['--test', '--test-concurrency=1', ...files], { env: { ...process.env, E2E_BASE: base, ...(admin ? { E2E_ADMIN: admin } : {}) } });
stop();
process.exit(r.status ?? 1);
