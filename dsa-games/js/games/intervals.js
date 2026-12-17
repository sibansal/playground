/* World 10 signature game · Nap Merger (Merge Intervals)
   Sort naps by start. If the next nap starts before the last one ends, glue them together. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, panel, num, scene, rand } = Boards;
  const fmt = ([a, b]) => `${a}–${b}`;

  async function naps(list, mode, title) {
    const sorted = list.slice().sort((x, y) => x[0] - y[0]);
    const T = row(list.map((p) => ({ ico: '😴', val: fmt(p) })), { gap: 6, w: 64 });
    const P = panel([['merged', '🛏️ Merged naps', '—']]);
    scene(title, T.el, P.el);
    const isSorted = list.every((p, i) => p === sorted[i]);
    if (!isSorted) {
      say('These naps are jumbled! What do we do first?');
      await Kit.ask('', [{ label: 'Sort by start time 🔢', value: 's', ok: true }, { label: 'Sort by end time', value: 'e', hint: 'We walk the naps in the order they <b>start</b>.' }, { label: 'Just go in this order', value: 'g', hint: 'An earlier nap might show up later and get missed.' }]);
      sorted.forEach((p, i) => T.set(i, fmt(p)));
      await sleep(300);
    }
    const out = [sorted[0].slice()];
    T.mark(0, 'good');
    P.set('merged', out.map(fmt).join('  '));
    for (let i = 1; i < sorted.length; i++) {
      const [s, e] = sorted[i];
      const last = out[out.length - 1];
      T.mark(i, 'on');
      say(`The last merged nap ends at <b>${last[1]}</b>. This nap starts at <b>${s}</b>.`);
      const overlap = s <= last[1];
      await Kit.ask('Do they touch?', [
        { label: 'Overlap: merge 🤝', value: 'm', ok: overlap, hint: `${s} is after ${last[1]}: there is a gap.` },
        { label: 'Gap: new nap ➕', value: 'n', ok: !overlap, hint: `${s} ≤ ${last[1]}: they overlap (touching counts).` },
      ]);
      if (overlap) {
        if (mode !== 'quick' || e < last[1]) {
          say(`Merged nap ends at the <b>later</b> of ${last[1]} and ${e}.`);
          await num('', Math.max(e, last[1]), `max(${last[1]}, ${e})`, [e, last[1]]);
        }
        last[1] = Math.max(e, last[1]);
      } else out.push([s, e]);
      T.mark(i, 'on', false);
      T.mark(i, 'good');
      P.set('merged', out.map(fmt).join('  '));
      await sleep(150);
    }
    Kit.burstAt(P.el, 20);
    say(`Done: <b>${out.map(fmt).join(', ')}</b>. ${Kit.vibe()}`);
    return out;
  }

  function randNaps(n) {
    const res = [];
    for (let i = 0; i < n; i++) { const a = rand(0, 14); res.push([a, a + rand(1, 4)]); }
    return res;
  }

  async function play() {
    await Kit.banner('😴 Nap Merger', 'The cat napped a lot today. When naps overlap, it was really <b>one long nap</b>. Glue them together!', "Let's merge ➡️", '🐱');
    Kit.round(1, 3, 'Round 1 of 3');
    await naps([[1, 3], [2, 6], [8, 10], [15, 18]], 'guided', '😴 Naps in order');
    await Kit.next('Next day ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · touching naps');
    await naps([[1, 4], [4, 5], [6, 9], [7, 8]], 'guided', '😴 Do touching naps merge?');
    say('[1,4] and [4,5] touch at 4, so they merge. And [7,8] fits <b>inside</b> [6,9], so the end stays 9.');
    await Kit.next('Messy day ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · jumbled');
    await naps([[8, 10], [1, 3], [2, 4], [11, 12]], 'guided', '😴 Jumbled naps');
    say('Sort by start, then each nap either <b>extends</b> the last one or <b>starts a new one</b>.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Day ${i + 1} of 3`);
      const list = randNaps(4 + (i % 2));
      const out = await naps(list, 'quick', `👾 ${list.length} naps`);
      await num('How many naps in the end?', out.length, 'Count the merged list.', [list.length]);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('intervals/merge-intervals', { play, boss, art: () => Art.badge('😴', 'intervals-sig') });
})();
