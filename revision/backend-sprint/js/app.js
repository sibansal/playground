/* Backend Sprint — hash router: the track (#/), one day (#/day/<n>) and one extra simulation (#/lab/<id>/<day>). */
(function () {
  'use strict';
  const { Sprint, Track, Lib, Score, Lesson } = window;
  const KEY = 'revision.v1';
  const view = document.getElementById('view');

  const read = () => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* start fresh */ }
    return migrate(Object.assign({ stars: {}, days: {}, tasks: {}, skipped: {}, lessons: {} }, s));
  };
  /* progress from the first Day 1 page, which used its own shape */
  function migrate(s) {
    const old = s.day1;
    if (!old || s.lessons[1]) return s;
    const ids = Lesson.questionsOf(days[0]).map((q) => q.id);
    const l = { answers: {}, code: old.sql || {}, stuck: old.stuck || {}, solved: {}, start: old.start || null, result: null, ui: {} };
    Object.entries(old.answers || {}).forEach(([i, text]) => { if (ids[i]) l.answers[ids[i]] = text; });
    if (old.result) {
      const r = old.result;
      l.result = { solved: r.solved, built: r.built, missions: 5, right: r.right, questions: 10, score: r.score, topics: { sql: r.score }, minutes: r.minutes, at: 1 };
    }
    s.lessons[1] = l;
    delete s.day1;
    return s;
  }
  const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked */ } };

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    });
    el.append(...kids.flat(Infinity).filter((c) => c != null && c !== false));
    return el;
  }

  /* Dates are counted from the Monday the player chose, so weekends stay project and test days. */
  const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, '0')).join('-');
  const addDays = (from, n) => { const [y, m, d] = from.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const today = () => iso(new Date());
  const dayLabel = (date) => new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  /* progress saved before start dates existed was on the plan that began on 28 December 2026 */
  const startOf = (s) => s.start || (['stars', 'days', 'tasks', 'lessons'].some((k) => Object.keys(s[k]).length) ? '2026-12-28' : null);
  const dateOf = (s, n) => (startOf(s) ? addDays(startOf(s), n - 1) : null);
  const mondays = () => { const thisMonday = addDays(today(), -((new Date().getDay() + 6) % 7)); return [thisMonday, addDays(thisMonday, 7)]; };
  const days = Sprint.days;
  days.forEach((d) => { d.topics = [...new Set(d.concepts.map((id) => Lib.concepts[id].topic))]; });
  const update = (fn) => { const s = read(); fn(s); write(s); hud(); };

  const targets = Object.fromEntries(Object.keys(Lib.topics).map((id) => [id, Track.topics.find(([name]) => name === Lib.topics[id])[1]]));

  /* days worth another pass: a low score, or a simulation not yet solved */
  function queue(s) {
    const weak = days.filter((d) => s.lessons[d.n] && s.lessons[d.n].result && s.lessons[d.n].result.score < 2);
    return weak.length ? h('div', { class: 'row' }, weak.map((d) => h('a', { class: 'btn', href: '#/day/' + d.n }, `Day ${d.n}: ${d.title} · ${s.lessons[d.n].result.score}/3`)))
      : h('p', { class: 'muted' }, 'Nothing to redo. A day lands here when you score below 2 on it.');
  }

  /* filled only from results: nothing here is typed by hand */
  function scorecard(s) {
    const rows = Score.card(days, s.lessons, Lib.topics, targets);
    const weak = Score.weakest(rows);
    const cell = (v, extra) => h('span', { class: v === null ? 'muted' : null }, v === null ? '–' : v + (extra || ''));
    return h('div', { class: 'card' },
      h('p', { class: 'muted' }, '0 can’t explain it · 1 can explain, can’t build · 2 can build unaided · 3 can defend trade-offs. Filled from your timed tests only; you cannot edit it.'),
      h('div', { class: 'score-grid card-grid' }, h('b', null, 'Topic'), h('b', null, 'Baseline'), h('b', null, 'Latest'), h('b', null, 'Target'),
        rows.map((r) => [h('span', null, r.name, r.day ? h('small', { class: 'muted' }, ` · day ${r.day}${r.practice ? ', practice' : ''}`) : null), cell(r.baseline), cell(r.latest), h('span', null, String(r.target))])),
      h('p', { class: 'say' }, weak.length ? 'Fix first: ' + weak.map((r) => `${r.name} (${r.latest} of ${r.target})`).join(' and ') + '.' : rows.some((r) => r.latest !== null) ? 'Every tested topic is at its target.' : 'Take the Day 1 baseline to start the scorecard.'));
  }

  /* choose the date that becomes Day 1: a Monday shortcut or any date; progress is kept */
  function startPicker() {
    const [thisMonday, nextMonday] = mondays();
    const choose = (date) => { update((s) => { s.start = date; }); home(); };
    const note = h('p', { class: 'muted', 'aria-live': 'polite' });
    const field = h('input', { type: 'date', 'aria-label': 'Custom start date', value: startOf(read()) || today(), min: '2020-01-01', max: '2099-12-31' });
    const explain = () => {
      const day = field.value ? new Date(field.value + 'T00:00:00') : null;
      note.textContent = !day || day.getDay() === 1 ? '' : `Starting on a ${day.toLocaleDateString('en-GB', { weekday: 'long' })} moves the long project sessions and the tests off weekends.`;
    };
    field.addEventListener('input', explain);
    explain();
    return h('div', null,
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => choose(thisMonday) }, `${thisMonday === today() ? 'Start today' : 'Start this week'} · ${dayLabel(thisMonday)}`),
        h('button', { class: 'btn', type: 'button', onclick: () => choose(nextMonday) }, `Start next week · ${dayLabel(nextMonday)}`)),
      h('div', { class: 'row custom-date' }, h('span', { class: 'muted' }, 'or pick any date'), field,
        h('button', { class: 'btn', type: 'button', onclick: () => { if (field.value && field.checkValidity()) choose(field.value); else field.reportValidity(); } }, 'Start on this date')),
      note);
  }

  function reset() {
    if (!window.confirm('Reset Backend Sprint? This deletes your start date, scores, stars, saved queries and ticked tasks. Export your progress first (💾) if you may want it back.')) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
    home();
    hud();
    window.scrollTo(0, 0);
  }

  /* home: side panel (resume, dates, progress, jump list), then every day grouped by week, the queue and the scorecard */
  const bar = (count, total) => h('span', { class: 'syl-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round((count / total) * 100)}%` }));
  const jumpTo = (el) => el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  function dayRow(d, s, next) {
    const lesson = s.lessons[d.n];
    const score = lesson && lesson.result ? lesson.result.score : null;
    const started = !!lesson && (!!lesson.start || Object.keys(lesson.answers || {}).length > 0 || Object.keys(lesson.code || {}).length > 0);
    const status = s.days[d.n] ? 'done' : s.skipped[d.n] ? 'skipped' : started ? 'wip' : 'todo';
    const date = dateOf(s, d.n), isNext = next === d;
    const note = [date ? (date === today() ? 'Today' : dayLabel(date)) : null, d.minutes ? `⏱ ${d.minutes} min test` : null, d.tech.join(', ')].filter(Boolean).join(' · ');
    const said = { done: 'finished', wip: 'in progress', skipped: 'skipped', todo: 'not started' }[status] + (score === null ? '' : `, scored ${score} of 3`);
    return h('li', null, h('a', { class: `syl-row ${status}${isNext ? ' is-next' : ''}`, href: '#/day/' + d.n, 'aria-label': `Day ${d.n}, ${d.title}, ${said}` },
      h('span', { class: 'syl-mark', 'aria-hidden': 'true' }, { done: '✓', wip: '●', skipped: '⏭', todo: '○' }[status]),
      h('span', { class: 'syl-num', 'aria-hidden': 'true' }, String(d.n)),
      h('span', { class: 'syl-txt' }, h('b', null, d.title), h('small', null, note)),
      isNext ? h('span', { class: 'syl-pill next' }, status === 'wip' ? 'Resume ▶' : 'Next ▶') : status === 'skipped' ? h('span', { class: 'syl-pill' }, 'Skipped') : null,
      h('span', { class: 'syl-stars' + (score ? '' : ' none'), 'aria-hidden': 'true' }, '★'.repeat(score || 0) + '☆'.repeat(3 - (score || 0)))));
  }

  function home() {
    const s = read();
    const start = startOf(s);
    const open = (d) => !s.days[d.n] && !s.skipped[d.n];
    const next = days.find((d) => dateOf(s, d.n) === today() && open(d)) || days.find(open) || null;
    const done = days.filter((d) => s.days[d.n]).length;
    const stars = days.reduce((sum, d) => sum + ((s.lessons[d.n] && s.lessons[d.n].result && s.lessons[d.n].result.score) || 0), 0);
    const began = done > 0 || !!(next && s.lessons[next.n]);
    const picker = h('div', { hidden: true }, startPicker());

    const weeks = Track.weeks.map((w, i) => {
      const list = days.slice(i * 7, i * 7 + 7);
      return { w, i, list, count: list.filter((d) => s.days[d.n]).length };
    });
    const sections = weeks.map(({ w, i, list, count }) => h('section', { class: 'syl-sec', 'aria-labelledby': 'week-' + i },
      h('header', { class: 'syl-h' },
        h('span', { class: 'syl-h-ico', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
        h('span', { class: 'syl-h-txt' }, h('h3', { id: 'week-' + i }, w.name), h('small', null, w.goal)),
        h('span', { class: 'syl-h-meta' }, bar(count, list.length), h('small', null, `${count}/${list.length}`))),
      h('ol', { class: 'syl-items' }, list.map((d) => dayRow(d, s, next)))));
    const scoreHead = h('h3', null, 'Scorecard');

    const index = h('nav', { class: 'syl-index', 'aria-label': 'Jump to a week' }, weeks.map(({ w, i, list, count }) => h('button', {
      type: 'button', class: 'syl-jump' + (next && list.includes(next) ? ' cur' : ''),
      onclick: () => { jumpTo(sections[i]); sections[i].querySelector('a.syl-row').focus({ preventScroll: true }); },
    },
      h('span', { class: 'syl-j-ico', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'syl-j-name' }, w.name),
      h('span', { class: 'syl-j-meta' }, `${count}/${list.length}`),
      bar(count, list.length))));

    const resume = h('div', { class: 'syl-resume' },
      h('div', { class: 'kicker' }, next ? (began ? 'Continue' : 'Start here') : '🏁 All days done'),
      h('b', { class: 'syl-r-title' }, next ? `Day ${next.n}: ${next.title}` : 'No days left'),
      h('p', { class: 'syl-r-sub' }, next ? next.tasks[0] : 'Redo weak days from the revision queue.'),
      next ? h('a', { class: 'btn primary', href: '#/day/' + next.n }, began ? '▶ Resume' : '▶ Start') : null);

    const dates = start
      ? h('div', null,
        h('p', { class: 'muted' }, `Day 1 is ${dayLabel(start)}; Day ${days.length} is ${dayLabel(dateOf(s, days.length))}.`),
        h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => { picker.hidden = !picker.hidden; } }, '📅 Change start date')), picker)
      : h('div', { class: 'card' }, h('b', null, 'When do you start?'),
        h('p', { class: 'muted' }, 'A Monday start keeps the long project sessions and the tests on weekends.'), startPicker());

    const side = h('aside', { class: 'syl-side' },
      h('div', { class: 'hub-head' },
        h('h2', null, `${days.length} days of backend `, h('span', { class: 'grad' }, 'interview revision.')),
        h('p', null, 'SQL, Node.js, APIs and auth, infrastructure, system design, DSA and LLM features. When a day ends, move on.')),
      resume,
      dates,
      h('div', { class: 'hub-actions' },
        h('button', { class: 'btn', type: 'button', onclick: () => jumpTo(scoreHead) }, '📊 Scorecard'),
        h('span', { class: 'chip' }, `✓ ${done} / ${days.length}`),
        h('span', { class: 'chip' }, `★ ${stars} / ${days.length * 3}`)),
      index);

    view.replaceChildren(side, h('div', { class: 'syl-list' }, sections,
      h('h3', null, 'Revision queue'), queue(s),
      scoreHead, scorecard(s),
      h('button', { class: 'btn danger', type: 'button', onclick: reset }, '↺ Reset track')));
  }

  /* skipping moves on without counting the day as done; dates stay as planned */
  function skipButton(d) {
    const skipped = !!read().skipped[d.n];
    return h('button', { class: 'btn', type: 'button', onclick: () => {
      update((s) => { s.skipped[d.n] = !skipped; if (!skipped) s.days[d.n] = false; });
      if (skipped) route();
      else window.location.hash = d.n < days.length ? '#/day/' + (d.n + 1) : '#/';
    } }, skipped ? '↩ Undo skip' : '⏭ Skip this day');
  }

  const dayPage = (d) => Lesson.render({ view, h, read, update, tableEl, skipButton, dayCount: days.length, day: d });

  function tableEl(name, t, marks, extra) {
    const row = (r, cls, i) => h('tr', { class: cls, style: `animation-delay:${i * 40}ms` },
      r.map((v) => h('td', { class: v === null ? 'null' : null }, v === null ? 'NULL' : String(v))));
    return h('div', { class: 'tbl' }, h('table', null, h('caption', null, name),
      h('thead', null, h('tr', null, t.cols.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, t.rows.map((r, i) => row(r, marks ? marks[i] : null, i)), extra)));
  }

  function play(lab, n) {
    view.replaceChildren(h('h2', null, lab.icon + ' ' + lab.name), h('p', { class: 'muted' }, lab.topic),
      h('div', { class: 'card' }, window.LabView(lab, { h, tableEl }, (ok) => { if (ok) update((s) => { s.stars[lab.id] = 3; }); })),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: n ? '#/day/' + n : '#/' }, n ? `Back to day ${n} →` : 'Back to the track')));
  }

  function hud() {
    const s = read();
    const done = Object.values(s.days).filter(Boolean).length;
    const scores = Score.card(days, s.lessons, Lib.topics, targets).map((r) => r.latest).filter((v) => v !== null);
    const average = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '–';
    document.getElementById('score').textContent = `✅ ${done}/${days.length} · 📊 ${average}/3`;
  }

  function route() {
    const [, kind, id, from] = location.hash.split('/');
    const lab = kind === 'lab' && Sprint.findLab(id);
    const day = kind === 'day' && days[Number(id) - 1];
    const back = document.getElementById('back');
    const [href, label] = lab ? (days[from - 1] ? ['#/day/' + from, 'Day ' + from] : ['#/', 'All days']) : day ? ['#/', 'All days'] : ['../index.html', 'Revision Track'];
    back.href = href;
    back.querySelector('.lbl').textContent = ' ' + label;
    back.setAttribute('aria-label', 'Back to ' + label);
    view.className = lab || day ? '' : 'home';
    if (lab) play(lab, days[from - 1] ? Number(from) : 0); else if (day) dayPage(day); else home();
    hud();
    window.scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  route();
})();
