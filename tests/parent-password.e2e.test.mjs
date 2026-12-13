// End-to-end test of parent passwords (pack.yaml accounts.parentSignIn: password) against a running site.
// Skipped unless E2E_BASE is set, e.g. E2E_BASE=http://localhost:4321 npm test (a dev server of a pack in password
// mode, with the local database migrated). Each run makes one throwaway account and deletes it at the end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordSignIn, waitUp } from './e2e-lib.mjs';

const BASE = process.env.E2E_BASE;
const opts = { skip: !BASE && 'set E2E_BASE to run' };

function client() {
  const jar = new Map();
  return async (path, body, method = 'POST') => {
    const r = await fetch(BASE + path, {
      method,
      headers: { 'content-type': 'application/json', origin: BASE, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      redirect: 'manual',
    });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1); v ? jar.set(kv.slice(0, i), v) : jar.delete(kv.slice(0, i)); }
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
}

test('parent passwords: sign up, sign in, wrong password, confirm-it’s-you, code sign-in is off', opts, async (t) => {
  await waitUp(BASE);
  if (!(await passwordSignIn(BASE))) return t.skip('this pack signs parents in by email code (accounts.parentSignIn)');
  const email = `e2e-${Date.now()}@example.com`, password = 'maple-river-cloud-42';
  const a = client();
  let r = await a('/api/auth/password/', { step: 'signup', email, password: 'short' , parent: true });
  assert.equal(r.status, 400); assert.match(r.body.error, /10 characters/);
  r = await a('/api/auth/password/', { step: 'signup', email, password });
  assert.equal(r.status, 400); assert.match(r.body.error, /parent or guardian/);
  r = await a('/api/auth/password/', { step: 'signup', email, password, parent: true });
  assert.equal(r.body.ok, true, JSON.stringify(r.body));
  r = await a('/api/me/', null, 'GET');
  assert.equal(r.body.role, 'parent'); assert.equal(r.body.email, email);
  r = await a('/api/auth/password/', { step: 'signup', email, password, parent: true });
  assert.equal(r.status, 409);

  const b = client();
  r = await b('/api/auth/password/', { step: 'signin', email, password: 'wrong-password-1' });
  assert.equal(r.status, 400); assert.match(r.body.error, /don’t match/);
  r = await b('/api/auth/password/', { step: 'signin', email: `nobody-${Date.now()}@example.com`, password });
  assert.equal(r.status, 400); assert.match(r.body.error, /don’t match/);
  r = await b('/api/auth/password/', { step: 'signin', email: email.toUpperCase(), password });
  assert.equal(r.body.ok, true, JSON.stringify(r.body));
  r = await b('/api/auth/reauth/', { step: 'password', password: 'nope-nope-nope' });
  assert.equal(r.status, 400);
  r = await b('/api/auth/reauth/', { step: 'password', password });
  assert.equal(r.body.ok, true);
  r = await b('/api/auth/code/', { email });
  assert.equal(r.status, 404);

  r = await b('/api/me/', { action: 'delete_account', confirm: 'DELETE' });
  assert.equal(r.body.ok, true, JSON.stringify(r.body));
  r = await a('/api/me/', null, 'GET');
  assert.notEqual(r.body.role, 'parent');
});

// An admin email (E2E_ADMIN, one of the site's ADMIN_EMAILS) can't sign up without its invitation link. Waits a minute
// first: the test above spends the per-IP sign-in limit (AUTH_RL, 10 a minute).
test('parent passwords: an admin email needs its invitation link', { skip: !(BASE && process.env.E2E_ADMIN) && 'set E2E_BASE and E2E_ADMIN to run' }, async () => {
  await new Promise((r) => setTimeout(r, 61_000));
  const password = 'maple-river-cloud-42';
  let r = await client()('/api/auth/password/', { step: 'signup', email: process.env.E2E_ADMIN, password, parent: true });
  assert.equal(r.status, 403, JSON.stringify(r.body));
  r = await client()('/api/auth/password/', { step: 'signup', email: process.env.E2E_ADMIN, password, parent: true, claim: 'x'.repeat(32) });
  assert.equal(r.status, 403, JSON.stringify(r.body));
});
