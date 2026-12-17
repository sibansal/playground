/* System Lab — deck: concept cards earned from finished cases. Tap to flip. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  Lab.views.deck = {
    async mount(main) {
      document.title = 'Cards — System Lab';
      Lab.$('#title').textContent = 'Concept cards';
      Lab.$('#steps').replaceChildren();
      const earned = Lab.store.data().cards || [];
      const live = Lab.CASES.filter((c) => !c.soon);
      const cases = [];
      for (const m of live) { try { cases.push(await Lab.loadCase(m.id)); } catch (e) { /* skip */ } }
      if (!main.isConnected) return null;
      const cards = cases.filter((c) => earned.includes(c.card.id));
      const box = h('div', { class: 'deck' });
      if (!cards.length) {
        box.append(h('div', { class: 'card empty-deck' }, h('span', { class: 'big-ico' }, '🃏'), h('h2', null, 'No cards yet'),
          h('p', { class: 'muted' }, 'Finish a case study to earn its concept card. Review them here before interviews.'),
          h('a', { class: 'btn primary', href: '#/' }, 'Pick a case')));
      } else {
        box.append(h('p', { class: 'muted small deck-tip' }, cards.length + ' of ' + live.length + ' cards · tap a card to flip it'),
          h('div', { class: 'deck-grid' }, ...cards.map((c) => {
            const f = h('button', { class: 'flash small', type: 'button', 'aria-label': 'Flip: ' + c.card.front },
              h('span', { class: 'face front' }, h('i', null, c.icon + ' ' + c.title), h('b', null, c.card.front)),
              h('span', { class: 'face back' }, h('i', null, c.title), h('span', null, c.card.back)));
            f.addEventListener('click', () => { Lab.sfx.flip(); f.classList.toggle('flipped'); });
            return f;
          })));
      }
      main.append(box);
      return null;
    },
  };
})(window);
