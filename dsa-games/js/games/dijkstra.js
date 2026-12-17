/* World 22 signature game · Ice-Cream Truck (Network Delay Time)
   Always drive to the CLOSEST town you haven't locked in yet. Its time can never get better. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { graph, panel, num, scene } = Boards;

  async function truck(nodes, edges, src, mode, title) {
    const G = graph(nodes.map((n) => ({ ...n })), edges, { directed: true, W: 620, H: 360 });
    const P = panel([['locked', '🔒 Locked towns', 0]]);
    scene(title, G.el, P.el);
    const dist = {};
    nodes.forEach((n) => { dist[n.id] = Infinity; G.tag(n.id, '∞'); });
    dist[src] = 0;
    G.tag(src, '0 min');
    const locked = new Set();
    for (;;) {
      const open = nodes.filter((n) => !locked.has(n.id));
      const reach = open.filter((n) => dist[n.id] < Infinity);
      if (!reach.length) break;
      const min = Math.min(...reach.map((n) => dist[n.id]));
      say(locked.size ? 'Tap the <b>closest</b> town that isn\'t locked 🔒 yet.' : `The truck starts at town <b>${src}</b> (0 min). Tap it to lock it in.`);
      const u = await Kit.ask('', open.map((n) => ({
        label: String(n.id), value: n.id, spot: true, ok: dist[n.id] === min,
        hint: dist[n.id] === Infinity ? 'No road has reached it yet (∞).' : `There's a closer town: ${min} min.`,
      })));
      locked.add(u);
      G.mark(u, 'gold');
      P.set('locked', locked.size);
      for (const e of G.edges) {
        if (e.a !== u || locked.has(e.b)) continue;
        const nd = dist[u] + e.w;
        e.line.classList.add('on');
        if (mode === 'guided') {
          say(`Road ${u} → ${e.b} takes ${e.w} min. Arriving through ${u} takes…?`);
          await num('', nd, `${dist[u]} + ${e.w}`, [e.w, dist[u]]);
        }
        if (nd < dist[e.b]) {
          dist[e.b] = nd;
          G.tag(e.b, `${nd} min`);
          G.mark(e.b, 'on');
          if (mode === 'guided') say(`Better than before! Town ${e.b} now says <b>${nd}</b>.`);
        } else if (mode === 'guided') say(`${nd} is not better than ${dist[e.b]}: keep the old time.`);
        await sleep(mode === 'guided' ? 400 : 200);
      }
    }
    const missed = nodes.filter((n) => !locked.has(n.id));
    if (missed.length) {
      missed.forEach((n) => G.mark(n.id, 'dim'));
      say(`No road ever reaches town ${missed.map((n) => n.id).join(', ')}!`);
      await num('So the answer is…', -1, 'Someone never gets ice cream → −1.', [Math.max(...[...locked].map((id) => dist[id]))]);
      return -1;
    }
    const ans = Math.max(...nodes.map((n) => dist[n.id]));
    say('Everyone is locked in. When does the <b>last</b> town get ice cream?');
    await num('', ans, 'The biggest locked time.', [nodes.reduce((s, n) => s + dist[n.id], 0), min2(nodes, dist)]);
    Kit.burstAt(G.el, 22);
    return ans;
  }
  const min2 = (nodes, dist) => Math.min(...nodes.map((n) => dist[n.id]).filter((d) => d > 0));

  const MAP1 = [{ id: 1, x: 70, y: 180 }, { id: 2, x: 260, y: 60 }, { id: 3, x: 260, y: 300 }, { id: 4, x: 450, y: 180 }, { id: 5, x: 570, y: 60 }];
  const MAP1_E = [[1, 2, 4], [1, 3, 1], [3, 2, 2], [2, 4, 1], [3, 4, 5], [4, 5, 3]];
  const MAP2 = [{ id: 1, x: 90, y: 90 }, { id: 2, x: 320, y: 90 }, { id: 3, x: 320, y: 280 }, { id: 4, x: 550, y: 180 }];
  const MAP2_E = [[1, 2, 2], [1, 3, 6], [2, 3, 3], [4, 3, 1]];

  async function play() {
    await Kit.banner('🍦 Ice-Cream Truck', 'The truck delivers along one-way roads. Each town writes down its best arrival time. Always drive to the <b>closest town</b> not locked in yet!', "Let's drive ➡️", '🚚');
    Kit.round(1, 3, 'Round 1 of 3 · you do the math');
    await truck(MAP1, MAP1_E, 1, 'guided', '🍦 From town 1');
    say('Town 2 first said 4 min, then found a faster way through town 3 (3 min). Locking the closest first makes that safe.');
    await Kit.next('Next map ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · a lonely town');
    await truck(MAP2, MAP2_E, 1, 'quick', '🍦 From town 1 (one-way roads!)');
    say('Roads are one-way: town 4 can send ice cream out, but nobody can reach it.');
    await Kit.next('Last map ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · start elsewhere');
    await truck(MAP1, MAP1_E.concat([[5, 1, 2]]), 3, 'quick', '🍦 From town 3');
    say('A <b>min-heap</b> hands you the closest town instantly. That\'s Dijkstra: O(E log V).');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [
    [MAP1, [[1, 2, 2], [1, 3, 5], [2, 3, 1], [3, 4, 2], [2, 4, 6], [4, 5, 1]], 1],
    [MAP2, [[2, 1, 1], [2, 3, 4], [1, 3, 2], [3, 4, 3], [1, 4, 7]], 2],
    [MAP1, [[3, 1, 2], [1, 2, 3], [3, 2, 6], [2, 5, 2], [4, 5, 1]], 3],
  ];
  async function boss(attempt) {
    for (let i = 0; i < 2; i++) {
      const [nodes, e, src] = SETS[(attempt + i) % 3];
      Kit.round(i + 1, 2, `👾 Delivery ${i + 1} of 2`);
      await truck(nodes, e, src, 'quick', `👾 From town ${src}`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('dijkstra/network-delay', { play, boss, art: () => Art.badge('🍦', 'dijkstra-sig') });
})();
