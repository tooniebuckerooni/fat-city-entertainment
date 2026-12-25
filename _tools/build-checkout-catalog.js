// Builds checkout-worker/src/catalog.json: the price list the PayPal checkout
// Worker charges from.
//
//   node _tools/build-checkout-catalog.js            dry run, prints the diff
//   node _tools/build-checkout-catalog.js --write    writes the file
//
// WHY (25 Dec 2026). The PayPal Worker must never trust a price sent by the
// browser, so it carries its own price list. That list has to agree with what
// the product page shows and what Lemon Squeezy charges, or a PayPal buyer pays
// a different number from a card buyer. So it is generated, never typed:
//
//   - which products sell, and their Lemon Squeezy checkout slug: ls-links.js
//     (only lines marked [x] with a checkout link)
//   - the price: the product page's own itemprop="price", the number a visitor
//     reads. The ls-links.js comment price is only a cross-check; a mismatch is
//     printed and the page wins.
//   - the name: the ls-links.js comment, which is the Lemon Squeezy name.
//
// The Lemon Squeezy slug is kept so the Worker's nightly job can copy each
// product's files out of Lemon Squeezy before it shuts down on 31 March 2027.
//
// Idempotent: a second --write with nothing changed writes nothing. Belongs in
// the Monday drift loop once PayPal is live.
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..");
const OUT = path.join(REPO, "checkout-worker/src/catalog.json");
const WRITE = process.argv.includes("--write");

// Products that are not on a fatcityentertainment.com store page. Prices here
// must match the Bingo Card Generator's own pricing block (bingocardgenerator2
// repo, index.html "CHOOSE YOUR PASS").
const EXTRA = {
  "bcg-day": {
    name: "Bingo Card Generator Pro Day Pass",
    price: "6.99",
    page: "https://bingocardgenerator.online/#pricing",
    ls_slug: "57e0d1f5-52cc-4ba7-820e-383b7393eacf",
    license: { hours: 24, activation_limit: 3 },
  },
};

// Products that unlock software rather than (or as well as) shipping files.
const LICENSES = {
  p65: { hours: null, activation_limit: 5 }, // Bingo Card Generator Pro, Lifetime Access
};

// Never sold through PayPal: not a download, or sold elsewhere.
const SKIP = new Set(["p3", "p18", "handbook"]);

const linksSrc = fs.readFileSync(path.join(REPO, "assets/js/ls-links.js"), "utf8");
const products = {};
const notes = [];
const LINE = /^\s*"(p\d+)":\s*"(https:\/\/[^"]*\/checkout\/buy\/([0-9a-f-]{36}))",\s*\/\/\s*\[x\]\s*(.*?)\s+—\s+\$([\d,.]+)\s+USD\s+—\s+(\/store\/\S+)/;

for (const line of linksSrc.split("\n")) {
  const m = line.match(LINE);
  if (!m) continue;
  const [, pid, , slug, name, commentPrice, pagePath] = m;
  if (SKIP.has(pid)) continue;
  const file = path.join(REPO, decodeURIComponent(pagePath));
  let price = commentPrice.replace(/,/g, "");
  if (fs.existsSync(file)) {
    const html = fs.readFileSync(file, "utf8");
    const pm = html.match(/itemprop="price"\s+content="([\d.]+)"/);
    if (pm) {
      if (Number(pm[1]) !== Number(price)) notes.push(`${pid}: page says ${pm[1]}, ls-links.js says ${price}; using the page`);
      price = pm[1];
    } else notes.push(`${pid}: no itemprop price on ${pagePath}; using ls-links.js ${price}`);
  } else notes.push(`${pid}: page ${pagePath} not found; using ls-links.js ${price}`);
  const entry = { name: name.replace(/\s+/g, " ").trim(), price: Number(price).toFixed(2), page: pagePath, ls_slug: slug };
  if (LICENSES[pid]) entry.license = LICENSES[pid];
  products[pid] = entry;
}
Object.assign(products, EXTRA);

const sorted = {};
for (const k of Object.keys(products).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) sorted[k] = products[k];
const next = JSON.stringify({ currency: "USD", products: sorted }, null, 2) + "\n";
const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";

for (const n of notes) console.log("NOTE " + n);
console.log(`${Object.keys(sorted).length} products in the PayPal price list.`);
if (prev === next) { console.log("catalog.json is up to date."); process.exit(0); }
if (!WRITE) { console.log("catalog.json would change (run with --write)."); process.exit(0); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, next);
console.log("Wrote " + path.relative(REPO, OUT));
