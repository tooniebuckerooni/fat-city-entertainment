// The light touch for bundle pages. Keeps each bundle's own cover, title, gallery and words.
//   node _tools/light-bundle-pages.js [--write]
// Only tidies dashed lists, fixes what was wrong, and makes a shared link show the bundle's own cover.
// Each edit is [old text, new text]. Re-running changes nothing.
const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, ".."), WRITE = process.argv.includes("--write");
const SITE = "https://www.fatcityentertainment.com/uploads/4/3/3/6/43362499/";
const dot = (n) => new RegExp(`(<li><strong>${n}</strong>) (?:—|&mdash;) (.)`);
const colon = (names) => names.map((n) => [dot(n), (_m, a, c) => `${a}: ${c}`]);
const RENEW = " It renews monthly after that unless you cancel.";
const dashes = [/\n?<p(?: dir="ltr")?>-{20,}<\/p>/g, ""];
const pairs = [/<p(?: dir="ltr")?>(?:<strong>|<i>)([^<]+)(?:<\/strong>|<\/i>)<\/p>\s*<p(?: dir="ltr")?>(?:<strong>|<b> <\/b>)?(<a [^>]*>)(?:- )?(Spotify<\/a>)(?:&nbsp;-&nbsp;| - | <b>- <\/b>)(<a [^>]*>Apple<\/a>)(?:<\/strong>)?<\/p>/g, (_m, n, a, b, c) => `<p><strong>${n}:</strong> ${a}${b} - ${c}</p>`];
const PAGES = {
  "p147/decades.html": { cover: "music-bingo-decades-5-pack.jpeg", meta: "A great set you'll come back to time-and-again. Take your guests through the ages with the 60s, 70s, 80s, 90s and 2000s, one game at a time.", edits: [dashes, pairs, ["a different decades of music", "a different decade of music"]] },
  "p162/Word_Games_-_3_Pack.html": { cover: "word-games-3-pack.png", meta: "3 different music bingo games with word jumbles within them! Anagrams, Antonyms and Acronyms, with 250 printable cards each.", edits: [dashes, pairs, ["Music Bingo Cards - Made to print perfectly (horizontal/landscape) on regular sized letter paper", "Music Bingo Cards (each game), made to print perfectly (landscape) on regular letter paper"]] },
  "p108/entertainerspack.html": { cover: "music-bingo-entertainers-3-pack.jpeg", meta: "3 sweet games to add to your repertoire: Video Games, TV Shows and Movie Soundtracks. Up to 250 printable music bingo cards each.", edits: [[/<p dir="ltr"><b>Amazon Prime: [\s\S]*?<\/p>\n?/, ""]] },
  "p155/holidays.html": { cover: "music-bingo-holidays-6-pack.jpeg", meta: "Six holiday music bingo games in one download, one for each occasion worth throwing a night for, from Valentine's Day to Christmas.", edits: [[/for the nights we do not cover\.(?! It renews)/, () => "for the nights we do not cover." + RENEW]] },
  "p127/moviesoundtracks3pack.html": { cover: "music-bingo-movie-soundtracks-3-pack.jpeg", meta: "Can you remember the movie from its theme song? 3 music bingo games for your cinema-loving friends, with ready-made playlists.", edits: [] },
  "p101/theyearwas4pack.html": { cover: "music-bingo-the-year-was-5-pack.jpeg", meta: "Five years of devastatingly good music in one starter pack: 1983, 1992, 2001, 2009 and 2022. Music bingo games ready to print and play.", edits: [] },
  "p165/aroundtheworldpack.html": { cover: "around-the-world-and-beyond.png", meta: "Four travel-themed music bingo games in one download: Road Trip!, Cities, Countries and Out of This World. 250 cards each, with playlists.", edits: [...colon(["Road Trip!", "Cities", "Countries", "Out of This World"]), ['from "Spaceman!" to "Kryptonite."', 'from "Spaceman" to "Star Wars."']] },
  "p166/partystarterpack.html": { cover: "music-bingo-party-starter-4-pack.jpeg", meta: "Four games for a room that came to have fun, not to be tested: Life's A Beach, Stadium Songs, Disco and Food Fight. 250 cards each.", edits: colon(["Life's A Beach", "Stadium Songs", "Disco", "Food Fight"]) },
  "p168/thingsinsongs.html": { cover: "things-in-songs-5pack.png", meta: "Your crowd will swear they know them all until they're stuck on the third row. Colors, Body Parts, Food Fight, Zoo Rock and Numbers bingo.", edits: [...colon(["Colors", "Body Parts", "Food Fight", "Zoo Rock", "Numbers"]), ["in their titles &mdash; Colors", "in their titles: Colors"]] },
  "p130/SilverClub.html": { cover: "music-bingo-silver-club-promo.png", edits: [["full collection — ready", "full collection, ready"], ["before it's added — most competitors", "before it's added. Most competitors"], ["per game — reliable enough", "per game, reliable enough"], [/running a night that packs the room\.(?! The free month)/, () => "running a night that packs the room. The free month renews monthly after that unless you cancel."]] },
  "p131/BronzeClub.html": { cover: "music-bingo-bronze-starter-pack-promo.png", edits: [["2023–2024 sales — not a guess", "2023 and 2024 sales, not a guess"], ["</a> — a one-time code, nothing to cancel — and <strong>", "</a> (a one-time code, nothing to cancel) and <strong>"], ["per game — reliable enough", "per game, reliable enough"]] },
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
for (const [rel, d] of Object.entries(PAGES)) {
  const file = path.join(REPO, "store", rel), before = fs.readFileSync(file, "utf8");
  const at = before.indexOf('id="wsite-com-product-short-description"'), end = before.indexOf("<!-- /fce:playlist-slot -->", at);
  let box = before.slice(at, end);
  for (const [a, b] of d.edits) box = box.replace(a, b);
  box = box.replace("comes with a ready-made Spotify and Apple Music playlists — press play and host.", "comes with ready-made Spotify and Apple Music playlists, so you press play and host.");
  if (/ — | &mdash; |-{20,}/.test(box)) throw new Error(rel + ": dash left in the description");
  let s = before.slice(0, at) + box + before.slice(end), first = true;
  if (!fs.existsSync(path.join(REPO, "uploads/4/3/3/6/43362499", d.cover))) throw new Error("missing " + d.cover);
  s = s.replace(/<meta property="og:image" content="[^"]*">\n?/g, () => (first ? ((first = false), `<meta property="og:image" content="${SITE}${d.cover}">\n`) : ""));
  s = s.replace(/(<meta name="twitter:image" content=")[^"]*/, (_m, x) => x + SITE + d.cover);
  // The checkout works, so the "moving to our new checkout" note stays hidden before the script loads too.
  s = s.replace(/(<p class="ls-pending" style=")(?!display:none)/, "$1display:none;");
  if (d.meta) {
    s = s.replace(/(<meta (?:property="og:|name="twitter:|name=")description" content=")[^"]*/g, (_m, x) => x + esc(d.meta));
    s = s.replace(/("@type": "Product",[\s\S]{0,400}?"description": )"(?:[^"\\]|\\.)*"/, (_m, x) => x + JSON.stringify(d.meta));
  }
  console.log(`${s === before ? "same" : WRITE ? "wrote" : "would write"}  store/${rel}${d.meta ? "  (" + d.meta.length + ")" : ""}`);
  if (WRITE && s !== before) fs.writeFileSync(file, s);
}
