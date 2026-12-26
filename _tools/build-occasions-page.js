// Builds /features.html (the Occasions landing page) and /green-room.html.
//
//   node _tools/build-occasions-page.js            # dry run
//   node _tools/build-occasions-page.js --write
//
// Edit _content/copy/occasions.html or _content/copy/green-room.html and re-run.
//
// features.html was the "Featured!" page until 26 Dec 2026. The address stays so
// every old link still lands somewhere useful; the page became "Shop by
// Occasion" and the Green Room thread it hosted moved to its own page. The copy
// carries no prices on purpose, so it is NOT on the re-run-after-repricing list.
//
// The Green Room block (comments baked daily by bake-green-room.js) is lifted
// off whichever page holds it and carried forward on every rebuild, never
// regenerated here, so a rebuild cannot drop a comment.
const fs = require("fs");
const path = require("path");
const { applyMenu } = require("./build-store-menu.js");

const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const SITE = "https://www.fatcityentertainment.com";
const SLOT = "<!-- fce:greenroom-slot -->";
const EMBED = /<!-- fce:greenroom-embed -->[\s\S]*?<!-- \/fce:greenroom-embed -->/;

const PAGES = [
  { slug: "green-room.html", copy: "green-room.html",
    title: "The Green Room: Trivia Hosts Talking Shop",
    description: "Trivia and music bingo hosts compare notes on pay, venues and crowds. Read what others charge and add your own.",
    keywords: "trivia host, game show host, music bingo host" },
  { slug: "features.html", copy: "occasions.html",
    title: "Trivia and Music Bingo Games by Occasion",
    description: "Trivia and music bingo for Christmas, New Year's, Halloween, Valentine's or any night of the week. Download, print and host it yourself.",
    keywords: "christmas trivia, new year's eve trivia, halloween trivia, valentine's trivia, music bingo" },
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const read = (rel) => {
  const f = path.join(REPO, rel);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null;
};

// Exactly one match or stop: a tag that is missing would otherwise leave the
// page advertising its old identity. Function replacer, so "$" is literal.
function swap(html, re, text, what) {
  const n = (html.match(new RegExp(re.source, re.flags + "g")) || []).length;
  if (n !== 1) throw new Error(`${what}: expected 1 match, found ${n}`);
  return html.replace(re, () => text);
}

const shell = read("features.html");
const embed = ((read("green-room.html") || "").match(EMBED) || shell.match(EMBED) || [])[0];
if (!embed) { console.error("PROBLEM: no Green Room block on either page"); process.exit(1); }

let changed = 0;
for (const p of PAGES) {
  const onDisk = read(p.slug);
  let html = onDisk || shell;
  const url = `${SITE}/${p.slug}`, t = esc(p.title), d = esc(p.description);
  html = swap(html, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`, "title");
  html = swap(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`, "canonical");
  html = swap(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`, "og:url");
  html = swap(html, /<meta name="keywords" content="[^"]*">/, `<meta name="keywords" content="${esc(p.keywords)}">`, "keywords");
  html = swap(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${t}">`, "og:title");
  html = swap(html, /<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${t}">`, "twitter:title");
  html = swap(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${d}">`, "description");
  html = swap(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${d}">`, "og:description");
  html = swap(html, /<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${d}">`, "twitter:description");

  let copy = read(`_content/copy/${p.copy}`).trim();
  if (copy.includes(SLOT)) {
    copy = copy.replace(SLOT, () => embed.split(`${SITE}/features.html#`).join(`${SITE}/green-room.html#`));
  }
  // The copy sits in the one .wsite-section-elements of the content area; the
  // wrapper closers and the family strip after it are left exactly as they are.
  html = swap(html,
    /(?<=<div id="wsite-content"[\s\S]{0,600}?<div class="wsite-section-elements">\n)[\s\S]*?(?=\n\t\t\t\t<\/div>\n\t\t\t<\/div>\n\t\t<\/div>\n\t<\/div>\n<\/div>\n<\/div>)/,
    copy, "content");
  html = applyMenu(html, p.slug).html;

  if (html === onDisk) continue;
  changed++;
  console.log(`  ${WRITE ? "wrote" : "would write"}  ${p.slug}`);
  if (WRITE) fs.writeFileSync(path.join(REPO, p.slug), html);
}
console.log(`${WRITE ? "updated" : "would update"}: ${changed} page(s)`);
