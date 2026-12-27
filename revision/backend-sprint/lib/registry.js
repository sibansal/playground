/* Shared lesson library. A concept holds what a day teaches; a mission is a graded exercise.
   K(id, topic, icon, name, {body, walk|sim, q, practise, code, sql, lab}) · M(id, {kind, topic, ...})
   q rows: [question, right, wrong, wrong, why, deep?] — deep marks trade-off and failure-case questions. */
(function (g) {
  'use strict';
  const Lib = { concepts: {}, missions: {}, topics: { sql: 'SQL and Postgres', node: 'Node.js and NestJS', api: 'APIs and auth', dsa: 'DSA', design: 'System design', infra: 'Redis, queues, Docker, AWS', ai: 'AI features' } };
  Lib.K = (id, topic, icon, name, c) => {
    const questions = c.q.map((r, i) => ({ id: `${id}.${i}`, concept: id, text: r[0], right: r[1], options: [r[2], r[3]], why: r[4], deep: !!r[5] }));
    Lib.concepts[id] = Object.assign({ id, topic, icon, name }, c, { questions });
  };
  Lib.M = (id, m) => { Lib.missions[id] = Object.assign({ id }, m); };
  /* a stable, irregular position (0–2) for the right answer */
  Lib.position = (qid) => { let h = 7; for (const ch of qid) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h >>> 3) % 3; };
  g.Lib = Lib;
})(typeof window !== 'undefined' ? window : globalThis);
