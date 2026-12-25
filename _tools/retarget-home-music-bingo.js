// Point the homepage at the search "music bingo".
//
// WHY (25 Dec 2026, traffic cleanup): Semrush puts "music bingo" at 6,600 US
// searches a month. We rank about 21 for it, and with an inner page
// (musicdoboffbingocards.html), while Mixtape Music Bingo holds #2 with its
// homepage. Our homepage title and description never said "music bingo" first,
// and the description still sold hiring performers, which is moving to
// QuestLinq. This swaps the head tags and the h1 to lead with music bingo, and
// links the What Is Music Bingo page (ranks 4 to 12 for a ~3,600/month cluster).
//
// Idempotent: each swap only fires if the old text is present. No em-dashes in
// anything a visitor or a search result reads (see CLAUDE.md).
//
//   node _tools/retarget-home-music-bingo.js          # dry run
//   node _tools/retarget-home-music-bingo.js --write
const fs = require("fs");
const path = require("path");
const FILE = path.resolve(__dirname, "..", "index.html");
const WRITE = process.argv.includes("--write");

const TITLE = "Music Bingo and Trivia Nights, Ready to Print | Fat City Entertainment";
const DESC = "Music bingo made easy: 250 print-ready cards per game, Spotify playlists, and a free music bingo card generator. Pay once, no monthly fees. Trivia nights too.";
const H1 = "Music Bingo and Trivia Nights: print-ready game packs, a free music bingo card generator, and everything you need to host.";
const LEARN = '<p class="fce-home-learn" style="text-align:center;margin:6px 0 0;">New to it? <a href="/what-is-music-bingo.html">What is music bingo, and how do you play?</a></p>';

const SWAPS = [
  [/<title>[^<]*<\/title>/, `<title>${TITLE.replace(/&/g, "&amp;")}</title>`],
  [/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${TITLE}">`],
  [/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${DESC}">`],
  [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${DESC}">`],
  [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${TITLE}">`],
  [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${DESC}">`],
  [/(<h1 style="text-align:center;font arial-size:21px;">)Professional-grade game packs[^<]*(<\/h1>)/, `$1${H1}$2`],
];

let html = fs.readFileSync(FILE, "utf8");
const before = html;
for (const [re, to] of SWAPS) html = html.replace(re, to);
if (!html.includes('class="fce-home-learn"')) {
  html = html.replace(`${H1}</h1>`, `${H1}</h1>${LEARN}`);
}
const changed = html !== before;
console.log(changed ? "index.html: would change" : "index.html: already up to date");
if (changed && WRITE) { fs.writeFileSync(FILE, html); console.log("written"); }
