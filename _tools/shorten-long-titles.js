// Shorten page titles that run past what Google shows.
//
// WHY (25 Dec 2026, traffic cleanup): Ahrefs' Site Audit (23 Dec) flagged 101
// titles as too long. Google shows roughly 60 characters of a title, and most
// of ours spend 25 of them on " - Fat City Entertainment". For a title over 60
// characters that ends in the brand, this swaps the ending for " | Fat City" if
// that fits in 60, and otherwise drops it. Titles written without the brand
// ending are left alone: they're hand-written and need a person's eye.
//
// store/p103 (Christmas Party Music Bingo) is skipped on purpose: it brings in
// nearly all sales, and the owner asked that it not be touched.
//
// Second pass (same day): titles still over 60 after the brand came off get a
// hand-written shorter title from _content/short-titles.json (page path -> title),
// searched words first. An override only applies while the page's title is still
// over 60, so a later hand edit to a short title is never overwritten.
//
// Only the <title> changes; og:title and twitter:title keep the full name.
// Idempotent. Skips redirect stubs and noindex pages.
//
//   node _tools/shorten-long-titles.js           # dry run
//   node _tools/shorten-long-titles.js --write
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const MAX = 60;
const SKIP_DIRS = new Set([".git", "_tools", "_content", "admin", "node_modules"]);
const SKIP_FILES = new Set(["store/p103/christmasparty.html"]);
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const OVERRIDES = JSON.parse(fs.readFileSync(path.join(REPO, "_content", "short-titles.json"), "utf8"));
const BRAND = /\s+[-|\u2013\u2014]\s+Fat City Entertainment\s*$/;
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith(".html")) files.push(p);
  }
})(REPO);
let changed = 0, stillLong = 0;
const rows = [];
for (const f of files) {
  const rel = path.relative(REPO, f).split(path.sep).join("/");
  if (SKIP_FILES.has(rel)) continue;
  let html = fs.readFileSync(f, "utf8");
  if (html.includes('http-equiv="refresh"') || /<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
  const m = html.match(/<title>([^<]*)<\/title>/);
  if (!m) continue;
  const t = unesc(m[1]).trim();
  if (t.length <= MAX) continue;
  let next;
  if (OVERRIDES[rel]) next = OVERRIDES[rel];
  else if (BRAND.test(t)) {
    const base = t.replace(BRAND, "").trim();
    next = (base + " | Fat City").length <= MAX ? base + " | Fat City" : base;
  } else continue;
  if (next.length > MAX) stillLong++;
  html = html.replace(m[0], `<title>${esc(next)}</title>`);
  changed++;
  rows.push([rel, t, next]);
  if (WRITE) fs.writeFileSync(f, html);
}
if (!WRITE) rows.slice(0, 6).forEach(([r, a, b]) => console.log(r + "\n   " + a + "\n -> " + b));
if (process.argv.includes("--json")) fs.writeFileSync(process.argv[process.argv.indexOf("--json") + 1], JSON.stringify(rows));
console.log(`${WRITE ? "shortened" : "would shorten"} ${changed} titles (${stillLong} still over ${MAX} after dropping the brand)`);
