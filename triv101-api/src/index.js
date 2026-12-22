/*
 * TRIV101 survey backend — Cloudflare Worker (D1 + optional Ably)
 * ------------------------------------------------------------------
 * Routes:
 *   GET  /                 server-rendered survey stream (SEO-friendly)
 *   GET  /api/feed         surveying prompts (+ answers, comments) as JSON
 *   POST /api/answer       { prompt_id, text }         add/boost an answer
 *   POST /api/vote         { answer_id }               one vote per anon voter
 *   POST /api/comment      { prompt_id, name?, text }  visible immediately
 *   POST /api/suggest      { text }                    -> pending prompt (returns id)
 *   GET  /api/prompt?id=    one prompt's status and live tally (share links)
 *   POST /api/subscribe    { email }                   email-capture gate on
 *                                                       bingocardgenerator.html
 *                                                       -> Resend audience + welcome email
 *   GET  /api/game-bank     confirmed prompts' top 3 (the game loads this)
 *   GET  /api/ably-token    short-lived Ably token (if ABLY_API_KEY set)
 *   GET  /admin            moderation queue (basic auth)
 *   POST /admin/approve|reject|confirm|hide  moderation actions (basic auth)
 *
 * Moderation model: suggested prompts stay hidden until approved; answers and
 * comments are visible immediately and moderated by hiding. Anything profane
 * is turned away at the door (same filter as WordJab). An approved prompt
 * whose answers reach QUOTA graduates into the game on its own: the answer
 * that crosses the line flips it to 'confirmed', and /api/game-bank serves its
 * top 3 live, so hiding a bad answer later also takes it out of the game.
 * /admin/confirm stays as a manual override.
 */

const enc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const uid = () => "id" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, " ");
const now = () => Date.now();

// ---- Profanity check (copied from WordJab's worker/wordjab-api.js) --------
// Catches the obvious dodges: l33t digits (sh1t), stretched letters
// (fuuuck), spaces or dots between letters (f u c k), while leaving ordinary
// words that merely contain a short bad word alone (grape, Dickens, peacock,
// class). PROFANE_ANY matches anywhere, PROFANE_WORDS only as a whole word.
const PROFANE_ANY = ['fuck','fvck','fuk','fck','fcuk','phuck','fuq','cunt','nigg','nigger','fagg','faggot','shit','bitch','biatch',
  'whore','slut','nazi','hitler','twat','wank','kike','retard','asshole','arsehole','jizz','dildo','cocksuck','motherf',
  'penis','vagina','porn','molest','bollock','bastard','clit','boner','horny','milf','hentai','handjob','blowjob'];
const PROFANE_WORDS = ['cock','cocks','dick','dicks','dik','puss','pussy','pussies','rape','raped','raping','rapist','ass','arse','asses',
  'cum','tit','tits','titty','titties','fag','fags','hoe','hoes','spic','chink','pedo','pedos','sex','sexy','anal','coon',
  'gook','dyke','homo','nig','nigs','negro','kkk','wtf','stfu','gtfo','ho'];
const PROFANE_LEET = { '0':'o','1':'i','!':'i','|':'i','3':'e','4':'a','@':'a','5':'s','$':'s','7':'t','+':'t','8':'b','9':'g' };
const profCollapse = (s) => s.replace(/(.)\1+/g, '$1');
function isProfane(text) {
  const n = String(text || '').toLowerCase().replace(/[01!|3457@$+89]/g, (c) => PROFANE_LEET[c]);
  const flat = n.replace(/[^a-z]/g, '');
  const flatC = profCollapse(flat);
  if (PROFANE_ANY.some((w) => flat.includes(w) || (profCollapse(w) === w && flatC.includes(w)))) return true;
  return n.split(/[^a-z]+/).some((t) => t && (PROFANE_WORDS.includes(t) || PROFANE_WORDS.includes(profCollapse(t))));
}

