-- Parent passwords, for packs with accounts.parentSignIn: password (src/lib/server/auth.ts passwordSignIn).
-- Empty for parents who sign in with an email code. Same hashing and lockout as student logins.
ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN login_fails INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TEXT;
