/* World 14 signature game · Lunch Line Merge (Merge k Sorted Lists)
   Only the FRONT of each line can be next. Pick the smallest front, every time. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { row, panel, scene, rand } = Boards;

  async function merge(lines, title) {
    const rows = lines.map((L, r) => row(L.map((v, i) => ({ ico: '🧒', val: v, choice: `${r}-${i}` })), { gap: 6, w: 46 }));
    const P = panel([['out', '🍱 Lunch order', '—']]);
    const kids = [];
    rows.forEach((R, r) => kids.push(h('div', { class: 'gm-note' }, `Line ${r + 1}`), R.el));
    scene(title, ...kids, P.el);
    const ptr = lines.map(() => 0);
    const out = [];
    for (;;) {
      const fronts = lines.map((L, r) => (ptr[r] < L.length ? L[ptr[r]] : null));
      const live = fronts.filter((v) => v !== null);
      if (!live.length) break;
      const min = Math.min(...live);
      rows.forEach((R, r) => { R.clear('on'); if (fronts[r] !== null) R.mark(ptr[r], 'on'); });
      say(live.length > 1 ? `Fronts: <b>${live.join(', ')}</b>. Tap the smallest front kid.` : 'Only one line left: tap its front kid.');
      const opts = [];
      lines.forEach((L, r) => L.forEach((v, i) => opts.push({ label: String(v), value: `${r}-${i}`, spot: true, ok: i === ptr[r] && v === min, hint: i === ptr[r] ? `${v} isn't the smallest front.` : 'Only the <b>front</b> kid of a line can go next.' })));
      const pickVal = await Kit.ask('', opts);
      const r = Number(String(pickVal).split('-')[0]);
      rows[r].mark(ptr[r], 'on', false);
      rows[r].mark(ptr[r], 'gone');
      out.push(lines[r][ptr[r]]);
      ptr[r]++;
      P.set('out', out.join(' → '));
      await sleep(100);
    }
    Kit.burstAt(P.el, 22);
    say(`One sorted line: <b>${out.join(', ')}</b>. ${Kit.vibe()}`);
  }

  const sortedLine = (n) => Array.from({ length: n }, () => rand(1, 15)).sort((a, b) => a - b);

  async function play() {
    await Kit.banner('🍱 Lunch Line Merge', 'Three lunch lines, each sorted by number. Merge them into <b>one</b> sorted line. Only the <b>front</b> kids can move!', "Let's merge ➡️", '🍱');
    Kit.round(1, 3, 'Round 1 of 3 · LeetCode lines');
    await merge([[1, 4, 5], [1, 3, 4], [2, 6]], '🍱 Three lines');
    await Kit.next('Think ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · the helper');
    say('A <b>min-heap</b> holds just the front kid of each line, so the smallest front pops out instantly.');
    await Kit.ask('With 3 lines, how many kids sit in the heap at once (at most)?', Kit.shuffle([{ label: '3: one per line', value: '3', ok: true }, { label: 'Every kid', value: 'all', hint: 'Only the fronts can be next.' }, { label: '1', value: '1', hint: 'We need to compare all fronts.' }]));
    await Kit.next('Last merge ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · four lines');
    await merge([[2, 9], [1, 7, 8], [4, 5], [3, 10]], '🍱 Four lines');
    say('Pop the smallest front, then push that line\'s <b>next</b> kid. k lines → each pick costs only O(log k).');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 2; i++) {
      Kit.round(i + 1, 2, `👾 Merge ${i + 1} of 2`);
      const lines = [sortedLine(2), sortedLine(3), sortedLine(2)];
      await merge(lines, `👾 ${lines.length} lines`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('k-way-merge/merge-k-lists', { play, boss, art: () => Art.badge('🍱', 'k-way-merge-sig') });
})();
