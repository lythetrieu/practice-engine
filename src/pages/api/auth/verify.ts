import { bindings, db } from '../../../lib/server/env';
import { HttpError, postOnly, postRoute } from '../../../lib/server/http';
import { checkCode, normEmail, signIn, withCookies } from '../../../lib/server/auth';
import { passwordMode } from '../../../lib/server/parentPassword';

export const prerender = false;

/** Step 2: the code. Signs in, or (a new email) asks the parent to confirm before the account is made. */
export const POST = postRoute(async ({ request, body }) => {
  if (passwordMode()) throw new HttpError(404, 'Not found.'); // this site signs parents in with a password
  const D = db(), email = normEmail(body.email);
  await checkCode(D, email, body.code);
  const { cookies, pending } = await signIn(D, request, email);
  return withCookies({ ok: true, pending }, cookies);
}, { max: 1024, limiter: () => bindings.AUTH_RL });

export const ALL = postOnly;
