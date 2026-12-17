/* World 17 signature game · Zombie Oranges (Rotting Oranges)
   All zombies bite at the same time, one ring per minute: that's BFS level by level. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { grid, panel, num, scene } = Boards;
  const ICON = { 0: '', 1: '🍊', 2: '🧟' };
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function solve(g) {
    g = g.map((r) => r.slice());
    let t = 0;
    for (;;) {
      const nxt = [];
      g.forEach((row, r) => row.forEach((v, c) => { if (v === 1 && D4.some(([dy, dx]) => g[r + dy] && g[r + dy][c + dx] === 2)) nxt.push([r, c]); }));
      if (!nxt.length) break;
      nxt.forEach(([r, c]) => { g[r][c] = 2; });
      t++;
    }
    return g.some((row) => row.includes(1)) ? -1 : t;
  }

  const draw = (g, title) => {
    const G = grid(g.length, g[0].length, (r, c) => ({ text: ICON[g[r][c]], cls: g[r][c] === 0 ? 'dim' : g[r][c] === 2 ? 'on' : '' }), { cell: 52 });
    return G;
  };

  async function crate(g0, title) {
    const g = g0.map((r) => r.slice());
    const G = draw(g, title);
    const P = panel([['t', '⏱️ Minute', 0], ['fresh', '🍊 Fresh left', g.flat().filter((v) => v === 1).length]]);
    scene(title, G.el, P.el);
    let t = 0;
    for (;;) {
      const nxt = [];
      g.forEach((row, r) => row.forEach((v, c) => { if (v === 1 && D4.some(([dy, dx]) => g[r + dy] && g[r + dy][c + dx] === 2)) nxt.push(`${r}-${c}`); }));
      if (!nxt.length) break;
      const left = new Set(nxt);
      say(`⏱️ Minute ${t + 1}: <b>tap every 🍊 next to a 🧟</b>. They all turn at the same time!`);
      while (left.size) {
        const opts = [];
        g.forEach((row, r) => row.forEach((v, c) => { if (v === 1) { const id = `${r}-${c}`; opts.push({ label: id, value: id, spot: true, ok: left.has(id), hint: G.cell(r, c).classList.contains('gold') ? 'Already tapped!' : 'No zombie is touching it yet (up/down/left/right).' }); } }));
        const v = await Kit.ask(left.size === nxt.length ? '' : `${left.size} more this minute…`, opts);
        left.delete(v);
        const [r, c] = v.split('-').map(Number);
        G.cell(r, c).classList.add('gold');
      }
      nxt.forEach((id) => { const [r, c] = id.split('-').map(Number); g[r][c] = 2; G.set(r, c, '🧟', 'on'); });
      t++;
      P.set('t', t);
      P.set('fresh', g.flat().filter((v) => v === 1).length);
      await sleep(350);
    }
    const stuck = g.some((row) => row.includes(1));
    say(stuck ? 'No zombie can reach the last 🍊 ever again!' : 'No fresh oranges left!');
    await num('So the answer is…', stuck ? -1 : t, stuck ? 'If an orange can never turn, the answer is −1.' : 'The number of minutes that passed.', [t, t + 1, -1]);
    return stuck ? -1 : t;
  }

  async function play() {
    await Kit.banner('🧟 Zombie Oranges', 'Every minute, each 🧟 orange bites its fresh neighbors (up, down, left, right). <b>All zombies bite at once.</b> How many minutes until no 🍊 is left?', "Let's watch ➡️", '🍊');
    Kit.round(1, 3, 'Round 1 of 3 · LeetCode crate');
    await crate([[2, 1, 1], [1, 1, 0], [0, 1, 1]], '🍊 A crate of oranges');
    say(`Minute by minute, the zombies spread in <b>rings</b>. ${Kit.vibe()}`);
    await Kit.next('Next crate ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · two zombies');
    await crate([[2, 1, 1, 1, 2], [1, 0, 1, 0, 1]], '🍊 Zombies on both ends');
    say('Two zombies start together, so they spread <b>at the same time</b>: start BFS with <b>all</b> of them in the queue.');
    await Kit.next('Last crate ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · a safe orange?');
    await crate([[2, 1, 1], [0, 1, 1], [1, 0, 1]], '🍊 Is anyone safe?');
    say('BFS goes one ring at a time, so the ring number is the minute. Unreachable 🍊 → −1.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [[[2, 1, 0], [1, 1, 1], [0, 1, 1]], [[1, 1, 2], [0, 1, 1], [1, 0, 1]], [[2, 0, 1], [1, 1, 1], [1, 1, 2]], [[1, 2, 1, 1], [1, 0, 0, 1]], [[0, 1, 2], [1, 1, 1], [2, 1, 0]], [[2, 1, 1, 1], [0, 0, 1, 0]]];
  async function boss(attempt) {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Crate ${i + 1} of 3`);
      const g = SETS[(attempt * 2 + i) % SETS.length];
      scene('👾 Minutes until no 🍊? (−1 if never)', draw(g).el);
      say('Picture the rings spreading. Answer?');
      const ans = solve(g);
      await num('', ans, 'Count the rings, all zombies at once. Unreachable orange → −1.', [ans + 1, ans === -1 ? 3 : -1, ans - 1]);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('bfs/rotting-oranges', { play, boss, art: () => Art.badge('🧟', 'bfs-sig') });
})();
