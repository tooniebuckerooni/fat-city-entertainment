// Refresh a product page's words and pictures from _content/product-stories.json.
//
//   node _tools/refresh-product-pages.js            # dry run, every product listed
//   node _tools/refresh-product-pages.js p136 --write
//
// Owns three things on each page in that file, and nothing else:
//   1. the inside of #wsite-com-product-short-description (the dashed
//      "---------" lists Weebly left behind become one hook and four facts)
//   2. the lead picture, its thumbnail and the share image (with --tiles, also the
//      listing tiles and the sitemap)
//   3. a <!-- fce:story --> section under the product: what the guests get, four
//      steps for the night, a real sample card
// It never touches the price, the buy button, the h1 or the tracklist.
// The title and description go in the head here, and in meta-descriptions.json.
// Idempotent. Run add-jsonld.js --write afterwards.
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const TILES = process.argv.includes("--tiles");
const ONLY = process.argv.slice(2).filter((a) => /^p\d+$/.test(a));
const DATA = JSON.parse(fs.readFileSync(path.join(REPO, "_content/product-stories.json"), "utf8"));
const UP = "/uploads/4/3/3/6/43362499/";
const SITE = "https://www.fatcityentertainment.com";
const SINGLE = "11.99";
const esc = (s) => s.replace(/&(?!amp;|#|\w+;)/g, "&amp;").replace(/"/g, "&quot;");
const has = (f) => fs.existsSync(path.join(REPO, UP, f));
const pagePath = (pid) => {
  const d = path.join(REPO, "store", pid);
  return fs.readdirSync(d).filter((f) => f.endsWith(".html")).map((f) => path.join(d, f))
    .find((f) => !/http-equiv="refresh"/i.test(fs.readFileSync(f, "utf8")));
};
const walk = (d, out = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (/^(_tools|_content|node_modules|\.git)$/.test(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.html$/.test(e.name)) out.push(p);
  }
  return out;
};
const STEPS = [
  ["Print", "Hand everyone a different card."],
  ["Press play", "About a minute of each song is plenty."],
  ["Mark it", "Guests find the song on their card and dab it."],
  ["Win it", "First one line, then two, then a full card."],
];
const pic = (image, alt, w, h, cls) => `<picture><source srcset="${UP}${image}.webp" type="image/webp"><img${cls ? ` class="${cls}"` : ""} src="${UP}${image}.jpg" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></picture>`;

// What's in a bundle: each game with its picture (when it has its own page) and playlists.
const games = (list) => `\n    <ul class="fce-crowds fce-games">\n      ${list.map((g) => {
  const name = g.href ? `<a href="${g.href}"><strong>${g.name}</strong></a>` : `<strong>${g.name}</strong>`;
  const img = g.img ? `<picture><source srcset="${UP}${g.img}-card.webp" type="image/webp"><img src="${UP}${g.img}-card.jpg" width="480" height="320" alt="" loading="lazy" decoding="async"></picture>` : "";
  return `<li>${img}${name}${g.sub ? `<span>${g.sub}</span>` : ""}<span class="fce-games__listen"><a href="${g.spotify}" target="_blank" rel="noopener">Spotify</a> <a href="${g.apple}" target="_blank" rel="noopener">Apple Music</a></span></li>`;
}).join("\n      ")}\n    </ul>`;

for (const pid of Object.keys(DATA).filter((k) => /^p\d+$/.test(k) && (!ONLY.length || ONLY.includes(k)))) {
  const d = DATA[pid], file = pagePath(pid);
  let s = fs.readFileSync(file, "utf8"); const before = s;
  const price = (s.match(/itemprop="price" content="([\d.]+)"/) || [])[1];
  const apple = d.apple || (s.match(/href="(https:\/\/(?:music|itunes)\.apple\.com\/[^"]+)"/) || [])[1];

  // 1. short description
  const listen = d.listen || `Listen first: <a href="${d.spotify}" target="_blank" rel="noopener">Spotify</a> or <a href="${apple}" target="_blank" rel="noopener">Apple Music</a>. Use another app? <a href="https://www.tunemymusic.com/transfer" target="_blank" rel="noopener">Tune My Music</a> copies the playlist over.`;
  if (!d.listen && !apple) throw new Error(pid + ": no Apple Music link on the page");
  const desc = `<div class="paragraph fce-pitch"><p class="fce-pitch__hook">${d.hook}</p><p>${d.intro}</p><ul>${d.gets.map((g) => `<li>${g}</li>`).join("")}</ul><p>${listen}</p></div>`;
  s = s.replace(/(<div id="wsite-com-product-short-description"[^>]*>)[\s\S]*?<\/div>(\s*<\/div>)/, (_m, a, c) => `${a}\n\t\t\t\t\t\t${desc}${c}`);

  // leftovers: a "moving to our new checkout" note showing beside a working buy button, and two dashed stock lines
  if (/checkout\/buy\//.test(s)) s = s.replace(/(<p class="ls-pending" style=")(?!display:none;)/, "$1display:none;");
  s = s.replace("This pack comes with a ready-made Spotify and Apple Music playlists — press play and host.", "This pack comes with ready-made Spotify and Apple Music playlists, so you press play and host.");
  if (d.gets.some((g) => /ready on Spotify$/.test(g))) s = s.replace("ready-made Spotify and Apple Music playlists, so you press", "a ready-made Spotify playlist, so you press").replace("ready-made Spotify &amp; Apple Music playlists.", "a ready-made Spotify playlist.");
  s = s.replace("every music bingo game we make &mdash; this one included &mdash; plus", "every music bingo game we make (this one included), plus");

  // a gallery picture that belongs to another game
  if (d.gallery) s = s.replace(new RegExp(d.gallery.from + "(?:-full|-thumb)?\\.(\\w+)", "g"), (_m, e) => `${d.gallery.to}.${e === "webp" ? "webp" : "png"}`);

  // 2. head
  const t = esc(d.title), m = esc(d.meta);
  s = s.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${t}</title>`);
  s = s.replace(/(<meta (?:property="og|name="twitter):title" content=")[^"]*/g, (_m, a) => a + t);
  s = s.replace(/(<meta (?:property="og:|name="twitter:|name=")description" content=")[^"]*/g, (_m, a) => a + m);

  s = s.replace(/("@type": "Product",[\s\S]{0,400}?"description": )"(?:[^"\\]|\\.)*"/, (_m, a) => a + JSON.stringify(d.meta));

  // 3. lead picture, everywhere the old one was
  if (d.lead) {
    const n = d.lead.image, oldStem = d.lead.old.replace(/\.\w+$/, "");
    for (const f of [n + ".jpg", n + ".webp", n + "-full.jpg", n + "-thumb.jpg", n + "-thumb.webp"]) if (!has(f)) throw new Error(`missing ${UP}${f}`);
    const repoint = (x) => x.split(UP + d.lead.old).join(UP + n + ".jpg").split(UP + oldStem + ".webp").join(UP + n + ".webp")
      .split(UP + d.lead.old.replace(/(\.\w+)$/, "-thumb$1")).join(UP + n + "-thumb.jpg").split(UP + oldStem + "-thumb.webp").join(UP + n + "-thumb.webp");
    s = repoint(s);
    s = s.replace(/(<a href=")[^"]*("[^>]*class="cloud-zoom")/, (_m, a, c) => `${a}${UP}${n}-full.jpg${c}`);
    s = s.replace(/(wsite-com-product-images-main-image"[^>]*alt=")[^"]*/, (_m, a) => a + esc(d.lead.alt));
    // one share image, the product's own. Several pages shared another pack's cover.
    let first = true;
    s = s.replace(/<meta property="og:image" content="[^"]*">\n?/g, () => { if (!first) return ""; first = false; return `<meta property="og:image" content="${SITE}${UP}${n}.jpg">\n`; });
    s = s.replace(/(<meta name="twitter:image" content=")[^"]*/, (_m, a) => `${a}${SITE}${UP}${n}.jpg`);
    // Listing tiles (homepage and storefront included) change only with --tiles,
    // because those pages get their own look and their own yes.
    for (const f of TILES ? [...walk(REPO), path.join(REPO, "sitemap.xml")] : []) {
      if (f === file || f === path.join(REPO, "index.html") || /goldclubplaylists|christmas|[\\/]store[\\/]p\d+[\\/]/i.test(f)) continue; // homepage has its own owner, Christmas stays as is
      const a = fs.readFileSync(f, "utf8"), b = repoint(a);
      if (a !== b) { console.log(`  picture  ${path.relative(REPO, f)}`); if (WRITE) fs.writeFileSync(f, b); }
    }
  }

  // 4. story block
  const st = d.story;
  const story = `<!-- fce:story -->
<section class="fce-story">
  <div class="fce-story__inner">
    ${st.picture ? `<div class="fce-story__pic">${pic(st.picture.image, st.picture.alt, 1080, 720)}</div>\n    ` : ""}<h2>${st.h}</h2>
    ${st.p.map((p) => `<p>${p}</p>`).join("\n    ")}${st.math ? `\n    <p>${st.math.replace("{per}", "$" + (price / (st.count || 50)).toFixed(2)).replace("{single}", "$" + SINGLE)}</p>` : ""}${st.dated ? `\n    <p class="fce-story__date">${st.dated}</p>` : ""}
    <ol class="fce-steps">
      ${(st.steps || STEPS).map(([a, b]) => [a, a === "Mark it" && st.mark ? st.mark : b]).map(([a, b]) => `<li><strong>${a}</strong><span>${b}</span></li>`).join("\n      ")}
    </ol>${st.themes ? `\n    <dl class="fce-themes">\n      ${st.themes.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("\n      ")}\n    </dl>` : ""}${st.games ? games(st.games) : ""}${st.sample ? `\n    <figure class="fce-story__sample"><img src="${UP}${st.sample.image}" width="${st.sample.w}" height="${st.sample.h}" alt="${esc(st.sample.alt)}" loading="lazy" decoding="async"><figcaption>${st.sample.cap}</figcaption></figure>` : ""}${st.themes || st.cta ? `\n    <p class="fce-story__cta"><a class="fce-cta" href="#wsite-com-product-add-to-cart">${st.cta || "Get all 50 games"}</a> <a class="fce-cta-secondary" href="/goldclubplaylists.html">Hear the playlists</a></p>` : ""}
  </div>
</section>
<!-- /fce:story -->
`;
  s = s.replace(/[ \t]*<!-- fce:story -->[\s\S]*?<!-- \/fce:story -->\n/, "");
  const at = [s.indexOf("<!-- fce:tracklist -->"), s.indexOf("<!-- fce:family -->")].filter((i) => i > 0)[0];
  if (!at) throw new Error(pid + ": no slot for the story block");
  const lineStart = s.lastIndexOf("\n", at) + 1;
  s = s.slice(0, lineStart) + "    " + story + s.slice(lineStart);
  if (/—|&mdash;/.test(desc + story + d.title + d.meta)) throw new Error(pid + ": em-dash in customer copy");
  console.log(`${s === before ? "same   " : WRITE ? "wrote  " : "would write"} ${path.relative(REPO, file)}  (desc ${d.meta.length}, title ${d.title.length})`);
  if (WRITE && s !== before) fs.writeFileSync(file, s);
}
