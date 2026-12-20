/* System Lab — AI Lab (beta): pick a level and a domain, get an AI-written design challenge, and solve it on the
 * sandbox canvas. Stages: brief → design → chaos → review. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};
  const A = Lab.aiCase;

  const KEY = 'systemLab.ai.v1';
  const HISTORY = 15;
  const RANDOM = 'random';
  const STAGES = [['brief', '📋', 'Brief'], ['design', '🛠️', 'Design'], ['chaos', '⚡', 'Chaos'], ['review', '🎓', 'Review']];
  const XP = { design: 30, chaos: 40 };

  /* ---------- saved state ---------- */
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* fresh start */ }
    s = s && typeof s === 'object' ? s : {};
    const p = s.prefs || {};
    return {
      prefs: { level: A.LEVELS[p.level] ? p.level : 'Medium', domain: A.DOMAINS.some((d) => d.id === p.domain) ? p.domain : RANDOM },
      current: s.current || null,
      history: (Array.isArray(s.history) ? s.history : []).filter((x) => x && x.recipe && x.story && x.story.title),
    };
  }
  const save = (s) => {
    s.history = s.history.slice(0, HISTORY);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full or unavailable */ }
  };
  const domainName = (id) => (A.DOMAINS.find((d) => d.id === id) || { name: '' }).name;

  /* A saved design may come from an imported backup: keep only what the canvas understands. */
  function cleanDesign(d) {
    if (!d || !Array.isArray(d.nodes) || !Array.isArray(d.wires)) return null;
    const nodes = d.nodes.filter((n) => n && Lab.COMP[n.type] && typeof n.id === 'string');
    const ids = new Set(nodes.map((n) => n.id));
    return nodes.length ? { nodes, wires: d.wires.filter((w) => Array.isArray(w) && ids.has(w[0]) && ids.has(w[1])) } : null;
  }

  /* ---------- the AI's part: the story ---------- */
  const SYSTEM = 'You write system design interview questions. Reply with one JSON object in a ```json block and nothing else.';

  function prompt(recipe, avoid) {
    return `Write a ${recipe.level} level system design interview question in the domain "${domainName(recipe.domain)}".
The system must handle all of these: ${recipe.traits.map((t) => A.TRAITS[t].ask).join('; ')}.
${avoid.length ? `Do not repeat these titles: ${avoid.join('; ')}.\n` : ''}
{
  "title": "short product name and what it does",
  "lead": "2 to 3 sentences describing the product to build",
  "functional": ["3 or 4 short user-facing requirements"],
  "hints": ["3 hints, from a nudge to nearly the answer"],
  "tradeoffs": [{ "title": "a decision", "a": "one option and its cost", "b": "the other option and its cost" }],
  "interview": ["5 short steps for walking through this design in an interview"]
}

Rules: plain text only, no markdown. Do not state traffic numbers, latency targets or budgets; they are given separately. Give 3 tradeoffs.
The only building blocks available are: ${Lab.sandbox.PALETTE.map((t) => Lab.COMP[t].name).join(', ')}. Hints and tradeoffs must use only these.`;
  }

  const text = (v, max = 400) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const list = (v, max) => (Array.isArray(v) ? v.map((x) => text(x)).filter(Boolean).slice(0, max) : []);
  function parseStory(reply) {
    const m = String(reply).match(/\{[\s\S]*\}/);
    let d;
    try { d = JSON.parse(m[0].replace(/,(\s*[}\]])/g, '$1')); } catch (e) { throw new Error('the reply was not valid JSON'); }
    const story = {
      title: text(d.title, 90), lead: text(d.lead, 700), functional: list(d.functional, 4), hints: list(d.hints, 3), interview: list(d.interview, 6),
      tradeoffs: (Array.isArray(d.tradeoffs) ? d.tradeoffs : []).map((t) => ({ title: text(t && t.title, 90), a: text(t && t.a), b: text(t && t.b) })).filter((t) => t.title && t.a && t.b).slice(0, 4),
    };
    if (!story.title || !story.lead || story.functional.length < 2) throw new Error('the question was incomplete');
    return story;
  }

  async function writeStory(recipe, avoid, onStatus) {
    const AI = global.PlaygroundAI;
    const exclude = [];
    let why = '';
    for (let i = 0; i < 3; i++) {
      const ask = (skip) => AI.ask({ system: SYSTEM, prompt: prompt(recipe, avoid), maxTokens: 1800, temperature: 0.8, timeout: 90000, exclude: skip, onTry: (who) => onStatus(`Asking ${who}…`) });
      let r;
      try { r = await ask(exclude); } catch (e) { if (!exclude.length) throw e; r = await ask([]); }
      try { return { story: parseStory(r.text), by: `${r.provider} · ${r.model}` }; } catch (e) {
        why = e.message;
        exclude.push(r.key);
        onStatus(`Discarded a faulty reply (${why}). Trying again…`);
      }
    }
    throw new Error(`The AI could not write a usable question (${why}). Try again.`);
  }

  /* ---------- shared bits ---------- */
  function setSteps(current) {
    Lab.$('#steps').replaceChildren(...(current ? STAGES.map(([id, icon, name]) => h('a', {
      class: 'step' + (id === current ? ' cur' : ''), href: '#/ai/' + id, title: name, 'aria-current': id === current ? 'step' : null,
    }, h('span', { class: 'step-i' }, icon), h('span', { class: 'step-n' }, name))) : []));
  }
  const targets = (spec) => Lab.sloChips(spec);
  const fail = (main, msg) => main.append(h('div', { class: 'fit' }, h('div', { class: 'card' }, h('h2', null, 'Something went wrong'), h('p', null, msg), h('a', { class: 'btn', href: '#/ai' }, '← Back to AI Lab'))));

  /* ---------- setup ---------- */
  function setup(main) {
    const st = load();
    let job = 0; // bumping it abandons the generation in flight
    const chips = (items, current, pick) => {
      const box = h('div', { class: 'ail-opts' });
      items.forEach(([v, label]) => {
        const b = h('button', { type: 'button', class: 'ail-opt' + (v === current ? ' on' : ''), 'aria-pressed': String(v === current), 'data-v': v }, label);
        b.addEventListener('click', () => {
          box.querySelectorAll('.ail-opt').forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', String(o === b)); });
          pick(v);
          save(st);
        });
        box.append(b);
      });
      return box;
    };
    const status = h('span', { role: 'status' });
    const busy = h('span', { class: 'ail-busy', hidden: true }, h('span', { class: 'ail-spin', 'aria-hidden': 'true' }), status);
    const cancel = h('button', { class: 'btn small', type: 'button', hidden: true }, 'Cancel');
    const go = h('button', { class: 'btn primary', type: 'button', id: 'ailGo' }, '✨ Generate challenge');
    const error = h('div', { class: 'ail-error', role: 'alert', hidden: true });
    const idle = () => { busy.hidden = true; cancel.hidden = true; go.disabled = false; };
    cancel.addEventListener('click', () => { job++; idle(); });
    go.addEventListener('click', async () => {
      const mine = ++job;
      error.hidden = true;
      busy.hidden = false;
      cancel.hidden = false;
      go.disabled = true;
      status.textContent = 'Sizing the system…';
      try {
        const recipe = A.recipe(st.prefs.domain, st.prefs.level);
        const built = A.build(recipe);
        if (!built) throw new Error('Could not size a challenge for that choice. Try again.');
        const wrote = await writeStory(recipe, st.history.slice(0, 6).map((x) => x.story.title), (t) => { if (mine === job) status.textContent = t; });
        if (mine !== job || !main.isConnected) return;
        const item = { id: String(Date.now()), recipe, story: wrote.story, by: wrote.by, design: built.start, done: {}, hidden: st.prefs.domain === RANDOM };
        st.history.unshift(item);
        st.current = item.id;
        save(st);
        location.hash = '#/ai/brief';
      } catch (err) {
        if (mine !== job || !main.isConnected) return;
        const rows = (err.tried || []).map((t) => h('li', null, h('b', null, t.provider), ' ' + (t.why || '')));
        error.replaceChildren(h('p', null, '⚠️ ' + err.message), rows.length ? h('ul', null, ...rows) : '', h('a', { href: global.PlaygroundAI.HEALTH_URL, target: '_blank', rel: 'noopener' }, 'See AI API health ↗'));
        error.hidden = false;
        idle();
      }
    });

    const history = st.history.length ? h('div', { class: 'ail-panel' }, h('h3', null, 'Your recent challenges'),
      h('ul', { class: 'ail-history' }, ...st.history.map((x) => {
        const open = h('button', { type: 'button', class: 'ail-h-open' },
          h('span', { 'aria-hidden': 'true' }, x.done && x.done.chaos ? '🛡️' : x.done && x.done.design ? '✅' : '⬜'),
          h('span', { class: 'ail-h-title' }, x.story.title),
          h('span', { class: 'chip' }, x.recipe.level), h('span', { class: 'chip ail-h-dom' }, domainName(x.recipe.domain)));
        const del = h('button', { type: 'button', class: 'ail-h-del', 'aria-label': 'Delete ' + x.story.title }, '✕');
        const li = h('li', null, open, del);
        open.addEventListener('click', () => { st.current = x.id; save(st); location.hash = '#/ai/brief'; });
        del.addEventListener('click', () => {
          if (!confirm('Delete this challenge and your design for it?')) return;
          st.history = st.history.filter((y) => y !== x);
          save(st);
          li.remove();
        });
        return li;
      }))) : null;

    main.append(h('div', { class: 'ail' }, h('div', { class: 'ail-in' },
      h('div', { class: 'hub-head' },
        h('h2', null, 'Design interviews, ', h('span', { class: 'grad' }, 'written on demand.')),
        h('p', null, 'A free public AI writes the scenario. You build it on the sandbox canvas, run simulated traffic, survive chaos, then compare with a reference design.')),
      h('div', { class: 'ail-panel' },
        h('h3', null, 'Level'),
        chips(Object.entries(A.LEVELS).map(([k, v]) => [k, `${k} · ${v.minutes} min`]), st.prefs.level, (v) => { st.prefs.level = v; }),
        h('h3', null, 'Domain'),
        chips([[RANDOM, '🎲 Random']].concat(A.DOMAINS.map((d) => [d.id, d.name])), st.prefs.domain, (v) => { st.prefs.domain = v; }),
        h('div', { class: 'ail-row' }, go, busy, cancel),
        error,
        h('p', { class: 'muted small' }, 'No account or key needed. Scenarios and reviews come from third-party services that may log what is sent.')),
      history)));
    return () => { job++; };
  }

  /* ---------- brief ---------- */
  function brief(main, st, item, c) {
    const box = h('div', { class: 'ail' });
    const s = c.design.scenario;
    const nums = [['Peak traffic', Lab.num(s.rps) + ' req/s'], ['Reads', Math.round(s.read * 100) + '%'], ['Budget', Lab.money(c.design.budget) + '/mo'], ['Time box', c.minutes + ' min']];
    if (s.abuse) nums.push(['Bot traffic', Lab.num(s.abuse) + ' req/s']);
    if (s.conns) nums.push(['Open connections', Lab.num(s.conns)]);
    if (s.job) nums.push(['Time per job', Lab.ms(s.jobMs)]);
    const must = targets(c.design);
    box.append(h('div', { class: 'card brief' },
      h('div', { class: 'brief-top' }, h('span', { class: 'big-ico' }, '🤖'),
        h('div', null, h('span', { class: 'kicker' }, `${item.recipe.level} · ${domainName(item.recipe.domain)} · AI Lab`), h('h2', null, item.story.title))),
      h('p', { class: 'lead' }, item.story.lead),
      h('div', { class: 'req' },
        h('div', null, h('h3', null, 'Must do'), h('ul', null, ...item.story.functional.map((t) => h('li', null, t)))),
        h('div', null, h('h3', null, 'Must be'), h('ul', null, ...must.map((t) => h('li', null, t))))),
      h('div', { class: 'nums' }, ...nums.map(([k, v]) => h('div', { class: 'num' }, h('i', null, k), h('b', null, v)))),
      h('p', { class: 'muted small' }, `Written by ${item.by || 'AI'}. Targets and traffic come from the simulator, not the AI.`),
      h('div', { class: 'row-end' }, h('a', { class: 'btn', href: '#/ai' }, '＋ New challenge'), h('a', { class: 'btn primary', href: '#/ai/design' }, 'Start designing →'))));
    main.append(box);
  }

  /* ---------- design + chaos on the sandbox canvas ---------- */
  function build(main, st, item, c, stage) {
    const chaos = stage === 'chaos';
    const spec = chaos ? c.chaos : c.design;
    let advice = [];
    const sbBtn = h('button', { class: 'btn small', type: 'button', title: 'Exchange designs with the sandbox' }, '🧪', h('span', { class: 'lbl' }, ' Sandbox'));
    const aiBtn = h('button', { class: 'btn small ai-btn', type: 'button', title: 'Ask a free AI to review this design (beta)' }, '✨', h('span', { class: 'lbl' }, ' AI review'));
    const keep = (design) => { item.design = design; save(st); };
    const studio = Lab.studio(main, {
      mode: stage,
      spec,
      palette: Lab.sandbox.PALETTE,
      design: cleanDesign(item.design) || c.start,
      resetTo: c.start,
      intro: chaos ? `<b>Chaos run.</b> Same system, now with failures. No single point of failure allowed.` : `<b>${Lab.esc(item.story.title)}</b>: build it, wire it, then press Run.`,
      events: chaos ? c.events : null,
      hints: item.story.hints,
      runLabel: chaos ? '⚡ Start chaos' : '▶ Run',
      extraActions: [sbBtn, aiBtn],
      advice: () => advice,
      onChange: keep,
      onResult: (ev, result) => { advice = ev.advice; item.last = { stage, checks: ev.checks.map((k) => `${k.label}: ${k.value} ${k.ok ? '(ok)' : '(FAILED, target ' + k.target + ')'}`) }; save(st); results(ev, result); },
    });

    function results(ev, result) {
      const sum = result.summary;
      const body = h('div', { class: 'result' },
        h('ul', { class: 'checks' }, ...ev.checks.map((k) => h('li', { class: k.ok ? 'ok' : k.hard ? 'bad' : 'soft' },
          h('span', { class: 'ck' }, k.ok ? '✅' : k.hard ? '❌' : '➖'), h('span', { class: 'cl' }, k.label), h('b', null, k.value), h('small', null, k.target)))),
        h('div', { class: 'charts' },
          h('figure', null, h('figcaption', null, 'p99 over the run'), Lab.spark(result.ticks.map((t) => t.p99), { limit: spec.slo.p99, cls: 'lat' })),
          h('figure', null, h('figcaption', null, 'errors over the run · overall ' + Lab.pct(sum.err)), Lab.spark(result.ticks.map((t) => t.err), { limit: spec.slo.err, cls: 'err' }))));
      if (ev.pass) {
        Lab.sfx.win();
        item.done = item.done || {};
        const first = !item.done[stage];
        item.done[stage] = true;
        save(st);
        if (first) Lab.award(XP[stage], studio.root);
        body.prepend(h('div', { class: 'verdict ok' }, h('span', { class: 'v-ico' }, chaos ? '🛡️' : '🎉'),
          h('div', null, h('b', null, chaos ? 'You survived the chaos.' : 'SLOs met.'), h('span', null, !chaos && !ev.underBudget ? 'Works, but over budget: try trimming it.' : 'Nice design.'))));
      } else {
        Lab.sfx.lose();
        body.prepend(h('div', { class: 'verdict bad' }, h('span', { class: 'v-ico' }, '🔥'), h('div', null, h('b', null, 'Not yet.'), h('span', null, 'Here is what the simulator saw.'))));
      }
      if (ev.advice.length) body.append(h('div', { class: 'advice' }, h('b', null, ev.pass ? 'Worth knowing' : 'What to fix'), h('ul', null, ...ev.advice.slice(0, 4).map((a) => h('li', { html: a })))));
      body.append(h('div', { class: 'row-end' }, h('button', { class: 'btn', type: 'button', onclick: () => sh.close() }, 'Back to the canvas'),
        ev.pass ? h('button', { class: 'btn primary', type: 'button', onclick: () => { sh.close(); location.hash = chaos ? '#/ai/review' : '#/ai/chaos'; } }, chaos ? 'Next: Review 🎓' : 'Next: Chaos ⚡') : null));
      const sh = Lab.sheet(chaos ? '⚡ Chaos results' : '📊 Run results', body, { cls: 'result-sheet' });
    }

    sbBtn.addEventListener('click', () => {
      const mine = Lab.sandbox.design();
      const load = h('button', { class: 'btn', type: 'button', disabled: !mine }, '⬇️ Use my sandbox design here');
      const push = h('button', { class: 'btn primary', type: 'button' }, '🧪 Open this design in the Sandbox');
      const sh = Lab.sheet('🧪 Sandbox', h('div', { class: 'confirm' },
        h('p', null, 'Bring in what you built in the sandbox, or take this design and its traffic there to experiment freely.'),
        h('div', { class: 'row' }, load, push)));
      load.addEventListener('click', () => {
        const d = cleanDesign(mine);
        if (!d || !confirm('Replace the design on this canvas with your sandbox design?')) return;
        studio.canvas.setDesign(d);
        studio.canvas.changed();
        sh.close();
      });
      push.addEventListener('click', () => {
        if (mine && !confirm('Replace your sandbox design with this one?')) return;
        sh.close();
        Lab.sandbox.open(studio.canvas.getDesign(), spec.scenario, item.story.title);
      });
    });
    aiBtn.addEventListener('click', () => review(aiBtn, item, c, stage, studio.canvas.getDesign()));
    return () => studio.destroy();
  }

  async function review(btn, item, c, stage, design) {
    const AI = global.PlaygroundAI;
    // asked about an empty canvas, a model praises a design that isn't there
    if (!design.wires.length) { Lab.toast('Build and wire a design first, then ask for a review.', 'warn'); return; }
    const spec = stage === 'chaos' ? c.chaos : c.design;
    const name = (id) => { const n = design.nodes.find((x) => x.id === id); return n ? `${Lab.COMP[n.type].name} (${id})` : id; };
    const nodes = design.nodes.map((n) => `- ${name(n.id)}${n.cfg && Object.keys(n.cfg).length ? ' ' + JSON.stringify(n.cfg) : ''}`).join('\n');
    const wires = design.wires.map(([a, b]) => `- ${name(a)} → ${name(b)}`).join('\n') || '- (none)';
    const system = 'You are a system design interviewer reviewing a candidate’s design built in a simulator. Judge only the components and connections listed; never credit anything that is not there. The only components are: '
      + Lab.sandbox.PALETTE.map((t) => Lab.COMP[t].name).join(', ') + '. In under 160 words, as bullet points: what is right, the biggest gap against the requirements, '
      + 'one concrete change (component and setting), and one follow-up question. Never mention components outside the list.';
    const s = spec.scenario;
    const q = `Question: ${item.story.title}. ${item.story.lead}\nRequirements: ${item.story.functional.join('; ')}\nTargets: ${targets(spec).join(', ')}\n`
      + `Traffic: ${Lab.num(s.rps)} req/s, ${Math.round(s.read * 100)}% reads${stage === 'chaos' ? `; failures: ${c.events.map((e) => e.label).join(', ')}` : ''}\n\n`
      + `Components:\n${nodes}\n\nConnections:\n${wires}\n\nLast simulation: ${item.last && item.last.stage === stage ? item.last.checks.join('; ') : 'not run yet'}`;
    const label = btn.querySelector('.lbl');
    const before = label.textContent;
    btn.disabled = true;
    label.textContent = ' Asking…';
    const title = '✨ AI review <span class="beta">beta</span>';
    try {
      const r = await AI.ask({ system, prompt: q, maxTokens: 900, onTry: (who) => { label.textContent = ' ' + who + '…'; } });
      if (btn.isConnected) {
        Lab.sheet(title, h('div', { class: 'ai-answer' }, h('div', { class: 'ai-body', html: AI.render(r.text) }),
          h('p', { class: 'ai-meta', html: `Answered by <b>${AI.esc(r.provider)}</b> · ${AI.esc(r.model)} · AI can be wrong. <a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">API health ↗</a>` })));
      }
    } catch (err) {
      if (btn.isConnected) Lab.sheet(title, h('div', { class: 'ai-answer', html: `<p>${AI.esc(err.message)}</p><p class="ai-meta"><a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">See API health ↗</a></p>` }));
    } finally {
      btn.disabled = false;
      label.textContent = before;
    }
  }

  /* ---------- review: reference design, trade-offs, interview script ---------- */
  function debrief(main, st, item, c) {
    const yours = cleanDesign(item.design) || c.start;
    let cv = null;
    const run = (d) => Lab.simulate(d, c.chaos.scenario).summary;
    const ys = run(yours);
    const rs = run(c.reference);
    const row = (k, a, b) => h('tr', null, h('th', null, k), h('td', null, a), h('td', null, b));
    const cvBox = h('div', { class: 'ail-canvas' });
    const aiBtn = h('button', { class: 'btn ai-btn', type: 'button' }, '✨', h('span', { class: 'lbl' }, ' AI review of my design'));
    aiBtn.addEventListener('click', () => review(aiBtn, item, c, 'chaos', yours));
    main.append(h('div', { class: 'ail' }, h('div', { class: 'ail-in' },
      h('div', { class: 'ail-panel' }, h('h3', null, 'Reference design · one good answer'), cvBox,
        h('table', { class: 'compare' },
          h('thead', null, h('tr', null, h('th', null, 'Under chaos'), h('th', null, 'Yours'), h('th', null, 'Reference'))),
          h('tbody', null, row('p99', Lab.ms(ys.p99), Lab.ms(rs.p99)), row('Errors', Lab.pct(ys.err), Lab.pct(rs.err)),
            row('Availability', Lab.nines(ys.availability), Lab.nines(rs.availability)), row('Cost', Lab.money(ys.cost) + '/mo', Lab.money(rs.cost) + '/mo'))),
        h('p', { class: 'muted small' }, 'Different can still be right. Compare where your money and your milliseconds go.'),
        h('div', { class: 'ail-row' }, aiBtn)),
      item.story.tradeoffs.length ? h('div', { class: 'ail-panel' }, h('h3', null, 'Trade-offs'), h('div', { class: 'trade-grid' }, ...item.story.tradeoffs.map((t) => h('div', { class: 'trade' },
        h('b', null, t.title), h('div', { class: 'ab' }, h('p', null, h('span', { class: 'tag a' }, 'A'), t.a), h('p', null, h('span', { class: 'tag b' }, 'B'), t.b)))))) : null,
      item.story.interview.length ? h('div', { class: 'ail-panel script' }, h('h3', null, 'Interview script'), h('ol', null, ...item.story.interview.map((t) => h('li', null, t)))) : null,
      h('div', { class: 'row-end' }, h('a', { class: 'btn', href: '#/ai/design' }, 'Keep tuning'), h('a', { class: 'btn primary', href: '#/ai' }, '＋ New challenge')))));
    cv = new Lab.Canvas(cvBox, { design: c.reference, readOnly: true });
    return () => cv.destroy();
  }

  Lab.views.ai = {
    mount(main, params) {
      document.title = 'AI Lab (beta) — System Lab';
      Lab.$('#title').textContent = 'AI Lab';
      const stage = STAGES.some((s) => s[0] === params.stage) ? params.stage : null;
      setSteps(stage);
      if (!stage) return setup(main);
      const st = load();
      const item = st.history.find((x) => x.id === st.current);
      if (!item) { location.replace('#/ai'); return null; }
      const c = A.build(item.recipe);
      if (!c) { fail(main, 'This saved challenge can no longer be loaded. Generate a new one.'); return null; }
      Lab.$('#title').textContent = item.story.title;
      if (stage === 'brief') { brief(main, st, item, c); return null; }
      if (stage === 'review') return debrief(main, st, item, c);
      return build(main, st, item, c, stage);
    },
  };
})(window);
