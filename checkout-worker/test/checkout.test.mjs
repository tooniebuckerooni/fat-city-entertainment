// node checkout-worker/test/checkout.test.mjs
// Runs the Worker against a fake PayPal API, an in-memory KV and an in-memory R2.
// No network, no secrets.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, "../src/index.js"), "utf8")
  .replace('import CATALOG from "./catalog.json";', `const CATALOG = ${fs.readFileSync(path.join(here, "../src/catalog.json"), "utf8")};`);
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fce-")), "worker.mjs");
fs.writeFileSync(tmp, src);
const { default: worker, _test } = await import(pathToFileURL(tmp));

// ---- fakes ----
function kv() {
  const m = new Map();
  return {
    m,
    async get(k, t) { const v = m.get(k); return v === undefined ? null : t === "json" ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, v); },
  };
}
function r2(files) {
  const m = new Map(Object.entries(files));
  return {
    async list({ prefix }) { return { objects: [...m.keys()].filter(k => k.startsWith(prefix)).map(k => ({ key: k, size: m.get(k).length })) }; },
    async get(k) { const v = m.get(k); return v ? { body: v, size: v.length, httpMetadata: { contentType: "application/pdf" } } : null; },
    async put(k, v) { m.set(k, v); },
  };
}
const orders = new Map();
let captures = 0;
let payerCountry = "US";
globalThis.fetch = async (u, opts = {}) => {
  const url = new URL(u);
  const body = opts.body ? JSON.parse(opts.body.startsWith("{") ? opts.body : "{}") : {};
  const res = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
  if (url.pathname === "/v1/oauth2/token") return res({ access_token: "T", expires_in: 3600 });
  if (url.pathname === "/v2/checkout/orders" && opts.method === "POST") {
    const id = "ORDER" + (orders.size + 1);
    orders.set(id, { id, status: "CREATED", create_time: new Date().toISOString(), purchase_units: body.purchase_units });
    return res({ id, status: "CREATED" }, 201);
  }
  let m = url.pathname.match(/^\/v2\/checkout\/orders\/(\w+)$/);
  if (m) { const o = orders.get(m[1]); return o ? res(o) : res({}, 404); }
  m = url.pathname.match(/^\/v2\/checkout\/orders\/(\w+)\/capture$/);
  if (m) {
    captures++;
    const o = orders.get(m[1]);
    o.status = "COMPLETED";
    o.payer = { email_address: "buyer@example.com", name: { given_name: "Pat", surname: "Q" }, address: { country_code: payerCountry } };
    o.purchase_units[0].payments = { captures: [{ id: "CAP" + m[1], status: "COMPLETED", amount: o.purchase_units[0].amount }] };
    return res(o, 201);
  }
  if (url.pathname === "/v1/notifications/verify-webhook-signature") return res({ verification_status: "SUCCESS" });
  throw new Error("unexpected fetch " + u);
};
function approve(id) { const o = orders.get(id); o.status = "APPROVED"; o.payer = { address: { country_code: payerCountry } }; }

const env = {
  PAYPAL_CLIENT_ID: "id", PAYPAL_CLIENT_SECRET: "secret", PAYPAL_ENV: "sandbox", PAYPAL_WEBHOOK_ID: "WH",
  ORDERS: kv(),
  FILES: r2({ "products/p103/Christmas Party - 250 Music Bingo Cards.pdf": new Uint8Array([1, 2, 3]), "products/p103/Callsheet.pdf": new Uint8Array([4]) }),
  PROMOS: JSON.stringify([{ code: "PARTYTHIRD", pct: 33.33, start: "2026-12-01", end: "2027-01-08", exclude: ["p103"] }]),
};
const call = (p, method = "GET", body, headers = {}) =>
  worker.fetch(new Request("https://fce-checkout.example.workers.dev" + p, { method, body: body ? JSON.stringify(body) : undefined, headers: { "Content-Type": "application/json", Origin: "https://www.fatcityentertainment.com", ...headers } }), env, { waitUntil() {} });
const j = async r => ({ status: r.status, body: await r.json() });

let pass = 0;
async function t(name, fn) { await fn(); pass++; console.log("ok", name); }

await t("product with files is sellable, one without is not", async () => {
  assert.equal((await j(await call("/api/product/p103"))).body.sellable, true);
  assert.equal((await j(await call("/api/product/p62"))).body.sellable, false);
  assert.equal((await j(await call("/api/product/bcg-day"))).body.sellable, true);
});

await t("create refuses a product with no files yet", async () => {
  const r = await j(await call("/api/paypal/orders", "POST", { product: "p62" }));
  assert.equal(r.status, 409);
});

