// Checks every day, concept and mission: references resolve, reference solutions pass, simulations can be won and lost,
// SQL lab levels match SQLite, the event loop lab matches real Node, and the scoring rule behaves.
// Run: node revision/tools/check.mjs   (SQL missions run on Postgres in the browser and are not covered here)
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';

const sprint = new URL('../backend-sprint/', import.meta.url);
/* load exactly the scripts the page loads, in its order, skipping the ones that need a browser */
const scripts = [...readFileSync(new URL('index.html', sprint), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
globalThis.window = globalThis;
for (const src of scripts) if (!/runner|labview|lesson\.js|app\.js|pg\.js|refresh\.js|console\.js|progress\.js/.test(src)) await import(new URL(src, sprint));
const { Sprint, Sim, SqlLab, Track, LeetCode, Worlds, Lib, Score } = globalThis;

let failed = 0;
const fail = (m) => { failed++; console.error('FAIL', m); };
const combos = (entries) => entries.reduce((acc, [k, v]) => acc.flatMap((a) => v.map((o) => ({ ...a, [k]: o }))), [{}]);
const cases = new Set(readdirSync(new URL('../../system-lab/cases/', import.meta.url), { withFileTypes: true }).filter((e) => e.isDirectory())
  .flatMap((e) => readdirSync(new URL(`../../system-lab/cases/${e.name}/`, import.meta.url))).map((f) => f.replace('.js', '')));

/* SQL fill-in levels against SQLite */
for (const lv of SqlLab.LEVELS) {
  const db = new DatabaseSync(':memory:');
  for (const [name, t] of Object.entries(lv.tables)) {
    db.exec(`CREATE TABLE ${name} (${t.cols.join(', ')})`);
    const ins = db.prepare(`INSERT INTO ${name} VALUES (${t.cols.map(() => '?').join(', ')})`);
    t.rows.forEach((r) => ins.run(...r));
  }
  const goal = lv.run(lv.answer);
  let winners = 0;
  for (const picks of combos(Object.entries(lv.slots))) {
    const st = db.prepare(SqlLab.fill(lv, picks));
    st.setReturnArrays(true);
    const rows = st.all();
    const sim = lv.run(picks);
    if (!Sim.same(sim, Sim.table(sim.cols, rows), lv.ordered)) fail(`${lv.id} differs from SQLite: ${JSON.stringify(picks)}`);
    if (Sim.same(sim, goal, lv.ordered)) winners++;
  }
  if (winners !== 1) fail(`${lv.id}: ${winners} winning combinations`);
}

/* simulations */
for (const lab of Sprint.labs.filter((l) => l.kind !== 'sql')) {
  const all = combos(lab.controls.map((c) => [c.key, c.options]));
  if (!lab.run(lab.answer).ok) fail(`${lab.id}: answer does not win`);
  if (all.every((p) => lab.run(p).ok)) fail(`${lab.id}: cannot lose`);
}
const loop = Sprint.findLab('loop-conductor');
const code = { 'process.nextTick': 'process.nextTick(f)', 'Promise.then': 'Promise.resolve().then(f)', setImmediate: 'setImmediate(f)', 'setTimeout 0': 'setTimeout(f,0)' };
const options = Object.keys(code);
for (const p of [loop.answer, ...[0, 1, 2, 3].map((s) => Object.fromEntries(['A', 'B', 'C', 'D'].map((k, i) => [k, options[(i + s) % 4]])))]) {
  const body = ['D', 'C', 'B', 'A'].map((k) => `{const f=()=>out.push('${k}');${code[p[k]]};}`).join('');
  const real = execFileSync(process.execPath, ['-e', `require('fs').readFile(process.execPath,()=>{const out=[];${body}setTimeout(()=>console.log(out.join(' ')),20)})`]).toString().trim();
  if (real !== loop.run(p).output) fail(`event loop: Node printed ${real}, simulation ${loop.run(p).output}`);
}

/* concepts */
const positions = [0, 0, 0];
for (const c of Object.values(Lib.concepts)) {
  if (!Lib.topics[c.topic]) fail(`${c.id}: unknown topic`);
  if (c.questions.length < 2) fail(`${c.id}: too few questions`);
  c.questions.forEach((q) => {
    if (new Set([q.right, ...q.options]).size !== 3 || !q.why) fail(`${q.id}: bad question`);
    positions[Lib.position(q.id)]++;
  });
  if (!c.body || !(c.sim || (c.walk && c.walk.length >= 2))) fail(`${c.id}: no lesson or walkthrough`);
  if (c.lab && !Sprint.findLab(c.lab)) fail(`${c.id}: unknown lab`);
  if (c.case && !cases.has(c.case)) fail(`${c.id}: unknown case`);
  if (c.game && !Worlds.list.some((w) => w.slug === c.game)) fail(`${c.id}: unknown world`);
  (c.practise || []).forEach((s) => LeetCode[s] || fail(`${c.id}: unknown problem ${s}`));
}

/* JavaScript missions: the reference passes every test */
const AsyncFn = (async () => {}).constructor;
for (const m of Object.values(Lib.missions)) {
  if (!Lib.concepts[m.concept]) { fail(`${m.id}: unknown concept`); continue; }
  if (m.kind === 'lab' && !Sprint.findLab(m.lab)) fail(`${m.id}: unknown lab`);
  if (m.kind !== 'js') continue;
  for (const [expr, want] of m.tests) {
    try {
      const got = await new AsyncFn(`${m.solution}\n;return (${expr});`)();
      if (!isDeepStrictEqual(JSON.parse(JSON.stringify(got)), want)) fail(`${m.id}: ${expr} gave ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    } catch (e) { fail(`${m.id}: ${expr} threw ${e.message}`); }
  }
}

/* days */
const usedConcepts = new Set(), usedMissions = new Set();
if (Sprint.days.length !== Track.weeks.length * 7) fail('day count does not match the weeks');
Sprint.days.forEach((d, i) => {
  if (d.n !== i + 1) fail(`day ${i + 1} is numbered ${d.n}`);
  if (d.date) fail(`day ${d.n}: dates come from the start date`);
  if (!d.concepts.length || !(d.missions.length || d.redo)) fail(`day ${d.n}: needs concepts and missions`);
  d.concepts.forEach((id) => (Lib.concepts[id] ? usedConcepts.add(id) : fail(`day ${d.n}: unknown concept ${id}`)));
  d.missions.concat(d.also || []).forEach((id) => {
    const m = Lib.missions[id];
    if (!m) return fail(`day ${d.n}: unknown mission ${id}`);
    usedMissions.add(id);
    if (!d.redo && !d.concepts.includes(m.concept)) fail(`day ${d.n}: mission ${id} has no lesson that day (${m.concept})`);
  });
  /* a topic that is only asked about on a test would be capped at 1 in the scorecard */
  if (d.minutes) {
    const built = new Set(d.missions.concat(d.also || []).map((id) => Lib.missions[id] && Lib.missions[id].topic));
    d.concepts.forEach((id) => Lib.concepts[id] && !built.has(Lib.concepts[id].topic) && fail(`day ${d.n}: tests ${Lib.concepts[id].topic} with no exercise`));
  }
  (d.cases || []).forEach((id) => cases.has(id) || fail(`day ${d.n}: unknown case ${id}`));
});
Object.keys(Lib.concepts).forEach((id) => usedConcepts.has(id) || fail(`concept ${id} is on no day`));
Object.keys(Lib.missions).forEach((id) => usedMissions.has(id) || fail(`mission ${id} is on no day`));

/* scoring rule */
const q = (ok, deep) => ({ topic: 'sql', ok, deep }), m = (ok) => ({ topic: 'sql', ok });
for (const [got, want, name] of [
  [Score.score([q(true, true)], [m(true)]), 3, 'all right'],
  [Score.score([q(false, true), ...Array(19).fill(q(true))], [m(true)]), 2, 'missed trade-off'],
  [Score.score([q(true)], [m(true), m(true), m(true), m(true), m(false)]), 2, '4 of 5'],
  [Score.score([q(true)], [m(true), m(false)]), 1, 'half'],
  [Score.score([q(true), q(true)], []), 1, 'no exercise'],
  [Score.score([q(false)], [m(false)]), 0, 'nothing'],
]) if (got !== want) fail(`score ${name}: ${got}, want ${want}`);

console.log(`${Sprint.days.length} days, ${Object.keys(Lib.concepts).length} concepts, ${Object.values(Lib.concepts).reduce((n, c) => n + c.questions.length, 0)} questions, ${Object.keys(Lib.missions).length} missions, ${Sprint.labs.length} simulations; answer positions ${positions}; ${failed} failures`);
process.exit(failed ? 1 : 0);
