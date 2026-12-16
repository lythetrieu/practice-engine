/* Parent passwords. Two uses, set by pack.yaml `accounts.parentSignIn`:
   - "code" (default): a parent signs in with an emailed code and may add a password on the account page, next to the
     code, never instead of it. The code is also the way back in when the password is forgotten.
   - "password": for a site that cannot send email yet. A parent signs up and signs in with email and password; nothing
     is mailed and the email address is not proven. The parent confirms they are a parent or guardian, 18 or older,
     when they make the account (no pending step). A forgotten password is reset by an admin
     (POST /api/admin/parent-password/), since a self-service reset needs email.
   Both:
   - Hashing as for student logins (password.ts): HMAC under PASSWORD_PEPPER, then PBKDF2; rehashed on sign-in when
     PASSWORD_ITERATIONS goes up. A copy of the database alone can't be used to test guesses without the secret.
   - Lockout as for student logins: 10 wrong passwords in a row lock password sign-in for that account for 15 minutes
     (in "code" mode the emailed code still works). Each try is counted before the password is compared, in one
     statement, so parallel guesses can't share a try. An unknown email, an account with no password and a wrong
     password spend the same hashing time and get the same answer, so the form can't tell who has an account.
   - A connection gets PER_CONNECTION tries a day; the bot check (human.ts) and AUTH_RL run in the route.
   - Setting or changing a password on the account page needs a fresh session (requireFreshParent); every other
     session of the account ends, and the parent gets an email when a mail sender works.
   - "Confirm it's you" before an account change (auth.ts REAUTH_MINUTES) takes the password again in "password" mode
     (reauth.ts).
   - Admin emails (ADMIN_EMAILS) in "password" mode: the email is not proven, so the first person to sign up with an
     admin's address would get the admin area. An admin email signs up only with a one-time claim link the owner makes
     with `npm run admin:claim -- <email>` (scripts/admin-claim.mjs): its SHA-256 sits in meta under
     admin_claim:<email> with an expiry, and sign-up deletes it.
   Columns: users.password_hash, login_fails, locked_until (migration 0004). */
import { config } from '../../pack';
import { clearCookie, randomToken, sha256, startSession, STUDENT_COOKIE, type User } from './auth';
import { isAdminEmail } from './admin';
import { underDailyCap } from './caps';
import { now, type D1Database } from './env';
import { HttpError, limitKey } from './http';
import { sendPasswordSet } from './mail';
import { hashSecret, needsRehash, verifySecret } from './password';

export const PARENT_PW_MIN = 10, PARENT_PW_MAX = 200;
const MAX_FAILS = 10, LOCK_MS = 15 * 60_000, PER_CONNECTION = 50;
const later = (ms: number) => new Date(Date.now() + ms).toISOString();

/** True when this site's parents sign in with a password only (pack.yaml accounts.parentSignIn). */
export const passwordMode = () => config.accounts.parentSignIn === 'password';
export function requirePasswordMode(): void {
  if (!passwordMode()) throw new HttpError(404, 'Not found.');
}

const wrong = () => passwordMode()
  ? 'That email and password don’t match. Check both and try again.'
  : 'That email and password don’t match. Check them, or sign in with a code sent to your email.';
const locked = () => passwordMode()
  ? 'Too many wrong passwords. Try again in 15 minutes.'
  : 'Too many wrong passwords. Wait 15 minutes, or sign in with a code sent to your email.';

/** A usable new password, or a 400 saying what is wrong. */
export function checkNewPassword(v: unknown, email = ''): string {
  if (typeof v !== 'string' || !v) throw new HttpError(400, 'Enter a password.');
  const p = v.normalize('NFKC');
  if ([...p].length < PARENT_PW_MIN) throw new HttpError(400, `Use a password of at least ${PARENT_PW_MIN} characters.`);
  if (p.length > PARENT_PW_MAX) throw new HttpError(400, `That password is too long (${PARENT_PW_MAX} characters at most).`);
  const low = p.toLowerCase(), local = email.split('@')[0].toLowerCase();
  if (email && (low === email.toLowerCase() || (local.length >= 4 && low.includes(local))))
    throw new HttpError(400, 'Don’t use your email address in the password.');
  if (new Set(p).size < 3 || /^(0123456789|1234567890|password\d*|qwertyuiop)$/i.test(p))
    throw new HttpError(400, 'That password is too easy to guess. Try a few words together.');
  return p;
}
const given = (v: unknown) => {
  if (typeof v !== 'string' || !v || v.length > PARENT_PW_MAX) throw new HttpError(400, 'Enter your password.');
  return v.normalize('NFKC');
};

