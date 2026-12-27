// node test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const src = readFileSync(new URL('./index.html', import.meta.url), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const { SKILLS, fresh, record, sessionLen, nextTask, current, validState, pickGame, gameStats, score, verdict, simulate, periods, WORDS, spoken, fact, upgrade } =
  new Function(src + ';return { SKILLS, fresh, record, sessionLen, nextTask, current, validState, pickGame, gameStats, score, verdict, simulate, periods, WORDS, spoken, fact, upgrade }')();

const range = { add10: [2, 10], bond5: [1, 4], bond9: [1, 8], bond10: [1, 9], sub10: [1, 9], storyp: [3, 10], storym: [1, 9], teen: [10, 19], add9: [11, 18], add20: [11, 17], sub20: [2, 9], tens: [10, 100], two1: [22, 99] };
for (const s of SKILLS) for (let i = 0; i < 3000; i++) {
  const t = s.make(), [lo, hi] = range[s.id];
  assert(t.ans >= lo && t.ans <= hi && t.b > 0, s.id + JSON.stringify(t));
  if (s.id === 'sub20') assert(t.b > t.a % 10 && t.b <= 9);
  if (s.id === 'two1') assert(t.a % 10 + t.b < 10);
}

const st = fresh();
assert.equal(current(st).id, 'bond5');
const b = () => st.skills.bond5;
for (let i = 0; i < 3; i++) record(st, 'bond5', 0, 'd1', 'q');
assert.equal(b().stage, 'num');
for (let i = 0; i < 6; i++) record(st, 'bond5', 0, 'd1', 'q');
assert.equal(b().done, false, 'за один день не осваивается');
record(st, 'bond5', 0, 'd2', 'q');
assert.equal(b().done, true);
assert.equal(current(st).id, 'bond9');
record(st, 'bond5', 1, 'd3', 'q'); record(st, 'bond5', 2, 'd3', 'q');
assert.deepEqual([b().done, b().stage], [false, 'pic'], 'забытое возвращается');
for (let i = 0; i < 3; i++) record(st, 'bond5', 0, 'd3', 'q');
record(st, 'bond5', 1, 'd3', 'q'); record(st, 'bond5', 1, 'd3', 'q');
assert.equal(b().stage, 'pic');

assert.equal(nextTask(st, 'T', null).id, 'bond5');
assert.equal(nextTask(st, 'T', { r: 1 }).id, 'add10', 'после помощи — лёгкое');
st.skills.add10.done = false;
assert.equal(nextTask(st, 'E', null).id, 'add10', 'нет освоенных — не падает');

const L = (...s) => sessionLen({ ...fresh(), sessions: s });
const ok = { mood: 'ok' }, hard = { mood: 'hard' };
assert.equal(L(ok, ok), 3); assert.equal(L(ok, ok, ok), 5);
assert.equal(L(ok, ok, ok, hard), 3); assert.equal(L(ok, ok, ok, { early: true }), 3);
assert(validState(JSON.parse(JSON.stringify(st)))); assert(!validState({})); assert(!validState(null));

const S = (g, o = {}) => ({ d: 'd', h: 10, g, n: 3, self: 3, tn: 1, ts: 1, min: 1, early: false, refused: false, mood: 'ok', note: '', ...o });
assert.equal(score(S('shop')), 1); assert.equal(score(S('shop', { refused: true })), 0);
assert.equal(score(S('shop', { mood: null, tn: 0 })), 1); assert.equal(score(S('shop', { early: true, mood: 'hard' })), 1 / 3);
const g = fresh(); g.games.find(x => x.id === 'move').prior = 'good';
assert.equal(pickGame(g).id, 'move', 'прошлый опыт решает, с чего начать');
for (let i = 0; i < 12; i++) { const id = pickGame(g).id; g.sessions.push(S(id, id === 'shop' ? {} : { mood: 'hard', ts: 0 })); }
assert(gameStats(g).every(x => x.n === 3), 'сначала все поровну');
assert.match(verdict(g), /рано/);
assert.equal(pickGame(g).id, 'shop', 'данные перевешивают прошлый опыт');
for (let i = 0; i < 24; i++) { const id = pickGame(g).id; g.sessions.push(S(id, id === 'shop' ? {} : { mood: 'hard', ts: 0 })); }
const n = Object.fromEntries(gameStats(g).map(x => [x.g.id, x.n]));
assert(n.shop > 15 && n.hide > 3 && n.move > 3 && n.story > 3, JSON.stringify(n));
for (let i = 0; i < 6; i++) g.sessions.push(S('hide', { refused: true, n: 0, tn: 0, ts: 0, mood: null }), S('move', { mood: 'hard', ts: 0 }));
assert.match(verdict(g), /лучше всего.*Магазин/);
assert.equal(sessionLen({ ...fresh(), len: 5, sessions: [S('hide', { refused: true })] }), 3);
assert(validState(JSON.parse(JSON.stringify(g))));
for (let i = 0; i < 200; i++) {
  const m = simulate(); assert(validState(JSON.parse(JSON.stringify(m)))); assert.equal(m.sessions.length, 56);
  assert.deepEqual(periods(m).map(x => x.n), [28, 28]);
}
const say = (t, l = 'pl') => spoken(t, WORDS[l]);
assert.equal(say({ op: '+', a: 5, b: 3 }), '5 dodać 3 równa się ile?');
assert.equal(say({ op: '?', a: 2, b: 3 }), '2 dodać ile równa się 5?');
assert.equal(say({ op: '-', a: 6, b: 1, story: 1 }), 'Było 6. Odjęto 1. Ile zostało?');
assert.equal(say({ op: '-', a: 6, b: 1 }, 'ru'), '6 минус 1. Сколько будет?');
assert.equal(fact({ op: '?', a: 2, b: 3 }, WORDS.pl), '2 dodać 3 równa się 5.');
assert.deepEqual(Object.keys(WORDS.pl), Object.keys(WORDS.ru));
const old = fresh(); delete old.lang; delete old.voice;
assert(!validState(old) && validState(upgrade(old)), 'старые результаты не теряются');
console.log('ok');
