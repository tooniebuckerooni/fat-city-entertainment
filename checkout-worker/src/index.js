// fce-checkout: PayPal checkout and download delivery for fatcityentertainment.com
// and bingocardgenerator.online. One file on purpose, like the other Workers here.
//
// WHAT IT DOES
//   1. The product page asks this Worker to create a PayPal order. The price comes
//      from catalog.json (generated from the product pages), never from the browser.
//   2. The buyer approves in PayPal's window. This Worker checks the order (right
//      product, right amount, buyer not in a blocked VAT region) and captures it.
//   3. It records the order and hands back a private download page (/d/<token>):
//      90-day links, the files streamed from the R2 bucket. A license product
//      (Bingo Card Generator Pro) gets a license key instead, which the
//      bcg-license-verify Worker can check here with a Lemon Squeezy-shaped API.
//   4. PayPal's webhook does steps 2 and 3 again if the buyer closed the window,
//      and turns a refund or chargeback into a revoked order. Every step is
//      idempotent on the PayPal order id, so a sale is never fulfilled twice.
//   5. A nightly job copies each product's files out of Lemon Squeezy into R2
//      (LS shuts down 31 March 2027, and its files go with it). Anything already
//      in R2 is left alone, so a corrected file uploaded by hand is never overwritten.
//
// SECRETS (Cloudflare > the Worker > Settings > Variables and Secrets, typed by the
// owner, never in this repo): PAYPAL_CLIENT_SECRET, LS_API_KEY (optional, for the
// file copy), RESEND_API_KEY (optional, for the receipt email), ADMIN_TOKEN.
// Plain vars live in wrangler.toml.
//
// The Stripe Managed Payments move (Lemon Squeezy's own recommendation) delivers no
// files or keys either, so its webhook will call the same fulfil() below.

import CATALOG from "./catalog.json";

// EU member states plus the UK: VAT is due from the first sale there and a
// non-registered seller cannot collect it, so PayPal sales to these buyers are
// declined before capture (they can still buy by card through the merchant of
// record). Override with the BLOCKED_COUNTRIES var, comma separated; "" turns it off.
const DEFAULT_BLOCKED = "AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,GB";

const DAY = 86400000;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      const p = url.pathname;
      if (p === "/api/health") return json({ ok: true, env: paypalEnv(env), products: Object.keys(CATALOG.products).length }, 200, cors);
      let m;
      if ((m = p.match(/^\/api\/product\/([\w-]+)$/)) && request.method === "GET") return json(await productInfo(m[1], env), 200, cors);
      if (p === "/api/paypal/orders" && request.method === "POST") return json(...(await createOrder(request, env)), cors);
      if ((m = p.match(/^\/api\/paypal\/orders\/([A-Z0-9]+)\/capture$/)) && request.method === "POST") return json(...(await captureOrder(m[1], env, url)), cors);
      if (p === "/api/paypal/webhook" && request.method === "POST") return webhook(request, env, url);
      if (p === "/api/lookup" && request.method === "POST") return json(...(await lookup(request, env, url)), cors);
      if (p === "/v1/licenses/validate" && request.method === "POST") return json(await licenseValidate(request, env), 200, cors);
      if (p === "/v1/licenses/activate" && request.method === "POST") return json(await licenseActivate(request, env), 200, cors);
      if ((m = p.match(/^\/d\/([A-Za-z0-9_-]{20,})$/)) && request.method === "GET") return downloadPage(m[1], env, url);
      if ((m = p.match(/^\/d\/([A-Za-z0-9_-]{20,})\/(\d+)$/)) && request.method === "GET") return downloadFile(m[1], Number(m[2]), env);
      if (p === "/admin/copy-ls-files" && request.method === "POST") {
        if (!adminOk(request, env)) return json({ error: "forbidden" }, 403, cors);
        return json(await copyLsFiles(env, url.searchParams.get("product")), 200, cors);
      }
      return json({ error: "not found" }, 404, cors);
    } catch (e) {
      console.error("unhandled", e && e.stack);
      return json({ error: "server_error" }, 500, cors);
    }
  },
  async scheduled(event, env, ctx) {
    if (env.LS_API_KEY) ctx.waitUntil(copyLsFiles(env).then(r => console.log("ls copy", JSON.stringify(r))));
  },
};