let dummy: Promise<string> | null = null;
interface Row { id: string; password_hash: string | null; locked_until: string | null }

/**
 * Checks a parent's password with the lockout. `row` is the account as read; throws on a wrong password or a lock.
 * On success the count is cleared, and an old-style hash is redone.
 */
async function check(D: D1Database, row: Row | null, password: string): Promise<void> {
  if (row?.locked_until && row.locked_until > now()) throw new HttpError(429, locked());
  if (!row?.password_hash) {
    await verifySecret(password, await (dummy ??= hashSecret(randomToken())));
    throw new HttpError(400, wrong());
  }
  const t = now();
  // Spend the try first (see student.ts studentLogin): only for the password that was read.
  const spent = await D.prepare(`UPDATE users
      SET login_fails = CASE WHEN locked_until <= ?3 THEN 1 ELSE login_fails + 1 END,
        locked_until = CASE WHEN (CASE WHEN locked_until <= ?3 THEN 1 ELSE login_fails + 1 END) >= ?4 THEN ?5
          WHEN locked_until <= ?3 THEN NULL ELSE locked_until END
    WHERE id = ?1 AND password_hash = ?2 AND (locked_until IS NULL OR locked_until <= ?3) RETURNING login_fails`)
    .bind(row.id, row.password_hash, t, MAX_FAILS, later(LOCK_MS)).first<{ login_fails: number }>();
  if (!spent) {
    const r = await D.prepare('SELECT locked_until FROM users WHERE id = ?1').bind(row.id).first<{ locked_until: string | null }>();
    if (r?.locked_until && r.locked_until > t) throw new HttpError(429, locked());
    throw new HttpError(400, wrong()); // the password was changed meanwhile
  }
  if (!(await verifySecret(password, row.password_hash))) throw new HttpError(400, wrong());
  await D.batch([
    D.prepare('UPDATE users SET login_fails = 0, locked_until = NULL WHERE id = ?1 AND password_hash = ?2').bind(row.id, row.password_hash),
    ...(needsRehash(row.password_hash) ? [D.prepare('UPDATE users SET password_hash = ?3 WHERE id = ?1 AND password_hash = ?2').bind(row.id, row.password_hash, await hashSecret(password))] : []),
  ]);
}

/** "password" mode: makes a parent account with a password and signs it in. The parent has confirmed they are a parent or guardian. */
export async function passwordSignUp(D: D1Database, request: Request, email: string, passwordIn: unknown, parent: unknown, claim?: unknown): Promise<string[]> {
  requirePasswordMode();
  if (parent !== true) throw new HttpError(400, 'Please confirm that you are a parent or guardian, 18 or older.');
  const password = checkNewPassword(passwordIn, email);
  const id = randomToken(16), at = now(), hash = await hashSecret(password);
  const insert = D.prepare('INSERT INTO users (id, email, consent_at, created_at, seen_at, password_hash) VALUES (?1, ?2, ?3, ?3, ?3, ?4) ON CONFLICT(email) DO NOTHING')
    .bind(id, email, at, hash);
  let made;
  if (isAdminEmail(email)) {
    // The claim is spent in the same batch as the insert: the DELETE only matches an unexpired claim with this hash.
    const key = `admin_claim:${email}`, token = typeof claim === 'string' && /^[A-Za-z0-9_-]{20,100}$/.test(claim) ? claim : '';
    const [spent, ins] = await D.batch([
      D.prepare("DELETE FROM meta WHERE key = ?1 AND substr(value, 1, 64) = ?2 AND substr(value, 66) > ?3").bind(key, await sha256(token || randomToken()), at),
      insert,
    ]);
    if (!spent.meta.changes) {
      if (ins.meta.changes) await D.prepare('DELETE FROM users WHERE id = ?1').bind(id).run();
      throw new HttpError(403, 'This email needs an invitation link from the site owner to sign up.');
    }
    made = ins;
  } else made = await insert.run();
  if (!made.meta.changes) throw new HttpError(409, 'There is already an account for this email. Sign in instead.');
  return [await startSession(D, request, id), clearCookie(STUDENT_COOKIE)];
}

