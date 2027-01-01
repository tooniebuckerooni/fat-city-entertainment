// Guest bingo pages: a card each guest plays on their own phone, with a printable
// set one tap away (Jan 2027).
//
//   node _tools/build-play-pages.js            # dry run
//   node _tools/build-play-pages.js --write
//
// Each page is two files in _content/play-pages/: <slug>.json (title, squares,
// colours) and <slug>.html (the words under the card). This tool writes them into
// the two specs the site already builds from, so there is no third page builder:
//   * _tools/new-content-pages.json   -> then run new-content-page.js --write --only ...
//   * _content/generator-links.json   -> then run build-generator-links.js --write
// and afterwards, because new-content-page.js keeps the template's head and drops
// what sits above the footer, it finishes each built page (share picture, the
// stylesheet and script, no duplicate brand in the title). So run it twice: once
// before those two tools and once after. Both runs are idempotent.
//
// Why here and not on bingocardgenerator.online: Google pushed that whole site to
// pages 5 to 10 in October 2026 and its own notes say to build nothing new there
// until that lifts. This site ranks, so it does the being-found and the card maker
// does the printing.
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const SITE = "https://www.fatcityentertainment.com";
const DIR = path.join(REPO, "_content/play-pages");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const IMG = (slug, k) => `/images/play/${slug}-${k}`;
const SHADE = { bowl: "#062015", oscars: "#35060f", human: "#17309a" };
const LINK = { bowl: "#0f6b3c", oscars: "#9a1230", human: "#1f3fbf" };
const TINT = { bowl: "#eaf3ec", oscars: "#fbf0e4", human: "#eef2ff" };
// Median squares called before somebody has a line, 1,500 simulated games per
// size, 36-square list, every card different. Full card, ten players: 34.
const LINE = [["4 people", 16], ["10 people", 13], ["25 people", 11], ["50 people", 10]];
const FULL = 34;

const pages = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")));
const SHORT = { "super-bowl-bingo": "Super Bowl", "oscars-bingo": "Oscars", "human-bingo": "human bingo" };

function body(p) {
  const C = p.colours, v = { head: C.head, headink: C.headInk, bg: C.bg, ink: C.ink, mark: C.mark, line: C.line, shade: SHADE[p.theme], link: LINK[p.theme], tint: TINT[p.theme] };
  const style = Object.entries(v).map(([k, x]) => `--${k}:${x}`).join(";");
  const data = { slug: p.slug, game: p.game, page: `${SITE}/${p.slug}.html`, campaign: p.campaign, share: p.share, won: p.won, names: !!p.names, colours: C, decks: p.decks.map(({ id, label, squares }) => ({ id, label, squares })) };
  const words = fs.readFileSync(path.join(DIR, p.slug + ".html"), "utf8")
    .replace("{{bars}}", () => `<div class="fp-bars" role="img" aria-label="${LINE.map(([a, n]) => `${a}: ${n} squares`).join(", ")}">${LINE.map(([a, n]) => `<div><span>${a}</span><b style="width:${Math.round(n / 16 * 100)}%">${n} squares</b></div>`).join("")}</div>`)
    .replace("{{full}}", String(FULL))
    .replace("{{print}}", () => `<div class="fp-print">${p.decks.map((d) => `<a class="fp-btn" href="/cards/${d.print}/">Print ${p.decks.length > 1 ? `"${esc(d.label)}"` : "a set of"} cards</a>`).join("")}</div>`);
  const lists = p.decks.map((d) => `<details class="fp-q"><summary>See all ${d.squares.length} squares${p.decks.length > 1 ? `: ${esc(d.label)}` : ""}</summary><ul class="fp-list">${d.squares.map((s) => `<li>${esc(s)}</li>`).join("")}</ul></details>`).join("\n");
  return `<div class="fp" style="${style}">
<div class="fp-stage">
<div class="fp-art"><img src="${IMG(p.slug, "hero.webp")}" width="1000" height="1100" alt="${esc(p.imgAlt)}" fetchpriority="high"><div class="fp-txt"><h1 class="wsite-content-title">${esc(p.h1)}</h1><p class="fp-lede">${esc(p.lede)}</p></div></div>
<div class="fp-play">
${p.decks.length > 1 ? `<div class="fp-decks" role="group" aria-label="Choose a card">${p.decks.map((d, i) => `<button type="button" data-deck="${d.id}" aria-pressed="${!i}">${esc(d.label)}</button>`).join("")}</div>` : ""}
<div class="fp-card"><noscript>Turn on JavaScript to play here, or print a set below.</noscript></div>
${p.names ? `<form class="fp-ask" hidden><label for="fp-name"></label><input id="fp-name" type="text" maxlength="24" autocomplete="off" placeholder="Who is it?"><button type="submit">Add</button><button type="button" data-act="cancel">Cancel</button><p role="status"></p></form>` : ""}
<div class="fp-win" role="status" hidden></div>
<p class="fp-hint">${esc(p.hint)}</p>
<div class="fp-acts"><button type="button" class="fp-main" data-act="qr">Show the code to the room</button><button type="button" data-act="share">Share my card</button><button type="button" data-act="copy">Copy the link</button><button type="button" data-act="new" style="grid-column:1/-1">Deal me a new card</button></div>
<p class="fp-note" role="status"></p>
</div>
</div>
<div class="fp-qr" role="dialog" aria-modal="true" aria-label="Scan to get your own card" hidden><b>Scan for your own card</b><img src="${IMG(p.slug, "qr.svg")}" width="400" height="400" alt="QR code for this page" loading="lazy"><span>${SITE.replace("https://www.", "")}/${p.slug}</span><button type="button" data-act="qr-close">Back to my card</button></div>
<script type="application/json" class="fp-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
<div class="fp-body">
${words.replace(/<h2 class="wsite-content-title">Questions people ask<\/h2>/, (m) => `${m}\n${lists}`)}
<p>More to play: ${pages.filter((o) => o.slug !== p.slug).map((o) => `<a href="/${o.slug}.html">${SHORT[o.slug]}${/bingo/.test(SHORT[o.slug]) ? "" : " bingo"}</a>`).join(" and ")}.</p>
</div>
</div>`;
}