// ---------- helpers ----------
function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}
function corsHeaders(request, env) {
  const allowed = String(env.ALLOWED_ORIGINS || "https://www.fatcityentertainment.com,https://bingocardgenerator.online").split(",").map(s => s.trim());
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
function adminOk(request, env) {
  const h = request.headers.get("Authorization") || "";
  return !!env.ADMIN_TOKEN && h === "Bearer " + env.ADMIN_TOKEN;
}
function paypalEnv(env) { return env.PAYPAL_ENV === "live" ? "live" : "sandbox"; }
function paypalBase(env) { return paypalEnv(env) === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com"; }
function token(bytes = 24) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function blocked(env) {
  const v = env.BLOCKED_COUNTRIES === undefined ? DEFAULT_BLOCKED : env.BLOCKED_COUNTRIES;
  return new Set(String(v).split(",").map(s => s.trim().toUpperCase()).filter(Boolean));
}
function siteFor(product) {
  return product.page && product.page.startsWith("https://") ? new URL(product.page).origin : "https://www.fatcityentertainment.com";
}

// Promo codes the PayPal checkout honours, mirroring the Lemon Squeezy codes so a
// PayPal buyer never pays more than a card buyer. PROMOS is a JSON var:
// [{"code":"PARTYTHIRD","pct":33.33,"start":"2026-12-01","end":"2027-01-08","exclude":["p103"]}]
// `end` is exclusive. `products` (if given) limits the code to those ids.
function promoPrice(pid, product, code, env, now = Date.now()) {
  const list = parsePromos(env);
  const c = String(code || "").trim().toUpperCase();
  const base = Math.round(Number(product.price) * 100);
  if (!c) return { cents: base, code: null };
  const pr = list.find(x => String(x.code).toUpperCase() === c);
  if (!pr) return { cents: base, code: null, invalid: true };
  if (now < Date.parse(pr.start + "T00:00:00Z") || now >= Date.parse(pr.end + "T00:00:00Z") + 12 * 3600000) return { cents: base, code: null, invalid: true };
  if (pr.products && !pr.products.includes(pid)) return { cents: base, code: null, invalid: true };
  if (pr.exclude && pr.exclude.includes(pid)) return { cents: base, code: null, invalid: true };
  return { cents: base - Math.round(base * Number(pr.pct) / 100), code: c };
}
function parsePromos(env) {
  try { return JSON.parse(env.PROMOS || "[]"); } catch { return []; }
}
const money = cents => (cents / 100).toFixed(2);

// ---------- PayPal API ----------
let _tok = null;
async function paypalToken(env) {
  if (_tok && _tok.exp > Date.now() + 60000) return _tok.value;
  if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) throw new Error("PayPal credentials are not set");
  const r = await fetch(paypalBase(env) + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_CLIENT_SECRET), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const d = await r.json();
  if (!r.ok) throw new Error("PayPal auth failed: " + (d.error_description || r.status));
  _tok = { value: d.access_token, exp: Date.now() + d.expires_in * 1000 };
  return _tok.value;
}
async function pp(env, path, opts = {}) {
  const t = await paypalToken(env);
  const r = await fetch(paypalBase(env) + path, {
    method: opts.method || "GET",
    headers: { Authorization: "Bearer " + t, "Content-Type": "application/json", ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await r.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  return { ok: r.ok, status: r.status, data };
}

// ---------- product info ----------
async function filesFor(pid, env) {
  const listed = await env.FILES.list({ prefix: `products/${pid}/` });
  return listed.objects.filter(o => !o.key.endsWith("/")).map(o => ({ key: o.key, name: o.key.split("/").pop(), size: o.size }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
async function productInfo(pid, env) {
  const product = CATALOG.products[pid];
  if (!product) return { pid, sellable: false };
  const files = product.license ? [] : await filesFor(pid, env);
  return {
    pid, name: product.name, price: product.price, currency: CATALOG.currency,
    // A download with no file in R2 yet is not sellable: never take money for nothing.
    sellable: !!product.license || files.length > 0,
    files: files.length,
  };
}

// ---------- create ----------
async function createOrder(request, env) {
  let body = {};
  try { body = await request.json(); } catch {}
  const pid = String(body.product || "");
  const product = CATALOG.products[pid];
  if (!product) return [{ error: "unknown_product" }, 400];
  const info = await productInfo(pid, env);
  if (!info.sellable) return [{ error: "not_ready" }, 409];
  const pr = promoPrice(pid, product, body.code, env);
  const value = money(pr.cents);
  const r = await pp(env, "/v2/checkout/orders", {
    method: "POST",
    headers: { "PayPal-Request-Id": "create-" + token(12) },
    body: {
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: pid,
        custom_id: pid + (pr.code ? "|" + pr.code : ""),
        description: product.name.slice(0, 127),
        soft_descriptor: "FATCITY",
        amount: { currency_code: CATALOG.currency, value },
        items: [{ name: product.name.slice(0, 127), quantity: "1", category: "DIGITAL_GOODS", sku: pid, unit_amount: { currency_code: CATALOG.currency, value } }],
      }],
      payment_source: { paypal: { experience_context: { brand_name: "Fat City Entertainment", shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW" } } },
    },
  });
  if (!r.ok) { console.error("create failed", r.status, JSON.stringify(r.data).slice(0, 500)); return [{ error: "paypal_create_failed" }, 502]; }
  return [{ orderId: r.data.id, price: value, code: pr.code, codeInvalid: !!pr.invalid }, 200];
}

// ---------- capture ----------
// Expected amount for an order, recomputed from the catalog and the code recorded
// in custom_id when the order was made (so a code that expires between create and
// capture still matches what the buyer approved).
function expectedFor(unit, env, createdAt) {
  const [pid, code] = String(unit.custom_id || unit.reference_id || "").split("|");
  const product = CATALOG.products[pid];
  if (!product) return null;
  const pr = promoPrice(pid, product, code, env, createdAt ? Date.parse(createdAt) : Date.now());
  return { pid, product, value: money(pr.cents), code: pr.code };
}

async function captureOrder(orderId, env, url) {
  const existing = await env.ORDERS.get("order:" + orderId, "json");
  if (existing && existing.status === "fulfilled") return [publicResult(existing, url), 200];

  const got = await pp(env, "/v2/checkout/orders/" + orderId);
  if (!got.ok) return [{ error: "order_not_found" }, 404];
  const order = got.data;
  const unit = (order.purchase_units || [])[0] || {};
  const exp = expectedFor(unit, env, order.create_time);
  if (!exp) return [{ error: "unknown_product" }, 400];
  if (unit.amount?.currency_code !== CATALOG.currency || unit.amount?.value !== exp.value) {
    console.error("amount mismatch", orderId, JSON.stringify(unit.amount), exp.value);
    return [{ error: "amount_mismatch" }, 400];
  }

  let captured = order;
  if (order.status === "APPROVED") {
    const country = (order.payer?.address?.country_code || order.payment_source?.paypal?.address?.country_code || "").toUpperCase();
    if (country && blocked(env).has(country)) return [{ error: "region_blocked", country }, 403];
    const c = await pp(env, `/v2/checkout/orders/${orderId}/capture`, { method: "POST", headers: { "PayPal-Request-Id": "capture-" + orderId } });
    if (!c.ok) {
      const issue = c.data?.details?.[0]?.issue || "";
      console.error("capture failed", orderId, c.status, issue);
      // INSTRUMENT_DECLINED: PayPal wants the buyer to pick another funding source.
      return [{ error: issue === "INSTRUMENT_DECLINED" ? "instrument_declined" : "capture_failed" }, 402];
    }
    captured = c.data;
  } else if (order.status !== "COMPLETED") {
    return [{ error: "not_approved", status: order.status }, 409];
  }

  const cap = captured.purchase_units?.[0]?.payments?.captures?.[0];
  if (!cap || (cap.status !== "COMPLETED" && cap.status !== "PENDING")) return [{ error: "capture_incomplete", status: cap && cap.status }, 402];
  if (cap.amount?.value !== exp.value || cap.amount?.currency_code !== CATALOG.currency) return [{ error: "amount_mismatch" }, 400];

  const rec = await fulfil(env, {
    source: "paypal",
    orderId,
    captureId: cap.id,
    captureStatus: cap.status,
    pid: exp.pid,
    amount: exp.value,
    currency: CATALOG.currency,
    code: exp.code,
    email: captured.payer?.email_address || captured.payment_source?.paypal?.email_address || "",
    name: [captured.payer?.name?.given_name, captured.payer?.name?.surname].filter(Boolean).join(" "),
    country: captured.payer?.address?.country_code || "",
  }, url);
  return [publicResult(rec, url), 200];
}

// ---------- fulfil (shared by PayPal now, Stripe later) ----------
async function fulfil(env, sale, url) {
  const key = "order:" + sale.orderId;
  const prior = await env.ORDERS.get(key, "json");
  if (prior && prior.status === "fulfilled") return prior;
  const product = CATALOG.products[sale.pid];
  const days = Number(env.DOWNLOAD_DAYS || 90);
  const rec = {
    ...sale,
    product: product.name,
    status: "fulfilled",
    pending: sale.captureStatus === "PENDING", // eCheck etc: links work once PayPal completes it
    token: prior?.token || token(),
    createdAt: prior?.createdAt || new Date().toISOString(),
    expiresAt: new Date(Date.now() + days * DAY).toISOString(),
    downloads: prior?.downloads || 0,
  };
  if (product.license && !rec.licenseKey) {
    rec.licenseKey = "FCE-" + token(12).toUpperCase().replace(/[^A-Z0-9]/g, "X").slice(0, 16).match(/.{4}/g).join("-");
    await env.ORDERS.put("license:" + rec.licenseKey, JSON.stringify({
      key: rec.licenseKey, orderId: sale.orderId, pid: sale.pid, product: product.name, email: sale.email,
      status: rec.pending ? "inactive" : "active", activation_limit: product.license.activation_limit,
      hours: product.license.hours, createdAt: rec.createdAt, activatedAt: null, instances: [],
    }));
  }
  await env.ORDERS.put(key, JSON.stringify(rec));
  await env.ORDERS.put("token:" + rec.token, sale.orderId);
  if (sale.captureId) await env.ORDERS.put("capture:" + sale.captureId, sale.orderId);
  if (sale.email) {
    const ek = "email:" + await sha256(sale.email.trim().toLowerCase());
    const list = (await env.ORDERS.get(ek, "json")) || [];
    if (!list.includes(sale.orderId)) { list.push(sale.orderId); await env.ORDERS.put(ek, JSON.stringify(list)); }
  }
  if (!prior) await sendReceipt(env, rec, url).catch(e => console.error("receipt failed", e && e.message));
  return rec;
}

function publicResult(rec, url) {
  return {
    ok: true,
    product: rec.product,
    pid: rec.pid,
    downloadUrl: rec.licenseKey ? null : `${url.origin}/d/${rec.token}`,
    licenseKey: rec.licenseKey || null,
    pending: !!rec.pending,
    expiresAt: rec.expiresAt,
    email: rec.email ? rec.email.replace(/^(.).*(@.*)$/, "$1***$2") : "",
  };
}

async function sendReceipt(env, rec, url) {
  if (!env.RESEND_API_KEY || !env.RECEIPT_FROM || !rec.email) return;
  const link = rec.licenseKey ? null : `${url.origin}/d/${rec.token}`;
  const site = siteFor(CATALOG.products[rec.pid]);
  const lines = rec.licenseKey
    ? `<p>Your license key:</p><p style="font:bold 20px monospace;letter-spacing:1px">${esc(rec.licenseKey)}</p><p>Paste it into <a href="${site}">${esc(site.replace("https://", ""))}</a> under "Already purchased? Enter your license key".</p>`
    : `<p><a href="${link}" style="display:inline-block;background:#d4af37;color:#0e0e1a;padding:12px 22px;border-radius:6px;font-weight:bold;text-decoration:none">Download your files</a></p><p>The link works for ${Number(env.DOWNLOAD_DAYS || 90)} days. Lost it? Reply to this email and we will send a fresh one.</p>`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1a1a2e">
    <div style="background:#0e0e1a;color:#d4af37;padding:18px 22px;font-size:22px;font-weight:bold">Fat City Entertainment</div>
    <div style="padding:22px"><p>Thanks for your order of <strong>${esc(rec.product)}</strong> (US$${esc(rec.amount)}, paid with PayPal).</p>${lines}
    <p style="color:#666;font-size:13px">PayPal order ${esc(rec.orderId)}</p></div></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.RECEIPT_FROM, to: [rec.email], reply_to: env.RECEIPT_REPLY_TO || undefined, subject: `Your download: ${rec.product}`, html }),
  });
  if (!r.ok) console.error("resend", r.status, (await r.text()).slice(0, 300));
}

// ---------- webhook ----------
async function webhook(request, env, url) {
  const raw = await request.text();
  let event;
  try { event = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  if (!env.PAYPAL_WEBHOOK_ID) return new Response("webhook id not set", { status: 503 });
  const h = n => request.headers.get(n);
  const v = await pp(env, "/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: h("paypal-auth-algo"), cert_url: h("paypal-cert-url"), transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"), transmission_time: h("paypal-transmission-time"),
      webhook_id: env.PAYPAL_WEBHOOK_ID, webhook_event: event,
    },
  });
  if (!v.ok || v.data.verification_status !== "SUCCESS") return new Response("unverified", { status: 401 });

  const type = event.event_type;
  const res = event.resource || {};
  if (type === "CHECKOUT.ORDER.APPROVED") {
    // Buyer approved but the page never called capture (closed tab, lost signal).
    await captureOrder(res.id, env, url);
  } else if (type === "PAYMENT.CAPTURE.COMPLETED") {
    const orderId = res.supplementary_data?.related_ids?.order_id || (await env.ORDERS.get("capture:" + res.id));
    if (orderId) {
      const rec = await env.ORDERS.get("order:" + orderId, "json");
      if (!rec) await captureOrder(orderId, env, url);
      else if (rec.pending) await setOrder(env, orderId, { pending: false }, "active");
    }
  } else if (["PAYMENT.CAPTURE.REFUNDED", "PAYMENT.CAPTURE.REVERSED", "PAYMENT.CAPTURE.DENIED"].includes(type)) {
    const capId = type === "PAYMENT.CAPTURE.REFUNDED" ? (res.links || []).find(l => l.rel === "up")?.href?.split("/").pop() : res.id;
    const orderId = res.supplementary_data?.related_ids?.order_id || (capId && (await env.ORDERS.get("capture:" + capId)));
    if (orderId) await setOrder(env, orderId, { status: "revoked", revokedFor: type }, "inactive");
  }
  return new Response("ok");
}
async function setOrder(env, orderId, patch, licenseStatus) {
  const rec = await env.ORDERS.get("order:" + orderId, "json");
  if (!rec) return;
  Object.assign(rec, patch);
  await env.ORDERS.put("order:" + orderId, JSON.stringify(rec));
  if (rec.licenseKey) {
    const lk = await env.ORDERS.get("license:" + rec.licenseKey, "json");
    if (lk) { lk.status = licenseStatus; await env.ORDERS.put("license:" + rec.licenseKey, JSON.stringify(lk)); }
  }
}

// ---------- lookup (lost link) ----------
// The buyer gives the email PayPal has for them and the PayPal transaction id from
// PayPal's own receipt. Both must match, so an email address alone reveals nothing.
async function lookup(request, env, url) {
  let body = {};
  try { body = await request.json(); } catch {}
  const email = String(body.email || "").trim().toLowerCase();
  const ref = String(body.ref || "").trim().toUpperCase();
  if (!email || !ref) return [{ error: "missing" }, 400];
  const orderId = (await env.ORDERS.get("capture:" + ref)) || ref;
  const rec = await env.ORDERS.get("order:" + orderId, "json");
  if (!rec || (rec.email || "").toLowerCase() !== email || rec.status !== "fulfilled") return [{ error: "not_found" }, 404];
  if (Date.parse(rec.expiresAt) < Date.now()) {
    rec.expiresAt = new Date(Date.now() + Number(env.DOWNLOAD_DAYS || 90) * DAY).toISOString();
    await env.ORDERS.put("order:" + orderId, JSON.stringify(rec));
  }
  return [publicResult(rec, url), 200];
}

// ---------- downloads ----------
async function orderByToken(t, env) {
  const orderId = await env.ORDERS.get("token:" + t);
  return orderId ? env.ORDERS.get("order:" + orderId, "json") : null;
}
function page(title, body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)}</title><style>body{margin:0;background:#0e0e1a;color:#f4f1e8;font:16px/1.5 Arial,sans-serif}.w{max-width:620px;margin:0 auto;padding:28px 20px}
h1{color:#d4af37;font-size:24px;margin:0 0 6px}.f{display:block;background:#1b1b2f;border:1px solid #2e2e4a;border-radius:10px;padding:14px 16px;margin:10px 0;color:#fff;text-decoration:none}
.f b{color:#d4af37}.s{color:#aaa;font-size:14px}a{color:#d4af37}</style></head><body><div class="w">${body}</div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
async function downloadPage(t, env, url) {
  const rec = await orderByToken(t, env);
  if (!rec || rec.status !== "fulfilled") return page("Link not found", `<h1>This download link isn't active</h1><p>If you paid for it, find your order at <a href="https://www.fatcityentertainment.com/my-downloads.html">My downloads</a> or reply to your receipt.</p>`, 404);
  if (rec.pending) return page("Payment pending", `<h1>Almost there</h1><p>PayPal is still clearing this payment. Your files appear here the moment it completes.</p>`);
  if (Date.parse(rec.expiresAt) < Date.now()) return page("Link expired", `<h1>This link has expired</h1><p>Get a fresh one at <a href="https://www.fatcityentertainment.com/my-downloads.html">My downloads</a>.</p>`, 410);
  const files = await filesFor(rec.pid, env);
  const items = files.map((f, i) => `<a class="f" href="${url.origin}/d/${t}/${i}"><b>Download</b> ${esc(f.name)} <span class="s">(${Math.max(1, Math.round(f.size / 1024))} KB)</span></a>`).join("");
  return page(rec.product, `<h1>${esc(rec.product)}</h1><p class="s">Thanks for your order. Links work until ${new Date(rec.expiresAt).toDateString()}.</p>${items || "<p>Your files are being prepared. Please check back shortly.</p>"}
<p class="s">Questions? <a href="https://www.fatcityentertainment.com/contact.html">Contact us</a>. Satisfaction guaranteed.</p>`);
}
async function downloadFile(t, i, env) {
  const rec = await orderByToken(t, env);
  if (!rec || rec.status !== "fulfilled" || rec.pending || Date.parse(rec.expiresAt) < Date.now()) return new Response("Not available", { status: 404 });
  if ((rec.downloads || 0) >= Number(env.MAX_DOWNLOADS || 50)) return new Response("Download limit reached. Contact us for a fresh link.", { status: 429 });
  const files = await filesFor(rec.pid, env);
  const f = files[i];
  if (!f) return new Response("Not found", { status: 404 });
  const obj = await env.FILES.get(f.key);
  if (!obj) return new Response("Not found", { status: 404 });
  rec.downloads = (rec.downloads || 0) + 1;
  await env.ORDERS.put("order:" + rec.orderId, JSON.stringify(rec));
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${f.name.replace(/"/g, "")}"`,
      "Content-Length": String(obj.size),
      "Cache-Control": "private, no-store",
    },
  });
}

// ---------- licenses (Lemon Squeezy-shaped, for bcg-license-verify) ----------
async function readLicenseBody(request) {
  const ct = request.headers.get("Content-Type") || "";
  if (ct.includes("application/json")) { try { return await request.json(); } catch { return {}; } }
  const f = await request.formData().catch(() => null);
  return f ? Object.fromEntries(f) : {};
}
function licenseShape(lk) {
  const expires = lk.hours && lk.activatedAt ? new Date(Date.parse(lk.activatedAt) + lk.hours * 3600000).toISOString() : null;
  let status = lk.status;
  if (status === "active" && expires && Date.parse(expires) < Date.now()) status = "expired";
  return {
    status, expires,
    license_key: { id: lk.orderId, status, key: lk.key, activation_limit: lk.activation_limit, activation_usage: lk.instances.length, created_at: lk.createdAt, expires_at: expires },
    meta: { store_id: "fce-paypal", order_id: lk.orderId, product_id: lk.pid, product_name: lk.product, customer_email: lk.email },
  };
}
async function licenseValidate(request, env) {
  const b = await readLicenseBody(request);
  const lk = await env.ORDERS.get("license:" + String(b.license_key || "").trim().toUpperCase(), "json");
  if (!lk) return { valid: false, error: "license_key not found.", license_key: null, instance: null, meta: null };
  const s = licenseShape(lk);
  const inst = b.instance_id ? lk.instances.find(x => x.id === b.instance_id) : null;
  if (b.instance_id && !inst) return { valid: false, error: "instance_id not found.", license_key: s.license_key, instance: null, meta: s.meta };
  return { valid: s.status === "active", error: s.status === "active" ? null : "This license key is " + s.status + ".", license_key: s.license_key, instance: inst || null, meta: s.meta };
}
async function licenseActivate(request, env) {
  const b = await readLicenseBody(request);
  const k = String(b.license_key || "").trim().toUpperCase();
  const lk = await env.ORDERS.get("license:" + k, "json");
  if (!lk) return { activated: false, error: "license_key not found.", license_key: null, instance: null, meta: null };
  let s = licenseShape(lk);
  if (s.status !== "active") return { activated: false, error: "This license key is " + s.status + ".", license_key: s.license_key, instance: null, meta: s.meta };
  if (lk.instances.length >= lk.activation_limit) return { activated: false, error: "This license key has reached the activation limit.", license_key: s.license_key, instance: null, meta: s.meta };
  const inst = { id: crypto.randomUUID(), name: String(b.instance_name || "Device").slice(0, 80), created_at: new Date().toISOString() };
  lk.instances.push(inst);
  if (!lk.activatedAt) lk.activatedAt = inst.created_at; // a Day Pass's 24 hours start at first use
  await env.ORDERS.put("license:" + k, JSON.stringify(lk));
  s = licenseShape(lk);
  return { activated: true, error: null, license_key: s.license_key, instance: inst, meta: s.meta };
}

// ---------- copy files out of Lemon Squeezy ----------
async function ls(env, path) {
  const r = await fetch("https://api.lemonsqueezy.com/v1" + path, { headers: { Authorization: "Bearer " + env.LS_API_KEY, Accept: "application/vnd.api+json" } });
  if (!r.ok) throw new Error("LS " + path + " " + r.status);
  return r.json();
}
async function copyLsFiles(env, onlyPid) {
  if (!env.LS_API_KEY) return { error: "LS_API_KEY not set" };
  // Variant slug (the UUID in a checkout link) -> variant id.
  const bySlug = {};
  for (let pageNo = 1; pageNo < 20; pageNo++) {
    const d = await ls(env, `/variants?page[size]=100&page[number]=${pageNo}`);
    for (const v of d.data || []) bySlug[v.attributes.slug] = v.id;
    if (!d.meta?.page || pageNo >= d.meta.page.lastPage) break;
  }
  const report = { copied: [], kept: [], missing: [], errors: [] };
  for (const [pid, product] of Object.entries(CATALOG.products)) {
    if (onlyPid && pid !== onlyPid) continue;
    if (product.license || !product.ls_slug) continue;
    const existing = await filesFor(pid, env);
    if (existing.length) { report.kept.push(pid); continue; } // never overwrite what is already in R2
    const vid = bySlug[product.ls_slug];
    if (!vid) { report.missing.push(pid); continue; }
    try {
      const files = await ls(env, `/files?filter[variant_id]=${vid}&page[size]=100`);
      const live = (files.data || []).filter(f => f.attributes.status === "published" || !f.attributes.status);
      if (!live.length) { report.missing.push(pid); continue; }
      for (const f of live) {
        const a = f.attributes;
        const r = await fetch(a.download_url);
        if (!r.ok) throw new Error("download " + r.status);
        const name = String(a.name || "file").replace(/[\\/]/g, "-");
        // R2 needs a known length for a stream; without one, buffer it (packs are small).
        const len = Number(r.headers.get("Content-Length") || 0);
        let body = r.body;
        if (len) { const fl = new FixedLengthStream(len); r.body.pipeTo(fl.writable); body = fl.readable; }
        else body = await r.arrayBuffer();
        await env.FILES.put(`products/${pid}/${name}`, body, { httpMetadata: { contentType: r.headers.get("Content-Type") || "application/octet-stream" } });
      }
      report.copied.push(pid);
    } catch (e) { report.errors.push(pid + ": " + (e && e.message)); }
  }
  await env.ORDERS.put("admin:last-ls-copy", JSON.stringify({ at: new Date().toISOString(), ...report }));
  return report;
}

// Exposed for the tests.
export const _test = { promoPrice, expectedFor, licenseShape, DEFAULT_BLOCKED };
