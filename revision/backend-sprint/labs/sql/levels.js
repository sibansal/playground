/* Backend Sprint — SQL lab levels. A level is a query with slots: [[name]] in `sql` is a slot, `slots`
   lists its choices, `answer` is one correct pick per slot, and run(picks) simulates the result. */
(function (global) {
  'use strict';
  const S = global.Sim;
  const T = S.table;

  const PLAYERS = T(['id', 'name', 'team_id'], [[1, 'Asha', 10], [2, 'Ben', 20], [3, 'Chen', null], [4, 'Dia', 10]]);
  const TEAMS = T(['id', 'team'], [[10, 'Red'], [20, 'Blue'], [30, 'Gold']]);
  const STAFF = T(['id', 'name', 'manager_id', 'salary'], [[1, 'Mira', null, 90], [2, 'Jon', 1, 95], [3, 'Lee', 1, 70], [4, 'Sam', 3, 80]]);
  const ORDERS = T(['id', 'customer', 'amount', 'status'], [
    [1, 'Ava', 50, 'paid'], [2, 'Ava', 70, 'paid'], [3, 'Raj', 200, 'failed'], [4, 'Raj', 30, 'paid'],
    [5, 'Kim', 40, 'paid'], [6, 'Kim', 90, 'failed'], [7, 'Kim', 10, 'failed'], [8, 'Raj', 5, 'paid']]);
  const USERS = T(['id', 'name'], [[1, 'Noor'], [2, 'Theo'], [3, 'Uma']]);
  const LOGINS = T(['id', 'user_id'], [[1, 1], [2, null], [3, 1]]);
  const PAY = T(['name', 'dept', 'salary'], [['Ira', 'Eng', 120], ['Max', 'Eng', 120], ['Zed', 'Eng', 100], ['Fay', 'Eng', 90], ['Oli', 'Ops', 80], ['Pia', 'Ops', 70], ['Quin', 'Ops', 60]]);
  const DAYS = T(['day', 'amount'], [[1, 100], [2, 150], [3, 120], [4, 200]]);

  const LEVELS = [
    { id: 'match-makers', icon: '🤝', name: 'Match Makers', topic: 'Inner and left joins',
      goal: 'List every player with their team. Players without a team must still appear.',
      tables: { players: PLAYERS, teams: TEAMS },
      sql: 'SELECT p.name, t.team\nFROM players p\n[[join]] teams t ON [[on]];',
      slots: { join: ['JOIN', 'LEFT JOIN'], on: ['t.id = p.team_id', 't.id = p.id * 10'] },
      answer: { join: 'LEFT JOIN', on: 't.id = p.team_id' },
      lesson: 'JOIN keeps only rows that match. LEFT JOIN keeps every left row and fills the missing side with NULL.',
      run(p) {
        const on = p.on === 't.id = p.team_id' ? (l, r) => S.eq(r[0], l[2]) : (l, r) => S.eq(r[0], l[0] * 10);
        return T(['name', 'team'], S.join(PLAYERS.rows, TEAMS.rows, on, p.join === 'LEFT JOIN', [null, null]).map(([l, r]) => [l[1], r[1]]));
      } },
    { id: 'left-behind', icon: '🔦', name: 'Left Behind', topic: 'Anti join and NULL',
      goal: 'Find the teams that have no players.',
      tables: { teams: TEAMS, players: PLAYERS },
      sql: 'SELECT t.team\nFROM teams t\n[[join]] players p ON p.team_id = t.id\nWHERE [[where]];',
      slots: { join: ['JOIN', 'LEFT JOIN'], where: ['p.id IS NULL', 'p.id = NULL', 'p.id IS NOT NULL'] },
      answer: { join: 'LEFT JOIN', where: 'p.id IS NULL' },
      lesson: 'An anti join is a LEFT JOIN that keeps only the unmatched rows. "= NULL" is never true; use IS NULL.',
      run(p) {
        const rows = S.join(TEAMS.rows, PLAYERS.rows, (t, x) => S.eq(x[2], t[0]), p.join === 'LEFT JOIN', [null, null, null]);
        const keep = { 'p.id IS NULL': (x) => S.isNull(x[0]), 'p.id = NULL': (x) => S.eq(x[0], null), 'p.id IS NOT NULL': (x) => !S.isNull(x[0]) }[p.where];
        return T(['team'], rows.filter(([, x]) => keep(x)).map(([t]) => [t[1]]));
      } },
    { id: 'org-chart', icon: '🪜', name: 'Org Chart', topic: 'Self join',
      goal: 'Find people who earn more than their manager.',
      tables: { staff: STAFF },
      sql: 'SELECT e.name\nFROM staff e\nJOIN staff m ON [[on]]\nWHERE [[where]];',
      slots: { on: ['m.id = e.manager_id', 'm.manager_id = e.id'], where: ['e.salary > m.salary', 'e.salary < m.salary'] },
      answer: { on: 'm.id = e.manager_id', where: 'e.salary > m.salary' },
      lesson: 'A self join reads one table twice under two names. Decide which alias is the employee before writing ON.',
      run(p) {
        const on = p.on === 'm.id = e.manager_id' ? (e, m) => S.eq(m[0], e[2]) : (e, m) => S.eq(m[2], e[0]);
        const cmp = p.where === 'e.salary > m.salary' ? S.gt : S.lt;
        return T(['name'], S.join(STAFF.rows, STAFF.rows, on, false).filter(([e, m]) => cmp(e[3], m[3])).map(([e]) => [e[1]]));
      } },
    { id: 'bucket-brigade', icon: '🪣', name: 'Bucket Brigade', topic: 'GROUP BY and HAVING',
      goal: 'Show customers whose paid orders total more than 50, with that total.',
      tables: { orders: ORDERS },
      sql: "SELECT customer, SUM(amount) AS total\nFROM orders\n[[where]]\nGROUP BY customer\n[[having]];",
      slots: { where: ["WHERE status = 'paid'", "WHERE status <> 'paid'", '-- no WHERE'], having: ['HAVING SUM(amount) > 50', 'HAVING COUNT(*) > 1', '-- no HAVING'] },
      answer: { where: "WHERE status = 'paid'", having: 'HAVING SUM(amount) > 50' },
      lesson: 'WHERE filters rows before grouping. HAVING filters groups after the aggregates exist.',
      run(p) {
        const rows = ORDERS.rows.filter((o) => (p.where === '-- no WHERE' ? true : (p.where === "WHERE status = 'paid'") === (o[3] === 'paid')));
        const groups = S.group(rows, (o) => o[1]).filter((g) => {
          if (p.having === 'HAVING SUM(amount) > 50') return S.sum(g, (o) => o[2]) > 50;
          return p.having === 'HAVING COUNT(*) > 1' ? g.length > 1 : true;
        });
        return T(['customer', 'total'], groups.map((g) => [g[0][1], S.sum(g, (o) => o[2])]));
      } },
    { id: 'status-board', icon: '🚦', name: 'Status Board', topic: 'Conditional aggregation',
      goal: 'For each customer, count all orders and the failed ones.',
      tables: { orders: ORDERS },
      sql: "SELECT customer,\n  COUNT(*) AS orders,\n  [[agg]] AS failed\nFROM orders\nGROUP BY customer;",
      slots: { agg: ["SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)", "COUNT(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)", "SUM(CASE WHEN status = 'failed' THEN 1 END)"] },
      answer: { agg: "SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END)" },
      lesson: 'COUNT counts every non-NULL value, including 0. A SUM with no ELSE gives NULL, not 0, when nothing matches.',
      run(p) {
        const bad = (o) => o[3] === 'failed';
        const f = p.agg.startsWith('COUNT') ? (g) => S.count(g, () => 1)
          : p.agg.includes('ELSE') ? (g) => S.sum(g, (o) => (bad(o) ? 1 : 0)) : (g) => S.sum(g, (o) => (bad(o) ? 1 : null));
        return T(['customer', 'orders', 'failed'], S.group(ORDERS.rows, (o) => o[1]).map((g) => [g[0][1], g.length, f(g)]));
      } },
    { id: 'null-trap', icon: '🕳️', name: 'The NULL Trap', topic: 'EXISTS vs IN',
      goal: 'Find users who have never logged in.',
      tables: { users: USERS, logins: LOGINS },
      sql: 'SELECT u.name\nFROM users u\nWHERE [[where]];',
      slots: { where: ['u.id NOT IN (SELECT user_id FROM logins)', 'NOT EXISTS (SELECT 1 FROM logins l WHERE l.user_id = u.id)', 'u.id IN (SELECT user_id FROM logins)'] },
      answer: { where: 'NOT EXISTS (SELECT 1 FROM logins l WHERE l.user_id = u.id)' },
      lesson: 'One NULL in the list makes NOT IN unknown for every row, so nothing comes back. NOT EXISTS is safe.',
      run(p) {
        const ids = LOGINS.rows.map((l) => l[1]);
        const keep = p.where.startsWith('NOT EXISTS') ? (u) => !ids.some((i) => S.eq(i, u[0]))
          : p.where.includes('NOT IN') ? (u) => !ids.some((i) => S.isNull(i) || i === u[0]) : (u) => ids.some((i) => S.eq(i, u[0]));
        return T(['name'], USERS.rows.filter(keep).map((u) => [u[1]]));
      } },
    { id: 'runner-up', icon: '🥈', name: 'Runner-up', topic: 'Subqueries and CTEs',
      goal: 'Find the second-highest distinct salary.',
      tables: { pay: PAY },
      sql: 'WITH top AS (SELECT MAX(salary) AS best FROM pay)\nSELECT [[pick]] AS second\nFROM pay, top\nWHERE [[where]];',
      slots: { pick: ['MAX(salary)', 'MIN(salary)'], where: ['salary < best', 'salary <= best', 'salary > best'] },
      answer: { pick: 'MAX(salary)', where: 'salary < best' },
      lesson: 'The second-highest value is the highest value below the maximum. Ties at the top do not matter.',
      run(p) {
        const best = S.max(PAY.rows, (r) => r[2]);
        const rows = PAY.rows.filter((r) => ({ 'salary < best': r[2] < best, 'salary <= best': r[2] <= best, 'salary > best': r[2] > best }[p.where]));
        const v = rows.map((r) => r[2]);
        return T(['second'], [[v.length ? (p.pick === 'MAX(salary)' ? Math.max(...v) : Math.min(...v)) : null]]);
      } },
    { id: 'podium', icon: '🏆', name: 'Podium', topic: 'Ranking and top N per group',
      goal: 'Show the top two salary levels in each department. People who tie share a level, and no level is skipped.',
      tables: { pay: PAY },
      sql: 'WITH ranked AS (\n  SELECT name, dept,\n    [[fn]]() OVER ([[part]] ORDER BY salary DESC) AS r\n  FROM pay)\nSELECT name, dept FROM ranked WHERE r <= 2;',
      slots: { fn: ['ROW_NUMBER', 'RANK', 'DENSE_RANK'], part: ['PARTITION BY dept', ''] },
      answer: { fn: 'DENSE_RANK', part: 'PARTITION BY dept' },
      lesson: 'ROW_NUMBER never ties, RANK ties and then skips, DENSE_RANK ties without gaps. PARTITION BY restarts per group.',
      run(p) {
        const parts = p.part ? S.group(PAY.rows, (r) => r[1]) : [PAY.rows];
        const out = [];
        parts.forEach((g) => {
          const s = g.slice().sort((a, b) => b[2] - a[2]);
          s.forEach((r, i) => {
            const rank = p.fn === 'ROW_NUMBER' ? i + 1 : p.fn === 'RANK' ? s.findIndex((x) => x[2] === r[2]) + 1 : new Set(s.slice(0, i + 1).map((x) => x[2])).size;
            if (rank <= 2) out.push([r[0], r[1]]);
          });
        });
        return T(['name', 'dept'], out);
      } },
    { id: 'time-machine', icon: '⏳', name: 'Time Machine', topic: 'LAG and running totals',
      goal: 'For each day show the change from the day before, and the running total so far.',
      tables: { sales: DAYS },
      sql: 'SELECT day,\n  amount - [[look]](amount) OVER (ORDER BY day) AS change,\n  SUM(amount) OVER ([[frame]]) AS running\nFROM sales\nORDER BY day;',
      slots: { look: ['LAG', 'LEAD'], frame: ['ORDER BY day', 'ORDER BY day DESC', ''] },
      answer: { look: 'LAG', frame: 'ORDER BY day' },
      lesson: 'LAG reads the previous row and LEAD the next. SUM OVER with ORDER BY accumulates; with no ORDER BY it totals everything.',
      ordered: true,
      run(p) {
        const all = S.sum(DAYS.rows, (r) => r[1]);
        return T(['day', 'change', 'running'], DAYS.rows.map((r, i) => {
          const other = DAYS.rows[p.look === 'LAG' ? i - 1 : i + 1];
          const part = p.frame === 'ORDER BY day' ? DAYS.rows.slice(0, i + 1) : DAYS.rows.slice(i);
          return [r[0], other ? r[1] - other[1] : null, p.frame ? S.sum(part, (x) => x[1]) : all];
        }));
      } },
  ];

  const fill = (lv, picks) => lv.sql.replace(/\[\[(\w+)\]\]/g, (_, k) => picks[k]);
  LEVELS.forEach((l) => global.Sprint.lab(Object.assign({ kind: 'sql' }, l)));
  global.SqlLab = { LEVELS, fill };
})(typeof window !== 'undefined' ? window : globalThis);
