/* DSA Adventure — Lesson engine.
   Every level runs the same learning loop:
   📖 Story → 🕹️ Play → 🃏 Rule card → 🤖 Teach the robot → 👾 Boss → ⌨️ Code lab → 🏁 Remember */
(function (global) {
  'use strict';

  const { h, $, $$, esc, shuffle, sleep, say, sfx } = Kit;

  const STAGES = {
    story: { icon: '📖', name: 'Story' },
    play: { icon: '🕹️', name: 'Play' },
    rule: { icon: '🃏', name: 'Rule card' },
    robot: { icon: '🤖', name: 'Teach the robot' },
    boss: { icon: '👾', name: 'Boss round' },
    code: { icon: '⌨️', name: 'Code lab' },
    recap: { icon: '🏁', name: 'Remember' },
  };
  const ORDER = ['story', 'play', 'rule', 'robot', 'boss', 'code', 'recap'];
  const PY_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

  let cfg;
  let current;

  /* ================================================================
     Stage path (top of page)
     ================================================================ */
  function unlocked(stage) {
    const done = Kit.store.level(cfg.id).done;
    const i = ORDER.indexOf(stage);
    return stage === 'story' || done[stage] || ORDER.slice(1, i).every((s) => done[s] || s === 'code');
  }
  function renderPath() {
    const box = $('#path');
    if (!box) return;
    const done = Kit.store.level(cfg.id).done;
    box.innerHTML = '';
    ORDER.forEach((s, i) => {
      const st = STAGES[s];
      const isOpen = unlocked(s);
      const b = h('button', {
        type: 'button',
        class: 'step' + (s === current ? ' now' : '') + (done[s] ? ' done' : '') + (isOpen ? '' : ' locked'),
        title: isOpen ? `Go to ${st.name}` : 'Finish the earlier stages first',
        'aria-current': s === current ? 'step' : null,
        disabled: !isOpen || s === current,
      }, h('span', { class: 'step-icon' }, h('span', null, done[s] && s !== current ? '✅' : st.icon)), h('span', { class: 'step-name' }, st.name));
      b.addEventListener('click', () => { location.hash = s; location.reload(); });
      box.append(b);
      if (i < ORDER.length - 1) box.append(h('span', { class: 'step-line' + (done[s] ? ' done' : '') }));
    });
  }

  function useStage(mode) {
    $('#intro').hidden = mode !== 'story';
    $('#play').hidden = mode === 'story';
    const stage = $('#stage');
    stage.className = 'card stage stage-' + mode + (mode === 'robot' || mode === 'code' ? ' nofit' : '');
    delete stage.dataset.tab;
    stage.innerHTML = '';
    $('#round').hidden = !(mode === 'play' || mode === 'boss');
    $('#choices').innerHTML = '';
    Kit.setQuestion('');
    Kit.showHint('');
  }

  /* ================================================================
     Slot board: drag (or tap) blocks into gaps. Used by Rule + Robot.
     ================================================================ */
  const KIND_HELP = {
    cond: 'This gap needs a 🟦 <b>question</b> block, one with a yes or no answer.',
    do: 'This gap needs a 🟧 <b>action</b> block, one that does something.',
    val: 'This gap needs a 🟩 <b>number</b> block, one that works out a value.',
  };
  function slotBoard(root, palette, paletteBox) {
    const values = {};
    const byId = Object.fromEntries(palette.map((b) => [b.id, b]));
    let selected = null;
    const slots = $$('.slot', root);

    const clearTargets = () => {
      slots.forEach((s) => s.classList.remove('target'));
      $$('.chip', paletteBox).forEach((c) => c.classList.remove('selected'));
    };
    function fits(slot, b) { return !slot.dataset.kind || !b.kind || slot.dataset.kind === b.kind; }
    function fill(slot, id) {
      const b = byId[id];
      if (!fits(slot, b)) {
        Kit.showHint(KIND_HELP[slot.dataset.kind] || 'That block does not fit here.');
        sfx.bad();
        slot.classList.remove('shake'); void slot.offsetWidth; slot.classList.add('shake');
        return;
      }
      values[slot.dataset.slot] = id;
      slot.innerHTML = b.html;
      slot.classList.add('filled');
      slot.classList.remove('wrong', 'warn');
      Kit.showHint('');
      sfx.place();
      Kit.burstAt(slot, 8);
      selected = null;
      clearTargets();
    }
    function clear(slot) {
      delete values[slot.dataset.slot];
      slot.innerHTML = slot.dataset.ph || ' ? ';
      slot.classList.remove('filled', 'wrong');
      sfx.pop();
    }
    slots.forEach((slot) => {
      slot.dataset.ph = slot.innerHTML;
      slot.addEventListener('click', () => {
        if (selected) fill(slot, selected);
        else if (values[slot.dataset.slot]) clear(slot);
      });
    });
    palette.forEach((b) => {
      const chip = h('button', { type: 'button', class: `chip k-${b.kind || 'word'}`, html: b.html, 'aria-label': `Block ${Kit.plain(b.html)}` });
      Kit.draggable(chip, {
        onDrop: (slot) => fill(slot, b.id),
        onTap: () => {
          const open = slots.filter((s) => !values[s.dataset.slot] && fits(s, b));
          if (open.length === 1) { fill(open[0], b.id); return; }
          clearTargets();
          if (selected === b.id) { selected = null; return; }
          selected = b.id;
          chip.classList.add('selected');
          slots.filter((s) => fits(s, b)).forEach((s) => s.classList.add('target'));
          Kit.showHint('Now tap the gap where it goes.');
        },
      });
      paletteBox.append(chip);
    });
    return {
      values,
      slots,
      empty: () => slots.filter((s) => !values[s.dataset.slot]),
      mark(ids) { slots.forEach((s) => s.classList.toggle('wrong', ids.includes(s.dataset.slot))); },
    };
  }

  /* ================================================================
     🃏 Rule card
     ================================================================ */
  function ruleCardHtml(rule) {
    return `<div class="rule-card"><div class="rc-top"><span>${rule.emoji}</span><b>${rule.title}</b></div><p>${rule.text}</p></div>`;
  }
  async function runRule() {
    useStage('rule');
    const r = cfg.rule;
    const stage = $('#stage');
    let n = 0;
    const answers = [];
    const html = esc(r.sentence).replace(/\[([^\]]+)\]/g, (_, word) => {
      answers.push(word);
      return `<button type="button" class="slot word" data-slot="b${n++}"> ? </button>`;
    });
    const sentence = h('div', { class: 'rule-sentence', html });
    const words = shuffle([...new Set(answers), ...(r.distractors || [])]).map((w) => ({ id: w, html: esc(w) }));
    const pal = h('div', { class: 'palette' });
    stage.append(h('div', { class: 'stage-title' }, '🃏 Finish the rule card'), sentence, h('div', { class: 'palette-label' }, 'Drag or tap a word:'), pal);
    const board = slotBoard(sentence, words, pal);
    say('You just played the game. Now let\'s turn what you did into a <b>rule</b> you\'ll remember forever. Fill in the missing words!');

    await new Promise((resolve) => {
      Kit.buttons([{ label: 'Check ✔️', cls: 'go', onClick: check }]);
      function check() {
        const empty = board.empty();
        if (empty.length) { empty.forEach((s) => s.classList.add('warn')); Kit.showHint('Fill every gap first.'); sfx.bad(); return; }
        const wrong = board.slots.filter((s, i) => board.values[s.dataset.slot] !== answers[i]).map((s) => s.dataset.slot);
        if (wrong.length) {
          board.mark(wrong);
          Kit.oops(`The <b>red</b> word${wrong.length > 1 ? 's don\'t' : ' doesn\'t'} fit. Think about what you did in the game.`);
          return;
        }
        resolve();
      }
    });
    Kit.xp(20, sentence);
    Kit.cheer(sentence);
    stage.innerHTML = '';
    const card = h('div', { class: 'flip-in', html: ruleCardHtml(r.card) });
    stage.append(h('div', { class: 'stage-title' }, '✨ New card unlocked'), card);
    say('This card goes into your deck. Say it out loud once: it helps your brain keep it! 🧠');
    await Kit.next('Keep it! ➡️');
  }

  /* ================================================================
     🤖 Teach the robot: fill code gaps, robot runs the tests
     ================================================================ */
  function robotProgram(robot, values) {
    const S = {};
    for (const [slot, id] of Object.entries(values)) S[slot] = robot.blocks.find((b) => b.id === id).fn;
    return S;
  }
  function execute(robot, S, input, cap = 800) {
    const trace = [];
    const gen = robot.program(S, JSON.parse(JSON.stringify(input)));
    try {
      for (;;) {
        const step = gen.next();
        if (step.done) return { trace, result: step.value };
        trace.push({ line: step.value.line, snap: JSON.parse(JSON.stringify(step.value.st)), note: step.value.note });
        if (trace.length > cap) return { trace, error: 'loop' };
      }
    } catch (e) {
      return { trace, error: e.message || String(e) };
    }
  }
  const same = (a, b, norm) => JSON.stringify(norm ? norm(a) : a) === JSON.stringify(norm ? norm(b) : b);

  async function runRobot() {
    useStage('robot');
    const R = cfg.robot;
    const stage = $('#stage');
    let speed = 1;
    let skip = false;
    let attempts = 0;
    let hinted = false;

    const code = h('div', { class: 'code-lines' });
    R.lines.forEach((line, i) => {
      const html = esc(line).replace(/\{(\w+)\}/g, (_, id) =>
        `<button type="button" class="slot code-slot" data-slot="${id}" data-kind="${R.slots[id]}"> ? </button>`);
      code.append(h('div', { class: 'ln', 'data-line': i }, h('span', { class: 'ln-no' }, i + 1), h('span', { class: 'ln-code', html })));
    });
    const viz = h('div', { class: 'robot-viz' });
    const vars = h('div', { class: 'robot-vars' });
    const tests = h('ol', { class: 'robot-tests' });
    const pal = h('div', { class: 'palette code' });
    // phones show one panel at a time: 🐍 code · 📺 screen · 🧪 tests
    const tabBar = h('div', { class: 'robot-tabs', role: 'tablist' });
    const TABS = [['code', '🐍 Code'], ['screen', '📺 Screen'], ['tests', '🧪 Tests']];
    const tabBtns = {};
    TABS.forEach(([k, label]) => {
      tabBtns[k] = h('button', { type: 'button', role: 'tab', class: 'tab' }, label);
      tabBtns[k].addEventListener('click', () => setTab(k));
      tabBar.append(tabBtns[k]);
    });
    function setTab(k) {
      stage.dataset.tab = k;
      TABS.forEach(([t]) => { tabBtns[t].classList.toggle('on', t === k); tabBtns[t].setAttribute('aria-selected', String(t === k)); });
    }
    setTab('code');
    stage.append(
      h('div', { class: 'stage-title' }, '🤖 Teach Robot the trick'),
      tabBar,
      h('div', { class: 'robot-grid' },
        h('div', { class: 'code-panel' }, h('div', { class: 'panel-head' }, '🐍 Robot\'s instructions (Python)'), code),
        h('div', { class: 'robot-side' },
          h('div', { class: 'robot-screen' }, h('div', { class: 'panel-head' }, '📺 Robot\'s screen'), viz, vars),
          h('div', { class: 'robot-testbox' }, h('div', { class: 'panel-head' }, '🧪 Tests'), tests))),
      h('div', { class: 'palette-label', html: 'Drag or tap blocks into the gaps <span class="legend-chips"><span class="chip k-cond mini">🟦 question</span> <span class="chip k-do mini">🟧 action</span> <span class="chip k-val mini">🟩 number</span></span>' }),
      pal);
    const board = slotBoard(code, shuffle(R.blocks.map((b) => ({ id: b.id, kind: b.kind, html: `<code>${esc(b.code)}</code>` }))), pal);

    const drawTests = (results) => {
      tests.innerHTML = '';
      R.tests.forEach((t, i) => {
        const res = results && results[i];
        const li = h('li', { class: res ? (res.pass ? 'pass' : 'fail') : '' },
          h('span', null, res ? (res.pass ? '✅ ' : '❌ ') : '⬜ '), h('span', { html: t.label }));
        if (res) {
          li.tabIndex = 0;
          li.title = 'Watch this test';
          li.addEventListener('click', () => { setTab('screen'); animate(i, res); });
        }
        tests.append(li);
      });
      const n = results ? results.filter((r) => r.pass).length : 0;
      tabBtns.tests.textContent = results ? `🧪 ${n}/${R.tests.length}` : '🧪 Tests';
      tabBtns.tests.classList.toggle('good', !!results && n === R.tests.length);
      tabBtns.tests.classList.toggle('bad', !!results && n < R.tests.length);
    };
    drawTests();
    R.draw(viz, R.start(R.tests[0].input), R.tests[0].input);
    vars.innerHTML = '';
    say(R.say);

    let animating = false;
    async function animate(i, res) {
      if (animating) return;
      animating = true;
      skip = false;
      const t = R.tests[i];
      const steps = res.out.trace;
      const limit = res.out.error === 'loop' ? Math.min(steps.length, 60) : steps.length;
      // long traces play faster so one replay never takes more than ~15 s
      const pace = Math.max(70, Math.min(420, 15000 / Math.max(1, limit)));
      for (let k = 0; k < limit; k++) {
        const st = steps[k];
        $$('.ln', code).forEach((ln) => ln.classList.toggle('hl', Number(ln.dataset.line) === st.line));
        R.draw(viz, st.snap, t.input);
        vars.innerHTML = Object.entries(R.vars(st.snap)).map(([k2, v]) => `<span class="var"><b>${k2}</b> = ${esc(v)}</span>`).join('');
        if (!skip) { sfx.tick(); await sleep(speed === 1 ? pace : Math.min(pace, 110)); }
      }
      $$('.ln', code).forEach((ln) => ln.classList.remove('hl'));
      animating = false;
    }

    await new Promise((resolve) => {
      const btns = Kit.buttons([
        { label: '▶️ Run tests', cls: 'go', onClick: run },
        { label: '🐢<span class="lbl"> Slow</span>', cls: 'alt small', onClick: (e) => { speed = speed === 1 ? 2 : 1; e.currentTarget.innerHTML = speed === 1 ? '🐢<span class="lbl"> Slow</span>' : '🐇<span class="lbl"> Fast</span>'; } },
        { label: '⏩<span class="lbl"> Skip</span>', cls: 'alt small', onClick: () => { skip = true; } },
        { label: '💡<span class="lbl"> Hint</span>', cls: 'alt small', onClick: hint },
      ]);
      function hint() {
        hinted = true;
        const wrong = Object.keys(R.slots).filter((s) => board.values[s] && !R.accept[s].includes(board.values[s]));
        const empty = board.empty().map((s) => s.dataset.slot);
        if (!wrong.length && !empty.length) { Kit.showHint('Every block looks right. Press Run!'); return; }
        board.mark(wrong);
        const first = wrong.length ? R.blocks.find((b) => b.id === board.values[wrong[0]]) : null;
        Kit.showHint(first && first.why ? first.why : wrong.length ? 'The <b>red</b> gap has the wrong block.' : 'Fill the empty gaps first.');
      }
      async function run() {
        if (animating) return;
        const empty = board.empty();
        if (empty.length) { empty.forEach((s) => s.classList.add('warn')); Kit.showHint('Robot needs every gap filled before it can run.'); sfx.bad(); return; }
        Kit.showHint('');
        board.mark([]);
        attempts++;
        let results;
        if (R.evaluate) {
          btns.forEach((b) => { b.disabled = true; });
          results = await R.evaluate(Object.assign({}, board.values), (text) => Kit.showHint(text));
          btns.forEach((b) => { b.disabled = false; });
          Kit.showHint('');
          if (!results) {
            // Python could not start (offline?): check the blocks against the answer key instead
            const wrong = Object.keys(R.slots).filter((s) => !R.accept[s].includes(board.values[s]));
            if (wrong.length) { board.mark(wrong); Kit.oops('Python could not start (offline?), so I checked your blocks by hand: the <b>red</b> gap needs a different block.'); return; }
            results = R.tests.map(() => ({ pass: true, out: { trace: [] } }));
          }
        } else {
          const S = robotProgram(R, board.values);
          results = R.tests.map((t) => {
            const out = execute(R, S, t.input);
            return { out, pass: !out.error && same(out.result, t.expect, R.normalize) };
          });
        }
        drawTests(results);
        // Run and Hint wait for the replay; Slow and Skip stay usable during it
        [btns[0], btns[3]].forEach((b) => { b.disabled = true; });
        const failIdx = results.findIndex((r) => !r.pass);
        say(failIdx < 0 ? '🤖 Robot is trying all the tests…' : `🤖 Watch test ${failIdx + 1} closely…`);
        setTab('screen');
        await animate(failIdx < 0 ? 0 : failIdx, results[failIdx < 0 ? 0 : failIdx]);
        setTab(failIdx < 0 ? 'tests' : 'code');
        btns.forEach((b) => { b.disabled = false; });
        if (failIdx < 0) {
          Kit.cheer(code);
          Kit.xp(attempts === 1 && !hinted ? 50 : 30, code);
          say(`🎉 <b>All ${R.tests.length} tests pass!</b> You just wrote the real solution. Robot says: "no cap, you're a great teacher" 🤖`);
          resolve();
          return;
        }
        const r = results[failIdx];
        const t = R.tests[failIdx];
        let msg;
        if (r.out.error === 'loop') msg = '🌀 Robot is going round and round <b>forever</b>! Something in the loop never gets closer to the end.';
        else if (r.out.error === 'recursion') msg = '🌀 Robot keeps calling itself <b>forever</b> and never reaches the stopping case!';
        else if (r.out.error && r.out.line != null) msg = `💥 Python says <code>${esc(r.out.error)}</code> on line ${r.out.line + 1}.`;
        else if (r.out.error) msg = `💥 ${r.out.error}`;
        else msg = `Test <b>${t.label}</b>: the answer should be <b>${esc(R.show(t.expect))}</b>, but Robot said <b>${esc(R.show(r.out.result))}</b>.`;
        Kit.oops(msg + ' Change a block and try again. (💡 Hint shows which gap is wrong.)');
      }
    });
    await Kit.next('Robot learned it! ➡️');
  }

  /* ================================================================
     ⌨️ Code lab: write it yourself (Python via Pyodide, or JavaScript)
     ================================================================ */
  function workerMain() {
    let py = null;
    const msg = (e) => String((e && e.message) || e);
    const cleanPy = (e) => {
      const lines = msg(e).trim().split('\n');
      const i = lines.findIndex((l) => l.includes('File "<exec>"'));
      return i >= 0 ? lines.slice(i).join('\n') : lines[lines.length - 1];
    };
    self.onmessage = async (e) => {
      const { lang, code, fn, tests, pyUrl } = e.data;
      try {
        if (lang === 'js') {
          let f;
          try { f = new Function(code + '\n;return (typeof ' + fn + ' === "function") ? ' + fn + ' : undefined;')(); } catch (err) {
            self.postMessage({ type: 'error', error: 'Syntax problem: ' + msg(err) }); return;
          }
          if (!f) { self.postMessage({ type: 'error', error: 'I could not find a function named ' + fn + '.' }); return; }
          self.postMessage({ type: 'ready' });
          const results = tests.map((t) => { try { return { value: f(...JSON.parse(JSON.stringify(t.args))) }; } catch (err) { return { error: msg(err) }; } });
          self.postMessage({ type: 'done', results });
        } else {
          if (!py) {
            self.postMessage({ type: 'status', stage: 'fetch', text: 'Waking up Python… (the first time takes a few seconds)' });
            importScripts(pyUrl + 'pyodide.js');
            self.postMessage({ type: 'status', stage: 'boot', text: 'Starting Python…' });
            py = await self.loadPyodide({ indexURL: pyUrl });
            self.postMessage({ type: 'status', stage: 'ready', text: '' });
          }
          const ns = py.globals.get('dict')();
          try { py.runPython(code, { globals: ns }); } catch (err) { self.postMessage({ type: 'error', error: cleanPy(err) }); return; }
          if (!py.runPython(`"${fn}" in globals()`, { globals: ns })) { self.postMessage({ type: 'error', error: 'I could not find a function named ' + fn + '.' }); return; }
          self.postMessage({ type: 'ready' });
          const results = tests.map((t) => {
            try {
              ns.set('__args_json', JSON.stringify(t.args));
              const out = py.runPython(`import json\njson.dumps(${fn}(*json.loads(__args_json)))`, { globals: ns });
              return { value: JSON.parse(out) };
            } catch (err) { return { error: cleanPy(err) }; }
          });
          self.postMessage({ type: 'done', results });
        }
      } catch (err) {
        self.postMessage({ type: 'error', error: msg(err) });
      }
    };
  }

  const runner = {
    w: null,
    pyLoaded: false,
    make() {
      try {
        const url = URL.createObjectURL(new Blob([`(${workerMain.toString()})()`], { type: 'text/javascript' }));
        return new Worker(url);
      } catch (e) { return null; }
    },
    run(lang, code, fn, tests, onStatus) {
      return new Promise((resolve) => {
        if (!this.w) this.w = this.make();
        if (!this.w) {
          if (lang !== 'js') { resolve({ type: 'error', error: 'This browser blocked the code runner. Try JavaScript, or open the page from a web server.' }); return; }
          try {
            const f = new Function(code + `\n;return ${fn};`)();
            resolve({ type: 'done', results: tests.map((t) => { try { return { value: f(...JSON.parse(JSON.stringify(t.args))) }; } catch (e) { return { error: e.message }; } }) });
          } catch (e) { resolve({ type: 'error', error: e.message }); }
          return;
        }
        let timer;
        const arm = (ms) => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            this.w.terminate();
            this.w = null;
            this.pyLoaded = false;
            Kit.pyLoad.end(false);
            resolve({ type: 'timeout' });
          }, ms);
        };
        arm(lang === 'py' && !this.pyLoaded ? 120000 : 4000);
        this.w.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'status') { if (m.text) onStatus(m.text); if (m.stage === 'ready') Kit.pyLoad.end(true); else if (m.stage) Kit.pyLoad.stage(m.stage); }
          else if (m.type === 'ready') { if (lang === 'py') this.pyLoaded = true; arm(4000); Kit.pyLoad.end(true); }
          else { clearTimeout(timer); Kit.pyLoad.end(m.type !== 'error'); resolve(m); }
        };
        this.w.onerror = (e) => {
          clearTimeout(timer);
          if (this.w) this.w.terminate();
          this.w = null;
          Kit.pyLoad.end(false);
          resolve({ type: 'error', error: (e && e.message) || 'Could not load the code runner (are you offline?).' });
        };
        this.w.postMessage({ lang, code, fn: fn, tests, pyUrl: PY_URL });
      });
    },
  };

  /* opts: { lang(): 'py'|'js', assist(): bool (lint marks + autocomplete on), onEdit() } */
  function editor(initial, opts = {}) {
    const gutter = h('div', { class: 'gutter', 'aria-hidden': 'true' });
    const ta = h('textarea', { class: 'code-input', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Code editor',
      'aria-autocomplete': 'list', 'aria-controls': 'acPop' });
    const pop = h('ul', { class: 'ac-pop', id: 'acPop', role: 'listbox', 'aria-label': 'Suggestions', hidden: true });
    ta.value = initial;
    let marks = {};
    let ac = null;
    const sync = () => {
      const n = ta.value.split('\n').length;
      gutter.innerHTML = Array.from({ length: n }, (_, i) => {
        const m = marks[i + 1];
        return m ? `<span class="ln ${m.sev}" title="${esc(m.msg)}">${i + 1}</span>` : String(i + 1);
      }).join('<br>');
      gutter.scrollTop = ta.scrollTop;
    };
    const edited = () => { if (opts.onEdit) opts.onEdit(); };

    /* ---- autocomplete popup (words from the code + language keywords) ---- */
    const closeAc = () => { ac = null; pop.hidden = true; ta.removeAttribute('aria-activedescendant'); };
    const drawAc = () => {
      pop.innerHTML = '';
      ac.words.forEach((w, i) => {
        const li = h('li', { id: 'ac' + i, role: 'option', class: i === ac.i ? 'on' : '', 'aria-selected': String(i === ac.i) }, w);
        li.addEventListener('mousedown', (e) => { e.preventDefault(); ac.i = i; accept(); });
        pop.append(li);
      });
      ta.setAttribute('aria-activedescendant', 'ac' + ac.i);
      const cs = getComputedStyle(ta);
      const ctx = (drawAc.c = drawAc.c || document.createElement('canvas').getContext('2d'));
      ctx.font = `${cs.fontSize} ${cs.fontFamily}`;
      const cw = ctx.measureText('M').width;
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.6;
      const before = ta.value.slice(0, ta.selectionStart);
      const row = before.split('\n').length;
      const col = before.length - before.lastIndexOf('\n') - 1;
      const left = ta.offsetLeft + parseFloat(cs.paddingLeft) + col * cw - ta.scrollLeft;
      const top = ta.offsetTop + parseFloat(cs.paddingTop) + row * lh - ta.scrollTop;
      pop.style.left = Math.max(4, Math.min(left, ta.offsetLeft + ta.clientWidth - 180)) + 'px';
      pop.style.top = top + 'px';
      pop.hidden = false;
    };
    const suggest = () => {
      if (!global.Lint || !opts.assist || !opts.assist() || ta.selectionStart !== ta.selectionEnd) return closeAc();
      const r = Lint.complete(opts.lang ? opts.lang() : 'py', ta.value, ta.selectionStart);
      if (!r.words.length) return closeAc();
      ac = { from: r.from, words: r.words, i: 0 };
      drawAc();
    };
    function accept() {
      const w = ac.words[ac.i];
      ta.setRangeText(w, ac.from, ta.selectionStart, 'end');
      closeAc();
      sync();
      edited();
      ta.focus();
    }

    ta.addEventListener('input', () => { sync(); edited(); suggest(); });
    ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; closeAc(); });
    ta.addEventListener('blur', closeAc);
    ta.addEventListener('click', closeAc);
    ta.addEventListener('keydown', (e) => {
      if (ac) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          ac.i = (ac.i + (e.key === 'ArrowDown' ? 1 : ac.words.length - 1)) % ac.words.length;
          drawAc();
          return;
        }
        if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); accept(); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAc(); return; }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') closeAc();
      }
      const { selectionStart: s, selectionEnd: en, value: v } = ta;
      if (e.key === 'Tab') {
        e.preventDefault();
        ta.setRangeText('    ', s, en, 'end');
        sync();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const lineStart = v.lastIndexOf('\n', s - 1) + 1;
        const line = v.slice(lineStart, s);
        let indent = line.match(/^\s*/)[0];
        if (/[:{[(]\s*$/.test(line)) indent += '    ';
        ta.setRangeText('\n' + indent, s, en, 'end');
        sync();
      } else if (e.key === 'Backspace' && s === en && s >= 4 && v.slice(s - 4, s) === '    ' && /^\s*$/.test(v.slice(v.lastIndexOf('\n', s - 1) + 1, s))) {
        e.preventDefault();
        ta.setRangeText('', s - 4, s, 'end');
        sync();
      }
    });
    sync();
    return {
      el: h('div', { class: 'editor' }, gutter, ta, pop), ta,
      set(v) { ta.value = v; closeAc(); sync(); edited(); },
      mark(list) { marks = {}; (list || []).forEach((p) => { if (!marks[p.line] || p.sev === 'error') marks[p.line] = p; }); sync(); },
      goTo(line) {
        const at = ta.value.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
        ta.focus();
        ta.setSelectionRange(at, at);
        const lh = parseFloat(getComputedStyle(ta).lineHeight) || 22;
        ta.scrollTop = Math.max(0, (line - 3) * lh);
      },
    };
  }

  async function runCode() {
    useStage('code');
    const C = cfg.code;
    const stage = $('#stage');
    const langs = C.langs || ['py', 'js'];
    let lang = langs.includes(Kit.prefs.lang) ? Kit.prefs.lang : langs[0];
    const drafts = { py: C.starter.py, js: C.starter.js };
    let lintOn = Kit.prefs.lint !== false;
    let lintTimer = 0, lintSeq = 0, problems = [], lastRes = null, lastErr = '';
    const lintBar = h('button', { type: 'button', class: 'lint-bar', hidden: true });
    const ed = editor(drafts[lang], { lang: () => lang, assist: () => lintOn, onEdit: () => lint() });
    function drawLintBar() {
      lintBar.hidden = !lintOn;
      if (!lintOn) return;
      const errs = problems.filter((p) => p.sev === 'error').length;
      lintBar.className = 'lint-bar ' + (errs ? 'error' : problems.length ? 'warn' : 'ok');
      if (!problems.length) { lintBar.innerHTML = '✅ No problems found'; lintBar.title = ''; return; }
      const p = problems[0];
      lintBar.innerHTML = `${p.sev === 'error' ? '⛔' : '⚠️'} <b>Line ${p.line}</b> ${esc(p.msg)}${problems.length > 1 ? ` <small>+${problems.length - 1} more</small>` : ''}`;
      lintBar.title = problems.map((q) => `Line ${q.line}: ${q.msg}`).join('\n');
    }
    function lint() {
      clearTimeout(lintTimer);
      const seq = ++lintSeq;
      if (!lintOn || !global.Lint) { problems = []; ed.mark([]); drawLintBar(); return; }
      lintTimer = setTimeout(async () => {
        const list = await Lint.check(lang, ed.ta.value);
        if (seq !== lintSeq) return;
        problems = list;
        ed.mark(list);
        drawLintBar();
      }, 300);
    }
    lintBar.addEventListener('click', () => { if (problems[0]) ed.goTo(problems[0].line); });
    const lintBtn = h('button', { type: 'button', class: 'tab lint-chip', 'aria-pressed': String(lintOn), title: 'Lint and autocomplete as you type (no AI)' },
      '🔍', h('span', { class: 'long' }, ' Lint'));
    lintBtn.addEventListener('click', () => {
      lintOn = !lintOn;
      Kit.prefs.lint = lintOn;
      Kit.savePrefs();
      lintBtn.setAttribute('aria-pressed', String(lintOn));
      lint();
    });
    const aiBtn = h('button', { type: 'button', class: 'tab ai-chip', title: 'Ask a free AI for a hint (beta)' },
      '✨', h('span', { class: 'long' }, ' AI hint'), h('span', { class: 'beta' }, 'beta'));
    const results = h('ol', { class: 'robot-tests code-tests' });
    const status = h('div', { class: 'code-status' });
    const tabs = h('div', { class: 'lang-tabs', role: 'tablist' });
    let peeked = false;
    const testsBtn = h('button', { type: 'button', class: 'tab tests-chip' }, '🧪 Tests');
    const peekBtn = h('button', { type: 'button', class: 'tab' }, '👀 Peek');
    const testPanel = h('div', { class: 'code-testpanel' },
      h('div', { class: 'sheet-head' }, h('b', null, '🧪 Tests'), h('button', { type: 'button', class: 'icon-btn sheet-x', 'aria-label': 'Close tests' }, '✕')), results);
    const showTests = (on) => { testPanel.classList.toggle('open', on); testsBtn.setAttribute('aria-expanded', String(on)); };
    testsBtn.addEventListener('click', () => showTests(!testPanel.classList.contains('open')));
    testPanel.querySelector('.sheet-x').addEventListener('click', () => showTests(false));
    peekBtn.addEventListener('click', () => {
      peeked = true;
      Kit.sheet(`👀 A solution (${lang === 'py' ? 'Python' : 'JavaScript'})`, h('pre', { class: 'solution-pre' }, C.solution[lang]));
      Kit.showHint('Peeking is OK! Read it, close it, then try to type it from memory. That\'s how it sticks.');
    });
    const drawTabs = () => {
      tabs.innerHTML = '';
      [['py', '🐍 ', 'Python', 'Py'], ['js', '🟨 ', 'JavaScript', 'JS']].filter(([k]) => langs.includes(k)).forEach(([k, ico, long, short]) => {
        const b = h('button', { type: 'button', role: 'tab', class: 'tab' + (k === lang ? ' on' : ''), 'aria-selected': String(k === lang), 'aria-label': long }, ico, h('span', { class: 'long' }, long), h('span', { class: 'short' }, short));
        b.addEventListener('click', () => {
          if (k === lang) return;
          drafts[lang] = ed.ta.value;
          lang = k;
          Kit.prefs.lang = k;
          Kit.savePrefs();
          ed.set(drafts[lang]);
          drawTabs();
          lint();
        });
        tabs.append(b);
      });
    };
    drawTabs();
    const drawResults = (res) => {
      results.innerHTML = '';
      C.tests.forEach((t, i) => {
        const r = res && res[i];
        let txt = `<code>${esc(C.call(t.args))}</code> → expect <code>${esc(C.show(t.expect))}</code>`;
        if (r) txt += r.error ? `<br><span class="err">💥 ${esc(r.error)}</span>` : r.pass ? '' : `<br><span class="err">got <code>${esc(C.show(r.value))}</code></span>`;
        results.append(h('li', { class: r ? (r.pass ? 'pass' : 'fail') : '', html: (r ? (r.pass ? '✅ ' : '❌ ') : '⬜ ') + txt }));
      });
      const n = res ? res.filter((r) => r && r.pass).length : 0;
      testsBtn.textContent = res ? `🧪 ${n}/${C.tests.length}` : `🧪 Tests (${C.tests.length})`;
      testsBtn.classList.toggle('good', !!res && n === C.tests.length);
      testsBtn.classList.toggle('bad', !!res && n < C.tests.length);
    };
    drawResults();
    stage.append(
      h('div', { class: 'stage-title' }, '⌨️ Code lab: write it yourself'),
      h('p', { class: 'stage-sub', html: C.task }),
      h('div', { class: 'code-toolbar' }, tabs, h('span', { class: 'grow' }), lintBtn, aiBtn, testsBtn, peekBtn),
      h('div', { class: 'code-main' }, ed.el, testPanel), lintBar, status);
    lint();
    aiBtn.addEventListener('click', () => aiHint());
    async function aiHint() {
      if (!global.PlaygroundAI) { Kit.oops('AI hints could not load. Try a hard refresh.'); return; }
      const AI = global.PlaygroundAI;
      aiBtn.disabled = true;
      status.textContent = '✨ Asking AI…';
      const name = lang === 'py' ? 'Python' : 'JavaScript';
      const tests = C.tests.map((t, i) => {
        const r = lastRes && lastRes[i];
        return `${C.call(t.args)} → expect ${C.show(t.expect)}` + (r ? (r.error ? `  ✗ error: ${r.error}` : r.pass ? '  ✓ passes' : `  ✗ got ${C.show(r.value)}`) : '');
      }).join('\n');
      const numbered = ed.ta.value.split('\n').map((l, i) => `${String(i + 1).padStart(2)}| ${l}`).join('\n');
      const prompt = `Task: ${C.task.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ')}\n\nLanguage: ${name}\n\nMy code (line numbers added):\n${numbered}\n\n`
        + `Tests${lastRes ? ' (from my last run)' : ' (not run yet)'}:\n${tests}\n`
        + (lastErr ? `\nLast run error: ${lastErr}\n` : '')
        + (problems.length ? `\nLinter notes:\n${problems.slice(0, 5).map((p) => `line ${p.line}: ${p.msg}`).join('\n')}\n` : '')
        + '\nGive me one hint for my next step.';
      const system = `You are a patient coding coach inside a DSA learning game (topic: ${cfg.title}). The learner is writing ${name}. `
        + 'Give ONE short hint (under 90 words) that moves them one step forward. Never write the full solution or a complete function; '
        + 'quote at most one short line of code. If there is a bug, name the line number and what is wrong. Use plain words and markdown `code` for identifiers.';
      try {
        const r = await AI.ask({ system, prompt, maxTokens: 600, onTry: (who) => { status.textContent = `✨ Asking ${who}…`; } });
        Kit.sheet('✨ AI hint <span class="beta">beta</span>', h('div', { class: 'ai-answer' },
          h('div', { class: 'ai-body', html: AI.render(r.text) }),
          h('p', { class: 'ai-meta', html: `Answered by <b>${AI.esc(r.provider)}</b> · ${AI.esc(r.model)} · ${(r.ms / 1000).toFixed(1)}s · AI can be wrong. <a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">API health ↗</a>` })));
      } catch (err) {
        const rows = (err.tried || []).map((t) => `<li><b>${AI.esc(t.provider)}</b> ${AI.esc(t.skipped ? (t.skipped === 'limit' ? 'at its request limit' : 'cooling down after a failure') : 'failed')}${t.why ? `: <small>${AI.esc(t.why)}</small>` : ''}</li>`).join('');
        Kit.sheet('✨ AI hint <span class="beta">beta</span>', h('div', { class: 'ai-answer', html: `<p>No free AI API could answer right now. Try again in a few minutes, or use the 👀 Peek button.</p>${rows ? `<ul class="ai-ul">${rows}</ul>` : ''}<p class="ai-meta"><a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">See API health ↗</a></p>` }));
      } finally {
        aiBtn.disabled = false;
        status.textContent = '';
      }
    }
    say('Big-kid challenge! Type the whole solution yourself. Use your <b>Rule Card</b> as a guide. You can skip this and come back later.');

    const passed = await new Promise((resolve) => {
      const btns = Kit.buttons([
        { label: '▶️ Run tests', cls: 'go', onClick: run },
        { label: '↺<span class="lbl"> Reset code</span>', cls: 'alt small', onClick: () => { ed.set(C.starter[lang]); } },
        { label: '<span class="lbl">Skip for now </span>⏭️', cls: 'alt small', onClick: () => resolve(false) },
      ]);
      async function run() {
        btns[0].disabled = true;
        status.textContent = 'Running…';
        Kit.showHint('');
        const onStatus = (text) => { status.textContent = text; };
        const out = C.run ? await C.run(lang, ed.ta.value, onStatus) : await runner.run(lang, ed.ta.value, C.fn[lang], C.tests.map((t) => ({ args: t.args })), onStatus);
        btns[0].disabled = false;
        status.textContent = '';
        lastRes = null;
        lastErr = out.type === 'timeout' ? 'The code ran too long (maybe an endless loop).' : out.type === 'error' ? out.error : '';
        if (out.type === 'timeout') { drawResults(); showTests(false); Kit.oops(C.loopHint || '⏱️ Your code ran for too long. Maybe a loop never ends? Make sure <code>l</code> and <code>r</code> always get closer.'); return; }
        if (out.type === 'error') { drawResults(); Kit.oops(`<span class="err-block">${esc(out.error)}</span>`); return; }
        const res = out.results.map((r, i) => (r.error ? r : Object.assign(r, { pass: same(r.value, C.tests[i].expect, C.normalize) })));
        drawResults(res);
        lastRes = res;
        const fails = res.filter((r) => !r.pass).length;
        if (fails) showTests(true);
        if (!fails) {
          Kit.cheer(ed.el);
          Kit.xp(peeked ? 40 : 80, ed.el);
          say(`👑 <b>All tests pass!</b> You wrote it in ${lang === 'py' ? 'Python' : 'JavaScript'} all by yourself. You earned the crown!`);
          resolve(true);
        } else {
          Kit.oops(`${fails} test${fails > 1 ? 's' : ''} still failing. Look at the ❌ ones and compare with your Rule Card.`);
        }
      }
    });
    if (passed) await Kit.next('Wear the crown 👑 ➡️');
    return passed;
  }

  /* ================================================================
     🏁 Remember: explain-it-back quiz + plant cards in Memory Garden
     ================================================================ */
  async function runRecap() {
    useStage('recap');
    const stage = $('#stage');
    stage.append(h('div', { class: 'stage-title' }, '🧠 Lock it in!'), h('div', { class: 'recap-big' }, cfg.recapEmoji || '🐰🧠🐻'));
    say('Last step! Answer like you\'re <b>teaching a friend</b>. Explaining something is the best way to remember it.');
    await Kit.next('Ready ➡️');
    const qs = cfg.reviews;
    for (let i = 0; i < qs.length; i++) {
      const q = qs[i];
      stage.innerHTML = '';
      stage.append(h('div', { class: 'stage-title' }, `Question ${i + 1} of ${qs.length}`), h('div', { class: 'recap-q', html: q.q }));
      say('Pick the best answer.');
      const opts = shuffle(q.options.map((o, k) => ({ label: o, ok: k === q.answer, hint: q.why })));
      await Kit.ask('', opts);
      say(`✅ ${q.why}`);
      await Kit.next(i < qs.length - 1 ? 'Next ➡️' : 'Finish ➡️');
    }
    Memory.plant(cfg.id, qs, Object.assign({ title: cfg.title }, cfg.rule.card));
    stage.innerHTML = '';
    stage.append(h('div', { class: 'stage-title' }, '🌱 Planted in your Memory Garden'), h('div', { html: ruleCardHtml(cfg.rule.card) }),
      h('p', { class: 'stage-sub', html: 'These questions will come back <b>tomorrow</b>, then in 3 days, then a week… Each time you remember, your plant grows: 🌱 → 🌿 → 🌳 → 🌸. That\'s how it stays in your brain <b>for life</b>.' }));
    say('Visit the <b>Memory Garden</b> on the map to water your plants when they\'re thirsty! 💧');
    await Kit.next('Finish level 🏁');
  }

  /* ================================================================
     Play + Boss
     ================================================================ */
  async function runPlay() {
    useStage('play');
    await cfg.play();
  }
  async function runBoss() {
    useStage('boss');
    await Kit.banner('👾 Boss round', 'Main character moment ✨ A brand-new puzzle, <b>no help button</b>, <b>3 hearts</b> ❤️❤️❤️.<br>Answer fast to build a 🔥 streak.', "Let's go ⚔️", '👾');
    for (let attempt = 0; ; attempt++) {
      Kit.bossStart(3);
      try {
        await cfg.boss(attempt);
        Kit.bossEnd();
        Kit.xp(40, $('#stage'));
        return;
      } catch (e) {
        Kit.bossEnd();
        if (!(e instanceof Kit.GameOver)) throw e;
        sfx.lose();
        await Kit.banner('The boss said "not today" 💀', 'Out of hearts. Every L teaches your brain something, so run it back with a new puzzle.', 'Run it back 🔁', '🫠');
        useStage('boss');
      }
    }
  }

  /* ================================================================
     Finish
     ================================================================ */
  function finish() {
    const id = cfg.id;
    const stars = Kit.store.stars(id);
    const crown = Kit.store.crown(id);
    sfx.win();
    Kit.confetti();
    const nextLink = cfg.next ? `<a class="btn" href="${cfg.next.href}">${cfg.next.label} ➡️</a>` : '';
    const m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Level complete' },
      h('div', { class: 'card win' },
        h('div', { class: 'bigstars', html: (crown ? '<span class="crown">👑</span>' : '') + [1, 2, 3].map((i) => `<span class="${i <= stars ? '' : 'off'}">⭐</span>`).join('') }),
        h('h2', null, cfg.winTitle || 'Level cleared. You ate 💅'),
        h('p', { class: 'win-text', html:
          `⭐ Play · ⭐ Robot · ⭐ Boss${crown ? ' · 👑 Code lab' : ' · <i>👑 Code lab still waiting for you</i>'}<br>` +
          `<small>Level XP: ${Kit.store.level(id).xp} ✨</small>` }),
        h('div', { class: 'win-actions', html:
          `<a class="btn alt" href="#story" onclick="location.hash='story';location.reload();return false">🔁 Replay</a>` +
          nextLink + `<a class="btn alt" href="${cfg.mapHref || '../index.html'}">🗺️ Map</a>` })));
    document.body.append(m);
    m.querySelector('.btn').focus();
  }

  /* ================================================================
     Start
     ================================================================ */
  async function start(config) {
    cfg = config;
    Kit.init(cfg);
    const wrap = $('main.wrap');
    wrap.prepend(h('nav', { class: 'path', id: 'path', 'aria-label': 'Lesson stages' }));
    const want = location.hash.slice(1);
    let i = ORDER.includes(want) && unlocked(want) ? ORDER.indexOf(want) : 0;
    for (; i < ORDER.length; i++) {
      current = ORDER[i];
      renderPath();
      let completed = true;
      if (cfg.onStage) cfg.onStage(current);
      if (current === 'story') {
        useStage('story');
        await new Promise((r) => $('#start').addEventListener('click', () => { sfx.pop(); r(); }, { once: true }));
      } else if (current === 'play') await runPlay();
      else if (current === 'rule') await runRule();
      else if (current === 'robot') await runRobot();
      else if (current === 'boss') await runBoss();
      else if (current === 'code') completed = await runCode();
      else if (current === 'recap') await runRecap();
      if (completed) Kit.store.markDone(cfg.id, current);
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
      renderPath();
      const nxt = ORDER[i + 1];
      if (nxt && current !== 'story') {
        sfx.cheer();
        Kit.confetti(40);
        await Kit.banner(`${STAGES[current].name}: ${completed ? 'cleared ✨' : 'skipped'}`,
          `${completed ? Kit.vibe() + ' · ' : ''}Next up: <b>${STAGES[nxt].icon} ${STAGES[nxt].name}</b>`, "Let's go ➡️", completed ? STAGES[current].icon : '⏭️');
      }
    }
    current = null;
    renderPath();
    finish();
  }

  global.Lesson = { start, STAGES, ORDER, ruleCardHtml, same };
})(window);
