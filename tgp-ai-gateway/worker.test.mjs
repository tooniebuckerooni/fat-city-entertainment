// Run: node tgp-ai-gateway/worker.test.mjs   (no network, no real keys)
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const src = readFileSync(process.argv[2] || new URL('./worker.js', import.meta.url), 'utf8');
const worker = (await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))).default;

const OURS = 359316;
const KEYS = { // key: [store_id, product_name, status]
  pack50: [OURS, 'Trivia Show Maker — 50 Gen Credits', 'active'],
  pack250: [OURS, 'Trivia Show Maker — 250 Gen Credits', 'active'],
  sub: [OURS, 'Trivia Show Maker Subscription - 250 Gen Credits Per Month', 'active'],
  fresh: [OURS, 'Trivia Show Maker — 50 Gen Credits', 'inactive'],
  lapsed: [OURS, 'Trivia Show Maker Subscription - 250 Gen Credits Per Month', 'expired'],
  other: [777, 'Photo Presets 9000 Credits', 'active'],
  otherFresh: [777, 'Photo Presets 9000 Credits', 'inactive'],
  nostore: [undefined, 'Trivia Show Maker — 50 Gen Credits', 'active'],
  bingo: [OURS, 'Bingo Card Generator Pro 2.0', 'active'],
  cards: [OURS, 'Halloween Party Music Bingo — 250 Cards', 'active'],
};
let ai = 0, activations = [], lsDown = false;
globalThis.fetch = async (url, o) => {
  const b = JSON.parse(o.body);
  if (url.includes('api.anthropic.com')) {
    ai++;
    const input = b.tools[0].name === 'return_categories' ? { categories: ['a', 'b', 'c', 'd', 'e'] }
      : b.tools[0].name === 'return_tiebreaker' ? { question: 'q', answer: '1', category: 'c' }
      : { questions: [{ question: 'q', answer: 'a' }] };
    return Response.json({ content: [{ type: 'tool_use', input }] });
  }
  if (lsDown) throw new Error('down');
  const k = KEYS[b.license_key];
  if (!k) return Response.json({ valid: false, activated: false, error: 'license_key not found.' });
  const meta = { store_id: k[0], product_name: k[1], variant_name: 'Default' };
  if (url.endsWith('/activate')) {
    activations.push(b.license_key); k[2] = 'active';
    return Response.json({ activated: true, instance: { id: 'i' }, license_key: { status: 'active' }, meta });
  }
  return Response.json({ valid: k[2] !== 'expired', license_key: { status: k[2] }, meta });
};
const env = (extra = {}) => { const m = new Map(); return { LS_API_KEY: 'x', ANTHROPIC_API_KEY: 'x', kv: m,
  USAGE_KV: { get: async k => m.get(k) ?? null, put: async (k, v) => void m.set(k, v) }, ...extra }; };
const call = async (e, action, license_key, more = {}) => (await worker.fetch(new Request('https://w/', { method: 'POST',
  headers: { Origin: 'https://www.fatcityentertainment.com' }, body: JSON.stringify({ action, license_key, ...more }) }), e)).json();
console.error = () => {};
let fails = 0;
const test = async (name, fn) => { ai = 0; activations = []; lsDown = false;
  try { await fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); } };

for (const [k, cap] of [['pack50', 50], ['pack250', 250], ['sub', 250]])
  await test('real buyer: ' + k + ' can write, and is charged as before', async () => {
    const e = env();
    assert.equal((await call(e, 'generate', k, { topic: 'x' })).used, 2);
    assert.equal((await call(e, 'suggest_categories', k)).used, 3);
    const t = await call(e, 'generate_tiebreaker', k); assert.deepEqual([t.ok, t.used, t.cap], [true, 4, cap]);
    const v = await call(e, 'validate', k); assert.deepEqual([v.valid, v.used, v.cap, v.error], [true, 4, cap, null]);
  });
await test('real buyer: credits already spent still count', async () => {
  const e = env(); e.kv.set('credits:pack50', '48');
  assert.equal((await call(e, 'generate', 'pack50', { topic: 'x' })).used, 50);
  assert.match((await call(e, 'generate', 'pack50', { topic: 'x' })).error, /Out of credits/);
});
await test('real buyer: new key activates, one device used', async () => {
  assert.equal((await call(env(), 'activate', 'fresh')).valid, true); assert.deepEqual(activations, ['fresh']);
});
await test('typo in the key: the usual message', async () => {
  assert.match((await call(env(), 'activate', 'nope')).error, /not found/);
});
await test('cancelled subscription: refused, no AI call', async () => {
  assert.equal((await call(env(), 'generate', 'lapsed', { topic: 'x' })).ok, false); assert.equal(ai, 0);
});
for (const k of ['other', 'nostore', 'bingo', 'cards'])
  await test('wrong key: ' + k + ' is refused everywhere, no AI call', async () => {
    const e = env();
    for (const a of ['generate', 'suggest_categories', 'generate_tiebreaker']) assert.equal((await call(e, a, k, { topic: 'x' })).ok, false);
    assert.equal((await call(e, 'validate', k)).valid, false);
    assert.equal((await call(e, 'activate', k)).valid, false);
    assert.equal(ai, 0); assert.deepEqual(activations, []);
  });
await test("another seller's unused key: refused without activating it", async () => {
  assert.equal((await call(env(), 'activate', 'otherFresh')).valid, false); assert.deepEqual(activations, []);
});
await test('Lemon Squeezy down: no AI call', async () => {
  lsDown = true; assert.equal((await call(env(), 'generate', 'pack50', { topic: 'x' })).ok, false); assert.equal(ai, 0);
});
await test('monthly stop: pauses at the limit, spends no credits', async () => {
  const e = env({ MONTHLY_CREDIT_LIMIT: '4' });
  await call(e, 'generate', 'pack50', { topic: 'x' }); await call(e, 'generate', 'pack250', { topic: 'x' });
  const r = await call(e, 'generate', 'pack50', { topic: 'x' });
  assert.match(r.error, /paused/); assert.equal(r.used, 2); assert.equal(ai, 2);
});
await test('store number can be overridden', async () => {
  assert.equal((await call(env({ LS_STORE_ID: '777' }), 'generate', 'other', { topic: 'x' })).ok, true);
});
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
