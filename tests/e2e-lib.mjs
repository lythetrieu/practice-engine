// Helpers for the end-to-end tests (*.e2e.test.mjs) and scripts/smoke.mjs: a fetch client that keeps cookies, and a
// throwaway parent + child account. Every account they make uses an e2e-…@example.com address, so a leftover one is
// easy to find and remove.

// A 429 ("Too many tries": the sign-in rate limit, 10 a minute) is waited out and tried again, so a run of several
// tests does not fail on the limit itself.
export function client(base) {
  const jar = new Map();
  const call = async (path, body, method = 'POST', tries = 3) => {
    const r = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: { 'content-type': 'application/json', origin: base, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv] = c.split(';'); const i = kv.indexOf('='); const v = kv.slice(i + 1);
      if (v) jar.set(kv.slice(0, i), v); else jar.delete(kv.slice(0, i));
    }
    if (r.status === 429 && tries > 1) {
      await new Promise((z) => setTimeout(z, 61_000));
      return call(path, body, method, tries - 1);
    }
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  call.jar = jar;
  return call;
}

export const testEmail = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

/** A parent (password sign-up) with one child, the child signed in. Call remove() when done. */
export async function family(base, nickname = 'TestKid') {
  const parent = client(base), child = client(base);
  const email = testEmail();
  let r = await parent('/api/auth/password/', { step: 'signup', email, password: `e2e-${Math.random().toString(36).slice(2)}-pass`, parent: true });
  if (r.status !== 200) throw new Error(`parent sign-up: ${r.status} ${JSON.stringify(r.body)}`);
  r = await parent('/api/me/', { action: 'add_child', nickname, grade: '' });
  if (r.status !== 200 || !r.body.login) throw new Error(`add child: ${r.status} ${JSON.stringify(r.body)}`);
  const { username, password } = r.body.login;
  r = await child('/api/student/login/', { username, password });
  if (r.status !== 200) throw new Error(`child sign-in: ${r.status}`);
  return {
    email, parent, child,
    remove: () => parent('/api/me/', { action: 'delete_account', confirm: 'DELETE' }),
  };
}

/** Waits until the site answers (a dev server may still be starting). */
export async function waitUp(base, seconds = 60) {
  for (let k = 0; k < seconds; k++) {
    try { if ((await fetch(base + '/', { redirect: 'manual' })).status < 500) return; } catch { /* not up yet */ }
    await new Promise((z) => setTimeout(z, 1000));
  }
  throw new Error(`${base} did not answer in ${seconds}s`);
}

/** True when the site's parents sign in with a password (pack.yaml accounts.parentSignIn: password): family() needs it. */
export async function passwordSignIn(base) {
  // Sign-up with a password exists only in that mode (accounts.parentSignIn: password); elsewhere it is a 404.
  // Without the parent box ticked it makes no account: a 400 in password mode.
  const r = await client(base)('/api/auth/password/', { step: 'signup', email: 'probe@example.com', password: 'x' });
  return r.status !== 404;
}