function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    status: init.status || 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
      ...(init.headers || {})
    }
  });
}
function bad(msg, status = 400) { return json({ error: msg }, { status }); }

function getVoter(request, setCookies) {
  const cookie = request.headers.get("cookie") || "";
  const m = cookie.match(/(?:^|;\s*)t101v=([^;]+)/);
  if (m) return m[1];
  const id = uid();
  setCookies.push(`t101v=${id}; Path=/; Max-Age=31536000; SameSite=Lax`);
  return id;
}

async function readBody(request) {
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) return await request.json();
    const fd = await request.formData();
    return Object.fromEntries(fd.entries());
  } catch (e) { return {}; }
}

// ---- Resend (email-capture gate on bingocardgenerator.html) ---------------
// Two calls: add the contact to an Audience (for future segmented
// broadcasts — the weekly host email, seasonal announcements — sent later
// from Resend's own dashboard, no code needed for those), then send the
// welcome email immediately via the transactional API. Both are best-effort:
// a Resend hiccup should never be the reason someone's cards page errors.
async function resendSubscribe(env, email, source) {
  const result = { audience: false, email: false };
  if (!env.RESEND_API_KEY) return result;
  const headers = {
    "authorization": "Bearer " + env.RESEND_API_KEY,
    "content-type": "application/json"
  };
  if (env.RESEND_AUDIENCE_ID) {
    try {
      const r = await fetch(`https://api.resend.com/audiences/${env.RESEND_AUDIENCE_ID}/contacts`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email, unsubscribed: false })
      });
      result.audience = r.ok;
    } catch (e) { /* non-fatal */ }
  }
  if (env.RESEND_FROM_EMAIL) {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from: env.RESEND_FROM_EMAIL,
          to: [email],
          subject: welcomeSubject(source),
          html: welcomeEmailHtml(source)
        })
      });
      result.email = r.ok;
    } catch (e) { /* non-fatal */ }
  }
  return result;
}

// Two audiences arrive here now and they asked for different things, so the
// welcome cannot thank both for cards. A song-list subscriber never touched the
// generator; being told "thanks for grabbing your cards" reads as the wrong
// email and is the fastest way to earn an unsubscribe on contact one.
function fromSongList(source) {
  return typeof source === "string" && source.indexOf("song-list") === 0;
}

function welcomeSubject(source) {
  return fromSongList(source)
    ? "You're on the list, and the other 50 are free to read"
    : "Your cards, plus a couple of hosting tips";
}

// NOTE ON THE GUIDE LINK BELOW. It must keep its TRAILING SLASH.
// /triviahostresources/how-to-run-a-music-bingo-night/index.html exists, so
// that path is a directory page, and CLAUDE.md's one rule that must not drift
// is that a directory page always ends in a slash. GitHub Pages serves both
// forms and cannot redirect, so the only thing stopping the two competing is
// the site saying the same thing everywhere. This string shipped WITHOUT the
// slash, which sent every new subscriber to the non-canonical twin, and
// canonicalize-trailing-slash.js can never reach it: it walks repo HTML, and
// this is a string inside a Worker. Any URL added here needs checking by hand.
const GUIDE_URL =
  "https://www.fatcityentertainment.com/triviahostresources/how-to-run-a-music-bingo-night/";
const LIBRARY_URL = "https://www.fatcityentertainment.com/music-bingo-song-lists/";

