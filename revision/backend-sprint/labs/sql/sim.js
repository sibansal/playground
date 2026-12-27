/* Backend Sprint — a tiny relational simulator. Rows are plain objects; null follows SQL rules for the
   operations the levels use. No database runs: each level computes its own result from the player's picks. */
(function (global) {
  'use strict';
  const isNull = (v) => v === null || v === undefined;
  /* comparisons with NULL are never true */
  const eq = (a, b) => !isNull(a) && !isNull(b) && a === b;
  const gt = (a, b) => !isNull(a) && !isNull(b) && a > b;
  const lt = (a, b) => !isNull(a) && !isNull(b) && a < b;
  const present = (rows, f) => rows.map(f).filter((v) => !isNull(v));
  const count = (rows, f) => (f ? present(rows, f).length : rows.length);
  const sum = (rows, f) => { const v = present(rows, f); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
  const max = (rows, f) => { const v = present(rows, f); return v.length ? Math.max(...v) : null; };

  function join(left, right, on, keepLeft, blank) {
    const out = [];
    left.forEach((l) => {
      const hits = right.filter((r) => on(l, r));
      hits.forEach((r) => out.push([l, r]));
      if (!hits.length && keepLeft) out.push([l, blank]);
    });
    return out;
  }
  function group(rows, key) {
    const m = new Map();
    rows.forEach((r) => { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    return Array.from(m.values());
  }
  const table = (cols, rows) => ({ cols, rows });
  /* same columns and same rows; order only counts when the goal asks for one */
  function same(a, b, ordered) {
    if (a.cols.join('|') !== b.cols.join('|') || a.rows.length !== b.rows.length) return false;
    const x = a.rows.map((r) => JSON.stringify(r)), y = b.rows.map((r) => JSON.stringify(r));
    if (!ordered) { x.sort(); y.sort(); }
    return x.every((v, i) => v === y[i]);
  }

  global.Sim = { isNull, eq, gt, lt, count, sum, max, join, group, table, same };
})(typeof window !== 'undefined' ? window : globalThis);
