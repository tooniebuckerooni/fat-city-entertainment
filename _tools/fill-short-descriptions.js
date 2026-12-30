// Replace meta descriptions that are too short to be useful in a search result.
//
// WHY (30 Dec 2026): Ahrefs' Site Audit flagged "Meta description too short" on
// 35 URLs, which matches exactly the indexable pages at 100 characters or under.
// 12 of them were our own doing: trim-long-descriptions.js used to stop at any
// sentence end past 90 characters (fixed the same day). The other 23 were always
// short.
//
// The wording is hand-written, one per page, in _content/meta-descriptions.json
// (page path -> description), using only facts that are on the page itself.
// Several are old blog posts whose offer has expired, so the text describes the
// page and never the offer. An override only applies while the page's own
// description is still under 110 characters, so a later hand edit is never
// overwritten. Run add-jsonld.js afterwards: the schema copies the description.
//
// og:description and twitter:description get the new text where they matched the
// old one, or where they hold one of the WRONG_SHARE strings: text cloned from a
// different page, or the "$1" bug that turned "$150" into "</title>50".
//
// store/p103 (Christmas Party Music Bingo) is refused on purpose: it brings in
// nearly all sales, and the owner asked that it not be touched.
//
//   node _tools/fill-short-descriptions.js           # dry run
//   node _tools/fill-short-descriptions.js --write
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const MIN = 110, MAX = 158;
const COPY = JSON.parse(fs.readFileSync(path.join(REPO, "_content", "meta-descriptions.json"), "utf8"));
const WRONG_SHARE = [
  /Songs with animals in the title/i,
  /^Discover the official Fat City Trivia and Music Bingo host resources/i,
  /<\/title>/i,
];
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let changed = 0, share = 0, bad = 0;
for (const [rel, next] of Object.entries(COPY)) {
  const file = path.join(REPO, rel);
  if (rel === "store/p103/christmasparty.html") { console.log("REFUSED", rel); bad++; continue; }
  if (next.length < MIN || next.length > MAX) { console.log(`BAD LENGTH ${next.length}: ${rel}`); bad++; continue; }
  if (!fs.existsSync(file)) { console.log("MISSING", rel); bad++; continue; }
  let html = fs.readFileSync(file, "utf8");
  const m = html.match(/<meta name="description" content="([^"]*)">/);
  if (!m) { console.log("NO DESCRIPTION TAG", rel); bad++; continue; }
  if (unesc(m[1]).trim().length >= MIN) continue;
  const oldAttr = m[1];
  html = html.replace(/<meta (name="description"|property="og:description"|name="twitter:description") content="([^"]*)">/g,
    (tag, key, val) => {
      const main = key === 'name="description"';
      if (!main && val !== oldAttr) {
        if (!WRONG_SHARE.some((re) => re.test(unesc(val)))) return tag;
        share++;
      }
      return `<meta ${key} content="${esc(next)}">`;
    });
  changed++;
  if (WRITE) fs.writeFileSync(file, html);
}
console.log(`${WRITE ? "filled" : "would fill"} ${changed} short descriptions (${share} wrong share texts replaced too, ${bad} problems)`);
if (bad) process.exitCode = 1;
