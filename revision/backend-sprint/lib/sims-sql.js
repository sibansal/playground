/* SQL walkthroughs: each returns frames { say, tables: [{name, cols, rows, marks}] } that the page steps through. */
(function (global) {
  'use strict';
  const t = (name, cols, rows, marks) => ({ name, cols, rows: rows.map((r) => r.slice()), marks: marks || [] });

  function join(mode) {
    const C = [[1, 'Ava'], [2, 'Raj'], [3, 'Noor']], O = [[10, 1, 80], [11, 1, 70], [12, 2, 30]];
    const out = [], frames = [];
    const shot = (say, ci, oi) => frames.push({ say, tables: [
      t('customers', ['id', 'name'], C, C.map((_, i) => (i === ci ? 'cur' : ''))),
      t('orders', ['id', 'customer_id', 'amount'], O, O.map((_, i) => (oi.includes(i) ? 'hit' : ''))),
      t('result', ['name', 'amount'], out)] });
    shot(`${mode} JOIN: take each customer and look for orders with the same customer_id.`, -1, []);
    C.forEach((c, ci) => {
      const hits = O.map((o, i) => (o[1] === c[0] ? i : -1)).filter((i) => i >= 0);
      hits.forEach((i) => out.push([c[1], O[i][2]]));
      if (!hits.length && mode === 'LEFT') out.push([c[1], null]);
      shot(hits.length ? `${c[1]} matches ${hits.length} order(s), so ${c[1]} appears ${hits.length} time(s).`
        : `${c[1]} matches nothing. ${mode === 'LEFT' ? 'LEFT JOIN keeps the row and fills NULL.' : 'INNER JOIN drops the row.'}`, ci, hits);
    });
    return frames;
  }

  function group() {
    const rows = [['Ava', 80, 'paid'], ['Raj', 200, 'failed'], ['Ava', 70, 'paid'], ['Raj', 30, 'paid'], ['Kim', 120, 'paid']];
    const cols = ['customer', 'amount', 'status'];
    const paid = rows.filter((r) => r[2] === 'paid');
    const keys = [...new Set(paid.map((r) => r[0]))];
    const sums = keys.map((k) => [k, paid.filter((r) => r[0] === k).reduce((a, r) => a + r[1], 0)]);
    return [
      { say: 'FROM: start with every order.', tables: [t('orders', cols, rows)] },
      { say: "WHERE status = 'paid': rows are removed before any grouping.", tables: [t('orders', cols, rows, rows.map((r) => (r[2] === 'paid' ? 'hit' : 'miss')))] },
      { say: 'GROUP BY customer: the remaining rows fall into one bucket per customer.', tables: keys.map((k) => t('bucket ' + k, cols, paid.filter((r) => r[0] === k))) },
      { say: 'SUM(amount): each bucket becomes a single row.', tables: [t('groups', ['customer', 'total'], sums)] },
      { say: 'HAVING SUM(amount) > 100: now whole groups are removed.', tables: [t('groups', ['customer', 'total'], sums, sums.map((s) => (s[1] > 100 ? 'hit' : 'miss')))] },
      { say: 'Result.', tables: [t('result', ['customer', 'total'], sums.filter((s) => s[1] > 100))] },
    ];
  }

  function sub() {
    const E = [['Ira', 'Eng', 120], ['Zed', 'Eng', 100], ['Fay', 'Eng', 80], ['Oli', 'Ops', 80], ['Pia', 'Ops', 60]];
    const cols = ['name', 'dept', 'salary'], out = [], frames = [];
    frames.push({ say: 'The subquery mentions e.dept, so think of it as running once for every outer row.', tables: [t('employees', cols, E)] });
    E.forEach((e, i) => {
      const peers = E.filter((x) => x[1] === e[1]);
      const avg = peers.reduce((a, x) => a + x[2], 0) / peers.length;
      const keep = e[2] > avg;
      if (keep) out.push([e[0], e[2]]);
      frames.push({ say: `${e[0]}: average of ${e[1]} is ${avg}. ${e[2]} > ${avg} is ${keep ? 'true, keep' : 'false, skip'}.`,
        tables: [t('employees', cols, E, E.map((x, j) => (j === i ? 'cur' : x[1] === e[1] ? 'hit' : ''))), t('result', ['name', 'salary'], out)] });
    });
    return frames;
  }

  function windowSim() {
    const E = [['Eng', 'Ira', 120], ['Eng', 'Max', 120], ['Eng', 'Zed', 100], ['Ops', 'Oli', 80], ['Ops', 'Pia', 70]];
    const cols = ['dept', 'name', 'salary', 'row_number', 'rank', 'dense_rank'], done = E.map((e) => e.concat(['', '', ''])), frames = [];
    frames.push({ say: 'PARTITION BY dept splits the rows; ORDER BY salary DESC sorts inside each part. No row is removed.', tables: [t('employees', cols, done)] });
    E.forEach((e, i) => {
      const part = E.filter((x) => x[0] === e[0]);
      const pos = part.indexOf(e) + 1, rank = part.findIndex((x) => x[2] === e[2]) + 1, dense = new Set(part.slice(0, pos).map((x) => x[2])).size;
      done[i] = e.concat([pos, rank, dense]);
      const tie = rank !== pos;
      frames.push({ say: `${e[1]} (${e[0]}): row_number ${pos}, rank ${rank}, dense_rank ${dense}.` + (tie ? ' A tie: rank and dense_rank repeat, row_number does not.' : pos === 1 ? ' A new partition starts again at 1.' : ''),
        tables: [t('employees', cols, done, E.map((_, j) => (j === i ? 'cur' : '')))] });
    });
    return frames;
  }

  function second() {
    const pay = [[100], [120], [90], [120]];
    const sorted = pay.slice().sort((a, b) => b[0] - a[0]);
    const distinct = [...new Set(sorted.map((r) => r[0]))].map((v) => [v]);
    return [
      { say: 'Four salaries, with a tie at the top.', tables: [t('salary', ['salary'], pay)] },
      { say: 'ORDER BY salary DESC. Skipping one row here would give 120 again: wrong.', tables: [t('sorted', ['salary'], sorted, ['', 'miss'])] },
      { say: 'DISTINCT removes the duplicate.', tables: [t('distinct', ['salary'], distinct)] },
      { say: 'OFFSET 1 LIMIT 1 takes the second value: 100.', tables: [t('distinct', ['salary'], distinct, ['', 'hit'])] },
      { say: 'If there were only one distinct value, this would return no row. A scalar subquery or MAX turns that into NULL.', tables: [t('result', ['second_salary'], [[null]])] },
    ];
  }

  global.SqlSims = {
    join: { options: ['INNER', 'LEFT'], frames: join }, group: { frames: group }, sub: { frames: sub }, window: { frames: windowSim }, second: { frames: second },
  };
})(typeof window !== 'undefined' ? window : globalThis);
