/* System Lab — hub: a course-style syllabus. One scrolling list of every case, grouped by world, with a Resume card on top. No popups. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  function caseState(meta) {
    if (meta.soon) return { stars: 0, done: false, started: false, steps: 0 };
    const st = Lab.store.get(meta.id);
    const steps = Object.keys(st.done || {}).length;
    return { stars: Lab.store.starCount(meta.id), done: !!(st.done || {}).recap, started: steps > 0, steps };
  }

  function nextUp() {
    const live = Lab.CASES.filter((c) => !c.soon);
    return live.find((c) => caseState(c).started && !caseState(c).done) || live.find((c) => !caseState(c).done) || null;
  }

  const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const css = (el, vars) => { Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, v)); return el; };

  function worldStats(w) {
    const cases = Lab.CASES.filter((c) => c.world === w.id);
    const live = cases.filter((c) => !c.soon);
    const done = live.filter((c) => caseState(c).done).length;
    const stars = live.reduce((a, c) => a + Lab.store.starCount(c.id), 0);
    return { cases, live, done, stars, pct: live.length ? done / live.length : 0 };
  }

  function bar(pct) {
    return css(h('span', { class: 'syl-bar', 'aria-hidden': 'true' }, h('i')), { '--p': Math.round(pct * 100) + '%' });
  }

  function resumeCard(up) {
    if (!up) {
      return h('div', { class: 'syl-resume done' },
        h('div', { class: 'kicker' }, '🏁 All cases finished'),
        h('b', { class: 'syl-r-title' }, 'Every case is done'),
        h('p', { class: 'syl-r-sub' }, 'Replay any case to chase missing stars, or build freely in the sandbox.'),
        h('a', { class: 'btn primary', href: '#/sandbox' }, '🧪 Open sandbox'));
    }
    const w = Lab.WORLDS.find((x) => x.id === up.world);
    const st = caseState(up);
    return h('div', { class: 'syl-resume' },
      h('div', { class: 'kicker' }, (st.started ? 'Continue where you left off' : 'Start here') + ' · ' + w.icon + ' ' + w.name),
      h('b', { class: 'syl-r-title' }, up.title),
      h('p', { class: 'syl-r-sub' }, up.tag + (st.started ? ' · ' + st.steps + ' stage' + (st.steps === 1 ? '' : 's') + ' done' : '')),
      h('a', { class: 'btn primary syl-go', href: '#/case/' + up.id }, st.started ? '▶ Resume' : '▶ Start'));
  }

  function row(c, num, up) {
    const st = caseState(c);
    const isNext = up && up.id === c.id;
    const status = c.soon ? 'soon' : st.done ? 'done' : st.started ? 'wip' : 'todo';
    const mark = { soon: '🔒', done: '✓', wip: '●', todo: '○' }[status];
    const note = c.soon ? 'Coming soon' : st.done ? '' : st.started ? 'In progress' : '';
    const label = c.title + ', ' + (c.soon ? 'coming soon' : (st.done ? 'finished' : st.started ? 'in progress' : 'not started') + ', ' + st.stars + ' of 3 stars');
    const kids = [
      h('span', { class: 'syl-mark', 'aria-hidden': 'true' }, mark),
      h('span', { class: 'syl-num', 'aria-hidden': 'true' }, num),
      h('span', { class: 'syl-txt' }, h('b', null, c.title), h('small', null, c.tag)),
      isNext ? h('span', { class: 'syl-pill next' }, st.started ? 'Resume ▶' : 'Next ▶') : note ? h('span', { class: 'syl-pill ' + status }, note) : null,
      c.soon ? null : h('span', { class: 'syl-stars' + (st.stars ? '' : ' none'), 'aria-hidden': 'true' }, starText(st.stars)),
    ];
    const cls = 'syl-row ' + status + (isNext ? ' is-next' : '');
    return h('li', null, c.soon
      ? h('div', { class: cls, 'aria-disabled': 'true', 'aria-label': label }, ...kids)
      : h('a', { class: cls, href: '#/case/' + c.id, 'aria-label': label }, ...kids));
  }

  Lab.views.hub = {
    mount(main) {
      document.title = 'System Lab — Simran Bansal Playground';
      Lab.$('#title').textContent = 'System Lab';
      Lab.$('#steps').replaceChildren();
      const up = nextUp();
      const data = Lab.store.data();
      const live = Lab.CASES.filter((c) => !c.soon);
      const totalStars = live.reduce((a, c) => a + Lab.store.starCount(c.id), 0);
      const totalDone = live.filter((c) => caseState(c).done).length;

      /* Sections: one per world, header sticks while its cases scroll by */
      const sections = Lab.WORLDS.map((w, i) => {
        const s = worldStats(w);
        const sec = h('section', { class: 'syl-sec', id: 'world-' + w.id, 'aria-labelledby': 'wh-' + w.id },
          h('header', { class: 'syl-h' },
            h('span', { class: 'syl-h-ico', 'aria-hidden': 'true' }, w.icon),
            h('span', { class: 'syl-h-txt' },
              h('h3', { id: 'wh-' + w.id }, h('span', { class: 'syl-h-n' }, String(i + 1).padStart(2, '0')), w.name),
              h('small', null, w.blurb)),
            h('span', { class: 'syl-h-meta' }, bar(s.pct), h('small', null, s.done + '/' + s.live.length + ' · ★' + s.stars))),
          h('ol', { class: 'syl-items' }, ...s.cases.map((c, j) => row(c, (i + 1) + '.' + (j + 1), up))));
        return css(sec, { '--i': i });
      });

      /* World index: jump buttons (scroll inside the page, no hash change) */
      const index = h('nav', { class: 'syl-index', 'aria-label': 'Jump to a world' }, ...Lab.WORLDS.map((w, i) => {
        const s = worldStats(w);
        const b = h('button', { type: 'button', class: 'syl-jump' + (up && up.world === w.id ? ' cur' : '') },
          h('span', { class: 'syl-j-ico', 'aria-hidden': 'true' }, w.icon),
          h('span', { class: 'syl-j-name' }, w.name),
          h('span', { class: 'syl-j-meta' }, s.done + '/' + s.live.length),
          bar(s.pct));
        b.addEventListener('click', () => {
          sections[i].scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
          const first = sections[i].querySelector('a.syl-row');
          if (first) first.focus({ preventScroll: true });
        });
        return b;
      }));

      const side = h('aside', { class: 'syl-side' },
        h('div', { class: 'hub-head' },
          h('h2', null, 'Build it. ', h('span', { class: 'grad' }, 'Break it. Fix it.')),
          h('p', null, 'Each case gives you a product brief. Drag components onto a canvas, wire them up, send simulated traffic, then survive chaos.')),
        resumeCard(up),
        h('div', { class: 'hub-actions' },
          h('a', { class: 'btn', href: '#/sandbox' }, '🧪 Sandbox'),
          h('a', { class: 'btn ai-btn', href: '#/ai', title: 'AI-written design challenges (beta)' }, '🤖 AI Lab', h('span', { class: 'beta' }, 'beta')),
          h('span', { class: 'chip' }, '✓ ' + totalDone + ' / ' + live.length),
          h('span', { class: 'chip' }, '★ ' + totalStars + ' / ' + live.length * 3),
          h('span', { class: 'chip' }, '🃏 ' + (data.cards || []).length + ' cards')),
        index);

      const box = h('div', { class: 'hub syl' }, side, h('div', { class: 'syl-list' }, ...sections));
      main.append(box);
    },
  };
})(window);
