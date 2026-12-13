#!/usr/bin/env node
// Checks a running site's accounts end to end, with one throwaway family that it deletes again:
//   node scripts/smoke.mjs https://your-site.example
// parent sign-up → add a child → the child signs in and opens /app/ → the parent sees the child → a plain parent gets no
// admin pages → an admin email (ADMIN_EMAILS in wrangler.jsonc) cannot sign up without its claim link → delete → the
// child is signed out. Exit 1 on the first wrong answer. Safe against production: it touches only its own account.
import { readFileSync, existsSync } from 'node:fs';
import { client, family, waitUp } from '../tests/e2e-lib.mjs';

const BASE = (process.argv[2] || process.env.E2E_BASE || '').replace(/\/+$/, '');
if (!BASE) { console.error('Usage: node scripts/smoke.mjs <site url>'); process.exit(2); }

let failed = 0;
const check = (what, ok, got) => { console.log(`${ok ? '✓' : '✗'} ${what.padEnd(36)} ${got}`); if (!ok) failed++; };

function adminEmail() {
  if (!existsSync('wrangler.jsonc')) return null;
  const m = readFileSync('wrangler.jsonc', 'utf8').match(/"ADMIN_EMAILS"\s*:\s*"([^"]*)"/);
  return m?.[1].split(',')[0].trim() || null;
}

await waitUp(BASE, 30);
const fam = await family(BASE, 'SmokeKid');
check('parent sign-up, add child, child sign-in', true, 'ok');
try {
  let r = await fam.child('/api/me/', null, 'GET');
  check('child /api/me role', r.body.role === 'student', r.body.role);
  r = await fam.child('/app/', null, 'GET');
  check('child opens /app/', r.status === 200, r.status);
  r = await fam.parent('/api/me/', null, 'GET');
  check('parent sees the child', (r.body.children || []).length === 1, (r.body.children || []).length);
  r = await fam.parent('/admin/', null, 'GET');
  check('/admin/ as a plain parent', r.status === 404, r.status);
  const admin = adminEmail();
  if (admin) {
    r = await client(BASE)('/api/auth/password/', { step: 'signup', email: admin, password: `e2e-${Date.now()}-pass`, parent: true });
    check('admin email without its claim link', r.status === 403, r.status);
  }
} finally {
  const r = await fam.remove();
  check('delete the test account', r.status === 200, r.status);
  const after = await fam.child('/api/me/', null, 'GET');
  check('child after delete', !after.body.role, after.body.role ?? 'signed out');
}
process.exit(failed ? 1 : 0);
