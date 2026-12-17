/* System Lab — hub: worlds as tiles, cases in a sheet, continue + sandbox. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  function caseState(meta) {
    if (meta.soon) return { label: 'Coming soon', stars: 0, done: false, started: false };
    const st = Lab.store.get(meta.id);
    const done = Object.keys(st.done || {}).length;
    return { stars: Lab.store.starCount(meta.id), done: !!(st.done || {}).recap, started: done > 0 };
  }

  function nextUp() {
    const live = Lab.CASES.filter((c) => !c.soon);
    return live.find((c) => caseState(c).started && !caseState(c).done) || live.find((c) => !caseState(c).done) || null;
  }

  function worldSheet(w) {
    const cases = Lab.CASES.filter((c) => c.world === w.id);
    const list = h('div', { class: 'case-list' }, ...cases.map((c) => {
      const st = caseState(c);
      const inner = [
        h('span', { class: 'cr-ico' }, c.soon ? '🔒' : st.done ? '✅' : '▶'),
        h('span', { class: 'cr-txt' }, h('b', null, c.title), h('small', null, c.tag)),
        c.soon ? h('span', { class: 'chip soon' }, 'Soon') : h('span', { class: 'stars' }, '★'.repeat(st.stars) + '☆'.repeat(3 - st.stars)),
      ];
      return c.soon ? h('div', { class: 'case-row soon', 'aria-disabled': 'true' }, ...inner) : h('a', { class: 'case-row', href: '#/case/' + c.id, onclick: () => Lab.closeSheets() }, ...inner);
    }));
    Lab.sheet(w.icon + ' ' + w.name, h('div', null, h('p', { class: 'muted' }, w.blurb), list));
  }

  Lab.views.hub = {
    mount(main) {
      document.title = 'System Lab — Simran Bansal Playground';
      Lab.$('#title').textContent = 'System Lab';
      Lab.$('#steps').replaceChildren();
      const up = nextUp();
      const data = Lab.store.data();
      const totalStars = Lab.CASES.filter((c) => !c.soon).reduce((a, c) => a + Lab.store.starCount(c.id), 0);
      const liveCount = Lab.CASES.filter((c) => !c.soon).length;

      const head = h('div', { class: 'hub-head' },
        h('h2', null, 'Build it. ', h('span', { class: 'grad' }, 'Break it. Fix it.')),
        h('p', null, 'Each case gives you a product brief. Drag components onto a canvas, wire them up, send simulated traffic, then survive chaos.'),
        h('div', { class: 'hub-actions' },
          up ? h('a', { class: 'btn primary', href: '#/case/' + up.id }, (caseState(up).started ? '▶ Continue: ' : '▶ Start: ') + up.title) : h('span', { class: 'chip' }, 'All live cases done 🎉'),
          h('a', { class: 'btn', href: '#/sandbox' }, '🧪 Sandbox'),
          h('span', { class: 'chip' }, '★ ' + totalStars + ' / ' + liveCount * 3),
          h('span', { class: 'chip' }, '🃏 ' + (data.cards || []).length + ' cards')));

      const grid = h('div', { class: 'worlds' }, ...Lab.WORLDS.map((w, i) => {
        const cases = Lab.CASES.filter((c) => c.world === w.id);
        const live = cases.filter((c) => !c.soon);
        const stars = live.reduce((a, c) => a + Lab.store.starCount(c.id), 0);
        const t = h('button', { class: 'world' + (live.length ? '' : ' dim'), type: 'button', style: { '--i': i } },
          h('span', { class: 'w-ico' }, w.icon),
          h('span', { class: 'w-name' }, w.name),
          h('span', { class: 'w-blurb' }, w.blurb),
          h('span', { class: 'w-meta' }, live.length ? live.length + ' case' + (live.length > 1 ? 's' : '') + (cases.length > live.length ? ' · ' + (cases.length - live.length) + ' soon' : '') : cases.length + ' coming soon',
            live.length ? h('span', { class: 'stars' }, ' ★ ' + stars + '/' + live.length * 3) : null));
        t.addEventListener('click', () => worldSheet(w));
        return t;
      }));
      const box = h('div', { class: 'hub' }, head, grid);
      main.append(box);
      Lab.autoFit(box, 0.6);
    },
  };
})(window);