// No em-dashes in here. It is copy a customer reads, so the house rule applies
// exactly as it does on a product page; two of them shipped in this email and
// are gone.
function welcomeEmailHtml(source) {
  const wrap = (inner) =>
    `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#222;line-height:1.6">
${inner}
<p>Good luck out there,<br>The FatCity Entertainment Team</p>
</div>`;

  if (fromSongList(source)) {
    return wrap(`<p>Hey there,</p>
<p>You're on the list. When a new game's full song list goes up, you'll hear about it here first.</p>
<p>While you wait, the rest of them are already published in full, free to read:</p>
<p><a href="${LIBRARY_URL}" style="color:#000;font-weight:bold">All 50 song lists, 1,674 songs &rarr;</a></p>
<p>And if you are getting ready to actually run a night, this is the whole thing start to finish: round structure, pricing, prizes, and the mistakes that quietly kill momentum.</p>
<p><a href="${GUIDE_URL}" style="color:#000;font-weight:bold">How to Run a Music Bingo Night &rarr;</a></p>
<p>A couple of emails a month at most. One click to stop, any time, from the link below.</p>`);
  }

  return wrap(`<p>Hey there,</p>
<p>Thanks for grabbing your cards from the Bingo Card Generator!</p>
<p>A couple of things that'll make tonight easier if this is your first time running music bingo:</p>
<ul>
<li><strong>Run 2-3 rounds, 30-45 minutes each.</strong> That pacing keeps a room engaged without dragging.</li>
<li><strong>Start with a crowd-pleasing mix</strong>, then get more specific (a decade, a genre) once the room's warmed up.</li>
<li><strong>Test your sound before doors open.</strong> It's the single biggest thing that makes or breaks a night.</li>
</ul>
<p>If you want the full breakdown, round structure, pricing, prizes, and the mistakes that quietly kill momentum, here's the complete guide:</p>
<p><a href="${GUIDE_URL}" style="color:#000;font-weight:bold">How to Run a Music Bingo Night &rarr;</a></p>
<p>We send one email a week at most: a new playlist idea, a hosting tip, or an early look at seasonal packs. If that's not for you, no hard feelings, just unsubscribe any time from the link below.</p>`);
}

// ---- Ably (optional) -------------------------------------------------------
async function ablyPublish(env, channel, name, data) {
  if (!env.ABLY_API_KEY) return;
  try {
    await fetch(`https://rest.ably.io/channels/${encodeURIComponent(channel)}/messages`, {
      method: "POST",
      headers: {
        "authorization": "Basic " + btoa(env.ABLY_API_KEY),
        "content-type": "application/json"
      },
      body: JSON.stringify({ name, data })
    });
  } catch (e) { /* realtime is best-effort */ }
}

// ---- Data helpers ----------------------------------------------------------
async function promptWithChildren(env, p) {
  const answers = (await env.DB.prepare(
    "SELECT id,text,votes FROM answers WHERE prompt_id=? AND status='visible' ORDER BY votes DESC, created_at ASC"
  ).bind(p.id).all()).results || [];
  const comments = (await env.DB.prepare(
    "SELECT id,name,text,created_at FROM comments WHERE prompt_id=? AND status='visible' ORDER BY created_at ASC"
  ).bind(p.id).all()).results || [];
  const total = answers.reduce((n, a) => n + a.votes, 0);
  return { id: p.id, q: p.text, status: p.status, total, answers, comments };
}

async function feed(env) {
  const rows = (await env.DB.prepare(
    "SELECT id,text,status FROM prompts WHERE status='surveying' ORDER BY created_at DESC LIMIT 200"
  ).all()).results || [];
  const out = [];
  for (const p of rows) out.push(await promptWithChildren(env, p));
  const quota = parseInt(env.QUOTA || "100", 10);
  return { quota, prompts: out.filter((p) => p.total < quota) };
}

// Auto-graduation: once an open (approved) prompt's visible answers reach
// QUOTA, it becomes 'confirmed' and its top 3 join the game. The status guard
// makes this a no-op if it already graduated or was pulled by a moderator.
async function maybeGraduate(env, promptId) {
  const quota = parseInt(env.QUOTA || "100", 10);
  const t = await env.DB.prepare(
    "SELECT COALESCE(SUM(votes),0) v FROM answers WHERE prompt_id=? AND status='visible'"
  ).bind(promptId).first();
  if ((t && t.v || 0) < quota) return false;
  const r = await env.DB.prepare(
    "UPDATE prompts SET status='confirmed', confirmed_at=? WHERE id=? AND status='surveying'"
  ).bind(now(), promptId).run();
  const flipped = !!(r && r.meta && r.meta.changes);
  if (flipped) await ablyPublish(env, "triv101:stream", "graduated", { prompt_id: promptId });
  return flipped;
}

