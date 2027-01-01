"use strict";
/* Shared by the two "answer from the bar" pages: host-room.html (the TV) and
   room.html (the guest's phone). */
window.Bar = (function () {
  var API = "https://triv101-api.dustinramsbottom.workers.dev";
  // The preview page holds these screens in frames named "t101-demo" and plays
  // the server itself, so nothing in a preview touches the real surveys.
  var demo = window.name === "t101-demo" && window.parent !== window;
  var waiting = {}, seq = 0;
  if (demo) addEventListener("message", function (e) {
    if (e.source !== window.parent || !e.data || !waiting[e.data.t101]) return;
    waiting[e.data.t101](e.data.res); delete waiting[e.data.t101];
  });

  // Resolves with the reply, or throws an Error carrying .status.
  function api(path, body) {
    var got = demo
      ? new Promise(function (ok) { waiting[++seq] = ok; window.parent.postMessage({ t101: seq, path: path, body: body || null }, "*"); })
      : fetch(API + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {})
          .then(function (r) { return r.json().then(function (d) { return { s: r.status, d: d }; }); });
    return got.then(function (r) {
      if (r.s < 400) return r.d;
      var e = new Error((r.d && r.d.error) || "That didn't go through. Give it another try."); e.status = r.s; throw e;
    });
  }
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    drop: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function track(name, data) { try { if (window.gtag) gtag("event", name, data || {}); } catch (e) {} }
  function people(n) { return n + (n === 1 ? " person" : " people"); }

  // Canvas text: shrink to fit `lines` lines of `width`, then draw. Returns the next y.
  function write(g, text, x, y, width, size, weight, color, lines) {
    var rows, words = String(text).split(" ");
    for (; ; size -= 2) {
      g.font = weight + " " + size + "px Montserrat, Arial, sans-serif"; rows = [""];
      words.forEach(function (w) {
        var t = rows[rows.length - 1], next = t ? t + " " + w : w;
        if (t && g.measureText(next).width > width) rows.push(w); else rows[rows.length - 1] = next;
      });
      if (size <= 20 || (rows.length <= lines && rows.every(function (r) { return g.measureText(r).width <= width; }))) break;
    }
    g.fillStyle = color; g.textBaseline = "top";
    rows.slice(0, lines).forEach(function (r) { g.fillText(r, x, y, width); y += size * 1.14; });
    return y;
  }

  // Share sheet with the picture where the phone has one. Otherwise put the
  // picture on the page, where a long press saves it.
  function sharePicture(canvas, name, text, holder) {
    return new Promise(function (ok) { canvas.toBlob(ok, "image/png"); }).then(function (blob) {
      var file = new File([blob], name, { type: "image/png" });
      if (!demo && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], text: text }).catch(function (e) { if (e.name !== "AbortError") place(canvas, holder); });
      }
      place(canvas, holder);
    });
  }
  function place(canvas, holder) {
    holder.innerHTML = "";
    var img = new Image(); img.alt = "Your picture, ready to save"; img.src = canvas.toDataURL("image/png");
    var p = document.createElement("p"); p.textContent = "Press and hold the picture to save it. On a computer, right-click it.";
    holder.appendChild(p); holder.appendChild(img); holder.hidden = false;
    img.onload = function () { holder.scrollIntoView({ behavior: "smooth", block: "start" }); };
  }
  return { api: api, demo: demo, store: store, track: track, people: people, write: write, sharePicture: sharePicture,
    reduce: matchMedia("(prefers-reduced-motion: reduce)").matches };
})();
