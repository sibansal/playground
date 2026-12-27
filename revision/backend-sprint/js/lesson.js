/* One day on one page, one thing on screen at a time.
   Timed test days: questions → exercises → score → learn (locked until you submit, so the score is honest).
   Other days: learn → questions → exercises → score, and you can check again as often as you like. */
(function (global) {
  'use strict';
  const { Lib, Score } = global;

  /* a short burst of confetti; skipped for people who asked for less motion */
  function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    const colors = ['#DCEBED', '#BDD7DB', '#9CC2C8', '#79AAB2', '#4F8C96'];
    for (let i = 0; i < 90; i++) {
      const bit = document.createElement('i');
      bit.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random() * 0.5}s;animation-duration:${1.8 + Math.random() * 1.4}s`;
      box.append(bit);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 3800);
  }

  /* the questions of a day: up to `per` from each concept, at most 20 */
  const questionsOf = (day) => day.concepts.flatMap((id) => Lib.concepts[id].questions.slice(0, day.per || 3)).slice(0, 20);

  /* revision days that look back at mocks take what is still unsolved there */
  function missionsOf(day, state) {
    let ids = day.missions.concat(day.also || []);
    if (day.redo) {
      const all = day.redo.flatMap((n) => { const d = global.Sprint.days[n - 1]; return d.missions.concat(d.also || []).map((id) => ({ n, id })); });
      const failed = all.filter(({ n, id }) => { const l = (state.lessons || {})[n]; return !(l && l.result && (l.result.cheated || l.result.solved[id])); });
      ids = [...new Set((failed.length ? failed : all).map((x) => x.id))].slice(0, 5);
    }
    return ids.map((id) => Lib.missions[id]);
  }

  /* marks one mission from what the player saved */
  async function solves(m, saved) {
    if (m.kind === 'lab') return !!saved.solved[m.id];
    if (m.kind === 'num') { const v = parseFloat(String(saved.code[m.id] || '').replace(/,/g, '')); return Math.abs(v - m.answer) <= m.answer * m.tol; }
    const mine = (saved.code[m.id] || '').trim();
    if (!mine) return false;
    if (m.kind === 'js') return (await global.JS.run(mine, m.tests)).ok;
    if ((m.mustInclude || []).some((re) => !re.test(mine.replace(/--.*$/gm, '')))) return false;
    for (const data of m.sets) {
      const wrap = (q) => (m.probe ? q + '\n;\n' + m.probe : q);
      const want = await global.PG.run(data, wrap(m.solution));
      try {
        if (!global.PG.same(await global.PG.run(data, wrap(mine)), want)) return false;
      } catch (e) {
        if (/Could not load Postgres/.test(e.message)) throw e;
        return false;
      }
    }
    return true;
  }

  const blank = () => ({ answers: {}, code: {}, stuck: {}, solved: {}, start: null, result: null, ui: {} });

  function render(ctx) {
    const { view, h, read, update, day, tableEl, skipButton, dayCount } = ctx;
    const PG = global.PG, timed = !!day.minutes;
    const st = () => Object.assign(blank(), (read().lessons || {})[day.n]);
    const set = (fn) => update((s) => { s.lessons = s.lessons || {}; const v = Object.assign(blank(), s.lessons[day.n]); fn(v, s); s.lessons[day.n] = v; });
    const ui = () => Object.assign({ step: 'start', q: 0, p: 0, topic: null, tab: 'read' }, st().ui);
    /* move to another screen; the place is saved, so a reload comes back to it */
    const go = (patch) => { set((d) => { d.ui = Object.assign(ui(), patch); }); render(ctx); window.scrollTo(0, 0); };
    const concepts = day.concepts.map((id) => Lib.concepts[id]);
    const questions = questionsOf(day), missions = missionsOf(day, read());
    const v = st(), done = !!v.result, at = ui();
    const locked = timed && !done;
    const step = locked && (at.step === 'score' || at.step === 'learn') ? 'start' : !done && at.step === 'score' ? 'start' : at.step;
    const btn = (label, onclick, cls, attrs) => h('button', Object.assign({ class: 'btn ' + (cls || ''), type: 'button', onclick }, attrs), label);
    const prose = (html) => { const el = h('div', { class: 'prose' }); el.innerHTML = html; return el; }; /* static lesson text only */
    const link = (href, text, out) => h('a', Object.assign({ class: 'btn', href }, out ? { target: '_blank', rel: 'noopener noreferrer' } : {}), text);
    const icon = (m) => Lib.concepts[m.concept].icon;
    const titleOf = (m) => (m.kind === 'lab' ? global.Sprint.findLab(m.lab).name : m.title);
    const answered = questions.filter((q) => v.answers[q.id] !== undefined).length;
    const attempted = missions.filter((m) => v.solved[m.id] || (v.code[m.id] || '').trim()).length;

    /* ---------- editors ---------- */
    function codeBox(label, initial, onInput, placeholder, runner, extra) {
      const box = h('textarea', { class: 'sql', 'aria-label': label, rows: String(Math.max(7, initial.split('\n').length + 1)), spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', placeholder });
      box.value = initial;
      const out = h('div', { 'aria-live': 'polite' });
      const press = async () => {
        if (!box.value.trim()) { out.replaceChildren(h('p', { class: 'verdict no' }, 'Write something first.')); return; }
        out.replaceChildren(h('p', { class: 'muted' }, 'Running…'));
        try { out.replaceChildren(...await runner(box.value)); } catch (e) { out.replaceChildren(h('pre', { class: 'err' }, e.message)); }
      };
      box.addEventListener('input', () => onInput && onInput(box.value));
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); press(); } });
      return h('div', null, box, h('div', { class: 'row' }, btn('▶ Run', press), h('span', { class: 'muted' }, 'Ctrl or ⌘ + Enter'), extra || null), out);
    }
    const sqlRunner = (data, probe) => async (q) => {
      const r = await PG.run(data, probe ? q + '\n;\n' + probe : q);
      return [h('div', { class: 'tables' }, tableEl(probe ? 'what happened' : `your result · ${r.rows.length} rows`, r))];
    };
    const jsRunner = (tests) => async (code) => {
      const r = await global.JS.run(code, tests);
      return [r.error ? h('pre', { class: 'err' }, r.error) : null,
        r.logs.length ? h('pre', { class: 'code' }, r.logs.join('\n')) : null,
        tests.length ? h('ol', { class: 'log' }, r.results.map((t) => h('li', { class: t.ok ? 'ok' : 'no' }, `${t.expr} → ${t.error || t.json}${t.ok ? '' : ' · expected ' + JSON.stringify(t.want)}`))) : null,
        tests.length && timed && !done ? h('p', { class: 'muted' }, 'Sample test only. The rest run when you submit.') : null].filter(Boolean);
    };

    /* the sample tables, one at a time, read from the database so they can never disagree with it */
    function dataPanel(tables, data) {
      if (!tables.length) return null;
      const box = h('div', { class: 'tables' });
      const show = async (name) => {
        tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === name)));
        box.replaceChildren(h('p', { class: 'muted' }, 'Loading Postgres…'));
        try { box.replaceChildren(tableEl(name, await PG.run(data, `SELECT * FROM ${name} ORDER BY 1`))); } catch (e) { box.replaceChildren(h('pre', { class: 'err' }, e.message)); }
      };
      const tabs = h('div', { class: 'seg' }, tables.map((name) => h('button', { type: 'button', onclick: () => show(name) }, name)));
      show(tables[0]);
      return h('div', { class: 'data' }, h('p', { class: 'label' }, 'Sample data'), tabs, box);
    }

    /* ---------- walkthrough player ---------- */
    function player(c) {
      const sim = c.sim && global.SqlSims[c.sim];
      let mode = sim && sim.options ? sim.options[1] : undefined, i = 0;
      let frames = sim ? sim.frames(mode) : c.walk.map(([say, lines]) => ({ say, lines }));
      const stage = h('div'), count = h('span', { class: 'muted' });
      const prev = btn('← Back', () => { i--; paint(); });
      const next = btn('Step →', () => { i++; paint(); }, 'primary');
      const paint = () => {
        const f = frames[i];
        stage.replaceChildren(h('p', { class: 'say', 'aria-live': 'polite' }, f.say),
          f.tables ? h('div', { class: 'tables' }, f.tables.map((x) => tableEl(x.name, x, x.marks))) : h('ol', { class: 'log state' }, f.lines.map((l) => h('li', null, l))));
        prev.disabled = i === 0; next.disabled = i === frames.length - 1; count.textContent = `step ${i + 1} of ${frames.length}`;
      };
      const pick = sim && sim.options ? h('select', { 'aria-label': 'join type', onchange: (e) => { mode = e.target.value; frames = sim.frames(mode); i = 0; paint(); } },
        sim.options.map((o) => h('option', { value: o, selected: o === mode }, o + ' JOIN'))) : null;
      paint();
      return h('div', { class: 'card' }, stage, h('div', { class: 'row' }, prev, next, pick, count));
    }

    /* ---------- grading ---------- */
    let grading = false;
    async function submit() {
      if (grading) return;
      grading = true;
      const saved = st(), note = document.getElementById('grade');
      if (note) note.textContent = 'Checking your work…';
      const solved = {};
      try {
        for (const m of missions) solved[m.id] = await solves(m, saved);
      } catch (e) {
        grading = false;
        if (note) note.textContent = e.message;
        return;
      }
      const qs = questions.map((q) => ({ topic: Lib.concepts[q.concept].topic, deep: q.deep, ok: saved.answers[q.id] === q.right }));
      const ms = missions.map((m) => ({ topic: m.topic, ok: solved[m.id] }));
      const minutes = saved.start ? Math.min(day.minutes, Math.round((Date.now() - saved.start) / 60000)) : 0;
      set((d) => {
        d.result = { solved, built: ms.filter((m) => m.ok).length, missions: ms.length, right: qs.filter((q) => q.ok).length, questions: qs.length, score: Score.score(qs, ms), topics: Score.byTopic(qs, ms), minutes, at: Date.now() };
        d.ui = Object.assign(ui(), { step: 'score' });
      });
      grading = false;
      const score = st().result.score;
      render(ctx);
      window.scrollTo(0, 0);
      if (score > 0) confetti();
    }

    /* ---------- the clock, shown on every screen while a test runs ---------- */
    const left = () => { const s = st().start; return s ? Math.max(0, day.minutes * 60 - Math.floor((Date.now() - s) / 1000)) : day.minutes * 60; };
    const clock = h('b', { class: 'clock', role: 'timer' });
    const ring = h('span', { class: 'ring', 'aria-hidden': 'true' }, h('i', null, '⏱️'));
    const tick = () => { const s = left(); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; ring.style.setProperty('--p', `${(s / (day.minutes * 60)) * 100}%`); clock.classList.toggle('low', s < 600); };
    if (timed) tick();
    const startClock = () => { set((d) => { d.start = Date.now(); }); go({ step: 'test', p: 0 }); };

    /* ---------- intro ---------- */
    function startScreen() {
      const cards = timed
        ? [['❓', `${questions.length} questions`, 'From memory, one at a time'], ['⚔️', `${missions.length} missions`, `${day.minutes} minutes, no notes, no AI`], ['📊', 'Your score', 'Out of 3, weak topics first'], ['🧠', 'Lessons', 'Open after you submit']]
        : [['🧠', 'Lessons', `${concepts.length} topic${concepts.length > 1 ? 's' : ''}: read, watch, try`], ['❓', `${questions.length} questions`, 'Check what stuck'], ['⚔️', `${missions.length} missions`, 'Do it yourself'], ['📊', 'Your score', 'Out of 3']];
      const resume = done ? 'score' : v.start ? 'test' : timed ? 'quiz' : 'learn';
      return h('div', null,
        h('div', { class: 'card story' },
          h('div', { class: 'art', 'aria-hidden': 'true' }, h('span', null, concepts[0].icon), h('i', null, '✦'), h('i', null, '✦'), h('i', null, '✦')),
          h('p', { class: 'kicker' }, `Week ${Math.ceil(day.n / 7)} · Day ${day.n} of ${dayCount}` + (timed ? ' · Timed test' : '')),
          h('h3', { class: 'holo' }, day.title),
          h('p', { class: 'chips' }, day.tech.map((t) => h('span', null, t))),
          h('div', { class: 'quest' }, cards.map(([i, title, text]) => h('div', null, h('i', { 'aria-hidden': 'true' }, i), h('b', null, title), h('span', null, text)))),
          btn(done ? 'See my score →' : answered || attempted || v.start ? 'Continue →' : 'Let’s begin ▶', () => go({ step: resume }), 'go big')),
        h('div', { class: 'card' }, h('h4', null, 'Today’s plan, including work on your own machine'),
          h('ul', { class: 'checks' }, day.tasks.map((t, i) => h('li', null, h('label', null,
            h('input', { type: 'checkbox', checked: !!read().tasks[day.n + ':' + i], onchange: (e) => update((s) => { s.tasks[day.n + ':' + i] = e.target.checked; }) }), ' ' + t))))));
    }

    /* ---------- questions, one per screen ---------- */
    function quizScreen() {
      const i = Math.min(at.q, questions.length - 1), q = questions[i], c = Lib.concepts[q.concept];
      const options = q.options.slice();
      options.splice(Lib.position(q.id), 0, q.right);
      const dots = h('div', { class: 'dots' }, questions.map((x, n) => {
        const state = done ? (v.answers[x.id] === x.right ? 'ok' : 'no') : v.answers[x.id] !== undefined ? 'set' : '';
        return btn(String(n + 1), () => go({ q: n }), 'dot ' + state, { 'aria-current': n === i ? 'true' : false, 'aria-label': `Question ${n + 1}` });
      }));
      const right = v.answers[q.id] === q.right;
      /* a timed score is final, so its answers are locked; practice can be changed and checked again */
      const frozen = done && timed;
      const next = i < questions.length - 1 ? btn('Next →', () => go({ q: i + 1 }), 'primary') : btn(frozen ? 'Score →' : 'Go to the missions →', () => go({ step: frozen ? 'score' : 'test' }), 'primary');
      return h('div', { class: 'quiz' }, dots,
        h('fieldset', { class: 'card q' }, h('legend', null, h('span', { class: 'badge-ico', 'aria-hidden': 'true' }, c.icon), h('small', null, `Question ${i + 1} of ${questions.length} · ${c.name}`), q.text),
          options.map((text, n) => h('label', { class: 'choice' }, h('input', { type: 'radio', name: 'q' + i, checked: v.answers[q.id] === text, disabled: frozen, onchange: () => { set((d) => { d.answers[q.id] = text; }); dots.children[i].classList.add('set'); } }), h('kbd', { 'aria-hidden': 'true' }, 'ABC'[n]), h('span', null, text))),
          done ? h('p', { class: 'verdict ' + (right ? 'ok' : 'no') }, right ? '✓ ' + q.why : `✗ Answer: ${q.right}. ${q.why}`) : null),
        h('div', { class: 'pager' }, btn('← Back', () => go({ q: i - 1 }), '', { disabled: i === 0 }), next));
    }

    /* ---------- missions, one per screen ---------- */
    function missionBody(m, i) {
      const c = Lib.concepts[m.concept];
      const head = [h('p', { class: 'kicker' }, `Mission ${i + 1} · ${c.name}`), h('h4', null, `${c.icon} ${titleOf(m)}`)];
      const frozen = done && timed;
      if (m.kind === 'lab') {
        const lab = global.Sprint.findLab(m.lab);
        return h('div', { class: 'card' }, head, v.solved[m.id] ? h('p', { class: 'verdict ok' }, '✓ Already solved') : null,
          global.LabView(lab, { h, tableEl }, (ok) => { if (ok && !frozen) set((d, all) => { d.solved[m.id] = true; all.stars[lab.id] = 3; }); }));
      }
      if (m.kind === 'num') {
        const field = h('input', { type: 'text', inputmode: 'decimal', class: 'num', 'aria-label': `Estimate for mission ${i + 1}`, value: v.code[m.id] || '', disabled: frozen });
        field.addEventListener('input', () => set((d) => { d.code[m.id] = field.value; }));
        return h('div', { class: 'card' }, head, h('p', null, m.text), h('div', { class: 'row' }, field, h('span', { class: 'muted' }, m.unit)),
          h('p', { class: 'muted' }, 'An estimate within 25% counts.'), done ? h('p', { class: 'say' }, `Answer: about ${m.answer.toLocaleString('en-US')} ${m.unit}.`) : null);
      }
      const stuck = h('textarea', { class: 'stuck', rows: '2', 'aria-label': 'Where I got stuck', placeholder: 'Where did you get stuck? (optional, shown with your score)' });
      stuck.value = v.stuck[m.id] || '';
      stuck.addEventListener('input', () => set((d) => { d.stuck[m.id] = stuck.value; }));
      const save = frozen ? null : (text) => set((d) => { d.code[m.id] = text; });
      const solution = done ? h('details', null, h('summary', null, 'Show one solution'), h('pre', { class: 'code' }, m.solution.replace(/; /g, ';\n'))) : null;
      if (m.kind === 'js') {
        return h('div', { class: 'split' },
          h('div', { class: 'card' }, head, h('p', null, m.text), h('p', { class: 'muted' }, 'Write TypeScript or JavaScript. Keep the function name.'), h('p', { class: 'label' }, 'Example'), h('pre', { class: 'code' }, `${m.tests[0][0]}\n→ ${JSON.stringify(m.tests[0][1])}`)),
          h('div', { class: 'card' }, codeBox(`Code for mission ${i + 1}`, v.code[m.id] || m.starter, save, '', jsRunner(timed && !done ? m.tests.slice(0, 1) : m.tests)), stuck, solution));
      }
      return h('div', { class: 'split' },
        h('div', { class: 'card' }, head, h('p', null, m.text), m.columns ? h('p', { class: 'muted' }, 'Return these columns, in order: ', h('code', null, m.columns)) : null, m.must ? h('p', { class: 'muted' }, m.must) : null, dataPanel(m.tables, m.sets[0])),
        h('div', { class: 'card' }, codeBox(`Query for mission ${i + 1}`, v.code[m.id] || '', save, '-- write your SQL here', sqlRunner(m.sets[0], m.probe)), stuck, solution));
    }

    const checkButton = () => btn(timed ? 'Submit' : done ? 'Check again' : 'Check my day', () => {
      if (timed && !window.confirm(`Submit this test? ${answered}/${questions.length} questions answered, ${attempted}/${missions.length} missions attempted. The first score is the one that counts.`)) return;
      submit();
    }, 'primary');

    function testScreen() {
      if (timed && !v.start && !done) {
        return h('div', { class: 'card story' },
          h('div', { class: 'art', 'aria-hidden': 'true' }, h('span', null, '⚔️'), h('i', null, '✦'), h('i', null, '✦'), h('i', null, '✦')),
          h('h3', { class: 'holo' }, `${missions.length} missions await`),
          h('p', { class: 'intro' }, h('b', null, `${day.minutes} minutes`), '. No notes and no AI. The clock keeps running if you leave.'),
          h('div', { class: 'quest five' }, missions.map((m) => h('div', null, h('i', { 'aria-hidden': 'true' }, icon(m)), h('b', null, Lib.concepts[m.concept].name)))),
          h('div', { class: 'row' }, btn(`▶ Start the ${day.minutes} minutes`, startClock, 'go big')));
      }
      const i = Math.min(at.p, missions.length - 1), m = missions[i];
      const tabs = h('div', { class: 'missions' }, missions.map((x, n) => {
        const mark = done ? (v.result.cheated || v.result.solved[x.id] ? ' ✓' : ' ✗') : v.solved[x.id] ? ' ✓' : (v.code[x.id] || '').trim() ? ' •' : '';
        return h('button', { type: 'button', 'aria-pressed': String(n === i), 'aria-label': `Mission ${n + 1}`, onclick: () => go({ p: n }) }, h('i', { 'aria-hidden': 'true' }, icon(x)), h('span', null, `${n + 1}${mark}`));
      }));
      const last = i < missions.length - 1 ? btn('Next mission →', () => go({ p: i + 1 }), 'primary') : timed && done ? btn('Score →', () => go({ step: 'score' }), 'primary') : checkButton();
      return h('div', null, tabs, missionBody(m, i), h('div', { class: 'pager' }, btn('← Previous', () => go({ p: i - 1 }), '', { disabled: i === 0 }), last),
        timed || done ? null : h('p', { class: 'muted', id: 'grade', 'aria-live': 'polite' }));
    }

    /* ---------- score ---------- */
    const perConcept = concepts.map((c) => {
      const qs = questions.filter((q) => q.concept === c.id);
      const ms = missions.filter((m) => m.concept === c.id);
      const right = done && v.result.cheated ? qs.length : qs.filter((q) => v.answers[q.id] === q.right).length;
      const built = done ? ms.filter((m) => v.result.cheated || v.result.solved[m.id]).length : 0;
      const of = qs.length + ms.length;
      const part = of ? (right + built) / of : 1;
      return { c, right, asked: qs.length, built, missions: ms.length, weak: done && part < 1, part };
    }).sort((a, b) => (done ? a.part - b.part : 0));

    const meter = (part) => { const bar = h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i')); bar.firstChild.style.width = `${part * 100}%`; return bar; };

    function scoreScreen() {
      const r = v.result;
      const meaning = ['can’t explain it yet', 'can explain it, can’t build it yet', 'can build it without help', 'can defend the trade-offs'];
      const notes = missions.filter((m) => (v.stuck[m.id] || '').trim());
      const stat = (big, small, i) => h('div', { class: 'stat' }, h('i', { 'aria-hidden': 'true' }, i), h('b', null, big), h('span', null, small));
      const dial = h('div', { class: 'dial', role: 'img', 'aria-label': `Score ${r.score} of 3` }, h('div', null, h('b', null, String(r.score)), h('small', null, 'of 3')));
      dial.style.setProperty('--p', `${(r.score / 3) * 100}%`);
      return h('div', null,
        h('div', { class: 'card result' }, dial,
          h('div', null, h('p', { class: 'kicker' }, timed ? 'Test score' : 'Practice score'), h('h3', { class: 'holo' }, ['Starting fresh', 'Ideas are there', 'Solid builder', 'Trade-off pro'][r.score]),
            h('p', { class: 'intro' }, `You ${meaning[r.score]}.`), h('p', { class: 'stars-big', 'aria-hidden': 'true' }, [0, 1, 2].map((n) => h('span', { class: n < r.score ? '' : 'off' }, '⭐'))))),
        h('div', { class: 'stats' }, stat(`${r.built} / ${r.missions}`, 'missions solved', '⚔️'), stat(`${r.right} / ${r.questions}`, 'questions right', '❓'), timed ? stat(`${r.minutes} min`, 'time used', '⏱️') : stat(`${Object.keys(r.topics).length}`, 'scorecard topics', '🗂️')),
        h('div', { class: 'card' }, h('h4', null, 'Topics, weakest first'),
          perConcept.map((x) => h('div', { class: 'topic ' + (x.weak ? 'weak' : '') }, h('span', { class: 'badge-ico', 'aria-hidden': 'true' }, x.c.icon),
            h('b', null, x.c.name), h('small', null, [x.asked ? `questions ${x.right}/${x.asked}` : null, x.missions ? `missions ${x.built}/${x.missions}` : null].filter(Boolean).join(' · ')), meter(x.part),
            btn(x.weak ? 'Study' : 'Skim', () => go({ step: 'learn', topic: x.c.id, tab: 'read' }), x.weak ? 'primary' : ''))),
          h('details', null, h('summary', null, 'How the score works'), h('p', { class: 'muted' }, '3 = every mission solved, 90% of questions right and every trade-off question right · 2 = at least 80% of missions solved · 1 = something solved or 60% of questions · otherwise 0. '
            + (timed ? 'This test counts in your scorecard.' : 'Practice days do not change the scorecard, except for topics the plan never tests.')))),
        h('div', { class: 'card' }, h('h4', null, 'Where you got stuck'),
          notes.length ? h('ul', { class: 'bullets' }, notes.map((m) => h('li', null, `${titleOf(m)}: ${v.stuck[m.id]}`))) : h('p', { class: 'muted' }, 'Nothing written.'),
          h('div', { class: 'row' }, btn('Review missions', () => go({ step: 'test', p: 0 })), btn('Review answers', () => go({ step: 'quiz', q: 0 })))),
        h('div', { class: 'pager' }, h('span'), btn('Finish the day →', finishDay, 'primary')));
    }

    const finishDay = () => { update((s) => { s.days[day.n] = true; s.skipped[day.n] = false; }); window.location.hash = day.n < dayCount ? '#/day/' + (day.n + 1) : '#/'; };

    /* ---------- lessons: one topic, one tab ---------- */
    function practice(c) {
      const links = [];
      const world = c.game && global.Worlds.list.find((w) => w.slug === c.game);
      if (world) links.push(link('../../dsa-games/' + world.levels[0].href, '🗺️ DSA Adventure: ' + world.pattern));
      [...new Set([c.case, ...(day.cases || [])])].filter(Boolean).forEach((id) => links.push(link('../../system-lab/index.html#/case/' + id, '🏗️ System Lab: ' + id.replace(/-/g, ' '))));
      (day.labs || []).map((id) => global.Sprint.findLab(id)).filter((l) => l && c.topic === 'sql').forEach((l) => links.push(link(`#/lab/${l.id}/${day.n}`, `${l.icon} ${l.name}`)));
      const list = (c.practise || []).filter((s) => global.LeetCode[s]);
      return h('div', { class: 'card' },
        links.length ? h('div', { class: 'row' }, links) : null,
        list.length ? h('p', null, 'Solve these without looking back.') : null,
        list.length ? h('ul', { class: 'problems' }, list.map((s) => h('li', null, h('a', { href: `https://leetcode.com/problems/${s}/`, target: '_blank', rel: 'noopener noreferrer' }, global.LeetCode[s][0] + ' ↗'), h('small', { class: global.LeetCode[s][1] }, global.LeetCode[s][1])))) : null,
        links.length || list.length ? null : h('p', null, 'Do today’s hands-on tasks on your own machine, then explain the idea aloud in two minutes.'));
    }

    function tryIt(c) {
      if (c.sql) return h('div', { class: 'split' }, h('div', { class: 'card' }, h('p', null, 'Change the query and run it. This does not affect your score.'), dataPanel(['customers', 'orders', 'employees'], Lib.missions.join.sets[0])), h('div', { class: 'card' }, codeBox(`${c.name} playground`, c.sql, null, '', sqlRunner(Lib.missions.join.sets[0]))));
      if (c.lab) return h('div', { class: 'card' }, global.LabView(global.Sprint.findLab(c.lab), { h, tableEl }, () => {}));
      if (c.code) return h('div', { class: 'card' }, h('p', null, 'Change the code and run it. console.log shows below.'), codeBox(`${c.name} playground`, c.code, null, '', jsRunner([])));
      return null;
    }

    function learnScreen() {
      const x = perConcept.find((t) => t.c.id === at.topic) || perConcept[0], c = x.c;
      const TABS = [['read', '📖 Understand'], ['watch', '🎬 Watch it'], c.sql || c.lab || c.code ? ['try', '🧪 Try it'] : null, ['practise', '🚀 On your own']].filter(Boolean);
      const k = Math.max(0, TABS.findIndex((t) => t[0] === at.tab));
      const panel = {
        read: () => h('div', { class: 'card' }, c.sim ? h('p', { class: 'muted' }, 'Postgres reads a query in this order: FROM and JOIN → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → OFFSET and LIMIT.') : null, prose(c.body)),
        watch: () => player(c),
        try: () => tryIt(c),
        practise: () => practice(c),
      }[TABS[k][0]]();
      const nextTopic = perConcept[perConcept.indexOf(x) + 1];
      const next = k < TABS.length - 1 ? btn('Next: ' + TABS[k + 1][1].slice(TABS[k + 1][1].indexOf(' ') + 1) + ' →', () => go({ topic: c.id, tab: TABS[k + 1][0] }), 'primary')
        : nextTopic ? btn(`Next topic: ${nextTopic.c.name} →`, () => go({ topic: nextTopic.c.id, tab: 'read' }), 'primary')
          : done ? btn('Finish the day →', finishDay, 'primary') : btn('On to the questions →', () => go({ step: 'quiz', q: 0 }), 'primary');
      return h('div', null,
        h('div', { class: 'chipsbar' }, perConcept.map((t) => btn(`${t.c.icon} ${t.c.name}`, () => go({ topic: t.c.id, tab: 'read' }), 'chip ' + (t.weak ? 'weak' : ''), { 'aria-pressed': String(t === x) }))),
        h('div', { class: 'seg wide' }, TABS.map(([id, label], n) => h('button', { type: 'button', 'aria-pressed': String(n === k), onclick: () => go({ topic: c.id, tab: id }) }, label))),
        panel,
        h('div', { class: 'pager' }, btn('← Back', () => go({ topic: c.id, tab: TABS[k - 1][0] }), '', { disabled: k === 0 }), next));
    }

    /* ---------- frame ---------- */
    const S = {
      quiz: ['quiz', '❓', 'Questions', done ? `${v.result.right}/${questions.length}` : `${answered}/${questions.length}`],
      test: ['test', '⚔️', 'Missions', done ? `${v.result.built}/${missions.length}` : `${attempted}/${missions.length}`],
      score: ['score', '📊', 'Score', done ? `${v.result.score}/3` : '🔒'],
      learn: ['learn', '🧠', 'Learn', locked ? '🔒' : `${concepts.length} topic${concepts.length > 1 ? 's' : ''}`],
    };
    const STEPS = timed ? [S.quiz, S.test, S.score, S.learn] : [S.learn, S.quiz, S.test, S.score];
    const finished = { quiz: answered === questions.length, test: done, score: done, learn: !!read().days[day.n] };
    const stepper = h('nav', { class: 'rail', 'aria-label': `Day ${day.n} steps` }, STEPS.map(([id, i, label, note]) =>
      h('button', { type: 'button', class: finished[id] ? 'done' : '', 'aria-current': step === id ? 'step' : false, disabled: (id === 'score' && !done) || (id === 'learn' && locked), onclick: () => go({ step: id }) },
        h('i', { 'aria-hidden': 'true' }, i), h('b', null, label), h('small', null, note))));
    const running = timed && v.start && !done;
    const bar = running ? h('div', { class: 'timerbar' }, ring, clock, h('span', { id: 'grade', class: 'muted', 'aria-live': 'polite' }, `${attempted} of ${missions.length} attempted`), checkButton()) : null;
    const screen = { start: startScreen, quiz: quizScreen, test: testScreen, score: scoreScreen, learn: learnScreen }[step]();

    view.replaceChildren(h('div', { class: 'lx' }, [
      h('div', { class: 'dayhead' }, h('h2', null, `Day ${day.n} · `, h('span', { class: 'holo' }, day.title)),
        h('div', { class: 'dayhead-actions' },
          day.n > 1 ? link('#/day/' + (day.n - 1), '←') : null,
          read().days[day.n] ? h('span', { class: 'pill' }, '✓ done') : skipButton(day),
          day.n < dayCount ? link('#/day/' + (day.n + 1), `Day ${day.n + 1} →`) : null)),
      stepper, bar, screen].filter(Boolean)));

    if (running) {
      if (!left()) submit();
      const timer = setInterval(() => { if (!clock.isConnected) clearInterval(timer); else { tick(); if (!left()) { clearInterval(timer); submit(); } } }, 1000);
    }
  }

  global.Lesson = { render, questionsOf, missionsOf, solves };
})(window);
