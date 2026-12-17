/* World 21 signature game · Socks Before Shoes (Course Schedule)
   Only things waiting for NOTHING can go next. Finishing one frees up its followers. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { graph, panel, scene } = Boards;

  function ring(n) {
    return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { id: i, x: 300 + Math.cos(a) * 140, y: 170 + Math.sin(a) * 125 }; });
  }

  async function dress(nodes0, edges, title) {
    const nodes = nodes0.map((n) => ({ ...n }));
    const G = graph(nodes.map((n) => ({ ...n })), edges, { directed: true, W: 600, H: 340 });
    const P = panel([['order', '📝 Order', '—']]);
    scene(title, G.el, P.el);
    const name = (id) => { const n = nodes.find((x) => x.id === id); return n.label !== undefined ? n.label : String(id); };
    const indeg = {};
    nodes.forEach((n) => { indeg[n.id] = 0; });
    edges.forEach(([, b]) => { indeg[b]++; });
    const tagAll = () => nodes.forEach((n) => { if (!n.done) G.tag(n.id, indeg[n.id] ? `waits ${indeg[n.id]}` : 'ready!'); });
    tagAll();
    const order = [];
    for (;;) {
      const left = nodes.filter((n) => !n.done);
      if (!left.length) break;
      const ready = left.filter((n) => !indeg[n.id]);
      if (!ready.length) {
        say(`Uh-oh: <b>everyone left is waiting</b> for someone else.`);
        await Kit.ask('Can we finish everything?', [{ label: 'No: there\'s a loop 🔄', value: 'n', ok: true }, { label: 'Yes, just pick one', value: 'y', hint: 'Every item left waits for another item that is also left.' }]);
        left.forEach((n) => G.mark(n.id, 'dim'));
        return false;
      }
      say(order.length ? 'Who is <b>ready</b> now (waiting for nothing)? Tap one.' : 'Tap something that is <b>waiting for nothing</b>.');
      const v = await Kit.ask('', left.map((n) => ({
        label: name(n.id), value: n.id, spot: true, ok: !indeg[n.id],
        hint: `${name(n.id)} still waits for: ${edges.filter(([a, b]) => b === n.id && !nodes.find((x) => x.id === a).done).map(([a]) => name(a)).join(', ')}.`,
      })));
      const node = nodes.find((n) => n.id === v);
      node.done = true;
      order.push(name(v));
      G.mark(v, 'good');
      G.tag(v, `#${order.length}`);
      edges.forEach(([a, b]) => { if (a === v) { indeg[b]--; const e = G.edge(a, b); if (e) e.line.classList.add('dim'); } });
      tagAll();
      P.set('order', order.join(' → '));
      await sleep(150);
    }
    say(`All done in a valid order! ${Kit.vibe()}`);
    Kit.burstAt(G.el, 22);
    return true;
  }

  const CLOTHES = [
    { id: 0, label: '🩲', x: 90, y: 60 }, { id: 1, label: '🧦', x: 90, y: 170 }, { id: 2, label: '👕', x: 90, y: 280 },
    { id: 3, label: '👖', x: 300, y: 60 }, { id: 4, label: '🧥', x: 300, y: 280 }, { id: 5, label: '👟', x: 510, y: 120 },
  ];
  const CLOTHES_E = [[0, 3], [3, 5], [1, 5], [2, 4]];
  const EGG = [{ id: 0, label: '🐔', x: 150, y: 80 }, { id: 1, label: '🥚', x: 150, y: 270 }, { id: 2, label: '🍳', x: 420, y: 270 }, { id: 3, label: '🧺', x: 420, y: 80 }];
  const EGG_E = [[0, 1], [1, 0], [1, 2]];

  async function play() {
    await Kit.banner('👟 Socks Before Shoes', 'Arrows mean "this first". Each item counts how many things it is <b>waiting for</b>. Only items waiting for nothing can go next!', "Let's get dressed ➡️", '🧦');
    Kit.round(1, 3, 'Round 1 of 3 · getting dressed');
    await dress(CLOTHES, CLOTHES_E, '👕 Arrows point from "before" to "after"');
    say('Finishing an item makes its followers wait <b>one less</b>. Zero? They\'re ready!');
    await Kit.next('Next ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · chicken and egg');
    await dress(EGG, EGG_E, '🐔 Chicken needs egg, egg needs chicken…');
    say('A <b>loop</b> means nobody in it ever reaches zero. Course Schedule asks exactly this: can you finish?');
    await Kit.next('Courses ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · real courses');
    await dress(ring(5), [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], '📚 Courses 0–4');
    say('Count how many you could take. All of them → true. Some stuck → false (loop).');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [
    [[4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [4, [[0, 1], [1, 2], [2, 1], [3, 0]]]],
    [[5, [[0, 4], [4, 1], [1, 2], [3, 2]]], [3, [[0, 1], [1, 2], [2, 0]]]],
    [[5, [[2, 0], [2, 1], [0, 3], [1, 3], [3, 4]]], [4, [[0, 1], [1, 3], [3, 2], [2, 1]]]],
  ];
  async function boss(attempt) {
    const s = SETS[attempt % 3];
    for (let i = 0; i < s.length; i++) {
      const [n, e] = s[i];
      Kit.round(i + 1, s.length, `👾 Schedule ${i + 1} of ${s.length}`);
      await dress(ring(n), e, `👾 ${n} courses`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('topo-sort/course-schedule', { play, boss, art: () => Art.badge('👟', 'topo-sort-sig') });
})();
