/* World 23 signature game · Stair Hops (Climbing Stairs)
   Your last hop came from one step below or two steps below. ways(n) = ways(n−1) + ways(n−2). */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, num, scene } = Boards;

  async function stairs(n, mode, title) {
    const ways = [1, 1];
    const T = row(Array.from({ length: n + 1 }, (_, i) => ({ ico: i === n ? '🏁' : '🪜', val: i < 2 ? 1 : '?', sub: i === 0 ? 'ground' : `step ${i}` })), { gap: 5, w: 50 });
    scene(title, T.el);
    T.mark(0, 'good');
    T.mark(1, 'good');
    const kid = T.sprite('kid', '🧒', 1);
    if (mode === 'guided') say('The ground has <b>1</b> way (just stand there). Step 1 has <b>1</b> way (one hop).');
    for (let i = 2; i <= n; i++) {
      ways[i] = ways[i - 1] + ways[i - 2];
      kid.to(i);
      T.mark(i, 'on');
      if (mode === 'guided') {
        const picked = new Set();
        say(`To land on step ${i}, where could your <b>last hop</b> start? Tap both steps.`);
        while (picked.size < 2) {
          const v = Number(await pick('', Array.from({ length: n + 1 }, (_, k) => ({ value: k, ok: (k === i - 1 || k === i - 2) && !picked.has(k) })), `One step below (${i - 1}) or two steps below (${i - 2}).`));
          picked.add(v);
          T.mark(v, 'gold');
        }
      }
      say(`Ways to step ${i} = ways(${i - 1}) + ways(${i - 2}) = ${ways[i - 1]} + ${ways[i - 2]}.`);
      await num('', ways[i], `${ways[i - 1]} + ${ways[i - 2]}`, [ways[i - 1] * ways[i - 2], ways[i - 1] + 1]);
      T.clear('gold', 'on');
      T.set(i, ways[i]);
      T.mark(i, 'good');
      await sleep(120);
    }
    Kit.burstAt(T.items[n], 22);
    say(`<b>${ways[n]}</b> ways to climb ${n} stairs! ${Kit.vibe()}`);
    return ways[n];
  }

  async function play() {
    await Kit.banner('🪜 Stair Hops', 'You hop up the stairs <b>1 or 2</b> steps at a time. How many different ways to reach the top? Build the answer from the bottom up!', "Let's hop ➡️", '🐇');
    Kit.round(1, 3, 'Round 1 of 3 · why add?');
    await stairs(4, 'guided', '🪜 4 stairs');
    await Kit.next('Taller ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await stairs(7, 'quick', '🪜 7 stairs');
    say('Each step needs only the <b>two answers below it</b>, already written down. No re-counting!');
    await Kit.next('Think ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · big tower');
    scene('🪜 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, …', row([34, 55, '?'].map((v, i) => ({ ico: '🪜', val: v, sub: `step ${9 + i}` }))).el);
    say('Step 9 has 34 ways, step 10 has 55. Step 11?');
    await num('', 89, '34 + 55', [90, 110]);
    say('Look familiar? It\'s the <b>Fibonacci</b> sequence. Save answers, reuse them: that\'s dynamic programming!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    const ns = [[5, 6], [6, 5], [5, 7]][attempt % 3];
    for (let i = 0; i < ns.length; i++) {
      Kit.round(i + 1, ns.length, `👾 Tower ${i + 1} of ${ns.length}`);
      await stairs(ns[i], 'quick', `👾 ${ns[i]} stairs`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('dp-1d/climb-stairs', { play, boss, art: () => Art.badge('🪜', 'dp-1d-sig') });
})();
