#!/usr/bin/env node
/* Builds js/answers.js for the shared-engine levels and checks the level content.
   Usage: node dsa-games/tools/build.mjs [worldSlug ...]
   - runs every lab solution on the level's test + boss inputs (python3, same prelude as the browser)
   - checks every wrong robot block fails at least one test (no "lucky" wrong answers)
   - builds boss options from the wrong blocks' outputs (realistic mistakes), topped up with near misses */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import os from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const only = process.argv.slice(2);

const run = (file) => vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
const DATA = new Function(fs.readFileSync(path.join(root, '..', 'js', 'dsa-data.js'), 'utf8') + ';return DATA')();
run(path.join(root, 'js', 'worlds.js'));
run(path.join(root, 'js', 'pyprelude.js'));
for (const f of fs.readdirSync(path.join(root, 'js', 'levels'))) if (f.endsWith('.js')) run(path.join(root, 'js', 'levels', f));
const { Worlds, Levels, PY_PRELUDE } = globalThis;

const fnName = (src) => (src.match(/^(?:def|class)\s+(\w+)/m) || [])[1];
const key = (v) => JSON.stringify(v);
const problems = [];
const jobs = [];
const plan = [];

for (const lv of Worlds.all) {
  const C = Levels.data[lv.id];
  if (!C || C.custom) continue;
  if (only.length && !only.includes(lv.world.slug)) continue;
  const D = DATA[lv.lab];
  const src = D.pythonCode;
  const fname = C.fname || fnName(src);
  const conv = C.conv || '_';
  const inputs = [...C.tests, ...C.boss];
  const add = (code) => {
    const at = jobs.length;
    inputs.forEach((args) => jobs.push({ src: code, fname, args, conv }));
    return at;
  };
  const entry = { lv, C, ref: add(src), mutants: [] };
  C.gaps.forEach(([find, , wrongs], g) => {
    const n = src.split(find).length - 1;
    if (n !== 1) problems.push(`${lv.id}: gap ${g} "${find}" appears ${n} times`);
    if (find.includes('\n')) problems.push(`${lv.id}: gap ${g} spans lines`);
    wrongs.forEach((w) => entry.mutants.push({ g, w, at: add(src.replace(find, w)) }));
  });
  ['rule', 'quiz', 'story', 'tests', 'boss'].forEach((k) => { if (!C[k]) problems.push(`${lv.id}: missing ${k}`); });
  const blanks = (C.rule.s.match(/\[[^\]]+\]/g) || []).map((b) => b.slice(1, -1));
  if (blanks.length < 2) problems.push(`${lv.id}: rule sentence needs blanks`);
  C.rule.d.forEach((d) => { if (blanks.includes(d)) problems.push(`${lv.id}: distractor "${d}" is also an answer`); });
  C.quiz.forEach(([q, o]) => { if (o.length < 3) problems.push(`${lv.id}: quiz "${q}" needs 3 options`); });
  plan.push(entry);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsa-build-'));
fs.writeFileSync(path.join(tmp, 'jobs.json'), JSON.stringify(jobs));
fs.writeFileSync(path.join(tmp, 'run.py'), PY_PRELUDE + `
import time
_jobs = json.load(open(sys.argv[1]))
_out = []
for j in _jobs:
    t0 = time.time()
    r = json.loads(__robot(j["src"], j["fname"], json.dumps(j["args"]), j["conv"], False))
    r.pop("steps", None)
    r["ms"] = round((time.time() - t0) * 1000)
    _out.append(r)
json.dump(_out, open(sys.argv[2], "w"))
`);
execFileSync('python3', ['-I', path.join(tmp, 'run.py'), path.join(tmp, 'jobs.json'), path.join(tmp, 'out.json')], { stdio: 'inherit', maxBuffer: 1 << 28 });
const res = JSON.parse(fs.readFileSync(path.join(tmp, 'out.json'), 'utf8'));

function nearMisses(v) {
  if (typeof v === 'boolean') return [!v];
  if (typeof v === 'number') return Number.isInteger(v) ? [v + 1, v - 1, v * 2, v === 0 ? 1 : 0, -1] : [v + 0.5, v - 0.5, Math.floor(v), Math.ceil(v) + 1];
  if (typeof v === 'string') return v.length ? [v.slice(0, -1), v.slice(1), v + v[v.length - 1], ''] : ['a', ' '];
  if (v === null) return [0, []];
  if (Array.isArray(v)) {
    if (!v.length) return [[0], null];
    return [[...v].reverse(), v.slice(0, -1), v.slice(1), [...v, v[v.length - 1]]];
  }
  return [];
}

const out = fs.existsSync(path.join(root, 'js', 'answers.js'))
  ? new Function(fs.readFileSync(path.join(root, 'js', 'answers.js'), 'utf8').replace('window.ANSWERS =', 'return '))()
  : {};
let slow = 0;
for (const { lv, C, ref, mutants } of plan) {
  const nT = C.tests.length;
  const all = [...C.tests, ...C.boss];
  const R = all.map((_, i) => res[ref + i]);
  R.forEach((r, i) => {
    if (!r.ok) problems.push(`${lv.id}: reference failed on ${key(all[i])}: ${r.error}`);
    if (r.count > 20000) problems.push(`${lv.id}: input ${key(all[i])} runs ${r.count} lines (too slow with tracing)`);
    if (r.ms > 500) slow++;
  });
  const seenT = new Set(R.slice(0, nT).map((r) => key(r.value)));
  if (seenT.size < 2 && nT > 1) problems.push(`${lv.id}: all tests have the same answer`);
  mutants.forEach(({ g, w, at }) => {
    const M = C.tests.map((_, i) => res[at + i]);
    const caught = M.some((m, i) => !m.ok || key(m.value) !== key(R[i].value));
    if (!caught) problems.push(`${lv.id}: wrong block "${w}" (gap ${g}) passes every test`);
  });
  const b = C.boss.map((args, k) => {
    const i = nT + k;
    const exp = R[i].value;
    const wrong = [];
    const push = (v) => { if (v !== undefined && key(v) !== key(exp) && !wrong.some((x) => key(x) === key(v))) wrong.push(v); };
    mutants.forEach(({ at }) => { const m = res[at + i]; if (m.ok) push(m.value); });
    nearMisses(exp).forEach(push);
    return { args, expect: exp, wrong: wrong.slice(0, 4) };
  });
  out[lv.id] = { t: R.slice(0, nT).map((r) => r.value), b };
}

fs.writeFileSync(path.join(root, 'js', 'answers.js'),
  '/* Generated by tools/build.mjs: expected outputs + boss options. Do not edit by hand. */\nwindow.ANSWERS = ' + JSON.stringify(out) + ';\n');
console.log(`levels built: ${plan.length}, jobs: ${jobs.length}, slow runs: ${slow}`);
if (problems.length) { console.log('PROBLEMS:\n- ' + problems.join('\n- ')); process.exitCode = 1; } else console.log('all checks passed ✅');
