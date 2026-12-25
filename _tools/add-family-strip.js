// Cross-promo "Fat City family" strip: links Fat City to its sister sites
// (Bingo Card Generator, Triv 101, WordJab) and its brand LinkedIn and
// Pinterest pages, just above the footer on every real page.
// Idempotent; re-run after editing _content/copy/family-strip.html.
//
//   node _tools/add-family-strip.js            # dry run
//   node _tools/add-family-strip.js --write
//   node _tools/add-family-strip.js --remove --write
//
// "Real page" = links assets/css/site-extras.css and has the Weebly
// <div class="footer-wrap">. Styles: .fce-family in assets/css/site-extras.css.
// QuestLinq joins the strip once questlinq.com serves its site (Dec 25 2026
// it showed a parked registrar page).

const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const REMOVE = process.argv.includes("--remove");
const OPEN = "<!-- fce:family -->";
const CLOSE = "<!-- /fce:family -->";
const ANCHOR = '<div class="footer-wrap">';
const SKIP = new Set(["_tools", "_content", "node_modules", ".git", ".claude"]);

const partial = fs.readFileSync(path.join(REPO, "_content/copy/family-strip.html"), "utf8").trim();
const block = `${OPEN}\n${partial}\n${CLOSE}\n`;
const re = new RegExp(`${OPEN}[\\s\\S]*?${CLOSE}\\n?`);

function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

let touched = 0, noAnchor = 0;
for (const file of walk(REPO)) {
  const html = fs.readFileSync(file, "utf8");
  if (!html.includes("assets/css/site-extras.css")) continue;
  let next;
  if (REMOVE) {
    if (!re.test(html)) continue;
    next = html.replace(re, "");
  } else if (re.test(html)) {
    next = html.replace(re, block);
  } else {
    const i = html.indexOf(ANCHOR);
    if (i < 0) { noAnchor++; continue; }
    next = html.slice(0, i) + block + "    " + html.slice(i);
  }
  if (next === html) continue;
  touched++;
  if (WRITE) fs.writeFileSync(file, next);
}
console.log(`${WRITE ? "wrote" : "would touch"} ${touched} file(s); ${noAnchor} real page(s) have no footer-wrap and were left alone`);
if (!WRITE) console.log("(dry run, pass --write to apply)");
