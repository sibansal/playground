/* Runs the player's JavaScript or TypeScript in a throwaway Web Worker, with a time limit.
   A test is [expression, expected]; the expression is evaluated with the player's code in scope. */
(function (g) {
  'use strict';
  const SUCRASE = 'https://cdn.jsdelivr.net/npm/sucrase@3.35.0/+esm';
  let ts = null;
  const strip = async (code) => {
    if (!ts) ts = import(SUCRASE).catch((e) => { ts = null; throw new Error('Could not load the TypeScript tool. Check your connection. ' + e.message); });
    return (await ts).transform(code, { transforms: ['typescript'] }).code;
  };
  const WORKER = `onmessage = async (e) => {
    const { code, tests } = e.data, AF = (async () => {}).constructor, logs = [];
    console.log = (...a) => { if (logs.length < 50) logs.push(a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); };
    const results = [];
    try {
      if (!tests.length) { await new AF(code)(); await new Promise((r) => setTimeout(r, 50)); }
      for (const [expr] of tests) {
        try { const v = await new AF(code + '\\n;return (' + expr + ');')(); results.push({ json: v === undefined ? undefined : JSON.stringify(v) }); }
        catch (err) { results.push({ error: String(err && err.message || err) }); }
      }
      postMessage({ results, logs });
    } catch (err) { postMessage({ results, logs, error: String(err && err.message || err) }); }
  };`;
  const equal = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const k = Object.keys(a);
    return k.length === Object.keys(b).length && k.every((x) => x in b && equal(a[x], b[x]));
  };

  async function run(source, tests, ms) {
    let code;
    try { code = await strip(source); } catch (e) { return { error: e.message, logs: [], results: [], passed: 0 }; }
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const out = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ error: 'Stopped after 4 seconds. Is there an endless loop?', logs: [], results: [] }), ms || 4000);
      worker.onmessage = (e) => { clearTimeout(timer); resolve(e.data); };
      worker.onerror = (e) => { clearTimeout(timer); resolve({ error: e.message, logs: [], results: [] }); };
      worker.postMessage({ code, tests });
    });
    worker.terminate();
    URL.revokeObjectURL(url);
    out.results = out.results.map((r, i) => Object.assign(r, { expr: tests[i][0], want: tests[i][1], ok: r.json !== undefined && equal(JSON.parse(r.json), tests[i][1]) }));
    out.passed = out.results.filter((r) => r.ok).length;
    out.ok = !out.error && tests.length > 0 && out.passed === tests.length;
    return out;
  }
  g.JS = { run, equal };
})(window);
