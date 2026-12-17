/* World 16 signature game · Island Counter (Number of Islands)
   Find new land → count it → flood the WHOLE island so you never count it twice. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { grid, panel, num, scene, rand } = Boards;
  const NUMS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];

  function count(g) {
    const R = g.length; const C = g[0].length; const seen = g.map((r) => r.map(() => false)); let n = 0;
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (g[r][c] !== '1' || seen[r][c]) continue;
      n++;
      const st = [[r, c]]; seen[r][c] = true;
      while (st.length) { const [y, x] = st.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => { const a = y + dy; const b = x + dx; if (a >= 0 && b >= 0 && a < R && b < C && g[a][b] === '1' && !seen[a][b]) { seen[a][b] = true; st.push([a, b]); } }); }
    }
    return n;
  }

  async function explore(g, title) {
    const R = g.length;
    const C = g[0].length;
    const G = grid(R, C, (r, c) => ({ text: g[r][c] === '1' ? '🏝️' : '🌊', cls: g[r][c] === '1' ? '' : 'dim' }), { cell: 48 });
    const P = panel([['n', '🚩 Islands found', 0]]);
    scene(title, G.el, P.el);
    const seen = g.map((r) => r.map(() => false));
    let n = 0;
    for (;;) {
      const left = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (g[r][c] === '1' && !seen[r][c]) left.push(`${r}-${c}`);
      say(n === 0 ? 'Tap any 🏝️ land to start a new island.' : 'Tap land that has <b>no number</b> yet, or say you\'re done.');
      const opts = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const id = `${r}-${c}`;
        opts.push({ label: id, value: id, spot: true, ok: left.includes(id), hint: g[r][c] !== '1' ? 'That\'s water 🌊.' : 'Already counted: it has a number!' });
      }
      opts.push({ label: 'All islands counted ✅', value: 'done', ok: !left.length, hint: 'There\'s still uncounted land!' });
      const v = await Kit.ask('', opts);
      if (v === 'done') break;
      const [r0, c0] = v.split('-').map(Number);
      n++;
      P.set('n', n);
      const st = [[r0, c0]];
      seen[r0][c0] = true;
      while (st.length) {
        const [y, x] = st.pop();
        G.set(y, x, NUMS[(n - 1) % 9], n % 2 ? 'good' : 'gold');
        await sleep(110);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dy, dx]) => {
          const a = y + dy; const b = x + dx;
          if (a >= 0 && b >= 0 && a < R && b < C && g[a][b] === '1' && !seen[a][b]) { seen[a][b] = true; st.push([a, b]); }
        });
      }
      say(`🌊 Flooded island ${n}: every connected land square got the number. ${Kit.vibe()}`);
      await sleep(350);
    }
    say(`<b>${n}</b> island${n === 1 ? '' : 's'}! Each one was counted exactly once.`);
    return n;
  }

  function randGrid(R, C) { return Array.from({ length: R }, () => Array.from({ length: C }, () => (Math.random() < 0.45 ? '1' : '0'))); }
  const G = (rows) => rows.map((s) => s.split(''));

  async function play() {
    await Kit.banner('🏝️ Island Counter', 'Fly over the sea. Each time you spot <b>new land</b>, count it, then explore the <b>whole island</b> (up, down, left, right) so you never count it twice.', "Let's fly ➡️", '🛩️');
    Kit.round(1, 3, 'Round 1 of 3');
    await explore(G(['11000', '11000', '00100', '00011']), '🗺️ Count the islands');
    await Kit.next('Next map ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · sneaky shapes');
    await explore(G(['11100', '00100', '01100', '00001']), '🗺️ Is it one island?');
    say('Land touching only <b>sideways or up/down</b> joins an island. Diagonals don\'t count!');
    await Kit.next('Count by eye ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · think it through');
    const g = G(['10101', '00100', '11001']);
    scene('🗺️ How many islands?', grid(3, 5, (r, c) => ({ text: g[r][c] === '1' ? '🏝️' : '🌊', cls: g[r][c] === '1' ? '' : 'dim' }), { cell: 48 }).el);
    say('Imagine flooding each island. How many?');
    await num('', count(g), 'Check the up/down/left/right neighbors only.', [7, 4]);
    say('Every new land you meet = +1 island, then a DFS floods it. Each square is visited once: O(rows × cols).');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Map ${i + 1} of 3`);
      const g = randGrid(4, 5 + (i % 2));
      scene('👾 How many islands?', grid(g.length, g[0].length, (r, c) => ({ text: g[r][c] === '1' ? '🏝️' : '🌊', cls: g[r][c] === '1' ? '' : 'dim' }), { cell: 46 }).el);
      say('Count the islands (up/down/left/right only).');
      const ans = count(g);
      await num('', ans, 'Diagonal land is a different island.', [ans + 1, ans - 1]);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('dfs/islands', { play, boss, art: () => Art.badge('🏝️', 'dfs-sig') });
})();