// ---- Admin (basic auth) ----------------------------------------------------
function checkAdmin(request, env) {
  const h = request.headers.get("authorization") || "";
  if (!h.startsWith("Basic ")) return false;
  let user = "", pass = "";
  try { [user, pass] = atob(h.slice(6)).split(":"); } catch (e) { return false; }
  return user === (env.ADMIN_USER || "admin") && pass && pass === env.ADMIN_PASS;
}
function authChallenge() {
  return new Response("Auth required", { status: 401, headers: { "www-authenticate": 'Basic realm="triv101-admin"' } });
}

// ---- HTML (server-rendered stream) ----------------------------------------
function page(data) {
  const quota = data.quota;
  const cards = data.prompts.map((p) => {
    const pct = Math.min(100, Math.round((p.total / quota) * 100));
    const answers = p.answers.map((a, i) =>
      `<li${i < 3 ? ' class="top"' : ""}><button class="up" data-vote="${a.id}">▲</button>` +
      `<span class="atext">${enc(a.text)}</span><span class="av">${a.votes}</span></li>`).join("");
    const comments = p.comments.map((c) =>
      `<li><b>${enc(c.name || "Guest")}</b><p>${enc(c.text)}</p></li>`).join("");
    return `<div class="card" data-q="${p.id}">
      <div class="q">${enc(p.q)}</div>
      <div class="quota"><div class="bar"><span style="width:${pct}%"></span></div><span class="qn">${p.total} / ${quota} votes</span></div>
      <ul class="answers">${answers}</ul>
      <div class="row"><input class="ans" placeholder="Add an answer..."><button class="btn" data-answer>Add</button></div>
      <details class="comments"${p.comments.length ? " open" : ""}><summary>${p.comments.length} comment${p.comments.length === 1 ? "" : "s"}</summary>
        <ul>${comments}</ul>
        <div class="row"><input class="cname" placeholder="Name (optional)"><input class="ctext" placeholder="Add a comment..."><button class="btn" data-comment>Post</button></div>
      </details>
    </div>`;
  }).join("");

  return `<!DOCTYPE html><html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Community Surveys — Triv 101 | Fat City Entertainment</title>
<meta name="description" content="Vote on answers to Triv 101 survey questions, add your own, and comment. The most popular answers become the game's answers.">
<link rel="canonical" href="https://www.fatcityentertainment.com/triv101/surveys.html">
<style>
:root{--stage:#0b0e1f;--stage-2:#131834;--ink:#f4f2ff;--dim:#9aa0c3;--hot:#ff4d6d;--amber:#ffb703;--gold:#e6b800;--line:rgba(255,255,255,.09)}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:'PT Serif',Georgia,serif;background:var(--stage);color:var(--ink);line-height:1.5}
a{color:var(--amber)}.wrap{max-width:820px;margin:0 auto;padding:0 20px}
header.top{padding:40px 20px 20px;text-align:center}header.top h1{font-size:clamp(1.8rem,5vw,2.6rem)}
header.top .n{background:linear-gradient(120deg,var(--amber),var(--hot));-webkit-background-clip:text;background-clip:text;color:transparent}
header.top p{color:var(--dim);max-width:620px;margin:10px auto 0}
.card{background:var(--stage-2);border:1px solid var(--line);border-radius:14px;padding:18px;margin:0 0 18px}
.q{font-size:1.25rem;margin-bottom:12px}.quota{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.bar{flex:1;height:8px;background:rgba(255,255,255,.08);border-radius:999px;overflow:hidden}
.bar span{display:block;height:100%;background:linear-gradient(90deg,var(--amber),var(--hot))}
.qn{color:var(--dim);font-size:.85rem;white-space:nowrap}
ul.answers{list-style:none;margin:0 0 12px}ul.answers li{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)}
ul.answers li.top .atext{font-weight:bold}.atext{flex:1}.av{color:var(--dim);min-width:28px;text-align:right}
.up{background:rgba(255,183,3,.12);border:1px solid rgba(255,183,3,.4);color:var(--amber);border-radius:8px;width:34px;height:30px;cursor:pointer}
.row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.row input{flex:1 1 160px;padding:9px 12px;border-radius:8px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:var(--ink);font-family:inherit}
.row input::placeholder{color:var(--dim)}
.btn{padding:9px 16px;border:none;border-radius:8px;cursor:pointer;font-family:inherit;background:#46c93a;color:#08210a;font-weight:bold}
details.comments{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}
details.comments summary{cursor:pointer;color:var(--dim);font-size:.9rem}details.comments ul{list-style:none;margin:10px 0}
details.comments li{padding:8px 0;border-bottom:1px solid var(--line)}details.comments li p{margin-top:2px}
footer{border-top:1px solid var(--line);padding:24px;text-align:center;color:var(--dim);font-size:.88rem}
</style></head><body>
<header class="top"><div class="wrap">
  <h1>Triv <span class="n">101</span> — Community Surveys</h1>
  <p>Vote on the answers, add your own, and jump into the comments. The most popular answers become the answers we all play with.</p>
  <p style="margin-top:12px"><a href="/triv101/">← Back to the game</a></p>
</div></header>
<main class="wrap" id="stream">${cards || '<p style="color:#9aa0c3">No open surveys right now — check back soon.</p>'}</main>
<footer>Triv 101 is made by <a href="https://www.fatcityentertainment.com/">Fat City Entertainment</a>. Answers and comments are moderated.</footer>
<script>
const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
// Re-render the feed in place from server truth (no full reload).
async function refresh(){try{const h=await fetch('/').then(r=>r.text());const d=new DOMParser().parseFromString(h,'text/html');const s=d.getElementById('stream');if(s)document.getElementById('stream').innerHTML=s.innerHTML;}catch(e){}}
document.addEventListener('click',async e=>{
  const card=e.target.closest('[data-q]'); if(!card)return; const id=card.dataset.q;
  if(e.target.matches('[data-vote]')){await post('/api/vote',{answer_id:e.target.dataset.vote});refresh();}
  else if(e.target.matches('[data-answer]')){await post('/api/answer',{prompt_id:id,text:card.querySelector('.ans').value});refresh();}
  else if(e.target.matches('[data-comment]')){await post('/api/comment',{prompt_id:id,name:card.querySelector('.cname').value,text:card.querySelector('.ctext').value});refresh();}
});
// Live updates via Ably (no-op until ABLY_API_KEY is set on the Worker).
(async()=>{
  let cfg; try{cfg=await fetch('/api/ably-token').then(r=>r.json());}catch(e){return;}
  if(!cfg||cfg.configured===false||!cfg.token)return;
  await new Promise((res)=>{const s=document.createElement('script');s.src='https://cdn.ably.com/lib/ably.min-1.js';s.onload=res;s.onerror=res;document.head.appendChild(s);});
  if(typeof Ably==='undefined')return;
  try{const ably=new Ably.Realtime({authUrl:'/api/ably-token'});
    const ch=ably.channels.get('triv101:stream');let t;
    ch.subscribe(()=>{clearTimeout(t);t=setTimeout(refresh,500);});}catch(e){}
})();
</script>
</body></html>`;
}

