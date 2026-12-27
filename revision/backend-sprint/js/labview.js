/* One simulation as a component: pick the settings, run it, see what happens. onRun(ok) reports each run. */
(function (g) {
  'use strict';
  function view(lab, kit, onRun) {
    const { h, tableEl } = kit;
    const sql = lab.kind === 'sql';
    const controls = sql ? Object.entries(lab.slots).map(([key, options]) => ({ key, label: key + ' clause', options })) : lab.controls;
    const picks = {};
    const goal = sql ? lab.run(lab.answer) : null;
    const out = h('div', { 'aria-live': 'polite' });
    const select = (c) => h('select', { 'aria-label': c.label, onchange: (e) => { picks[c.key] = e.target.value === '?' ? undefined : e.target.value; out.replaceChildren(); } },
      h('option', { value: '?' }, '▾ choose'), c.options.map((o) => h('option', { value: o }, o || '(nothing)')));
    const form = sql
      ? h('pre', null, lab.sql.split(/(\[\[\w+\]\])/).map((part) => { const m = part.match(/^\[\[(\w+)\]\]$/); return m ? select(controls.find((c) => c.key === m[1])) : part; }))
      : h('div', { class: 'controls' }, controls.map((c) => h('label', null, h('span', null, c.label), select(c))));
    const run = () => {
      if (controls.some((c) => picks[c.key] === undefined)) { out.replaceChildren(h('p', { class: 'verdict no' }, 'Fill every blank first.')); return; }
      const res = lab.run(picks);
      const ok = sql ? g.Sim.same(res, goal, lab.ordered) : res.ok;
      onRun(ok);
      out.replaceChildren(...[
        h('p', { class: 'verdict ' + (ok ? 'ok' : 'no') }, ok ? 'Solved ✓' : 'Not yet. Change something and run it again.'),
        sql ? h('div', { class: 'tables' }, tableEl('your result', res), ok ? null : tableEl('goal', goal))
          : h('ol', { class: 'log' }, res.log.map((l, i) => h('li', { class: l.cls || null, style: `animation-delay:${i * 200}ms` }, l.text))),
        ok ? h('p', { class: 'say' }, '🃏 ' + lab.lesson) : null,
      ].filter(Boolean));
    };
    return h('div', null,
      h('p', null, '🎯 ' + lab.goal),
      sql ? h('div', { class: 'tables' }, Object.entries(lab.tables).map(([name, t]) => tableEl(name, t))) : null,
      form, h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: run }, sql ? '▶ Run query' : '▶ Run simulation')), out);
  }
  g.LabView = view;
})(window);
