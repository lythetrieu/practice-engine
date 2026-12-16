import { bindings, db } from '../../../lib/server/env';
import { postOnly, postRoute } from '../../../lib/server/http';
import { normEmail, withCookies } from '../../../lib/server/auth';
import { requireHuman } from '../../../lib/server/human';
import { passwordSignIn, passwordSignUp } from '../../../lib/server/parentPassword';
import { sendWelcome } from '../../../lib/server/mail';

export const prerender = false;

/**
 * Parent sign-in with an email and a password (parentPassword.ts).
 * - {email, password} or {step: "signin", email, password}: signs in, in either mode, an account that has a password
 *   (made at sign-up in "password" mode, or added on the account page in "code" mode). The same answer for an unknown
 *   email, no password and a wrong password; 10 wrong passwords in a row lock password sign-in for 15 minutes.
 * - {step: "signup", email, password, parent: true, claim?}: only when pack.yaml accounts.parentSignIn is "password"
 *   (otherwise 404). Makes the account and signs it in. An admin email needs the one-time claim from its invitation link.
 * Signs a student out of this browser. Same per-IP limit (AUTH_RL) and bot check as the email-code sign-in.
 */
export const POST = postRoute(async ({ request, body, url }) => {
  const D = db(), email = normEmail(body.email);
  await requireHuman(request, 'signin', null);
  if (body.step === 'signup') {
    const cookies = await passwordSignUp(D, request, email, body.password, body.parent, body.claim);
    // A welcome note only if a mail sender works; the account does not depend on it.
    await sendWelcome(email, url.origin).catch(() => {});
    return withCookies({ ok: true }, cookies);
  }
  return withCookies({ ok: true }, await passwordSignIn(D, request, email, body.password));
}, { max: 1024, limiter: () => bindings.AUTH_RL });

export const ALL = postOnly;
