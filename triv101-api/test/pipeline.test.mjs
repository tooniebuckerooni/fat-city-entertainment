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
for (let i = 0; i < 100; i++) { r = await call('POST', '/api/answer', { prompt_id: sid, text: A[i % 5], voter: 'player-number-' + (1000 + i) }); if (r.j.graduated) grad = i + 1; }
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
// ---- fair counting
const say = (id, text, who, ip) => call('POST', '/api/answer', { prompt_id: id, text, voter: 'player-number-' + who }, ip ? { 'cf-connecting-ip': ip } : {});
const row = (id) => db.prepare("SELECT text, votes FROM answers WHERE prompt_id=? ORDER BY votes DESC, created_at").all(id);
const seen = new Set();
for (let i = 0; i < 100; i++) { r = await say('seed-010', ['phone', 'keys', 'wallet', 'hat'][i % 4], 7777); seen.add(r.j.already ? 'already' : 'ok'); }
ok('one player answering 100 times counts once', r.j.prompt.total === 1 && seen.has('already'), r.j);
for (const [i, t] of ['phones', 'My phone', 'the phone!', ' PHONE '].entries()) r = await say('seed-010', t, 2000 + i);
ok('phone, phones, my phone, the phone! are one answer', row('seed-010').length === 1 && row('seed-010')[0].votes === 5, row('seed-010'));
ok('player is told what it counted as', r.j.counted_as === 'phone', r.j);
await say('seed-011', 'Sunscreen', 3000); await say('seed-011', 'sunscren', 3001); await say('seed-011', "It’s a gift", 3002); await say('seed-011', 'a gift', 3003); await say('seed-011', 'berries', 3004); await say('seed-011', 'berry', 3005);
ok('a one-letter typo still matches', row('seed-011').find(a => a.text === 'Sunscreen').votes === 2, row('seed-011'));
for (const [i, t] of ['cat', 'car', 'bus', 'glasses', 'glass', 'cooking', 'cooling', 'streaming', 'screaming', '7.30am', '8.30am'].entries()) await say('seed-012', t, 4000 + i);
ok('different answers stay apart', row('seed-012').length === 11, row('seed-012'));
r = await say('seed-012', '!!!', 4100); ok('punctuation only is refused', r.s === 422, r);
let busy = 0; for (let i = 0; i < 60; i++) { r = await say('seed-013', 'answer ' + (i % 5), 5000 + i, '203.0.113.9'); if (r.s === 429) busy++; }
ok('one connection can supply 40 answers, not 60', busy === 20, busy);
ok('no raw IP is stored', !JSON.stringify(db.prepare('SELECT * FROM responses').all()).includes('203.0.113'), 0);
for (let i = 0; i < 100; i++) r = await say('seed-014', i % 2 ? 'cat' : 'dog', 6000 + i);
ok('two different answers is not enough to close', !r.j.graduated && (await call('GET', '/api/feed')).j.prompts.some(p => p.id === 'seed-014'), r.j);
r = await say('seed-014', 'parrot', 6200); ok('the third different answer sends it into the game', r.j.graduated === true, r.j);
const vid = row('seed-010')[0]; const aid = db.prepare("SELECT id FROM answers WHERE prompt_id='seed-010'").get().id;
await call('POST', '/api/vote', { answer_id: aid }, { cookie: 't101v=idabc' }); await call('POST', '/api/vote', { answer_id: aid }, { cookie: 't101v=idabc' });
ok('upvoting twice counts once', row('seed-010')[0].votes === vid.votes + 1, row('seed-010'));
// ---- answer from the bar
const wifi = { 'cf-connecting-ip': '198.51.100.7' };
r = await call('POST', '/api/room', { venue: 'Sh1tty Bar' }, wifi); ok('rude room name refused', r.s === 422, r);
r = await call('POST', '/api/room', { venue: ' The  Anchor ' }, wifi);
const room = r.j; ok('a host opens a room with five questions', r.s === 200 && /^[B-Z]{4}$/.test(room.code) && room.key && room.five.length === 5 && room.venue === 'The Anchor', r);
ok('third slot is a player question when one is open', !room.five.some((p) => !p.id.startsWith('seed-')) || !room.five[2].id.startsWith('seed-'), room.five);
const q1 = room.five[0].id, q2r = room.five[1].id;
const pub = (id) => db.prepare("SELECT COALESCE(SUM(votes),0) n FROM answers WHERE prompt_id=?").get(id).n;
const guest = (n, id, text, h = wifi) => call('POST', '/api/room/answer', { code: room.code, prompt_id: id, text, voter: 'guest-number-' + (10000 + n) }, h);
const before = pub(q2r);
for (let i = 0; i < 90; i++) r = await guest(i, q2r, ['Wings', 'wing', 'Ribs', 'Tacos'][i % 4]);
ok('90 guests on one wifi all land on the room board', r.s === 200 && (await call('GET', '/api/room?code=' + room.code.toLowerCase())).j.people === 90, r);
ok('but only 80 of them reach the public question', pub(q2r) - before === 80, pub(q2r) - before);
ok('so one room never fills a question by itself', db.prepare('SELECT status FROM prompts WHERE id=?').get(q2r).status === 'surveying', 0);
r = await guest(0, q2r, 'Ribs'); ok('a guest counts once in the room', r.j.already === true, r.j);
r = await guest(200, 'seed-099', 'Corn dog'); ok('only tonight\'s five can be answered', r.s === 400, r);
r = await guest(200, q2r, 'f u c k'); ok('rude answer refused in a room', r.s === 422, r);
r = await call('GET', '/api/room?code=' + room.code); ok('the public room view never shows answers or the key', !/wing|ribs|tacos/i.test(JSON.stringify(r.j)) && !r.j.key && !r.j.host_key, r.j);
r = await call('POST', '/api/room/board', { code: room.code }); ok('the board needs the host key', r.s === 403, r);
await guest(300, q2r, 'Spaghetti');
const host = (p, b = {}) => call('POST', '/api/room/' + p, { code: room.code, key: room.key, ...b });
r = await host('board'); let bd = r.j.board.find((x) => x.id === q2r);
ok('board: wings on top with 46, and a lone answer stays off the TV', bd.answers[0].votes === 46 && !bd.answers.some((a) => a.text === 'Spaghetti'), bd);
await guest(301, q1, 'Just me'); r = await host('board'); bd = r.j.board.find((x) => x.id === q1);
ok('a quiet room still gets a board', bd.answers.length === 1, bd);
r = await call('POST', '/api/room/mine', { code: room.code, voter: 'guest-number-10000' }); ok('a guest sees how many agreed', r.j.mine.length === 1 && r.j.mine[0].others === 45, r.j);
await host('hide', { prompt_id: q2r, answer: 'taco' }); r = await host('board');
ok('the host can take an answer off the board', !r.j.board.find((x) => x.id === q2r).answers.some((a) => a.text === 'Tacos'), r.j);
await host('close', { open: false }); r = await guest(302, q1, 'Late'); ok('closed means closed', r.s === 409, r);
db.prepare('UPDATE rooms SET expires_at=1 WHERE code=?').run(room.code);
r = await call('GET', '/api/room?code=' + room.code); ok('the code stops working after the night', r.s === 404, r);
for (let i = 0; i < 6; i++) r = await call('POST', '/api/room', {}, wifi); ok('one place cannot open rooms all day', r.s === 429, r);
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