/** Signs a parent in with their email and password (either mode); also signs a student out of this browser. */
export async function passwordSignIn(D: D1Database, request: Request, email: string, passwordIn: unknown): Promise<string[]> {
  const password = given(passwordIn);
  if (!(await underDailyCap(D, `pw_from_${await sha256(limitKey(request))}`, PER_CONNECTION, now())))
    throw new HttpError(429, passwordMode() ? 'Too many sign-in tries from this connection today. Try again tomorrow.'
      : 'Too many sign-in tries from this connection today. Sign in with a code sent to your email.');
  const row = await D.prepare('SELECT id, password_hash, locked_until FROM users WHERE email = ?1').bind(email).first<Row>();
  await check(D, row, password);
  return [await startSession(D, request, row!.id), clearCookie(STUDENT_COOKIE)];
}

/** "Confirm it's you" for a signed-in parent: their password again. */
export async function confirmPassword(D: D1Database, userId: string, passwordIn: unknown): Promise<void> {
  const password = given(passwordIn);
  const row = await D.prepare('SELECT id, password_hash, locked_until FROM users WHERE id = ?1').bind(userId).first<Row>();
  await check(D, row, password);
}

/** Whether this account has a password (the account page shows "Add" or "Change"). */
export async function hasParentPassword(D: D1Database, userId: string): Promise<boolean> {
  try { return !!(await D.prepare('SELECT password_hash AS h FROM users WHERE id = ?1').bind(userId).first<{ h: string | null }>())?.h; }
  catch { return false; }   // before migration 0004
}

/** Sets or changes the password of a fresh session's parent; ends the account's other sessions; emails the parent. */
export async function setParentPassword(D: D1Database, user: User, raw: unknown, origin: string): Promise<{ changed: boolean }> {
  const password = checkNewPassword(raw, user.email);
  const had = await hasParentPassword(D, user.id), hash = await hashSecret(password);
  await D.batch([
    D.prepare('UPDATE users SET password_hash = ?2, login_fails = 0, locked_until = NULL WHERE id = ?1').bind(user.id, hash),
    D.prepare('DELETE FROM sessions WHERE user_id = ?1 AND id != ?2').bind(user.id, user.sid),
  ]);
  try { await sendPasswordSet(user.email, had, origin); } catch (e) { console.error('password mail', e instanceof Error ? e.message : e); }
  return { changed: had };
}

/** Admin reset ("password" mode): a new readable password for the account with `email`; every session of that account ends. */
export async function resetParentPassword(D: D1Database, email: string): Promise<string> {
  const row = await D.prepare('SELECT id FROM users WHERE email = ?1').bind(email).first<{ id: string }>();
  if (!row) throw new HttpError(404, 'No account with that email.');
  const words = ['amber', 'basil', 'cedar', 'delta', 'ember', 'fern', 'garnet', 'harbor', 'indigo', 'jade', 'kayak', 'lotus', 'maple', 'nova', 'orbit', 'pebble'];
  const r = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const password = `${words[r(16)]}-${words[r(16)]}-${words[r(16)]}-${randomToken(6)}`;
  await D.batch([
    D.prepare('UPDATE users SET password_hash = ?2, login_fails = 0, locked_until = NULL WHERE id = ?1').bind(row.id, await hashSecret(password)),
    D.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(row.id),
  ]);
  return password;
}
