/* A bingo card each guest plays on their own phone.
 *
 * Adapted Jan 2027 from play-card.js in tooniebuckerooni/bingocardgenerator2
 * (Election Night Bingo) for pages on this site. Differences from that one:
 * several lists per game (data.decks), squares that turn over in 3D, a names
 * mode for human bingo, a full-screen code for the host's TV, and no alert or
 * confirm boxes. Everything runs in the browser; names never leave the phone.
 *
 * Markup is built by _tools/build-play-pages.js. Data is the JSON in
 * <script type="application/json" class="fp-data"> inside .fp. */
(function () {
  "use strict";
  function ev(n, p) { try { if (window.gtag) window.gtag("event", n, p || {}); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function rng(s) { return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function deal(pool, seed) {
    var r = rng(seed), a = pool.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    a = a.slice(0, 24); a.splice(12, 0, null); return a;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  var LINES = [], i, n;
  for (i = 0; i < 5; i++) { LINES.push([0, 1, 2, 3, 4].map(function (c) { return i * 5 + c; })); LINES.push([0, 1, 2, 3, 4].map(function (r) { return r * 5 + i; })); }
  LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

  function start(root) {
    var g = JSON.parse(root.querySelector(".fp-data").textContent);
    var box = root.querySelector(".fp-card"), note = root.querySelector(".fp-note");
    var preview = root.hasAttribute("data-preview");
    var deck = g.decks[0], st, card, won = 0, renew = 0, warned = "";
    var saved = load("fce_play_" + g.slug + "_deck");
    g.decks.forEach(function (d) { if (d.id === saved) deck = d; });
    function key() { return "fce_play_" + g.slug + "_" + deck.id; }
    function fresh() { var m = []; for (n = 0; n < 25; n++) m.push(n === 12 ? 1 : 0); return { seed: (Math.random() * 4294967296) >>> 0, marks: m }; }
    function lines() { return LINES.filter(function (l) { return l.every(function (k) { return st.marks[k]; }); }); }
    function link(from) { return g.page + "?utm_source=share&utm_medium=social&utm_campaign=" + g.campaign + "&utm_content=" + from; }
    function say(t) { note.textContent = t; }

    function draw() {
      st = load(key());
      if (!st || !Array.isArray(st.marks) || st.marks.length !== 25) { st = fresh(); save(key(), st); ev("play_card_dealt", { game: g.slug, deck: deck.id }); }
      card = deal(deck.squares, st.seed); won = lines().length;
      box.innerHTML = '<div class="fp-hd" aria-hidden="true"><span>B</span><span>I</span><span>N</span><span>G</span><span>O</span></div><div class="fp-g">' +
        card.map(function (s, k) {
          if (s === null) return '<div class="fp-s fp-free"><span>FREE</span></div>';
          return '<button type="button" class="fp-s" data-k="' + k + '" aria-pressed="' + !!st.marks[k] + '" style="--i:' + k + '"><span class="fp-in"><span class="fp-f">' + esc(s) + '</span><span class="fp-b"><em>' + esc(s) + '</em><i></i></span></span></button>';
        }).join("") + "</div>";
      names(); glow(); fit();
      root.querySelectorAll("[data-deck]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.deck === deck.id); });
      box.classList.remove("fp-deal"); void box.offsetWidth; box.classList.add("fp-deal");
    }
    function names() {
      if (!g.names) return;
      box.querySelectorAll(".fp-s[data-k]").forEach(function (b) { var v = st.marks[b.dataset.k]; b.querySelector("i").textContent = typeof v === "string" ? v : ""; });
    }
    function glow() {
      var on = {}; lines().forEach(function (l) { l.forEach(function (k) { on[k] = 1; }); });
      box.querySelectorAll(".fp-s").forEach(function (b, k) { b.classList.toggle("fp-line", !!on[k]); });
      var full = st.marks.every(Boolean), w = lines().length, el = root.querySelector(".fp-win");
      el.hidden = !w; el.textContent = full ? "Full card!" : w > 1 ? w + " lines!" : "Bingo!";
    }
    var ctx = document.createElement("canvas").getContext("2d");
    // Long words must never split or push a column wide: measure on the device.
    function fit() {
      box.querySelectorAll(".fp-s[data-k] .fp-f").forEach(function (f) {
        var b = f.parentNode; b.style.fontSize = "";
        var size = parseFloat(getComputedStyle(b).fontSize), fam = getComputedStyle(b).fontFamily, room = f.clientWidth - 7, words = f.textContent.split(/\s+/);
        for (;;) {
          ctx.font = "600 " + size + "px " + fam;
          var wide = Math.max.apply(null, words.map(function (w) { return ctx.measureText(w).width; }));
          b.style.fontSize = size + "px";
          if ((wide <= room && f.scrollHeight <= f.clientHeight + 1) || size <= 8) break;
          size -= 0.5;
        }
      });
    }
    function mark(k, v) {
      st.marks[k] = v; save(key(), st);
      box.querySelector('[data-k="' + k + '"]').setAttribute("aria-pressed", !!v);
      names(); var w = lines().length;
      if (w > won) { ev("play_bingo", { game: g.slug, deck: deck.id, lines: w }); try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} }
      won = w; glow();
    }
    var ask = root.querySelector(".fp-ask"), askK = -1;
    function askName(k) {
      askK = k; warned = ""; ask.hidden = false; ask.querySelector("label").textContent = card[k]; ask.querySelector("p").textContent = "";
      var f = ask.querySelector("input"); f.value = ""; f.focus();
    }
    if (ask) ask.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = ask.querySelector("input").value.trim().slice(0, 24), low = v.toLowerCase();
      if (!v) { ask.querySelector("p").textContent = "Type their name first."; return; }
      if (warned !== low && st.marks.some(function (m, k) { return k !== askK && typeof m === "string" && m.toLowerCase() === low; })) {
        warned = low; ask.querySelector("p").textContent = v + " is already on your card. Tap Add again to use them twice."; return;
      }
      ask.hidden = true; mark(askK, v); box.querySelector('[data-k="' + askK + '"]').focus();
    });

    box.addEventListener("click", function (e) {
      var b = e.target.closest(".fp-s[data-k]"); if (!b) return;
      var k = +b.dataset.k;
      if (g.names && !st.marks[k]) return askName(k);
      mark(k, st.marks[k] ? 0 : 1);
    });
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-deck],[data-act]"); if (!b) return;
      if (b.dataset.deck) { g.decks.forEach(function (d) { if (d.id === b.dataset.deck) deck = d; }); save("fce_play_" + g.slug + "_deck", deck.id); if (ask) ask.hidden = true; draw(); return; }
      var act = b.dataset.act;
      if (act === "cancel") { ask.hidden = true; return; }
      if (act === "qr" || act === "qr-close") {
        var q = root.querySelector(".fp-qr"); q.hidden = act !== "qr"; document.documentElement.style.overflow = q.hidden ? "" : "hidden";
        (q.hidden ? root.querySelector('[data-act="qr"]') : q.querySelector("button")).focus(); if (!q.hidden) ev("play_qr", { game: g.slug }); return;
      }
      if (act === "new") {
        if (!renew && st.marks.filter(Boolean).length > 1) { renew = 1; b.textContent = "Clear this card? Tap again"; setTimeout(function () { renew = 0; b.textContent = "Deal me a new card"; }, 4000); return; }
        renew = 0; b.textContent = "Deal me a new card"; save(key(), fresh()); draw(); return;
      }
      if (preview && (act === "share" || act === "copy")) { say("Sharing works once the page is on the site."); return; }
      if (act === "copy") {
        var u = link("copy"); ev("share", { method: "copy_link", item_id: g.slug });
        if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { say("Link copied."); }, function () { say(u); }); else say(u);
        return;
      }
      if (act === "share") {
        b.disabled = true;
        picture().then(function (blob) {
          var file = new File([blob], g.slug + ".png", { type: "image/png" });
          var d = { files: [file], title: g.game, text: (won ? g.won : g.share) + " " + link("native") };
          if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share(d).then(function () { ev("share", { method: "native", item_id: g.slug }); }, function () {});
          var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); ev("share", { method: "download", item_id: g.slug });
          say("Saved as a picture, ready to post.");
        }).catch(function () { say("The picture didn't work on this device. Try Copy link."); }).then(function () { b.disabled = false; });
      }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var q = root.querySelector(".fp-qr"); if (!q.hidden) q.querySelector("button").click(); if (ask) ask.hidden = true; } });

    // Story-sized picture of the card. Names are left out on purpose.
    function picture() {
      var C = g.colours, W = 1080, H = 1920, cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = W; cv.height = H;
      function rr(X, Y, w, h, r, f) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); x.fillStyle = f; x.fill(); }
      function txt(s, X, Y, font, f) { x.font = font; x.fillStyle = f; x.fillText(s, X, Y); }
      var D = "'Montserrat',Arial,sans-serif", pad = 70, gap = 14, c = (W - pad * 2 - gap * 4) / 5, top = 420;
      x.fillStyle = C.head; x.fillRect(0, 0, W, H); x.textAlign = "center"; x.textBaseline = "middle";
      txt(g.game.toUpperCase(), W / 2, 250, "800 84px " + D, C.headInk); txt(won ? "BINGO!" : deck.label, W / 2, 340, "700 46px " + D, C.mark);
      rr(pad - 26, top - 26, W - pad * 2 + 52, 5 * (c + gap) + 38, 30, C.bg);
      card.forEach(function (s, k) {
        var X = pad + (k % 5) * (c + gap), Y = top + Math.floor(k / 5) * (c + gap), m = st.marks[k];
        rr(X, Y, c, c, 14, s === null ? C.head : m ? C.mark : "#fff");
        if (s === null) return txt("FREE", X + c / 2, Y + c / 2, "800 40px " + D, C.headInk);
        x.font = "600 24px " + D; x.fillStyle = C.ink; var L = [], cur = "";
        s.split(" ").forEach(function (w) { var t = cur ? cur + " " + w : w; if (x.measureText(t).width > c - 14 && cur) { L.push(cur); cur = w; } else cur = t; }); L.push(cur);
        L.forEach(function (l, j) { x.fillText(l, X + c / 2, Y + c / 2 + (j - (L.length - 1) / 2) * 28, c - 8); });
      });
      txt("Get your own free card", W / 2, H - 230, "600 42px " + D, C.headInk);
      txt(g.page.replace(/^https:\/\/www\./, "").replace(/\.html$/, ""), W / 2, H - 165, "700 38px " + D, C.mark);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok(b) : no(); }, "image/png"); });
    }
    draw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    var T; window.addEventListener("resize", function () { clearTimeout(T); T = setTimeout(fit, 150); });
  }
  document.querySelectorAll(".fp").forEach(start);
})();
