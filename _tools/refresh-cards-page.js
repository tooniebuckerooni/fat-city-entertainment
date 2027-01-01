// Rebuild the body of the music bingo cards landing page from a partial.
//
//   node _tools/refresh-cards-page.js            # dry run
//   node _tools/refresh-cards-page.js --write
//
// _content/pages/<name>.html -> <name>.html, inside the page's own
// .wsite-section-elements, between fce:body markers. The first run replaces the
// old Weebly tables; later runs replace only what sits between the markers. Nav,
// head scripts, the fce:copy questions and the footer are left alone.
// {{pic:stem|alt}} becomes a lazy <picture>, with a .webp source only if the twin exists.
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const UP = "/uploads/4/3/3/6/43362499/";
const TITLE = "Music Bingo Cards: 50 Ready-To-Play Printable Games";
const META = "Printable music bingo cards for bars, parties and fundraisers. 250 different cards, a call sheet and a playlist in every game. Pick a theme and play tonight.";
const IMAGE = "https://www.fatcityentertainment.com" + UP + "music-bingo-cards-3d.jpg";

const file = path.join(REPO, "musicdoboffbingocards.html");
let body = fs.readFileSync(path.join(REPO, "_content/pages/musicdoboffbingocards.html"), "utf8");
if (/—|&mdash;/.test(body + TITLE + META)) throw new Error("em-dash in customer copy");
body = body.replace(/\{\{pic:([^|}]+)\|([^}]+)\}\}/g, (_m, stem, alt) => {
  const img = [".jpg", ".jpeg", ".png"].map((e) => stem + e).find((f) => fs.existsSync(path.join(REPO, UP, f)));
  if (!img) throw new Error("no image " + stem);
  const webp = fs.existsSync(path.join(REPO, UP, stem + ".webp")) ? `<source srcset="${UP}${stem}.webp" type="image/webp">` : "";
  return `<picture>${webp}<img src="${UP}${img}" alt="${alt}" loading="lazy" decoding="async"></picture>`;
});
let s = fs.readFileSync(file, "utf8"); const before = s;
const block = `<!-- fce:body -->\n${body.trim()}\n<!-- /fce:body -->`;
if (s.includes("<!-- fce:body -->")) s = s.replace(/<!-- fce:body -->[\s\S]*?<!-- \/fce:body -->/, () => block);
else {
  const a = s.indexOf('<h1 class="wsite-content-title"', s.indexOf('<div id="wsite-content"')), end = '<div class="wsite-spacer" style="height:23px;"></div>', b = s.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error("page shape changed");
  s = s.slice(0, a) + block + "\n" + s.slice(b);
}
s = s.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${TITLE}</title>`)
  .replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, (_m, a) => a + TITLE)
  .replace(/(<meta (?:property="og:|name="twitter:|name=")description" content=")[^"]*/g, (_m, a) => a + META)
  .replace(/(<meta name="twitter:image" content=")[^"]*/, (_m, a) => a + IMAGE);
let first = true;
s = s.replace(/<meta property="og:image" content="[^"]*">\n?/g, () => { if (!first) return ""; first = false; return `<meta property="og:image" content="${IMAGE}">\n`; });
console.log(`${s === before ? "same" : WRITE ? "wrote" : "would write"} musicdoboffbingocards.html  (title ${TITLE.length}, desc ${META.length})`);
if (WRITE && s !== before) fs.writeFileSync(file, s);
