// The light touch for single game pages. Keeps the game's own cover, title, gallery and words.
//   node _tools/light-product-pages.js [p160 ...] [--write]
// Changes only: the description's layout (no dashed lines), real song names, facts that were wrong,
// the share image (the game's own cover) and the search description. Words live in _content/product-light.json.
const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, ".."), WRITE = process.argv.includes("--write");
const ONLY = process.argv.slice(2).filter((a) => /^p\d+$/.test(a));
const DATA = JSON.parse(fs.readFileSync(path.join(REPO, "_content/product-light.json"), "utf8"));
const UP = "/uploads/4/3/3/6/43362499/", SITE = "https://www.fatcityentertainment.com";
const esc = (s) => s.replace(/&(?!amp;|#|\w+;)/g, "&amp;").replace(/"/g, "&quot;");
const amp = (s) => s.replace(/&(?!amp;|#|\w+;)/g, "&amp;");
for (const pid of Object.keys(DATA).filter((k) => /^p\d+$/.test(k) && (!ONLY.length || ONLY.includes(k)))) {
  const d = DATA[pid], dir = path.join(REPO, "store", pid);
  const file = fs.readdirSync(dir).filter((f) => f.endsWith(".html")).map((f) => path.join(dir, f)).find((f) => !/http-equiv="refresh"/i.test(fs.readFileSync(f, "utf8")));
  let s = fs.readFileSync(file, "utf8"); const before = s;
  const at = s.indexOf('id="wsite-com-product-short-description"'), box = s.slice(at, s.indexOf("fce:playlist-slot", at));
  const sp = (box.match(/href="(https:\/\/open\.spotify\.com\/[^"]+)"/) || [])[1] || d.spotify, ap = (box.match(/href="(https:\/\/(?:music|itunes)\.apple\.com\/[^"]+)"/) || [])[1];
  if (!sp || (!ap && !d.spotify)) throw new Error(pid + ": playlist links not found");
  const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  const look = d.look ? `<figure class="fce-look"><picture><source srcset="${UP}${d.look.image}.webp" type="image/webp"><img src="${UP}${d.look.image}.jpg" width="900" height="600" alt="${esc(d.look.alt)}" loading="lazy" decoding="async"></picture><figcaption>${amp(d.look.cap)}</figcaption></figure>` : "";
  const desc = `<div class="paragraph fce-pitch"><p class="fce-pitch__hook">${amp(d.theme)}</p><p>${amp(d.songs)}</p><ul><li>250 randomized music bingo cards, made to print perfectly (landscape) on regular letter paper</li><li>${amp(d.answers)}</li><li>Callsheet</li></ul><p><strong>${d.time}.</strong> Play about 60 seconds of each song. Go for a Line, 4 Corners, or a Blackout! <strong>Or make up your own Bingos!</strong></p><p>Follow the playlist and go: ${a(sp, "Spotify")}${ap ? " or " + a(ap, "Apple Music") : ""}. ${a("https://www.tunemymusic.com/transfer", "Copy it to any other app")}.</p>${d.more ? `<p>${d.more}</p>` : ""}${look}</div>`;
  s = s.replace(/(<div id="wsite-com-product-short-description"[^>]*>)[\s\S]*?<\/div>(\s*<\/div>)/, (_m, x, c) => `${x}\n\t\t\t\t\t\t${desc}${c}`);
  // Pictures of a different game that were left in the gallery.
  for (const w of d.dropGallery || []) s = s.replace(/[ \t]*<a id="wsite-com-product-images-secondary-\d+"[\s\S]*?<\/a>\n?/g, (x) => (x.includes(w) ? "" : x));
  // Only Spotify opens for everyone, so the badge can't promise Apple Music.
  if (!ap) s = s.replace(/(<p class="fce-playlist-badge">)[\s\S]*?<\/p>/, (_m, x) => `${x}<strong>Playlist included.</strong> This pack comes with a ready-made Spotify playlist, so you press play and host. No playlist building, no hunting for songs.</p>`);
  // The checkout works, so the "moving to our new checkout" note stays hidden before the script loads too.
  s = s.replace(/(<p class="ls-pending" style=")(?!display:none)/, "$1display:none;");
  const m = esc(d.meta), cover = `${SITE}${UP}${d.cover}`;
  s = s.replace(/(<meta (?:property="og:|name="twitter:|name=")description" content=")[^"]*/g, (_m, x) => x + m);
  let first = true;
  s = s.replace(/<meta property="og:image" content="[^"]*">\n?/g, () => (first ? ((first = false), `<meta property="og:image" content="${cover}">\n`) : ""));
  s = s.replace(/(<meta name="twitter:image" content=")[^"]*/, (_m, x) => x + cover);
  s = s.replace(/("@type": "Product",[\s\S]{0,400}?"description": )"(?:[^"\\]|\\.)*"/, (_m, x) => x + JSON.stringify(d.meta));
  s = s.replace(/("@type": "Product",[\s\S]{0,900}?"image": )"[^"]*"/, (_m, x) => `${x}"${cover}"`);
  if (/—|&mdash;|-----/.test(desc + d.meta)) throw new Error(pid + ": dash in customer copy");
  if (!fs.existsSync(path.join(REPO, UP, d.cover))) throw new Error("missing " + d.cover);
  console.log(`${s === before ? "same" : WRITE ? "wrote" : "would write"}  ${path.relative(REPO, file)}  (search description ${d.meta.length})`);
  if (WRITE && s !== before) fs.writeFileSync(file, s);
}
