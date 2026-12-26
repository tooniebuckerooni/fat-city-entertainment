// The site's top menu. ONE definition, written into every page that carries it.
//
//   node _tools/build-store-menu.js            # dry run
//   node _tools/build-store-menu.js --write
//
// To change the menu, edit MENU below and re-run. Never edit it on a page.
//
// WHY ONE TOOL (26 Dec 2026). The menu is hard-coded on 520-odd pages, twice on
// each (desktop and phone). It used to be owned by sixteen small tools that each
// inserted, renamed or removed one item by anchoring on its neighbours. This one
// replaces the whole <ul class="wsite-menu-default"> instead, so the result
// never depends on what was there before: an old menu from a stale branch, a
// cloned shell and an up-to-date page all come out identical. The old tools
// (add-*-nav, rename-*-nav, *-bcg-nav-* and friends) find nothing to change in
// this markup and are out of the Monday check. Don't extend them.
//
// THE MARKUP IS WEEBLY'S ON PURPOSE. files/theme/custom.js adds the phone carets
// by looking for li.wsite-menu-item-wrap / li.wsite-menu-subitem-wrap that have a
// direct .wsite-menu-wrap child, and site-extras.css opens the desktop dropdowns
// off the same classes. Keep the classes and both keep working.
//
// CURRENT PAGE. Weebly's convention: the top item is id="active" (outlined) and
// a sub-item gets wsite-nav-current, which custom.js uses to open that section
// on a phone. Worked out here from the page's own path, so a page cloned from
// another page no longer inherits the wrong highlight.
//
// Pages with no Weebly menu (Triv 101, Trivia Show Maker, /go/, redirect stubs)
// are left alone. Generators that rebuild pages from a live shell call
// applyMenu() so their output and this tool's agree.
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..");
const SKIP_DIRS = new Set(["_tools", "_content", ".git", "node_modules", "assets", "files", "uploads"]);

// The nofollow is insurance after the sister site's Sept 2026 demotion: ~1,000
// identical template links from one domain. Keep it. Links in page copy stay
// followed.
const BCG_ONLINE =
  "https://bingocardgenerator.online/?utm_source=fatcityentertainment&amp;utm_medium=referral&amp;utm_campaign=onsite-upsell&amp;utm_content=nav";

