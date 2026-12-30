// Shorten meta descriptions that run past what Google shows.
//
// WHY (25 Dec 2026, traffic cleanup): Ahrefs' weekly Site Audit (23 Dec) flagged
// "Meta description too long" on 105 URLs. Google cuts a description at about
// 155-160 characters, so the end of each of these never shows in search, and
// it's often the line that sells (the Spotify/Apple Music line, the price).
// This trims each one to 158 characters at the end of a whole sentence, so the
// shown text reads finished. Where no sentence ends late enough to keep a
// useful description (110+ characters), it cuts at the last word and adds "...".
// The floor was 90 until 30 Dec 2026: that left 12 pages at 90 to 100 characters,
// and Ahrefs then flagged them as "Meta description too short". Those 12 were
// rewritten by hand in _content/meta-descriptions.json (fill-short-descriptions.js).
// og:description and twitter:description get the same text only where they
// matched the old description, so a deliberately different share text stays.
//
// Run it AFTER the other meta tools (fix-page-meta.js, fix-blog-meta.js,
// add-jsonld.js), since some of them allow a longer description on purpose.
// Idempotent: a description already at 158 or under is left alone. Skips
// redirect stubs and noindex pages.
//
//   node _tools/trim-long-descriptions.js           # dry run
//   node _tools/trim-long-descriptions.js --write
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const MAX = 158;
const MIN = 110; // Ahrefs flags roughly 100 and under as too short
const SKIP = new Set([".git", "_tools", "_content", "admin", "node_modules"]);

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function shorten(t) {
  if (t.length <= MAX) return t;
  const head = t.slice(0, MAX + 1);
  let cut = -1;
  const re = /[.!?](?=\s|$)/g;
  let m;
  while ((m = re.exec(head))) {
    // "free vs. paid", "St. Patrick's": a period after an abbreviation isn't an end.
    if (/\b(vs|e\.g|i\.e|St|Mr|Mrs|Dr|No|approx)$/i.test(head.slice(0, m.index))) continue;
    if (m.index + 1 <= MAX) cut = m.index + 1;
  }
  if (cut >= MIN) return t.slice(0, cut).trim();
  const w = t.slice(0, MAX - 3).replace(/\s+\S*$/, "").replace(/[\s,;:]+$/, "");
  return w + "...";
}

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) files.push(p);
  }
})(REPO);

let changed = 0, sentence = 0, words = 0;
for (const f of files) {
  let html = fs.readFileSync(f, "utf8");
  if (html.includes('http-equiv="refresh"') || /<meta name="robots" content="[^"]*noindex/i.test(html)) continue;
  const m = html.match(/<meta name="description" content="([^"]*)">/);
  if (!m) continue;
  const oldT = unesc(m[1]);
  if (oldT.length <= MAX) continue;
  const newT = shorten(oldT);
  newT.endsWith("...") ? words++ : sentence++;
  const oldAttr = m[1], newAttr = esc(newT);
  for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    html = html.split(`<meta ${tag} content="${oldAttr}">`).join(`<meta ${tag} content="${newAttr}">`);
  }
  changed++;
  if (!WRITE && changed <= 5) console.log(path.relative(REPO, f), "\n  ", newT);
  if (WRITE) fs.writeFileSync(f, html);
}
console.log(`${WRITE ? "trimmed" : "would trim"} ${changed} pages (${sentence} at a sentence end, ${words} at a word with "...")`);