function adminPage(rows) {
  const sec = (title, items) => `<h2>${title} (${items.length})</h2>` + (items.map(i => i).join("") || "<p>None.</p>");
  return `<!DOCTYPE html><meta charset="utf-8"><title>Triv 101 — Moderation</title>
<style>body{font-family:system-ui,Arial,sans-serif;max-width:820px;margin:24px auto;padding:0 16px}
.item{border:1px solid #ddd;border-radius:8px;padding:10px 12px;margin:8px 0}form{display:inline}
button{margin-left:6px;padding:5px 10px;border-radius:6px;border:1px solid #ccc;cursor:pointer}
.p{color:#666;font-size:13px}</style>
<h1>Triv 101 — Moderation</h1>
${sec("Suggested questions (pending)", rows.suggested)}
${sec("Prompts ready to confirm (hit quota)", rows.ready)}
${sec("Recent comments", rows.comments)}
${sec("Recent answers", rows.answers)}`;
}
const act = (action, id, label) =>
  `<form method="POST" action="/admin/${action}"><input type="hidden" name="id" value="${id}"><button>${label}</button></form>`;

// ---- Router ----------------------------------------------------------------
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const setCookies = [];

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type"
      }});
    }

    try {
      // ---- public reads
      if (request.method === "GET" && (path === "/" || path === "/surveys")) {
        const data = await feed(env);
        return new Response(page(data), { headers: { "content-type": "text/html; charset=utf-8" } });
      }
      if (request.method === "GET" && path === "/api/feed") {
        return json(await feed(env));
      }
      if (request.method === "GET" && path === "/api/game-bank") {
        const rows = (await env.DB.prepare(
          "SELECT p.text q, p.id FROM prompts p WHERE p.status='confirmed'"
        ).all()).results || [];
        const out = [];
        for (const p of rows) {
          const top = (await env.DB.prepare(
            "SELECT text FROM answers WHERE prompt_id=? AND status='visible' ORDER BY votes DESC, created_at ASC LIMIT 3"
          ).bind(p.id).all()).results || [];
          if (top.length === 3) out.push({ question: p.q, answers: top.map((a) => a.text) });
        }
        return json({ questions: out });
      }
      if (request.method === "GET" && path === "/api/prompt") {
        const id = url.searchParams.get("id") || "";
        const p = await env.DB.prepare(
          "SELECT id,text,status FROM prompts WHERE id=? AND status<>'rejected'"
        ).bind(id).first();
        if (!p) return bad("no such question", 404);
        const quota = parseInt(env.QUOTA || "100", 10);
        if (p.status === "suggested") return json({ id: p.id, q: p.text, status: "pending", quota, total: 0, answers: [] });
        const full = await promptWithChildren(env, p);
        return json({ id: full.id, q: full.q, status: full.status, quota, total: full.total,
          answers: full.answers.map((a) => ({ text: a.text, votes: a.votes })) });
      }
      if (request.method === "GET" && path === "/api/ably-token") {
        if (!env.ABLY_API_KEY) return json({ configured: false });
        const keyName = env.ABLY_API_KEY.split(":")[0];
        // Delegate token creation to Ably REST using the key.
        const res = await fetch(`https://rest.ably.io/keys/${keyName}/requestToken`, {
          method: "POST",
          headers: { "authorization": "Basic " + btoa(env.ABLY_API_KEY), "content-type": "application/json" },
          body: JSON.stringify({ capability: JSON.stringify({ "triv101:*": ["subscribe"] }), ttl: 3600000 })
        });
        return json(await res.json());
      }

      // ---- public writes
      if (request.method === "POST" && path === "/api/vote") {
        const b = await readBody(request);
        if (!b.answer_id) return bad("answer_id required");
        const voter = getVoter(request, setCookies);
        const a = await env.DB.prepare("SELECT prompt_id FROM answers WHERE id=?").bind(b.answer_id).first();
        if (!a) return bad("no such answer", 404);
        // one vote per voter per answer
        const r = await env.DB.prepare(
          "INSERT OR IGNORE INTO votes (id,answer_id,voter,created_at) VALUES (?,?,?,?)"
        ).bind(uid(), b.answer_id, voter, now()).run();
        if (r.meta && r.meta.changes) {
          await env.DB.prepare("UPDATE answers SET votes=votes+1 WHERE id=?").bind(b.answer_id).run();
          await ablyPublish(env, "triv101:stream", "vote", { prompt_id: a.prompt_id, answer_id: b.answer_id });
          await maybeGraduate(env, a.prompt_id);
        }
        return json({ ok: true }, { headers: setCookies.length ? { "set-cookie": setCookies[0] } : {} });
      }
      if (request.method === "POST" && path === "/api/answer") {
        const b = await readBody(request);
        const text = (b.text || "").trim();
        if (!b.prompt_id || !text) return bad("prompt_id and text required");
        if (text.length > 80) return bad("answer too long");
        if (isProfane(text)) return bad("Try a friendlier answer.", 422);
        const p = await env.DB.prepare("SELECT id FROM prompts WHERE id=? AND status='surveying'").bind(b.prompt_id).first();
        if (!p) return bad("prompt not open", 404);
        const n = norm(text);
        const existing = await env.DB.prepare("SELECT id FROM answers WHERE prompt_id=? AND norm=?").bind(b.prompt_id, n).first();
        if (existing) {
          await env.DB.prepare("UPDATE answers SET votes=votes+1 WHERE id=?").bind(existing.id).run();
        } else {
          await env.DB.prepare(
            "INSERT INTO answers (id,prompt_id,text,norm,votes,status,created_at) VALUES (?,?,?,?,?, 'visible', ?)"
          ).bind(uid(), b.prompt_id, text, n, 1, now()).run();
        }
        await ablyPublish(env, "triv101:stream", "answer", { prompt_id: b.prompt_id });
        const graduated = await maybeGraduate(env, b.prompt_id);
        return json({ ok: true, graduated });
      }
      if (request.method === "POST" && path === "/api/comment") {
        const b = await readBody(request);
        const text = (b.text || "").trim();
        if (!b.prompt_id || !text) return bad("prompt_id and text required");
        if (text.length > 500) return bad("comment too long");
        if (isProfane(text) || isProfane(b.name)) return bad("Try friendlier words.", 422);
        await env.DB.prepare(
          "INSERT INTO comments (id,prompt_id,name,text,status,created_at) VALUES (?,?,?,?, 'visible', ?)"
        ).bind(uid(), b.prompt_id, (b.name || "").trim().slice(0, 40) || "Guest", text, now()).run();
        await ablyPublish(env, "triv101:stream", "comment", { prompt_id: b.prompt_id });
        return json({ ok: true });
      }
      if (request.method === "POST" && path === "/api/suggest") {
        const b = await readBody(request);
        const text = (b.text || "").trim();
        if (!text) return bad("text required");
        if (text.length > 140) return bad("too long");
        if (text.length < 8) return bad("Ask a full question.");
        if (isProfane(text)) return bad("Try a friendlier question.", 422);
        // Same question already asked? Point the asker at it instead of a duplicate.
        const all = (await env.DB.prepare("SELECT id,text,status FROM prompts WHERE status<>'rejected'").all()).results || [];
        const key = norm(text).replace(/[^a-z0-9 ]/g, "");
        const dupe = all.find((p) => norm(p.text).replace(/[^a-z0-9 ]/g, "") === key);
        if (dupe) return json({ ok: true, id: dupe.id, duplicate: true, pending: dupe.status === "suggested" });
        const id = uid();
        await env.DB.prepare(
          "INSERT INTO prompts (id,text,source,status,created_at) VALUES (?,?, 'suggested','suggested', ?)"
        ).bind(id, text, now()).run();
        return json({ ok: true, id, pending: true });
      }
      if (request.method === "POST" && path === "/api/subscribe") {
        const b = await readBody(request);
        const email = (b.email || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("valid email required");
        // `source` has been arriving in this body since the gate shipped and
        // was being thrown away. Clamped rather than trusted: it is client
        // input, it goes into D1 and it picks the welcome email.
        const source = (b.source || "unknown").trim().toLowerCase()
          .replace(/[^a-z0-9_-]/g, "").slice(0, 60) || "unknown";
        const result = await resendSubscribe(env, email, source);
        // Attribution, best-effort. A failure here must never be the reason
        // someone's cards page errors, so it cannot throw out of the handler.
        // ON CONFLICT keeps the first source rather than overwriting it: where
        // someone found us is the useful fact, not where they were last.
        try {
          await env.DB.prepare(
            "INSERT INTO subscribers (email,source,created_at,resend_ok) VALUES (?,?,?,?) " +
            "ON CONFLICT(email) DO NOTHING"
          ).bind(email, source, now(), result.audience ? 1 : 0).run();
        } catch (e) { /* non-fatal, see above */ }
        return json({ ok: true, ...result });
      }

      // ---- admin
      if (path === "/admin" || path.startsWith("/admin/")) {
        if (!checkAdmin(request, env)) return authChallenge();
        if (request.method === "GET" && path === "/admin") {
          const suggested = (await env.DB.prepare("SELECT id,text FROM prompts WHERE status='suggested' ORDER BY created_at DESC").all()).results || [];
          const quota = parseInt(env.QUOTA || "100", 10);
          const surveying = (await env.DB.prepare("SELECT id,text FROM prompts WHERE status='surveying'").all()).results || [];
          const ready = [];
          for (const p of surveying) {
            const t = await env.DB.prepare("SELECT COALESCE(SUM(votes),0) v FROM answers WHERE prompt_id=? AND status='visible'").bind(p.id).first();
            if ((t.v || 0) >= quota) ready.push(p);
          }
          const comments = (await env.DB.prepare("SELECT id,name,text FROM comments WHERE status='visible' ORDER BY created_at DESC LIMIT 30").all()).results || [];
          const answers = (await env.DB.prepare("SELECT id,text,votes FROM answers WHERE status='visible' ORDER BY created_at DESC LIMIT 30").all()).results || [];
          return new Response(adminPage({
            suggested: suggested.map((p) => `<div class="item">${enc(p.text)} ${act("approve", p.id, "Approve")} ${act("reject", p.id, "Reject")}</div>`),
            ready: ready.map((p) => `<div class="item">${enc(p.text)} ${act("confirm", p.id, "Confirm top 3 → game")}</div>`),
            comments: comments.map((c) => `<div class="item"><b>${enc(c.name)}:</b> ${enc(c.text)} <span class="p">${act("hide-comment", c.id, "Hide")}</span></div>`),
            answers: answers.map((a) => `<div class="item">${enc(a.text)} <span class="p">(${a.votes}) ${act("hide-answer", a.id, "Hide")}</span></div>`)
          }), { headers: { "content-type": "text/html; charset=utf-8" } });
        }
        if (request.method === "POST") {
          const b = await readBody(request);
          const id = b.id;
          if (!id) return bad("id required");
          if (path === "/admin/approve") await env.DB.prepare("UPDATE prompts SET status='surveying' WHERE id=?").bind(id).run();
          else if (path === "/admin/reject") await env.DB.prepare("UPDATE prompts SET status='rejected' WHERE id=?").bind(id).run();
          else if (path === "/admin/confirm") await env.DB.prepare("UPDATE prompts SET status='confirmed', confirmed_at=? WHERE id=?").bind(now(), id).run();
          else if (path === "/admin/hide-comment") await env.DB.prepare("UPDATE comments SET status='hidden' WHERE id=?").bind(id).run();
          else if (path === "/admin/hide-answer") await env.DB.prepare("UPDATE answers SET status='hidden' WHERE id=?").bind(id).run();
          else return bad("unknown action", 404);
          return new Response(null, { status: 303, headers: { "location": "/admin" } });
        }
      }

      return new Response("Not found", { status: 404 });
    } catch (err) {
      return json({ error: String(err && err.message || err) }, { status: 500 });
    }
  }
};
