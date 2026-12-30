// A seasonal countdown chip directly under the buy button on the products a
// season is about: "22 days to Halloween. Venues book two to four weeks out."
//
//   node _tools/add-season-countdown.js            # dry run
//   node _tools/add-season-countdown.js --write
//   node _tools/add-season-countdown.js --remove   # dry run of the takedown
//   node _tools/add-season-countdown.js --remove --write
//
// WHY (9 Oct 2026)
// ----------------
// The Halloween banner sat on seven entry pages for four weeks and the owner's
// read was that it sold nothing. It was a note ABOUT the season on pages where
// nobody had chosen a game yet. The pricing skill names the actual gap on a
// product page: "No urgency? Nothing on the page says why to buy today." This
// puts the deadline on the page where the decision is made, next to the button,
// and nowhere else.
//
// SELF-EXPIRING, which is the property that matters here. The chip ships with
// `hidden` and assets/js/fce-countdown.js reveals it only between `from` and the
// date, on the visitor's own calendar. So a season nobody remembers to take down
// reads as NOTHING the day after, never as a stale or negative count, and no-JS
// visitors and crawlers see nothing at all. `--remove --write` still takes the
// markup off for good, and restores every page byte for byte.
//
// To add a season (the election promo, Valentine's), add a SEASONS entry. A
// page belongs to at most one season; the first match wins and the tool says so.
//
// Anchored BEFORE the short description, which on every product page is
// immediately after the buy div and its fact notes (reorder-product-cta.js puts
// the buy div there). So the chip reads price, button, reassurance, deadline.
// It never sits between the price and the button.
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const REMOVE = process.argv.includes("--remove");

const SEASONS = [
  // Halloween (p97 p174 p33 p189, 1 to 31 Oct 2026) retired 31 Oct 2026.
  // Christmas (1 Nov to 25 Dec 2026) retired 30 Dec 2026. For 2027 paste this
  // entry back with the new dates and take the same five out of RETIRED below.
  // It runs on party season, not the 25th: staff parties land in the first three
  // weeks of December.
  //   { key: "christmas", event: "Christmas", date: "2027-12-25", from: "2027-11-01",
  //     pids: ["p103", "p42", "p175", "p155", "p190"] },
  {
    // New Year's Eve (added 18 Oct 2026): the same two packs as NEWYEAR20 in
    // ls-buy.js PROMOS and the 27 Dec send in HOLIDAY-SALE-2026.md. Shows from
    // 1 Dec; neither pack is in the Christmas entry, so first-match never bites.
    // No palette of its own: it takes the neutral chip style in site-extras.css.
    key: "newyear",
    event: "New Year's Eve",
    date: "2026-12-31",
    from: "2026-12-01",
    pids: ["p101", "p147"],
  },
];

const START = "<!-- fce:countdown -->";
const END = "<!-- /fce:countdown -->";
const BLOCK_RE = /[ \t]*<!-- fce:countdown -->[\s\S]*?<!-- \/fce:countdown -->\n/g;
const ANCHOR_RE = /([ \t]*)<div id="wsite-com-product-short-description"/;

function block(s, indent) {
  return `${indent}${START}
${indent}<p class="fce-countdown fce-countdown--${s.key}" data-fce-countdown="${s.date}" data-fce-from="${s.from}" data-fce-event="${s.event}" hidden><span class="fce-countdown-head"></span> <span class="fce-countdown-sub"></span></p>
${indent}<script src="/assets/js/fce-countdown.js" defer></script>
${indent}${END}
`;
}

function pageFor(pid) {
  const dir = path.join(REPO, "store", pid);
  if (!fs.existsSync(dir)) return null;
  // The product page is the one carrying #wsite-com-product-gen with this id;
  // legacy duplicates in the same folder are refresh stubs or canonicals.
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(dir, f), "utf8");
    if (ANCHOR_RE.test(html) && /itemprop="price"/.test(html)) return path.join(dir, f);
  }
  return null;
}

// RETIRED: products whose season is over. A season taken out of SEASONS would
// otherwise leave its chips orphaned on those pages (found 31 Oct 2026, when
// removing Halloween changed 0 pages), so every run strips them here instead.
// A pid that is also in a live season above is left to that season.
const RETIRED = [
  "p97", "p174", "p33", "p189",           // Halloween 2026
  "p103", "p42", "p175", "p155", "p190",  // Christmas 2026
];

let changed = 0, unchanged = 0, missing = 0;
const seen = new Set();
const live = new Set(SEASONS.flatMap((s) => s.pids));
for (const pid of RETIRED) {
  if (live.has(pid)) continue;
  const abs = pageFor(pid);
  if (!abs) continue;
  const html = fs.readFileSync(abs, "utf8");
  const next = html.replace(BLOCK_RE, "");
  if (next === html) { unchanged++; continue; }
  changed++;
  console.log(`  ${WRITE ? "removed from" : "would remove from"}: ${path.relative(REPO, abs)} (retired season)`);
  if (WRITE) fs.writeFileSync(abs, next);
}
for (const s of SEASONS) {
  for (const pid of s.pids) {
    if (seen.has(pid)) { console.log(`  ${pid}: already in an earlier season, skipped`); continue; }
    seen.add(pid);
    const abs = pageFor(pid);
    if (!abs) { console.log(`  ${pid}: no live product page yet (staged or missing), skipped`); missing++; continue; }
    const rel = path.relative(REPO, abs);
    const html = fs.readFileSync(abs, "utf8");
    const stripped = html.replace(BLOCK_RE, "");
    const next = REMOVE
      ? stripped
      : stripped.replace(ANCHOR_RE, (m, indent) => block(s, indent) + m);
    if (next === html) { unchanged++; continue; }
    changed++;
    console.log(`  ${WRITE ? (REMOVE ? "removed from" : "updated") : "would update"}: ${rel} (${s.key})`);
    if (WRITE) fs.writeFileSync(abs, next);
  }
}
console.log(`\nunchanged: ${unchanged}`);
if (missing) console.log(`not yet live: ${missing}`);
console.log(`${WRITE ? "updated" : "would update"}: ${changed} page(s)`);
if (!WRITE && changed) console.log("re-run with --write");
