/* The sprint's 0–3 scale, from test results only:
   3 every exercise solved, 90% of questions right and every trade-off question right · 2 at least 80% of exercises solved ·
   1 something solved, or 60% of questions right · 0 otherwise. A topic with no exercise cannot score above 1. */
(function (g) {
  'use strict';
  function score(questions, missions) {
    const built = missions.filter((m) => m.ok).length, total = missions.length;
    const right = questions.filter((q) => q.ok).length, ratio = questions.length ? right / questions.length : 0;
    if (total && built === total && ratio >= 0.9 && questions.every((q) => q.ok || !q.deep)) return 3;
    if (total && built / total >= 0.8) return 2;
    return built >= 1 || (questions.length && ratio >= 0.6) ? 1 : 0;
  }
  function byTopic(questions, missions) {
    const topics = [...new Set(questions.concat(missions).map((x) => x.topic))];
    return Object.fromEntries(topics.map((t) => [t, score(questions.filter((x) => x.topic === t), missions.filter((x) => x.topic === t))]));
  }
  /* Scorecard rows from stored lesson results. Timed tests count; a topic the plan never tests falls back to practice days. */
  function card(days, lessons, topics, targets) {
    const taken = days.filter((d) => lessons[d.n] && lessons[d.n].result).map((d) => ({ d, r: lessons[d.n].result }));
    return Object.keys(topics).map((id) => {
      const has = taken.filter((x) => x.r.topics[id] !== undefined);
      const tests = has.filter((x) => x.d.minutes);
      const tested = days.some((d) => d.minutes && d.topics.includes(id));
      const pool = tested ? tests : has;
      const latest = pool.slice().sort((a, b) => a.r.at - b.r.at).pop();
      const base = tests.filter((x) => x.d.n <= 3).pop();
      return { id, name: topics[id], target: targets[id], baseline: base ? base.r.topics[id] : null, latest: latest ? latest.r.topics[id] : null, day: latest ? latest.d.n : null, practice: !tested && !!latest };
    });
  }
  /* the two topics furthest below target; an untested topic counts as the whole target */
  const weakest = (rows) => rows.filter((r) => r.latest !== null && r.latest < r.target).sort((a, b) => (b.target - b.latest) - (a.target - a.latest)).slice(0, 2);
  g.Score = { score, byTopic, card, weakest };
})(typeof window !== 'undefined' ? window : globalThis);
