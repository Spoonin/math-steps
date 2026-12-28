// Печатает JSON {имя файла: фраза} — всё, что приложение говорит по-польски.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('./index.html', import.meta.url), 'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const { SKILLS, WORDS, growth, mission, plot, spoken, tale, fact, segments, slug } = new Function(src + ';return { SKILLS, WORDS, growth, mission, plot, spoken, tale, fact, segments, slug }')();
const w = WORDS.pl, out = {};
const add = s => { for (const x of s ? segments(s) : []) { const k = slug(x); if (out[k] && out[k] !== x) throw new Error(`${out[k]} / ${x}`); out[k] = x; } };
for (let n = 1; n <= 100; n++) add(`${n}.`);
[w.pickSay, w.gate, w.aim, w.newFire, w.again, w.yes, w.pickDragon, w.fly, w.locked.dragon, w.locked.dino, w.touch, w.saved, w.roam, ...Object.values(w.does), w.count, w.self, w.ok, w.all, w.early, w.later, spoken({ op: '+', a: 3, b: 2 }, w)].forEach(add);
for (const total of [0, 3, 21]) for (let p = 0; p < 4; p++) add(mission(w, growth(total), p));
for (const who of Object.values(w.who)) for (const e of Object.values(w.events)) add(e(who));
for (const s of SKILLS) for (let i = 0; i < 20000; i++) {
  const t = s.make();
  add(spoken(t, w)); add(tale(t, w)); add(fact(t, w)); add(w.answer(t.ans));
  for (const total of [3, 21]) add(plot(t, w, growth(total)));
}
console.log(JSON.stringify(out, Object.keys(out).sort(), 1));
