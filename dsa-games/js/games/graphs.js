/* World 18 signature game · Popular Kid (Find Center of Star Graph)
   Everyone is friends with the center. So the center is in EVERY bracelet, including the first two. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { graph, row, pick, scene, rand } = Boards;

  function starGraph(center, leaves) {
    const nodes = [{ id: center, x: 300, y: 175 }];
    leaves.forEach((v, i) => { const a = (i / leaves.length) * Math.PI * 2 - Math.PI / 2; nodes.push({ id: v, x: 300 + Math.cos(a) * 140, y: 175 + Math.sin(a) * 130 }); });
    return graph(nodes, leaves.map((v) => [center, v]), { W: 600, H: 350 });
  }

  async function bracelets(edges, title, show) {
    const [[a, b], [c, d]] = edges;
    const els = [];
    if (show) els.push(h('div', { class: 'gm-note' }, '📿 All bracelets: ' + edges.map((e) => `[${e.join(',')}]`).join(' ')));
    const R = row([{ ico: '📿', val: a, choice: 'x0' }, { ico: '📿', val: b, choice: 'x1' }, { val: '·', cls: 'dim', choice: 'gap' }, { ico: '📿', val: c, choice: 'x2' }, { ico: '📿', val: d, choice: 'x3' }], { gap: 8, w: 50 });
    scene(title, ...els, h('div', { class: 'gm-note' }, 'Bracelet 1 · Bracelet 2'), R.el);
    const center = a === c || a === d ? a : b;
    say('Only flip the <b>first two</b> bracelets. <b>Tap the kid who is on both.</b>');
    await pick('', [a, b, c, d].map((v, i) => ({ value: 'x' + i, ok: v === center })), 'The center is on <b>every</b> bracelet, so it shows up in both.');
    [a, b, null, c, d].forEach((v, i) => { if (v === center) R.mark(i, 'gold'); });
    Kit.burstAt(R.el, 20);
    say(`Kid <b>${center}</b> is the popular one! ${Kit.vibe()}`);
    return center;
  }

  function makeStar(n) {
    const center = rand(1, n);
    const leaves = Kit.shuffle(Array.from({ length: n }, (_, i) => i + 1).filter((v) => v !== center));
    return leaves.map((v) => (Math.random() < 0.5 ? [center, v] : [v, center]));
  }

  async function play() {
    await Kit.banner('📿 Popular Kid', 'Friendship bracelets connect pairs of kids. One kid is friends with <b>everybody</b>, and nobody else is friends with each other. Who is it?', "Let's find out ➡️", '⭐');
    Kit.round(1, 3, 'Round 1 of 3 · see the whole picture');
    const G = starGraph(3, [1, 2, 4, 5, 6]);
    scene('⭐ A star of friends', G.el);
    say('<b>Tap the kid in the center</b> of the star.');
    await pick('', [1, 2, 3, 4, 5, 6].map((v) => ({ value: v, ok: v === 3 })), 'The one every line touches.');
    G.mark(3, 'gold');
    say('Easy when you see the picture. But a computer only gets a <b>list of bracelets</b>…');
    await Kit.next('Next ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · two bracelets');
    await bracelets([[1, 2], [5, 1], [1, 3], [1, 4]], '📿 [[1,2],[5,1],[1,3],[1,4]]', true);
    say('We never looked at bracelets 3 and 4! Two are enough, because the center is on <b>all</b> of them.');
    await Kit.next('Last ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · tricky order');
    await bracelets([[4, 2], [2, 7], [6, 2]], '📿 [[4,2],[2,7],[6,2]]', true);
    say('No loops, no counting friends: check two bracelets, done. O(1)!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Party ${i + 1} of 3`);
      const e = makeStar(5 + i);
      await bracelets(e, '👾 Find the center', true);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('graphs/star-center', { play, boss, art: () => Art.badge('⭐', 'graphs-sig') });
})();
