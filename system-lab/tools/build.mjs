// System Lab — case checker. Every case must: be well-formed, pass with its reference design,
// and fail with its naive design, both in the design run and in the chaos run.
// Usage: node system-lab/tools/build.mjs [--verbose]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const verbose = process.argv.includes('--verbose');
const ctx = vm.createContext({ console, Math, JSON, Object, Array, Set, Map, Infinity, isFinite });
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
['js/core.js', 'js/components.js', 'js/sim.js', 'js/checks.js', 'js/scenario.js', 'cases/index.js'].forEach(load);
const Lab = ctx.Lab;

let failures = 0;
const fail = (id, msg) => { failures++; console.log(`  ❌ ${id}: ${msg}`); };
const fmt = (r) => `p99 ${Lab.ms(r.summary.p99)} · err ${Lab.pct(r.summary.err)} · avail ${Lab.nines(r.summary.availability)} · ${Lab.money(r.summary.cost)}/mo`
  + (r.summary.lag ? ` · lag ${Lab.secs(r.summary.lag)}` : '') + (r.summary.stale ? ` · stale ${Lab.pct(r.summary.stale)}` : '')
  + (r.summary.dupes ? ` · dupes ${r.summary.dupes}` : '') + (r.summary.bots ? ` · leak ${Lab.pct(r.summary.leak)}` : '');

const live = Lab.CASES.filter((c) => !c.soon && (!only.length || only.includes(c.id)));
for (const meta of live) {
  if (!fs.existsSync(path.join(root, meta.file))) { fail(meta.id, 'missing file ' + meta.file); continue; }
  load(meta.file);
  const c = Lab._cases[meta.id];
  if (!c) { fail(meta.id, 'did not register'); continue; }
  console.log(`\n${c.icon} ${c.title} (${c.id})`);

  // shape
  for (const s of c.stages) if (!Lab.STAGES[s]) fail(c.id, 'unknown stage ' + s);
  for (const s of ['predict', 'estimate', 'api']) {
    if (!c.stages.includes(s)) continue;
    const items = c[s];
    if (!Array.isArray(items) || !items.length) { fail(c.id, `stage ${s} has no items`); continue; }
    items.forEach((it, i) => {
      const where = `${s}[${i}]`;
      if (it.type === 'choice' && it.options.filter((o) => o.ok).length !== 1) fail(c.id, where + ' needs exactly one correct option');
      if (it.type === 'multi' && !it.options.some((o) => o.ok)) fail(c.id, where + ' needs a correct option');
      if (it.type === 'order' && (!it.items || it.items.length < 3)) fail(c.id, where + ' needs 3+ items');
      if (it.type === 'estimate') {
        if (!(it.answer >= it.min && it.answer <= it.max)) fail(c.id, where + ' answer outside slider range');
        if (!it.accept && !it.tol) fail(c.id, where + ' needs accept or tol');
      }
    });
  }
  for (const t of c.design.palette) if (!Lab.COMP[t]) fail(c.id, 'unknown palette type ' + t);
  // every component the reference adds must be in the palette
  const given = new Set(c.design.start.nodes.map((n) => n.type));
  for (const n of c.reference.nodes) if (!given.has(n.type) && !c.design.palette.includes(n.type)) fail(c.id, 'reference uses ' + n.type + ' but it is not in the palette');
  for (const ev of (c.chaos.events || [])) if (ev.target && !c.reference.nodes.some((n) => n.id === ev.target || n.type === ev.target)) fail(c.id, 'chaos event targets missing ' + ev.target);
  if (!c.card || !c.card.front || !c.card.back) fail(c.id, 'missing recap card');
  if (!c.debrief || !c.debrief.tradeoffs || !c.debrief.interview) fail(c.id, 'missing debrief');
  for (const d of ['start', 'reference', 'naive']) {
    const g = d === 'start' ? c.design.start : c[d];
    const ids = new Set(g.nodes.map((n) => n.id));
    if (ids.size !== g.nodes.length) fail(c.id, d + ': duplicate node ids');
    for (const [a, b] of g.wires) {
      if (!ids.has(a) || !ids.has(b)) { fail(c.id, `${d}: wire ${a}→${b} to a missing node`); continue; }
      const ta = g.nodes.find((n) => n.id === a).type;
      const tb = g.nodes.find((n) => n.id === b).type;
      if (!Lab.canWire(ta, tb).ok) fail(c.id, `${d}: wire ${ta}→${tb} is not allowed`);
    }
  }

  // simulations
  const runs = [
    ['design', Lab.designSpec(c)],
    ['chaos', Lab.chaosSpec(c)],
  ];
  for (const [stage, spec] of runs) {
    for (const which of ['reference', 'naive']) {
      const r = Lab.simulate(c[which], spec.scenario);
      const ev = Lab.evaluate(c[which], r, spec);
      const want = which === 'reference';
      const mark = ev.pass === want ? '✅' : '❌';
      console.log(`  ${mark} ${stage.padEnd(6)} ${which.padEnd(9)} ${ev.pass ? 'PASS' : 'FAIL'}  ${fmt(r)}${which === 'reference' && spec.budget ? (ev.underBudget ? ' (under budget)' : ' (OVER budget)') : ''}`);
      if (verbose || ev.pass !== want) {
        ev.checks.forEach((k) => console.log(`       ${k.ok ? '·' : '✗'} ${k.label}: ${k.value} ${k.target}`));
        ev.advice.forEach((a) => console.log('       → ' + a.replace(/<[^>]+>/g, '')));
      }
      if (ev.pass !== want) fail(c.id, `${which} should ${want ? 'pass' : 'fail'} the ${stage} run`);
      if (which === 'reference' && spec.budget && !ev.underBudget) fail(c.id, `reference is over the ${stage} budget`);
    }
  }
  // the starting design must not already pass
  const s0 = Lab.designSpec(c);
  if (Lab.evaluate(c.design.start, Lab.simulate(c.design.start, s0.scenario), s0).pass) fail(c.id, 'start design already passes');
}

// AI Lab: the challenges it generates must be solvable by their reference and not already solved
if (!only.length) {
  load('js/ai-case.js');
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let built = 0;
  for (const d of Lab.aiCase.DOMAINS) {
    for (const level of Object.keys(Lab.aiCase.LEVELS)) {
      for (let k = 0; k < 4; k++) {
        const r = Lab.aiCase.recipe(d.id, level, rand);
        const c = Lab.aiCase.build(r);
        const id = `ai-case ${d.id} ${level} [${r.traits}]`;
        if (!c) { fail(id, 'no solvable reference'); continue; }
        built++;
        for (const spec of [c.design, c.chaos]) if (!Lab.evaluate(c.reference, Lab.simulate(c.reference, spec.scenario), spec).pass) fail(id, 'reference fails');
        if (Lab.evaluate(c.start, Lab.simulate(c.start, c.design.scenario), c.design).pass) fail(id, 'empty design passes');
      }
    }
  }
  console.log(`\n🤖 AI Lab: ${built} generated challenges checked`);
}

console.log(`\ncases: ${live.length} live, ${Lab.CASES.length - live.length} planned`);
if (failures) { console.log(`❌ ${failures} problem(s)`); process.exit(1); }
console.log('all checks passed ✅');
