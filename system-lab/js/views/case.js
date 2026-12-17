/* System Lab — case study view: one stage at a time, with the stage strip in the top bar. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  const XP = { brief: 5, design: 30, budget: 15, chaos: 40, debrief: 5, recap: 5 };

  const stageHref = (id, st) => '#/case/' + id + '/' + st;

  function unlockedIndex(c) {
    const done = Lab.store.get(c.id).done;
    const i = c.stages.findIndex((st) => !done[st]);
    return i < 0 ? c.stages.length - 1 : i;
  }

  function setSteps(c, current) {
    const nav = Lab.$('#steps');
    const done = Lab.store.get(c.id).done;
    const open = unlockedIndex(c);
    nav.replaceChildren(...c.stages.map((st, i) => {
      const S = Lab.STAGES[st];
      const can = i <= open || done[st];
      const cls = 'step' + (st === current ? ' cur' : '') + (done[st] ? ' done' : '') + (can ? '' : ' locked');
      const inner = [h('span', { class: 'step-i' }, done[st] && st !== current ? '✓' : S.icon), h('span', { class: 'step-n' }, S.name)];
      return can
        ? h('a', { class: cls, href: stageHref(c.id, st), title: S.name, 'aria-current': st === current ? 'step' : null }, ...inner)
        : h('span', { class: cls, title: S.name + ' (locked)' }, ...inner);
    }));
  }

  function complete(c, stage, xp, anchor) {
    const first = !Lab.store.get(c.id).done[stage];
    Lab.store.done(c.id, stage);
    if (first && xp) Lab.award(xp, anchor);
    return first;
  }
  function goNext(c, stage) {
    const i = c.stages.indexOf(stage);
    location.hash = stageHref(c.id, c.stages[Math.min(i + 1, c.stages.length - 1)]);
  }

  /* ---------- stages ---------- */
  const R = {};

  R.brief = (main, c) => {
    const world = Lab.WORLDS.find((w) => w.id === c.world);
    const box = h('div', { class: 'fit' });
    const start = h('button', { class: 'btn primary', type: 'button' }, 'Start →');
    const card = h('div', { class: 'card brief' },
      h('div', { class: 'brief-top' }, h('span', { class: 'big-ico' }, c.icon),
        h('div', null, h('span', { class: 'kicker' }, (world ? world.name : '') + ' · case study'), h('h2', null, c.title))),
      h('p', { class: 'lead', html: c.brief.lead }),
      h('div', { class: 'req' },
        h('div', null, h('h3', null, 'Must do'), h('ul', null, ...c.brief.functional.map((t) => h('li', null, t)))),
        h('div', null, h('h3', null, 'Must be'), h('ul', null, ...c.brief.nonFunctional.map((t) => h('li', null, t))))),
      h('div', { class: 'nums' }, ...c.brief.numbers.map(([k, v]) => h('div', { class: 'num' }, h('i', null, k), h('b', null, v)))),
      h('div', { class: 'row-end' }, start));
    start.addEventListener('click', () => { Lab.sfx.tap(); complete(c, 'brief', XP.brief, start); goNext(c, 'brief'); });
    box.append(card);
    main.append(box);
    Lab.autoFit(box);
    start.focus({ preventScroll: true });
  };

  const quizStage = (key, title) => (main, c) => {
    const box = h('div', { class: 'fit' });
    main.append(box);
    Lab.quiz(box, c[key], { title, onDone: () => { complete(c, key, 0); goNext(c, key); } });
    Lab.autoFit(box);
  };
  R.predict = quizStage('predict', '🔮 Predict');
  R.estimate = quizStage('estimate', '🧮 Back-of-envelope');
  R.api = quizStage('api', '🧩 API & data model');

  function savedDesign(c) {
    const d = Lab.store.get(c.id).design;
    return d && d.nodes && d.nodes.length ? d : c.design.start;
  }

  function studioStage(main, c, stage) {
    const chaos = stage === 'chaos';
    const spec = chaos ? Lab.chaosSpec(c) : Lab.designSpec(c);
    let lastEv = null;
    const st = Lab.studio(main, {
      mode: stage,
      spec,
      palette: c.design.palette,
      design: savedDesign(c),
      resetTo: c.design.start,
      intro: chaos ? c.chaos.intro : c.design.intro,
      events: chaos ? c.chaos.events : null,
      hints: chaos ? c.chaos.hints : c.design.hints,
      runLabel: chaos ? '⚡ Start chaos' : '▶ Run',
      advice: () => (lastEv ? lastEv.advice.map((a) => a) : []),
      onChange: (d) => Lab.store.saveDesign(c.id, d),
      onResult: (ev, result, design) => { lastEv = ev; resultSheet(c, stage, ev, result, design, st); },
    });
    return () => st.destroy();
  }
  R.design = (main, c) => studioStage(main, c, 'design');
  R.chaos = (main, c) => studioStage(main, c, 'chaos');

  function resultSheet(c, stage, ev, result, design, st) {
    const sum = result.summary;
    const spec = stage === 'chaos' ? Lab.chaosSpec(c) : Lab.designSpec(c);
    const body = h('div', { class: 'result' });
    const list = h('ul', { class: 'checks' }, ...ev.checks.map((k) => h('li', { class: k.ok ? 'ok' : k.hard ? 'bad' : 'soft' },
      h('span', { class: 'ck' }, k.ok ? '✅' : k.hard ? '❌' : '➖'), h('span', { class: 'cl' }, k.label), h('b', null, k.value), h('small', null, k.target))));
    const charts = h('div', { class: 'charts' },
      h('figure', null, h('figcaption', null, 'p99 over the run · peak ' + Lab.ms(Math.max(...result.ticks.map((t) => t.p99)))), Lab.spark(result.ticks.map((t) => t.p99), { limit: spec.slo.p99, cls: 'lat' })),
      h('figure', null, h('figcaption', null, 'errors over the run · peak ' + Lab.pct(Math.max(...result.ticks.map((t) => t.err)), 1)), Lab.spark(result.ticks.map((t) => t.err), { limit: spec.slo.err, cls: 'err' })));
    if (spec.slo.lag != null) charts.append(h('figure', null, h('figcaption', null, 'job lag over the run · peak ' + Lab.secs(sum.lag)), Lab.spark(result.ticks.map((t) => t.lag), { limit: spec.slo.lag, cls: 'lat' })));
    body.append(list, charts);
    const adv = ev.advice;
    const footer = h('div', { class: 'row-end' });

    if (ev.pass) {
      Lab.sfx.win();
      let first = false;
      if (stage === 'design') {
        Lab.store.star(c.id, 'pass');
        first = complete(c, 'design', XP.design, footer);
        if (ev.underBudget) {
          const had = (Lab.store.get(c.id).stars || {}).budget;
          Lab.store.star(c.id, 'budget');
          if (!had) Lab.award(XP.budget, footer);
        }
      } else {
        Lab.store.star(c.id, 'chaos');
        first = complete(c, 'chaos', XP.chaos, footer);
      }
      Lab.store.edit(c.id, (cc) => { cc.best = cc.best || {}; cc.best[stage] = { p99: sum.p99, err: sum.err, cost: sum.cost }; });
      setSteps(c, stage);
      const stars = Lab.store.starCount(c.id);
      body.prepend(h('div', { class: 'verdict ok' }, h('span', { class: 'v-ico' }, stage === 'chaos' ? '🛡️' : '🎉'),
        h('div', null, h('b', null, stage === 'chaos' ? 'You survived the chaos.' : 'SLOs met.'),
          h('span', null, stage === 'design' && !ev.underBudget ? 'Works, but over budget: trim it for ★★ (optional).' : first ? 'Nice design.' : 'Still holding up.')),
        h('span', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars))));
      if (adv.length) body.append(h('div', { class: 'advice' }, h('b', null, 'Worth knowing'), h('ul', null, ...adv.slice(0, 3).map((a) => h('li', { html: a })))));
      footer.append(h('button', { class: 'btn', type: 'button', onclick: () => sh.close() }, 'Keep tuning'),
        h('button', { class: 'btn primary', type: 'button', onclick: () => { sh.close(); goNext(c, stage); } }, stage === 'design' ? 'Next: Chaos ⚡' : 'Next: Debrief 🎓'));
      if (first) Lab.toast(stage === 'chaos' ? '🛡️ Chaos survived' : '🎉 Design passes', 'good');
    } else {
      Lab.sfx.lose();
      const overloaded = Object.entries(sum.peakRho).filter(([, r]) => r >= 1).map(([id]) => id);
      const spotKey = stage + 'Spot';
      const canSpot = overloaded.length && !Lab.store.get(c.id)[spotKey];
      body.prepend(h('div', { class: 'verdict bad' }, h('span', { class: 'v-ico' }, '🔥'),
        h('div', null, h('b', null, 'Not yet.'), h('span', null, canSpot ? 'Something got overloaded. Can you find it?' : 'Here is what the simulator saw.'))));
      if (canSpot) {
        footer.append(h('button', { class: 'btn', type: 'button', onclick: () => { sh.close(); showAdvice(); } }, 'Just tell me'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { sh.close(); spot(); } }, '🔍 Tap the bottleneck'));
      } else {
        body.append(h('div', { class: 'advice' }, h('b', null, 'What to fix'), h('ul', null, ...adv.slice(0, 4).map((a) => h('li', { html: a })))));
        footer.append(h('button', { class: 'btn primary', type: 'button', onclick: () => sh.close() }, 'Back to the canvas'));
      }
      function spot() {
        Lab.toast('🔍 Tap the component that broke first.');
        st.canvas.pickNode((id) => {
          Lab.store.edit(c.id, (cc) => { cc[spotKey] = true; });
          const top = sum.bottleneck && sum.bottleneck.id;
          if (overloaded.includes(id)) { Lab.sfx.good(); Lab.award(10, st.canvas.svg); Lab.toast('✅ Yes: ' + Lab.COMP[design.nodes.find((n) => n.id === id).type].name + ' ran out of capacity.', 'good'); } else { Lab.sfx.bad(); Lab.toast('Not that one. Look for the red box.', 'warn'); }
          if (top) st.canvas.flash(top, 'zap');
          setTimeout(showAdvice, 900);
        });
      }
      function showAdvice() {
        Lab.sheet('What to fix', h('div', { class: 'advice' }, h('ul', null, ...adv.slice(0, 4).map((a) => h('li', { html: a })))));
      }
    }
    body.append(footer);
    const sh = Lab.sheet(stage === 'chaos' ? '⚡ Chaos results' : '📊 Run results', body, { cls: 'result-sheet' });
  }

  R.debrief = (main, c) => {
    const wrap = h('div', { class: 'debrief' });
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    const panel = h('div', { class: 'tab-panel' });
    const next = h('button', { class: 'btn primary', type: 'button' }, 'Continue →');
    const foot = h('div', { class: 'debrief-foot' }, h('p', { class: 'summary' }, '💡 ', c.debrief.summary), next);
    wrap.append(tabs, panel, foot);
    main.append(wrap);
    let ro = null;

    const yours = savedDesign(c);
    const spec = Lab.chaosSpec(c);
    const runOf = (d) => Lab.simulate(d, spec.scenario).summary;

    const views = {
      'Reference design': () => {
        const cvBox = h('div', { class: 'ref-canvas' });
        const ys = runOf(yours);
        const rs = runOf(c.reference);
        const row = (k, a, b) => h('tr', null, h('th', null, k), h('td', null, a), h('td', null, b));
        const table = h('table', { class: 'compare' },
          h('thead', null, h('tr', null, h('th', null, 'Under chaos'), h('th', null, 'Yours'), h('th', null, 'Reference'))),
          h('tbody', null,
            row('p99', Lab.ms(ys.p99), Lab.ms(rs.p99)),
            row('Errors', Lab.pct(ys.err), Lab.pct(rs.err)),
            row('Availability', Lab.nines(ys.availability), Lab.nines(rs.availability)),
            row('Cost', Lab.money(ys.cost) + '/mo', Lab.money(rs.cost) + '/mo')));
        panel.append(h('div', { class: 'ref' }, cvBox, h('div', { class: 'ref-side' }, table,
          h('p', { class: 'muted small' }, 'Different can still be right. Compare where your money and your milliseconds go.'))));
        ro = new Lab.Canvas(cvBox, { design: c.reference, readOnly: true });
      },
      'Trade-offs': () => {
        panel.append(h('div', { class: 'trade-grid' }, ...c.debrief.tradeoffs.map((t) => h('div', { class: 'trade' },
          h('b', null, t.title), h('div', { class: 'ab' }, h('p', null, h('span', { class: 'tag a' }, 'A'), t.a), h('p', null, h('span', { class: 'tag b' }, 'B'), t.b))))));
      },
      'Interview script': () => {
        panel.append(h('div', { class: 'script' }, h('p', { class: 'muted small' }, 'How to walk through this in a 45-minute interview:'),
          h('ol', null, ...c.debrief.interview.map((t) => h('li', null, t)))));
      },
    };
    const names = Object.keys(views);
    const show = (name) => {
      if (ro) { ro.destroy(); ro = null; }
      panel.replaceChildren();
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.textContent === name)));
      views[name]();
      panel.scrollTop = 0;
    };
    names.forEach((n) => tabs.append(h('button', { type: 'button', role: 'tab', onclick: () => show(n) }, n)));
    show(names[0]);
    next.addEventListener('click', () => { complete(c, 'debrief', XP.debrief, next); goNext(c, 'debrief'); });
    return () => { if (ro) ro.destroy(); };
  };

  R.recap = (main, c) => {
    const first = complete(c, 'recap', XP.recap);
    setSteps(c, 'recap');
    Lab.store.card(c.card.id);
    const stars = Lab.store.starCount(c.id);
    const st = Lab.store.get(c.id).stars || {};
    const flip = h('button', { class: 'flash', type: 'button', 'aria-label': 'Flip the card' },
      h('span', { class: 'face front' }, h('i', null, 'Concept card · tap to flip'), h('b', null, c.card.front)),
      h('span', { class: 'face back' }, h('i', null, c.title), h('span', null, c.card.back)));
    flip.addEventListener('click', () => { Lab.sfx.flip(); flip.classList.toggle('flipped'); });
    const live = Lab.CASES.filter((x) => !x.soon);
    const idx = live.findIndex((x) => x.id === c.id);
    const nextCase = live[idx + 1];
    const box = h('div', { class: 'fit' }, h('div', { class: 'card recap' },
      h('span', { class: 'kicker' }, first ? 'Case complete' : 'Recap'),
      h('h2', null, c.icon + ' ' + c.title),
      h('div', { class: 'star-row' },
        h('span', { class: st.pass ? 'on' : '' }, '★ SLOs met'),
        h('span', { class: st.budget ? 'on' : '' }, '★ Under budget'),
        h('span', { class: st.chaos ? 'on' : '' }, '★ Survived chaos')),
      flip,
      h('p', { class: 'muted small' }, stars < 3 ? 'Missing a star? Jump back to Design and tune it. Your canvas is saved.' : 'Three stars. That design would hold up in production.'),
      h('div', { class: 'row-end' },
        h('a', { class: 'btn', href: '#/' }, 'Back to the lab'),
        nextCase ? h('a', { class: 'btn primary', href: '#/case/' + nextCase.id }, 'Next: ' + nextCase.title + ' →') : h('a', { class: 'btn primary', href: '#/sandbox' }, 'Try the sandbox 🧪'))));
    main.append(box);
    Lab.autoFit(box);
    if (first) { Lab.sfx.cheer(); setTimeout(() => flip.classList.add('flipped'), 900); }
  };

  /* ---------- view ---------- */
  Lab.views.case = {
    async mount(main, params) {
      let c;
      try { c = await Lab.loadCase(params.id); } catch (e) {
        main.append(h('div', { class: 'fit' }, h('div', { class: 'card' }, h('h2', null, 'Case not found'), h('p', null, String(e.message)), h('a', { class: 'btn', href: '#/' }, '← Back to the lab'))));
        return null;
      }
      if (!main.isConnected) return null;
      const open = unlockedIndex(c);
      const done = Lab.store.get(c.id).done;
      let stage = params.stage;
      const i = c.stages.indexOf(stage);
      if (i < 0 || (i > open && !done[stage])) {
        location.replace(stageHref(c.id, c.stages[open]));
        return null;
      }
      document.title = c.title + ' · ' + Lab.STAGES[stage].name + ' — System Lab';
      Lab.$('#title').textContent = c.title;
      setSteps(c, stage);
      main.dataset.stage = stage;
      return R[stage](main, c) || null;
    },
  };
  Lab.views.case.unlockedIndex = unlockedIndex;
})(window);
