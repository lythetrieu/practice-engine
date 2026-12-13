#!/usr/bin/env node
// Crawls a site: every page in /sitemap-0.xml plus the same-host links found on them. Exit 1 on any 4xx/5xx.
//   node scripts/linkcheck.mjs https://your-site.example
const BASE = (process.argv[2] || '').replace(/\/+$/, '');
if (!BASE) { console.error('Usage: node scripts/linkcheck.mjs <site url>'); process.exit(2); }
const seen = new Map(), queue = ['/'];
const sm = await (await fetch(BASE + '/sitemap-0.xml')).text();
for (const m of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) queue.push(new URL(m[1]).pathname);
const from = new Map();
while (queue.length) {
  const p = queue.shift(); if (seen.has(p)) continue;
  let r; for (let k = 0; k < 4; k++) { try { r = await fetch(BASE + p, { redirect: 'manual' }); break; } catch { await new Promise((z) => setTimeout(z, 800)); } } if (!r) { seen.set(p, 'ERR'); continue; } seen.set(p, r.status);
  if (r.status !== 200 || !(r.headers.get('content-type') || '').includes('html')) continue;
  const html = await r.text();
  for (const m of html.matchAll(/(?:href|src)="([^"#]*)(?:#[^"]*)?"/g)) {
    let u = m[1]; if (!u || /^(mailto:|tel:|data:|javascript:)/.test(u)) continue;
    let url; try { url = new URL(u, BASE + p); } catch { continue; }
    if (url.origin !== new URL(BASE).origin) continue;
    const q = url.pathname; if (!from.has(q)) from.set(q, p);
    if (!seen.has(q) && !queue.includes(q)) queue.push(q);
  }
}
const bad = [...seen].filter(([, s]) => s >= 400);
const redirects = [...seen].filter(([, s]) => s >= 300 && s < 400);
console.log('checked', seen.size, 'bad', bad.length, 'redirects', redirects.length);
for (const [p, s] of bad) console.log(s, p, '<-', from.get(p));
for (const [p, s] of redirects) console.log(s, p, '<-', from.get(p));
process.exit(bad.length ? 1 : 0);