await t("create charges the catalog price, ignoring any price from the browser", async () => {
  const r = await j(await call("/api/paypal/orders", "POST", { product: "p103", price: "0.01" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.price, "11.99");
  assert.equal(orders.get(r.body.orderId).purchase_units[0].amount.value, "11.99");
});

await t("capture delivers a download page, and a second capture does not charge again", async () => {
  approve("ORDER1");
  const r = await j(await call("/api/paypal/orders/ORDER1/capture", "POST"));
  assert.equal(r.status, 200);
  assert.match(r.body.downloadUrl, /\/d\/[\w-]{20,}$/);
  const again = await j(await call("/api/paypal/orders/ORDER1/capture", "POST"));
  assert.equal(again.body.downloadUrl, r.body.downloadUrl);
  assert.equal(captures, 1);
  const tok = r.body.downloadUrl.split("/d/")[1];
  const pageRes = await call("/d/" + tok);
  const html = await pageRes.text();
  assert.match(html, /Callsheet\.pdf/);
  const file = await call("/d/" + tok + "/1");
  assert.equal(file.status, 200);
  assert.match(file.headers.get("Content-Disposition"), /Christmas Party/);
});

await t("an order whose amount was changed is refused", async () => {
  const r = await j(await call("/api/paypal/orders", "POST", { product: "p103" }));
  orders.get(r.body.orderId).purchase_units[0].amount.value = "1.00";
  approve(r.body.orderId);
  const c = await j(await call(`/api/paypal/orders/${r.body.orderId}/capture`, "POST"));
  assert.equal(c.body.error, "amount_mismatch");
});

await t("an EU or UK buyer is declined before any money moves", async () => {
  payerCountry = "DE";
  const r = await j(await call("/api/paypal/orders", "POST", { product: "p103" }));
  approve(r.body.orderId);
  const before = captures;
  const c = await j(await call(`/api/paypal/orders/${r.body.orderId}/capture`, "POST"));
  assert.equal(c.status, 403);
  assert.equal(c.body.error, "region_blocked");
  assert.equal(captures, before);
  payerCountry = "US";
});

await t("lost-link lookup needs the email and the PayPal transaction id together", async () => {
  assert.equal((await j(await call("/api/lookup", "POST", { email: "buyer@example.com", ref: "WRONG" }))).status, 404);
  assert.equal((await j(await call("/api/lookup", "POST", { email: "someone@else.com", ref: "CAPORDER1" }))).status, 404);
  const ok = await j(await call("/api/lookup", "POST", { email: "Buyer@Example.com", ref: "caporder1" }));
  assert.equal(ok.status, 200);
  assert.ok(ok.body.downloadUrl);
});

await t("promo codes mirror Lemon Squeezy: PARTYTHIRD takes a third off, not on p103", async () => {
  const at = Date.parse("2026-12-26T12:00:00Z");
  assert.equal(_test.promoPrice("p62", { price: "11.99" }, "partythird", env, at).cents, 799);
  assert.equal(_test.promoPrice("p103", { price: "11.99" }, "PARTYTHIRD", env, at).cents, 1199);
  assert.equal(_test.promoPrice("p62", { price: "11.99" }, "PARTYTHIRD", env, Date.parse("2027-01-09T12:00:00Z")).cents, 1199);
});

await t("a Day Pass gets a license key that activates and expires 24 hours after first use", async () => {
  const r = await j(await call("/api/paypal/orders", "POST", { product: "bcg-day" }));
  approve(r.body.orderId);
  const c = await j(await call(`/api/paypal/orders/${r.body.orderId}/capture`, "POST"));
  assert.match(c.body.licenseKey, /^FCE-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const form = k => new URLSearchParams({ license_key: k, instance_name: "Test" });
  const act = await (await worker.fetch(new Request("https://x.dev/v1/licenses/activate", { method: "POST", body: form(c.body.licenseKey) }), env)).json();
  assert.equal(act.activated, true);
  const val = await (await worker.fetch(new Request("https://x.dev/v1/licenses/validate", { method: "POST", body: new URLSearchParams({ license_key: c.body.licenseKey, instance_id: act.instance.id }) }), env)).json();
  assert.equal(val.valid, true);
  assert.equal(val.license_key.status, "active");
  const lk = JSON.parse(env.ORDERS.m.get("license:" + c.body.licenseKey));
  lk.activatedAt = new Date(Date.now() - 25 * 3600000).toISOString();
  env.ORDERS.m.set("license:" + c.body.licenseKey, JSON.stringify(lk));
  const late = await (await worker.fetch(new Request("https://x.dev/v1/licenses/validate", { method: "POST", body: form(c.body.licenseKey) }), env)).json();
  assert.equal(late.valid, false);
  assert.equal(late.license_key.status, "expired");
});

await t("a refund turns off the download link", async () => {
  const rec = JSON.parse(env.ORDERS.m.get("order:ORDER1"));
  const w = await worker.fetch(new Request("https://x.dev/api/paypal/webhook", { method: "POST", body: JSON.stringify({
    event_type: "PAYMENT.CAPTURE.REFUNDED",
    resource: { id: "REFUND1", links: [{ rel: "up", href: "https://api.paypal.com/v2/payments/captures/CAPORDER1" }] },
  }) }), env, { waitUntil() {} });
  assert.equal(w.status, 200);
  const p = await call("/d/" + rec.token);
  assert.equal(p.status, 404);
});

console.log(`\n${pass} checks passed`);
