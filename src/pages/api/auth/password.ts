import { bindings, db } from '../../../lib/server/env';
import { HttpError, postOnly, postRoute } from '../../../lib/server/http';
import { normEmail, withCookies } from '../../../lib/server/auth';
import { requireHuman } from '../../../lib/server/human';
import { passwordSignIn, passwordSignUp, requirePasswordMode } from '../../../lib/server/parentPassword';
import { sendWelcome } from '../../../lib/server/mail';

export const prerender = false;

/**
 * Parent sign-in with an email and a password (only when pack.yaml accounts.parentSignIn is "password"; otherwise 404).
 * - {step: "signup", email, password, parent: true, claim?}: makes the account and signs it in. An admin email needs
 *   the one-time claim from its invitation link (parentPassword.ts).
 * - {step: "signin", email, password}: signs in (10 wrong passwords in a row lock the account for 15 minutes).
 * Same per-IP limit (AUTH_RL) and bot check as the email-code sign-in.
 */
export const POST = postRoute(async ({ request, body, url }) => {
  requirePasswordMode();
  const D = db(), email = normEmail(body.email);
  await requireHuman(request, 'signin', null);
  if (body.step === 'signup') {
    const cookies = await passwordSignUp(D, request, email, body.password, body.parent, body.claim);
    // A welcome note only if a mail sender works; the account does not depend on it.
    await sendWelcome(email, url.origin).catch(() => {});
    return withCookies({ ok: true }, cookies);
  }
  if (body.step === 'signin') return withCookies({ ok: true }, await passwordSignIn(D, request, email, body.password));
  throw new HttpError(400, 'Unknown step.');
}, { max: 1024, limiter: () => bindings.AUTH_RL });

export const ALL = postOnly;
