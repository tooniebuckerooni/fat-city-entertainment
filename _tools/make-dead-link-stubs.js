// Redirect stubs for dead URLs that Google Analytics showed visitors landing on
// (25 Dec 2026 traffic cleanup, 90-day "Page Not Found" views). Same soft-301
// pattern as make-legacy-redirect.js: HTTP 200, instant meta refresh and a
// canonical to the live page. Not added to the sitemap. Idempotent.
//
//   node _tools/make-dead-link-stubs.js           # dry run
//   node _tools/make-dead-link-stubs.js --write
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const ORIGIN = "https://www.fatcityentertainment.com";
const STUBS = [
  ["christmasmusicbingo.html", "/store/p103/christmasparty.html", "Christmas Music Bingo"],
  ["upcomingpublicshows.html", "/publicevents.html", "Public Events"],
  ["bingocardgenerator-33708..html", "/bingocardgenerator-337083.html", "the Bingo Card Generator"],
  ["triviahostresources/pick-the-right-party-gam/index.html", "/triviahostresources/pick-the-right-party-game/", "How to Pick the Right Game for Your Party"],
];
let made = 0;
for (const [file, to, name] of STUBS) {
  const p = path.join(REPO, file);
  if (fs.existsSync(p)) continue;
  const html = `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8">
<title>${name} - Fat City Entertainment</title>
<link rel="canonical" href="${ORIGIN}${to}">
<meta http-equiv="refresh" content="0; url=${to}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<!-- fce:dead-link-redirect -->
</head>
<body>
<p>This page has moved. <a href="${to}">Continue to ${name}</a>.</p>
</body></html>
`;
  made++;
  console.log(`${WRITE ? "made" : "would make"} ${file} -> ${to}`);
  if (WRITE) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, html); }
}
console.log(`${made} stubs`);
