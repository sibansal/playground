/* Real Postgres in the browser (PGlite, WebAssembly). Loaded on first use; every run starts from a fresh
   schema, so nothing a query changes survives. */
(function (global) {
  'use strict';
  const SRC = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.3.14/dist/index.js';
  let ready = null, queue = Promise.resolve();

  function load() {
    if (!ready) {
      ready = import(SRC).then(async (m) => { const db = new m.PGlite(); await db.waitReady; return db; })
        .catch((e) => { ready = null; throw new Error('Could not load Postgres. Check your connection and try again. ' + e.message); });
    }
    return ready;
  }

  async function exec(seed, sql) {
    const db = await load();
    await db.exec('ROLLBACK; DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await db.exec(seed);
    const results = await db.exec(sql, { rowMode: 'array' });
    const last = results.filter((r) => r.fields.length).pop();
    if (!last) throw new Error('No rows came back. Write a SELECT.');
    return { cols: last.fields.map((f) => f.name), rows: last.rows.map((r) => r.map(value)) };
  }
  /* numeric and bigint arrive as strings or BigInt; compare them as numbers */
  function value(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === 'bigint') return Number(v);
    if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v instanceof Date ? v.toISOString().slice(0, 10) : v;
  }

  /* one query at a time: they share a database */
  const run = (seed, sql) => { const next = queue.then(() => exec(seed, sql)); queue = next.catch(() => {}); return next; };

  /* same values in the same column positions; column names are ignored */
  function same(a, b, ordered) {
    if (a.cols.length !== b.cols.length || a.rows.length !== b.rows.length) return false;
    const norm = (r) => JSON.stringify(r.map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
    const x = a.rows.map(norm), y = b.rows.map(norm);
    if (!ordered) { x.sort(); y.sort(); }
    return x.every((v, i) => v === y[i]);
  }

  global.PG = { load, run, same };
})(window);
