// A one-time invitation link for an admin's own account, on sites where parents sign in with a password (pack.yaml
// accounts.parentSignIn: password). The email there is not proven, so an admin address (ADMIN_EMAILS) can only sign
// up through this link. It works once, for 7 days.
//   npm run admin:claim -- you@example.com            (the live database)
//   npm run admin:claim -- you@example.com --local    (the local one, for `npm run dev`; add --port=4330 if not 4321)
// Prints the link; open it, choose a password, and the admin account is made.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import yaml from 'js-yaml';

const args = process.argv.slice(2), local = args.includes('--local');
const email = (args.find((a) => !a.startsWith('--')) || '').trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Usage: npm run admin:claim -- <email> [--local]'); process.exit(1); }
// The pack, as scripts/pack.mjs picks it: --pack=, else PACK, else its DEFAULT_PACK.
const pack = (args.find((a) => a.startsWith('--pack=')) || '').slice(7) || process.env.PACK
  || readFileSync('scripts/pack.mjs', 'utf8').match(/DEFAULT_PACK = '([^']+)'/)[1];
const site = yaml.load(readFileSync(`packs/${pack}/pack.yaml`, 'utf8')).site || {};
const token = randomBytes(24).toString('base64url');
const hash = createHash('sha256').update(token).digest('hex');
const until = new Date(Date.now() + 7 * 86_400_000).toISOString();
const sql = `INSERT OR REPLACE INTO meta (key, value) VALUES ('admin_claim:${email.replace(/'/g, "''")}', '${hash}|${until}')`;
execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', local ? '--local' : '--remote', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
const port = (args.find((a) => a.startsWith('--port=')) || '').slice(7) || '4321';
const base = local ? `http://localhost:${port}` : String(site.url || '').replace(/\/$/, '');
console.log(`Admin invitation for ${email} (works once, until ${until.slice(0, 10)}):\n${base}/account/?claim=${token}&email=${encodeURIComponent(email)}`);