// 1. page specs
const specFile = path.join(__dirname, "new-content-pages.json");
const specs = JSON.parse(fs.readFileSync(specFile, "utf8"));
for (const p of pages) {
  const s = { _comment: "Written by _tools/build-play-pages.js from _content/play-pages/. Edit those.", slug: p.slug + ".html", template: "printmusicbingocards.html", title: p.title, description: p.description, body: body(p) };
  const i = specs.findIndex((x) => x.slug === s.slug);
  if (i < 0) specs.push(s); else specs[i] = s;
}
// 2. print links
const linkFile = path.join(REPO, "_content/generator-links.json");
const links = JSON.parse(fs.readFileSync(linkFile, "utf8"));
for (const p of pages) for (const d of p.decks) {
  const C = p.colours, l = { slug: d.print, name: d.printTitle, title: d.printTitle, squares: d.squares, theme: "custom", colours: [C.bg, C.ink, C.head, C.headInk, C.head], utm_content: p.campaign, note: "Written by _tools/build-play-pages.js." };
  const i = links.links.findIndex((x) => x.slug === l.slug);
  if (i < 0) links.links.push(l); else links.links[i] = l;
}
// 3. finish built pages
const finish = [];
for (const p of pages) {
  const f = path.join(REPO, p.slug + ".html");
  if (!fs.existsSync(f)) { console.log(`  ${p.slug}: not built yet`); continue; }
  const old = fs.readFileSync(f, "utf8"); let h = old;
  const og = SITE + IMG(p.slug, "og.jpg");
  h = h.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(p.title)}</title>`);
  h = h.replace(/<meta property="og:image[^>]*>\s*/g, "").replace(/<meta name="twitter:image"[^>]*>\s*/g, "");
  h = h.replace(/(<meta property="og:title"[^>]*>)/, (m) => `<meta property="og:image" content="${og}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:image" content="${og}">\n${m}`);
  if (!h.includes("/assets/css/play-pages.css")) h = h.replace("</head>", `<link rel="stylesheet" type="text/css" href="/assets/css/play-pages.css">\n</head>`);
  if (!h.includes("/assets/js/play-card.js")) h = h.replace("</body>", `<script src="/assets/js/play-card.js" defer></script>\n</body>`);
  if (h !== old) finish.push([f, h]);
  console.log(`  ${p.slug}: ${h !== old ? "finishing" : "unchanged"}`);
}
if (WRITE) {
  fs.writeFileSync(specFile, JSON.stringify(specs, null, 2) + "\n");
  fs.writeFileSync(linkFile, JSON.stringify(links, null, 2) + "\n");
  for (const [f, h] of finish) fs.writeFileSync(f, h);
}
console.log(WRITE ? "written" : "DRY RUN, re-run with --write");
