// End-to-end test of the survey pipeline: ask -> approve -> answer to 100 ->
// auto-graduate -> game-bank, plus the profanity filter. No installs needed:
// D1 is stood in for by Node's built-in SQLite. Run from this folder:
//   node test/pipeline.test.mjs   (Node 22.5 or newer)

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from '../src/index.js';
const dir = new URL('../migrations/', import.meta.url).pathname;
const db = new DatabaseSync(':memory:');
for (const f of fs.readdirSync(dir).sort()) db.exec(fs.readFileSync(dir + '/' + f, 'utf8'));
const D1 = { prepare(sql) { let args = []; const st = {
  bind(...a) { args = a; return st; },
  async run() { const r = db.prepare(sql).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
  async first(col) { const r = db.prepare(sql).get(...args); return r ? (col ? r[col] : r) : null; },
  async all() { return { results: db.prepare(sql).all(...args) }; } }; return st; } };
const env = { DB: D1, QUOTA: '100', ADMIN_USER: 'admin', ADMIN_PASS: 'pw' };
const auth = 'Basic ' + Buffer.from('admin:pw').toString('base64');
async function call(m, p, body, h = {}) {
  const r = await worker.fetch(new Request('https://x.test' + p, { method: m, headers: { 'content-type': 'application/json', ...h }, body: body ? JSON.stringify(body) : undefined }), env, { waitUntil() {} });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t.slice(0, 60); } return { s: r.status, j };
}
let fails = 0; const ok = (name, cond, v) => { console.log((cond ? 'PASS ' : 'FAIL ') + name, cond ? '' : JSON.stringify(v)); if (!cond) fails++; };
let r = await call('POST', '/api/suggest', { text: 'Name something people forget at the beach' });
ok('ask returns an id, pending', r.s === 200 && r.j.id && r.j.pending, r);
const sid = r.j.id;
r = await call('POST', '/api/suggest', { text: 'name something people forget at the beach?' });
ok('duplicate question points to the first', r.j.duplicate && r.j.id === sid, r);
r = await call('POST', '/api/suggest', { text: 'Name a sh1tty movie sequel' }); ok('profane question refused', r.s === 422, r);
r = await call('GET', '/api/prompt?id=' + sid); ok('share link shows pending', r.j.status === 'pending', r);
r = await call('GET', '/api/feed'); ok('pending question not in feed', !r.j.prompts.some(p => p.id === sid), r.j.prompts.length);
r = await call('POST', '/api/answer', { prompt_id: sid, text: 'Towel' }); ok('cannot answer before approval', r.s === 404, r);
r = await call('POST', '/admin/approve', { id: sid }); ok('approve needs password', r.s === 401, r);
r = await call('POST', '/admin/approve', { id: sid }, { authorization: auth }); ok('approve', r.s === 303, r);
r = await call('GET', '/api/feed'); ok('approved question in feed', r.j.prompts.some(p => p.id === sid), 0);
r = await call('POST', '/api/answer', { prompt_id: sid, text: 'F u c k' }); ok('profane answer refused', r.s === 422, r);
const A = ['Sunscreen', 'sunscreen ', 'Towel', 'Hat', 'Sunglasses'];
let grad = null;
for (let i = 0; i < 100; i++) { r = await call('POST', '/api/answer', { prompt_id: sid, text: A[i % 5] }); if (r.j.graduated) grad = i + 1; }
ok('graduates on answer #100 by itself', grad === 100, grad);
r = await call('GET', '/api/game-bank'); const q = r.j.questions.find(x => /beach/.test(x.question));
ok('in game-bank with top 3', q && q.answers[0] === 'Sunscreen' && q.answers.length === 3, r.j);
r = await call('POST', '/api/answer', { prompt_id: sid, text: 'Hat' }); ok('closed after graduating', r.s === 404, r);
r = await call('GET', '/api/prompt?id=' + sid); ok('share link shows results', r.j.status === 'confirmed' && r.j.total === 100, r.j);
const hat = db.prepare("SELECT id FROM answers WHERE prompt_id=? AND text='Hat'").get(sid).id;
await call('POST', '/admin/hide-answer', { id: hat }, { authorization: auth });
r = await call('GET', '/api/game-bank'); const q2 = r.j.questions.find(x => /beach/.test(x.question));
ok('hiding an answer swaps it out of the game', q2 && !q2.answers.includes('Hat'), q2);
// vote path also graduates
const s2 = 'seed-002';
db.prepare("UPDATE answers SET votes=0 WHERE prompt_id=?").run(s2);
await call('POST', '/api/answer', { prompt_id: s2, text: 'Pizza' }); await call('POST', '/api/answer', { prompt_id: s2, text: 'Tacos' }); await call('POST', '/api/answer', { prompt_id: s2, text: 'Sushi' });
db.prepare("UPDATE answers SET votes=49 WHERE prompt_id=? AND text='Pizza'").run(s2);
db.prepare("UPDATE answers SET votes=49 WHERE prompt_id=? AND text='Tacos'").run(s2);
const sushi = db.prepare("SELECT id FROM answers WHERE prompt_id=? AND text='Sushi'").get(s2).id;
r = await call('POST', '/api/vote', { answer_id: sushi });
ok('a vote that crosses 100 also graduates', db.prepare('SELECT status FROM prompts WHERE id=?').get(s2).status === 'confirmed', r);
r = await call('POST', '/api/comment', { prompt_id: 'seed-003', text: 'nice one' }); ok('clean comment ok', r.s === 200, r);
r = await call('POST', '/api/comment', { prompt_id: 'seed-003', text: 'you b1tch' }); ok('profane comment refused', r.s === 422, r);
r = await call('POST', '/api/answer', { prompt_id: 'seed-004', text: 'Grapes' }); ok('innocent word not flagged', r.s === 200, r);
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
