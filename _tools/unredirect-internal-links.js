// Point internal links straight at the page a redirect stub forwards to.
//
// WHY (25 Dec 2026, traffic cleanup): Ahrefs' Site Audit flags "Page has links
// to redirect". Each link to a meta-refresh stub costs a visitor an extra hop and
// tells Google the link points at a page that isn't the real one. This finds
// every href="/path" whose file is a redirect stub (http-equiv refresh) and
// rewrites it to the stub's final target, following chains. Only exact
// root-relative href attributes are touched; the stubs themselves stay, so old
// outside links keep working.
//
//   node _tools/unredirect-internal-links.js           # dry run
//   node _tools/unredirect-internal-links.js --write
const fs = require("fs");
const path = require("path");
const REPO = path.resolve(__dirname, "..");
const WRITE = process.argv.includes("--write");
const SKIP = new Set([".git", "_tools", "_content", "admin", "node_modules"]);
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith(".html")) files.push(p);
  }
})(REPO);
const stubs = {};
const live = [];
for (const f of files) {
  const html = fs.readFileSync(f, "utf8");
  const m = html.match(/http-equiv="refresh" content="0; ?url=([^"]+)"/);
  const url = "/" + path.relative(REPO, f).split(path.sep).join("/");
  if (m && m[1].startsWith("/")) {
    stubs[url] = m[1];
    if (url.endsWith("/index.html")) stubs[url.slice(0, -10)] = m[1];
  } else if (!m) live.push([f, html]);
}
function final(u) {
  const seen = new Set();
  while (stubs[u] && !seen.has(u)) { seen.add(u); u = stubs[u]; }
  return u;
}
let pages = 0, links = 0;
for (const [f, html] of live) {
  let n = 0;
  const out = html.replace(/href="(\/[^"#?]*)"/g, (all, h) => {
    if (!stubs[h]) return all;
    n++; return `href="${final(h)}"`;
  });
  if (n) { pages++; links += n; if (WRITE) fs.writeFileSync(f, out); }
}
console.log(`${WRITE ? "rewrote" : "would rewrite"} ${links} links on ${pages} pages`);
