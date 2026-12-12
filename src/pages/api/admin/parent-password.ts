import { adminNotFound, adminPost } from '../../../lib/server/admin';
import { normEmail } from '../../../lib/server/auth';
import { db } from '../../../lib/server/env';
import { requirePasswordMode, resetParentPassword } from '../../../lib/server/parentPassword';

export const prerender = false;

/**
 * A new password for a parent who forgot theirs (sites with parent passwords only). An admin with a fresh session
 * types the parent's email; the answer carries the new password once, to pass on to the parent. Every session of
 * that account ends.
 */
export const POST = adminPost(async ({ body }) => {
  requirePasswordMode();
  return { password: await resetParentPassword(db(), normEmail(body.email)) };
});

export const ALL = adminNotFound;