// [label, href, children?]. `section` marks the top item as current for every
// page under that folder. `star` is the gold pill (.fce-featured).
const MENU = [
  { id: "music-bingo", label: "Music Bingo", href: "/musicdoboffbingocards.html",
    section: ["/store/c11/", "/music-bingo-song-lists/"],
    items: [
      ["Card Packs", "/store/c11/musicdoboff/"],
      ["Themed Packs and Bundles", "/store/c34/Music_Bingo_%26_Trivia_Bundles.html"],
      ["Clubs", "/store/p112/GoldClub.html", [
        ["Bronze Club", "/store/p131/BronzeClub.html"],
        ["Silver Club", "/store/p130/SilverClub.html"],
        ["Gold Club", "/store/p112/GoldClub.html"],
      ]],
      ["Eras", "/store/c33/Eras.html"],
      ["Free Song Lists", "/music-bingo-song-lists/"],
    ] },
  { id: "trivia", label: "Trivia", href: "/store/c6/triviagameshows/",
    section: ["/trivia-nights/", "/store/c41/"],
    items: [
      ["Pre-made Trivia Shows", "/store/c6/triviagameshows/"],
      ["Game Show Packs", "/fatbottomtrivia.html", [
        ["Fat Bottom Trivia", "/fatbottomtrivia.html"],
        ["Music Trivia Party", "/musictriviaparty.html"],
        ["Sports Pub Night", "/sportspubnight.html"],
      ]],
      ["Trivia Show Maker", "/trivia-show-maker/"],
      ["Triv 101", "/triv101/"],
      ["Trivia Nights by City", "/trivia-nights/"],
      // Not /store/c41/: that category holds one product, the $295 Zoom Party.
      ["Virtual Trivia", "/virtualevents.html"],
    ] },
  { id: "occasions", label: "Occasions", href: "/features.html", star: true,
    section: ["/store/c40/"],
    items: [
      ["Christmas", "/christmas-trivia-and-music-bingo.html"],
      ["New Year's", "/new-years-eve-trivia.html"],
      ["Halloween", "/halloween-trivia-and-music-bingo.html"],
      ["Valentine's", "/store/p135/valentinestriviapack.html"],
      // The whole storefront. This is its only place in the menu.
      ["Any Night", "/trivia-store.html"],
    ] },
  { id: "bingo-tools", label: "Bingo Tools", href: "/printmusicbingocards.html",
    items: [
      ["Free Generator", "/bingocardgenerator.html"],
      ["Generator Pro", "/store/p65/bingocardgeneratorpro.html"],
      ["All-Purpose Generator", "/bingocardgenerator2.html"],
      ["BingoCardGenerator.online", BCG_ONLINE],
    ] },
  { id: "host-help", label: "Host Help", href: "/triviahostresources.html",
    section: ["/triviahostresources/"],
    items: [
      ["The Green Room", "/green-room.html"],
      ["The Music Bingo Handbook", "/musicbingohandbook.html"],
      ["The Trivia Host Handbook", "/store/p18/fbthandbook.html"],
      ["Music Bingo Rules", "/music-bingo-rules.html"],
      ["FAQ", "/faqs.html"],
      ["Blog", "/triviahostresources.html"],
      // PLACEHOLDER. When questlinq.com is live, swap this string for the real
      // item: ["Book a live host", "https://questlinq.com/..."],
      "<!-- Placeholder: Book a live host -->",
    ] },
  { id: "contact", label: "Contact", href: "/contact.html" },
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const attrs = (href) => (/^https?:/.test(href) ? ' target="_blank" rel="nofollow noopener"' : "");

function subItems(items, prefix, here) {
  return items.map((it) => {
    if (typeof it === "string") return it;
    const [label, href, kids] = it;
    const id = `${prefix}-${slug(label)}`;
    const cur = href === here ? " wsite-nav-current" : "";
    return `<li id="${id}" class="wsite-menu-subitem-wrap${cur}">
<a href="${href}" class="wsite-menu-subitem"${attrs(href)}><span class="wsite-menu-title">${label}</span>` +
      (kids ? `<span class="wsite-menu-arrow">&gt;</span></a>\n${dropdown(kids, id, here)}\n` : "</a>") +
      `</li>`;
  }).join("\n");
}

function dropdown(items, prefix, here) {
  return `<div class="wsite-menu-wrap" style="display:none">
<ul class="wsite-menu">
${subItems(items, prefix, here)}
</ul>
</div>`;
}

const hrefsIn = (items = []) =>
  items.flatMap((it) => (typeof it === "string" ? [] : [it[1], ...hrefsIn(it[2])]));

// Which top item is current: the one whose own link is this page, else the one
// listing it, else the one whose section it sits in.
function currentTop(here) {
  return MENU.find((m) => m.href === here) ||
    MENU.find((m) => hrefsIn(m.items).includes(here)) ||
    MENU.find((m) => (m.section || []).some((s) => here.startsWith(s)));
}

// Repo path -> the address the menu would use for it.
function pagePath(rel) {
  return "/" + rel.split(path.sep).join("/").replace(/(^|\/)index\.html$/, "$1")
    .replace(/&/g, "%26").replace(/,/g, "%2C");
}

function renderMenu(rel) {
  const here = pagePath(rel);
  const top = currentTop(here);
  return `<ul class="wsite-menu-default">
` + MENU.map((m) => `<li id="${m === top ? "active" : `fce-nav-${m.id}`}" class="wsite-menu-item-wrap${m.star ? " fce-featured" : ""}">
<a href="${m.href}" class="wsite-menu-item">${m.label}</a>${m.items ? "\n" + dropdown(m.items, `fce-nav-${m.id}`, here) : ""}
</li>`).join("\n") + `
</ul>`;
}

const OPEN = '<ul class="wsite-menu-default">';

// Replace every copy of the menu on a page. The end of each is found by walking
// <ul> depth, never by a string match. Throws on an unbalanced list.
function applyMenu(html, rel) {
  let out = "", at = 0, copies = 0;
  const menu = renderMenu(rel);
  for (;;) {
    const start = html.indexOf(OPEN, at);
    if (start === -1) break;
    const tag = /<(\/?)ul\b[^>]*>/g;
    tag.lastIndex = start;
    let depth = 0, end = -1, m;
    while ((m = tag.exec(html))) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) { end = tag.lastIndex; break; }
    }
    if (end === -1) throw new Error(`${rel}: menu <ul> never closes`);
    out += html.slice(at, start) + menu;
    at = end;
    copies++;
  }
  return { html: out + html.slice(at), copies };
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (dir === REPO && SKIP_DIRS.has(name)) continue;
    if (name === "node_modules") continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith(".html")) out.push(full);
  }
  return out;
}

function main() {
  const write = process.argv.includes("--write");
  let pages = 0, changed = 0, problems = 0;

  for (const href of new Set(MENU.flatMap((m) => [m.href, ...hrefsIn(m.items)]))) {
    if (/^https?:/.test(href)) continue;
    const f = path.join(REPO, decodeURIComponent(href), href.endsWith("/") ? "index.html" : "");
    if (!fs.existsSync(f)) { console.error(`PROBLEM: menu links to ${href}, which is not on disk`); problems++; }
  }

  for (const file of walk(REPO)) {
    const rel = path.relative(REPO, file);
    const html = fs.readFileSync(file, "utf8");
    if (!html.includes(OPEN)) continue;
    pages++;
    const res = applyMenu(html, rel);
    if (res.copies !== 2) { console.error(`PROBLEM: ${rel} has ${res.copies} menu copies, expected 2`); problems++; }
    if (res.html === html) continue;
    changed++;
    if (write && !problems) fs.writeFileSync(file, res.html);
  }

  console.log(`pages with the menu: ${pages}`);
  if (problems) console.log(`${problems} problem(s), nothing further written`);
  console.log(`${write && !problems ? "updated" : "would update"}: ${changed} page(s)`);
  if (!write) console.log("\n(dry run -- pass --write to apply)");
  process.exit(problems ? 1 : 0);
}

module.exports = { applyMenu, MENU };
if (require.main === module) main();
