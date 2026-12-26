// PayPal checkout under the Lemon Squeezy buy button (25 Dec 2026).
//
// Loaded by ls-buy.js, so it reaches exactly the pages that have a buy button and
// needs no tool run across 100 pages. Draws "or pay with PayPal" under the product
// page's main button; the PayPal window opens, the fce-checkout Worker checks and
// captures the payment, and the download links appear right here on the page.
//
// OFF UNTIL THE OWNER SAYS GO. Nothing shows to visitors while LIVE is false.
// Add ?paypal-preview to any product page URL to see it anyway.
//
// To go live: Worker deployed with PAYPAL_ENV "live", the Live client id pasted in
// CLIENT_ID below (it is public, unlike the secret), a test sale done, LIVE = true.
// The button only appears for a product whose files are already in the Worker's
// R2 bucket, so a product can never be sold through PayPal with nothing to send.
(function () {
  var LIVE = false;
  var ENV = "sandbox";            // "live" once the Worker is live too
  var CLIENT_ID = "AYL6XR8DInTwSXRTDp7taz1sB-dXs04P3JBfyINnIScMbYiUVHnOjgzxISZWQS1kkZ2VICH0-1Fg7Orl"; // sandbox; live id is in checkout-worker/wrangler.toml
  var WORKER = "https://fce-checkout.dustinramsbottom.workers.dev";

  var preview = /[?&]paypal-preview\b/.test(location.search);
  if (!LIVE && !preview) return;

  function onReady(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  function css() {
    if (document.getElementById("fce-pp-css")) return;
    var s = document.createElement("style");
    s.id = "fce-pp-css";
    s.textContent =
      ".fce-pp{margin:12px 0 4px;max-width:340px}" +
      ".fce-pp-or{display:flex;align-items:center;gap:10px;color:#777;font:13px Arial,sans-serif;margin:0 0 8px}" +
      ".fce-pp-or:before,.fce-pp-or:after{content:'';flex:1;height:1px;background:#ddd}" +
      ".fce-pp-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px;border:0;border-radius:6px;" +
      "background:#ffc439;color:#111;font:bold 16px Arial,sans-serif;cursor:pointer}" +
      ".fce-pp-btn[disabled]{opacity:.6;cursor:wait}" +
      ".fce-pp-note{font:12px/1.4 Arial,sans-serif;color:#777;margin:6px 0 0}" +
      ".fce-pp-done{background:#0e0e1a;color:#f4f1e8;border-radius:10px;padding:16px;font:15px/1.5 Arial,sans-serif;margin-top:10px}" +
      ".fce-pp-done b{color:#d4af37}.fce-pp-done a.fce-pp-dl{display:inline-block;margin-top:8px;background:#d4af37;color:#0e0e1a;" +
      "padding:10px 18px;border-radius:6px;font-weight:bold;text-decoration:none}" +
      ".fce-pp-err{color:#b00020;font:13px Arial,sans-serif;margin:6px 0 0}";
    document.head.appendChild(s);
  }

  function post(path, body) {
    return fetch(WORKER + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (d) { d._status = r.status; return d; }); });
  }

  // The promo code the Lemon Squeezy button would carry, so PayPal charges the same.
  function codeFor(btn) {
    var m = (btn.getAttribute("href") || "").match(/checkout\[discount_code\]=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  var ERR = {
    region_blocked: "PayPal isn't available for buyers in the EU or UK yet. Please use the card checkout above.",
    instrument_declined: "PayPal couldn't use that payment method. Please try again and pick another one.",
    not_ready: "This one isn't available through PayPal yet. Please use the checkout above.",
  };

  function done(box, d) {
    var html = '<div class="fce-pp-done"><b>Thank you!</b> Your order of ' + escapeHtml(d.product) + " is paid.<br>";
    if (d.licenseKey) {
      html += 'Your license key: <b style="font-family:monospace;letter-spacing:1px">' + escapeHtml(d.licenseKey) + "</b><br>" +
        'Enter it under "Already purchased? Enter your license key" in the generator.';
    } else if (d.pending) {
      html += "PayPal is still clearing the payment. Your download page will open the moment it completes:<br>" +
        '<a class="fce-pp-dl" href="' + d.downloadUrl + '" target="_blank" rel="noopener">Open my download page</a>';
    } else {
      html += '<a class="fce-pp-dl" href="' + d.downloadUrl + '" target="_blank" rel="noopener">Download my files</a>' +
        '<div class="fce-pp-note" style="color:#bbb">Bookmark it: the link works for 90 days. Lost it? Visit <a style="color:#d4af37" href="/my-downloads.html">My downloads</a>.</div>';
    }
    box.innerHTML = html + "</div>";
    try { if (window.gtag) gtag("event", "purchase", { currency: "USD", value: Number(box.getAttribute("data-price")), transaction_id: d.orderId, items: [{ item_id: d.pid, item_name: d.product }] }); } catch (e) {}
  }
  function escapeHtml(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function loadSdk() {
    return new Promise(function (resolve, reject) {
      if (window.paypal && window.paypal.createInstance) return resolve();
      var s = document.createElement("script");
      s.src = ENV === "live" ? "https://www.paypal.com/web-sdk/v6/core" : "https://www.sandbox.paypal.com/web-sdk/v6/core";
      s.async = true; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function mount(btn, info) {
    var pid = btn.getAttribute("data-product");
    var box = document.createElement("div");
    box.className = "fce-pp";
    box.setAttribute("data-price", info.price);
    box.innerHTML = '<div class="fce-pp-or">or</div>' +
      '<button type="button" class="fce-pp-btn" aria-label="Pay with PayPal">Pay with <span style="font-style:italic;color:#003087">Pay</span><span style="font-style:italic;color:#009cde;margin-left:-8px">Pal</span></button>' +
      '<div class="fce-pp-note">Instant download after payment. Pay with your PayPal balance, bank or card.</div>' +
      '<div class="fce-pp-err" hidden></div>';
    btn.parentNode.insertBefore(box, btn.nextSibling);
    var b = box.querySelector(".fce-pp-btn"), err = box.querySelector(".fce-pp-err");
    function fail(code) { err.hidden = false; err.textContent = ERR[code] || "Something went wrong with PayPal. Please try again, or use the checkout above."; b.disabled = false; }

    if (!CLIENT_ID) { // preview before the PayPal app exists: show the button, explain the click
      b.onclick = function () { err.hidden = false; err.textContent = "Preview: PayPal opens here once the PayPal app keys are added."; };
      return;
    }
    loadSdk().then(function () {
      return window.paypal.createInstance({ clientId: CLIENT_ID, components: ["paypal-payments"], pageType: "checkout" });
    }).then(function (sdk) {
      var session = sdk.createPayPalOneTimePaymentSession({
        onApprove: function (data) {
          return post("/api/paypal/orders/" + data.orderId + "/capture").then(function (d) {
            if (d.ok) { d.orderId = data.orderId; done(box, d); } else fail(d.error);
          });
        },
        onCancel: function () { b.disabled = false; },
        onError: function () { fail(); },
      });
      b.onclick = function () {
        b.disabled = true; err.hidden = true;
        try { if (window.gtag) gtag("event", "begin_checkout", { method: "paypal", items: [{ item_id: pid }] }); } catch (e) {}
        var orderPromise = post("/api/paypal/orders", { product: pid, code: codeFor(btn) }).then(function (d) {
          if (!d.orderId) { fail(d.error); throw new Error(d.error); }
          return { orderId: d.orderId };
        });
        session.start({ presentationMode: "auto" }, orderPromise).catch(function () { b.disabled = false; });
      };
    }).catch(function () { box.remove(); }); // SDK blocked or down: the card button still works
  }

  onReady(function () {
    var btn = document.querySelector("#wsite-com-product-add-to-cart.ls-buy[data-product]");
    if (!btn || btn.style.display === "none") return;
    css();
    var pid = btn.getAttribute("data-product");
    fetch(WORKER + "/api/product/" + encodeURIComponent(pid)).then(function (r) { return r.json(); }).then(function (info) {
      if (info && info.sellable) mount(btn, info);
    }).catch(function () {
      if (preview) mount(btn, { price: btn.getAttribute("data-fce-price") || "" }); // Worker not deployed yet
    });
  });
})();
