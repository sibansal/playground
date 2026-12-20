/* AI Lab — interview practice: pick a pattern, get an AI-written question, solve it in Python or JavaScript. */
(function (global) {
  'use strict';
  const AI = global.PlaygroundAI, Gen = global.AILabGen, Runner = global.AILabRunner, Lint = global.Lint;
  const esc = AI.esc;
  const KEY = 'dsa_aiLab.v1';
  const HISTORY = 20;
  const PATTERNS = global.Worlds.list.map((w) => w.pattern);
  const RANDOM = 'random';
  const MINUTES = { Easy: 20, Medium: 30, Hard: 45 };
  const LANGS = { py: 'Python', js: 'JavaScript' };
  const $ = (id) => document.getElementById(id);

  /* ---------- saved state ---------- */
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* fresh start */ }
    s = s && typeof s === 'object' ? s : {};
    const p = s.prefs || {};
    return {
      prefs: {
        pattern: PATTERNS.includes(p.pattern) ? p.pattern : RANDOM,
        difficulty: MINUTES[p.difficulty] ? p.difficulty : 'Medium',
        lang: LANGS[p.lang] ? p.lang : 'py',
      },
      history: (Array.isArray(s.history) ? s.history : []).filter((h) => h && h.q && Array.isArray(h.q.tests) && h.q.solution && h.drafts),
    };
  }
  const state = load();
  function save() {
    state.history = state.history.slice(0, HISTORY);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or unavailable */ }
  }

  /* ---------- setup screen ---------- */
  function chips(el, items, current, pick) {
    el.innerHTML = items.map(([value, label]) => `<button type="button" class="opt${value === current ? ' on' : ''}" aria-pressed="${value === current}" data-v="${esc(value)}">${esc(label)}</button>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('[data-v]');
      if (!b) return;
      pick(b.dataset.v);
      save();
      el.querySelectorAll('.opt').forEach((o) => { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); });
    };
  }

  function drawSetup() {
    const p = state.prefs;
    chips($('patterns'), [[RANDOM, '🎲 Random (hidden)']].concat(PATTERNS.map((n) => [n, n])), p.pattern, (v) => { p.pattern = v; });
    chips($('levels'), Object.keys(MINUTES).map((d) => [d, `${d} · ${MINUTES[d]} min`]), p.difficulty, (v) => { p.difficulty = v; });
    chips($('langs'), [['py', '🐍 Python'], ['js', '🟨 JavaScript']], p.lang, (v) => { p.lang = v; });
    drawHistory();
  }

  function drawHistory() {
    $('historyBox').hidden = !state.history.length;
    $('history').innerHTML = state.history.map((h) => `<li>
      <button type="button" class="h-open" data-open="${esc(h.id)}">
        <span aria-hidden="true">${h.solved ? '✅' : '⬜'}</span>
        <span class="h-title">${esc(h.q.title)}</span>
        <span class="chip">${esc(h.difficulty)}</span>
        <span class="chip h-pat">${h.random && !h.revealed ? 'pattern hidden' : esc(h.pattern)}</span>
      </button>
      <button type="button" class="h-del" data-del="${esc(h.id)}" aria-label="Delete ${esc(h.q.title)}">✕</button></li>`).join('');
  }

  let job = 0; // bumping it abandons the generation in flight
  async function generate() {
    const mine = ++job;
    const p = state.prefs;
    const random = p.pattern === RANDOM;
    const pattern = random ? PATTERNS[Math.floor(Math.random() * PATTERNS.length)] : p.pattern;
    const difficulty = p.difficulty;
    const status = (t) => { if (mine === job) $('genStatus').textContent = t; };
    $('genError').hidden = true;
    $('busy').hidden = false;
    $('generate').disabled = true;
    status('Asking AI…');
    try {
      const q = await Gen.generate({ pattern, difficulty, lang: p.lang, avoid: state.history.slice(0, 8).map((h) => h.q.title), onStatus: status });
      if (mine !== job) return;
      const item = { id: String(Date.now()), pattern, random, revealed: false, difficulty, q, lang: p.lang, drafts: { py: starter(q, 'py'), js: starter(q, 'js') }, elapsed: 0, solved: false, hints: 0 };
      state.history.unshift(item);
      save();
      open(item);
    } catch (err) {
      if (mine !== job) return;
      const rows = (err.tried || []).map((t) => `<li><b>${esc(t.provider)}</b> ${esc(t.why || '')}</li>`).join('');
      $('genError').innerHTML = `<p>⚠️ ${esc(err.message)}</p>${rows ? `<ul class="ai-ul">${rows}</ul>` : ''}<p><a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">See AI API health ↗</a></p>`;
      $('genError').hidden = false;
    } finally {
      if (mine === job) stopBusy();
    }
  }
  function stopBusy() {
    $('busy').hidden = true;
    $('generate').disabled = false;
  }

  function starter(q, lang) {
    const names = q.params.map((p) => p.name).join(', ');
    const doc = q.params.map((p) => `${p.name}: ${p.type}`).join(', ') + (q.returns ? ` -> ${q.returns}` : '');
    const safe = doc.replace(/[\r\n]+/g, ' ').replace(/\*\//g, '');
    return lang === 'py' ? `# ${safe}\ndef ${q.fname}(${names}):\n    pass\n` : `// ${safe}\nfunction ${q.fname}(${names}) {\n  \n}\n`;
  }

  /* ---------- editor ---------- */
  const ed = (() => {
    const ta = $('code'), gutter = $('gutter'), pop = $('acPop'), bar = $('lintBar');
    let marks = {}, ac = null, timer = 0, seq = 0, problems = [];
    const lang = () => (cur ? cur.lang : 'py'); // a pending lint can fire after the question is closed
    const sync = () => {
      gutter.innerHTML = Array.from({ length: ta.value.split('\n').length }, (_, i) => {
        const m = marks[i + 1];
        return m ? `<span class="ln ${m.sev}" title="${esc(m.msg)}">${i + 1}</span>` : String(i + 1);
      }).join('<br>');
      gutter.scrollTop = ta.scrollTop;
    };
    const drawBar = () => {
      const p = problems[0];
      bar.className = 'lint-bar ' + (problems.some((x) => x.sev === 'error') ? 'error' : p ? 'warn' : 'ok');
      bar.textContent = p ? `Line ${p.line}: ${p.msg}${problems.length > 1 ? `  (+${problems.length - 1} more)` : ''}` : '✅ No problems found';
    };
    const lint = () => {
      clearTimeout(timer);
      const mine = ++seq;
      timer = setTimeout(async () => {
        const list = await Lint.check(lang(), ta.value);
        if (mine !== seq) return;
        problems = list;
        marks = {};
        list.forEach((p) => { if (!marks[p.line] || p.sev === 'error') marks[p.line] = p; });
        sync();
        drawBar();
      }, 300);
    };
    const edited = () => { if (cur) { cur.drafts[cur.lang] = ta.value; save(); } lint(); };
    const closeAc = () => { ac = null; pop.hidden = true; };
    const drawAc = () => {
      pop.innerHTML = ac.words.map((w, i) => `<li role="option" data-i="${i}" aria-selected="${i === ac.i}" class="${i === ac.i ? 'on' : ''}">${esc(w)}</li>`).join('');
      const cs = getComputedStyle(ta);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${cs.fontSize} ${cs.fontFamily}`;
      const before = ta.value.slice(0, ta.selectionStart).split('\n');
      const left = ta.offsetLeft + parseFloat(cs.paddingLeft) + before[before.length - 1].length * ctx.measureText('M').width - ta.scrollLeft;
      const top = ta.offsetTop + parseFloat(cs.paddingTop) + before.length * parseFloat(cs.lineHeight) - ta.scrollTop;
      pop.style.left = Math.max(4, Math.min(left, ta.offsetLeft + ta.clientWidth - 180)) + 'px';
      pop.style.top = top + 'px';
      pop.hidden = false;
    };
    const accept = () => {
      ta.setRangeText(ac.words[ac.i], ac.from, ta.selectionStart, 'end');
      closeAc(); sync(); edited(); ta.focus();
    };
    pop.addEventListener('mousedown', (e) => {
      const li = e.target.closest('[data-i]');
      if (li && ac) { e.preventDefault(); ac.i = +li.dataset.i; accept(); }
    });
    ta.addEventListener('input', () => {
      sync(); edited();
      const r = ta.selectionStart === ta.selectionEnd ? Lint.complete(lang(), ta.value, ta.selectionStart) : null;
      if (!r || !r.words.length) return closeAc();
      ac = { from: r.from, words: r.words, i: 0 };
      drawAc();
    });
    ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; closeAc(); });
    ta.addEventListener('blur', closeAc);
    ta.addEventListener('click', closeAc);
    ta.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); closeAc(); (e.shiftKey ? submit : runSamples)(); return; }
      if (ac) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ac.i = (ac.i + (e.key === 'ArrowDown' ? 1 : ac.words.length - 1)) % ac.words.length; drawAc(); return; }
        if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); accept(); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeAc(); return; }
        if (/^(Arrow|Home|End)/.test(e.key)) closeAc();
      }
      const { selectionStart: s, selectionEnd: en, value: v } = ta;
      const step = lang() === 'py' ? '    ' : '  ';
      const line = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
      let text = null, from = s;
      if (e.key === 'Tab' && !e.shiftKey) text = step;
      else if (e.key === 'Enter') text = '\n' + line.match(/^\s*/)[0] + (/[:{[(]\s*$/.test(line) ? step : '');
      else if (e.key === 'Backspace' && s === en && line.length >= step.length && /^ +$/.test(line) && line.length % step.length === 0) { text = ''; from = s - step.length; }
      if (text === null) return;
      e.preventDefault();
      ta.setRangeText(text, from, en, 'end');
      sync(); edited();
    });
    bar.addEventListener('click', () => {
      if (!problems[0]) return;
      const at = ta.value.split('\n').slice(0, problems[0].line - 1).join('\n').length + (problems[0].line > 1 ? 1 : 0);
      ta.focus();
      ta.setSelectionRange(at, at);
    });
    return {
      set(v) { ta.value = v; marks = {}; problems = []; closeAc(); sync(); drawBar(); lint(); },
      get: () => ta.value,
      problems: () => problems,
    };
  })();

  /* ---------- solve screen ---------- */
  let cur = null;       // the history item being solved
  let lastReport = '';  // last run, as text for the AI review
  const show = (v) => (v === undefined ? 'nothing' : JSON.stringify(v));
  const callText = (q, args) => `${q.fname}(${q.params.map((p, i) => `${p.name} = ${show(args[i])}`).join(', ')})`;

  function open(item) {
    cur = item;
    if (!LANGS[cur.lang]) cur.lang = 'py';
    lastReport = '';
    const q = cur.q;
    $('setup').hidden = true;
    $('solve').hidden = false;
    $('newBtn').hidden = false;
    $('qTitle').textContent = q.title;
    $('statement').innerHTML = AI.render(q.statement);
    $('examples').innerHTML = q.tests.slice(0, q.examples).map((t, i) => `<div class="example"><b>Example ${i + 1}</b><pre>${esc(callText(q, t.args))}\n→ ${esc(show(t.expected))}</pre></div>`).join('');
    $('constraints').innerHTML = q.constraints.map((c) => `<li>${esc(c)}</li>`).join('');
    $('constraintsBox').hidden = !q.constraints.length;
    $('qMeta').innerHTML = `${q.tests.length} of ${q.written} AI tests passed verification · written by ${esc(q.provider)} · ${esc(q.model)}. AI can be wrong.`;
    $('customIn').value = JSON.stringify(q.tests[0].args);
    $('output').innerHTML = '';
    $('review').innerHTML = '';
    drawBadges();
    drawHints();
    $('solutionBox').innerHTML = '';
    drawLang();
    tick(0);
    global.scrollTo(0, 0);
  }

  function drawBadges() {
    const hidden = cur.random && !cur.revealed && !cur.solved;
    $('badges').innerHTML = `<span class="chip">${esc(cur.difficulty)}</span>`
      + (hidden ? '<button type="button" class="chip reveal" id="revealPattern">👁 Reveal pattern</button>' : `<span class="chip">${esc(cur.pattern)}</span>`)
      + (cur.solved ? '<span class="chip ok">✅ Solved</span>' : '');
  }

  function drawHints() {
    const hints = cur.q.hints;
    $('hintList').innerHTML = hints.slice(0, cur.hints).map((h) => `<li>${esc(h)}</li>`).join('');
    $('hintBtn').hidden = cur.hints >= hints.length;
    $('hintBtn').textContent = `💡 Hint ${cur.hints + 1} of ${hints.length}`;
  }

  function drawLang() {
    $('langTabs').innerHTML = Object.keys(LANGS).map((k) => `<button type="button" role="tab" class="opt${k === cur.lang ? ' on' : ''}" aria-selected="${k === cur.lang}" data-lang="${k}">${LANGS[k]}</button>`).join('');
    ed.set(cur.drafts[cur.lang]);
    if ($('solutionBox').firstChild) drawSolution();
  }

  function drawSolution() {
    const q = cur.q;
    const cx = [q.complexity.time && `time ${q.complexity.time}`, q.complexity.space && `space ${q.complexity.space}`].filter(Boolean).join(' · ');
    $('solutionBox').innerHTML = `${AI.render(q.approach)}${cx ? `<p class="meta">Optimal: ${esc(cx)}</p>` : ''}<pre class="ai-pre"><code>${esc(q.solution[cur.lang])}</code></pre>`;
  }

  /* ---------- running ---------- */
  let running = false;
  function setRunning(on) {
    running = on;
    ['runBtn', 'submitBtn', 'customBtn'].forEach((id) => { $(id).disabled = on; });
  }

  async function runTests(inputs, lang, code) {
    const item = cur;
    const out = $('output');
    const res = await Runner.run({ lang, code, fname: item.q.fname, inputs, onStatus: (t) => { if (cur === item) out.innerHTML = `<p class="meta">${esc(t)}</p>`; } });
    if (cur !== item) return null; // the user moved to another question
    if (res.loadError) { out.innerHTML = `<p class="bad-text">${esc(res.loadError)}</p>`; return null; }
    if (res.compileError) { out.innerHTML = `<p class="bad-text">💥 ${esc(res.compileError)}</p>`; lastReport = res.compileError; return null; }
    return res.results;
  }

  function caseHtml(label, args, r, expected, pass) {
    return `<div class="case ${pass === undefined ? '' : pass ? 'pass' : 'fail'}">
      <b>${pass === undefined ? '▫️' : pass ? '✅' : '❌'} ${esc(label)}</b>
      <pre>${esc(callText(cur.q, args))}${expected === undefined ? '' : `\nexpected  ${esc(show(expected))}`}\n${r.error ? esc(r.error) : `got       ${esc(show(r.value))}`}</pre>
      ${r.out ? `<span class="meta">printed</span><pre class="stdout">${esc(r.out)}</pre>` : ''}</div>`;
  }

  async function withRun(fn) {
    if (running || !cur) return;
    setRunning(true);
    $('output').innerHTML = '<p class="meta">Running…</p>';
    try { await fn(cur.q, cur.lang, ed.get()); } finally { setRunning(false); }
  }

  const runSamples = () => withRun(async (q, lang, code) => {
    const tests = q.tests.slice(0, q.examples);
    const results = await runTests(tests.map((t) => t.args), lang, code);
    if (!results) return;
    const passed = tests.map((t, i) => !results[i].error && Gen.same(q.compare, results[i].value, t.expected));
    const n = passed.filter(Boolean).length;
    lastReport = `Ran the examples: ${n}/${tests.length} passed.`;
    $('output').innerHTML = `<p><b>${n} of ${tests.length} examples passed.</b>${n === tests.length ? ' Now submit to run the hidden tests.' : ''}</p>`
      + tests.map((t, i) => caseHtml(`Example ${i + 1}`, t.args, results[i], t.expected, passed[i])).join('');
  });

  const submit = () => withRun(async (q, lang, code) => {
    const item = cur;
    const results = await runTests(q.tests.map((t) => t.args), lang, code);
    if (!results) return;
    const passed = q.tests.map((t, i) => !results[i].error && Gen.same(q.compare, results[i].value, t.expected));
    const n = passed.filter(Boolean).length;
    const bad = passed.indexOf(false);
    if (bad < 0) { item.solved = true; item.revealed = true; save(); drawBadges(); }
    const ms = Math.max(...results.map((r) => r.ms || 0));
    lastReport = `Submitted: ${n}/${q.tests.length} tests passed.` + (bad < 0 ? '' : ` First failure: ${callText(q, q.tests[bad].args)} expected ${show(q.tests[bad].expected)}, ${results[bad].error || 'got ' + show(results[bad].value)}.`);
    $('output').innerHTML = (bad < 0
      ? `<p class="good-text"><b>✅ Accepted: all ${n} tests passed</b> in ${clock(item.elapsed)} · slowest test ${ms.toFixed(0)} ms</p>`
      : `<p class="bad-text"><b>❌ ${n} of ${q.tests.length} tests passed.</b> First failing test:</p>` + caseHtml(`Test ${bad + 1}`, q.tests[bad].args, results[bad], q.tests[bad].expected, false))
      + `<p class="dots" aria-hidden="true">${passed.map((p) => `<i class="${p ? 'ok' : 'no'}"></i>`).join('')}</p>`;
  });

  const runCustom = () => withRun(async (q, lang, code) => {
    const out = $('output');
    let args;
    try { args = JSON.parse($('customIn').value); } catch (e) { args = null; }
    if (!Array.isArray(args) || args.length !== q.params.length) {
      out.innerHTML = `<p class="bad-text">Custom input must be a JSON array with ${q.params.length} value(s): [${esc(q.params.map((p) => p.name).join(', '))}]</p>`;
      return;
    }
    // the AI's solution gives the answer to compare against
    const ref = await runTests([args], lang, q.solution[lang]);
    if (!ref) return;
    const mine = await runTests([args], lang, code);
    if (!mine) return;
    const expected = ref[0].error ? undefined : ref[0].value;
    out.innerHTML = caseHtml('Custom input', args, mine[0], expected, expected === undefined ? undefined : !mine[0].error && Gen.same(q.compare, mine[0].value, expected));
  });

  async function review() {
    const item = cur, box = $('review'), btn = $('reviewBtn');
    btn.disabled = true;
    box.innerHTML = '<p class="meta">Asking AI…</p>';
    const system = 'You are a senior engineer interviewing a candidate. Review their solution in under 180 words with these bullet points: correctness, time and space complexity, '
      + 'edge cases, code quality, and one follow-up question an interviewer would ask. Be direct and honest. Do not write a full solution.';
    const prompt = `Problem: ${item.q.title}\n${item.q.statement}\nConstraints: ${item.q.constraints.join('; ')}\n\n`
      + `Candidate's ${LANGS[item.lang]} code:\n${ed.get().slice(0, 6000)}\n\n${lastReport || 'The code has not been run yet.'}\nTime spent: ${clock(item.elapsed)} of ${MINUTES[item.difficulty] || 30} minutes.`;
    try {
      const r = await AI.ask({ system, prompt, maxTokens: 900, onTry: (who) => { if (cur === item) box.innerHTML = `<p class="meta">Asking ${esc(who)}…</p>`; } });
      if (cur !== item) return;
      box.innerHTML = `${AI.render(r.text)}<p class="meta">Reviewed by ${esc(r.provider)} · ${esc(r.model)}. AI can be wrong.</p>`;
    } catch (err) {
      if (cur === item) box.innerHTML = `<p class="bad-text">${esc(err.message)} <a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">API health ↗</a></p>`;
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- interview clock: counts while the question is on screen ---------- */
  const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  function tick(add) {
    if (!cur || $('solve').hidden) return;
    if (add && !cur.solved && !document.hidden) { cur.elapsed = (+cur.elapsed || 0) + add; if (cur.elapsed % 10 === 0) save(); }
    const limit = (MINUTES[cur.difficulty] || 30) * 60;
    const t = +cur.elapsed || 0;
    $('timer').textContent = `⏱ ${clock(t)} / ${clock(limit)}`;
    $('timer').classList.toggle('over', t > limit);
  }
  setInterval(() => tick(1), 1000);
  addEventListener('pagehide', save);

  function toSetup() {
    save();
    cur = null;
    $('solve').hidden = true;
    $('setup').hidden = false;
    $('newBtn').hidden = true;
    drawSetup();
  }

  $('generate').addEventListener('click', generate);
  $('cancel').addEventListener('click', () => { job++; stopBusy(); });
  $('newBtn').addEventListener('click', toSetup);
  $('runBtn').addEventListener('click', runSamples);
  $('submitBtn').addEventListener('click', submit);
  $('customBtn').addEventListener('click', runCustom);
  $('reviewBtn').addEventListener('click', review);
  $('hintBtn').addEventListener('click', () => { cur.hints++; save(); drawHints(); });
  $('solutionBtn').addEventListener('click', () => {
    if ($('solutionBox').firstChild) { $('solutionBox').innerHTML = ''; return; }
    cur.revealed = true;
    save();
    drawBadges();
    drawSolution();
  });
  $('resetBtn').addEventListener('click', () => {
    if (!confirm('Replace your code with the empty starter?')) return;
    cur.drafts[cur.lang] = starter(cur.q, cur.lang);
    save();
    ed.set(cur.drafts[cur.lang]);
  });
  $('langTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b || b.dataset.lang === cur.lang) return;
    cur.drafts[cur.lang] = ed.get();
    cur.lang = state.prefs.lang = b.dataset.lang;
    save();
    drawLang();
  });
  $('badges').addEventListener('click', (e) => {
    if (!e.target.closest('#revealPattern')) return;
    cur.revealed = true;
    save();
    drawBadges();
  });
  $('history').addEventListener('click', (e) => {
    const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
    if (o) {
      const item = state.history.find((h) => h.id === o.dataset.open);
      if (item) { job++; stopBusy(); open(item); }
    } else if (d && confirm('Delete this question and your code for it?')) {
      state.history = state.history.filter((h) => h.id !== d.dataset.del);
      save();
      drawHistory();
    }
  });

  drawSetup();
})(window);
