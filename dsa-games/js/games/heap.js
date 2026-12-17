/* World 12 signature game · Stone Smash (Last Stone Weight)
   Always smash the two heaviest. A max-heap hands them over instantly. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, panel, num, scene, rand } = Boards;

  async function smash(stones, mode, title) {
    let left = stones.slice();
    let turn = 0;
    while (left.length > 1) {
      turn++;
      const T = row(left.map((w, i) => ({ ico: '🪨', val: w, choice: i })), { gap: 6, w: 50 });
      const P = panel([['n', '🪨 Stones left', left.length], ['turn', '💥 Smash #', turn]]);
      scene(title, T.el, P.el);
      const max = Math.max(...left);
      say('<b>Tap the heaviest stone.</b>');
      const a = Number(await pick('', left.map((w, i) => ({ value: i, ok: w === max })), 'Biggest number wins.'));
      T.mark(a, 'gold');
      const rest = left.filter((_, i) => i !== a);
      const max2 = Math.max(...rest);
      say('Now <b>tap the second heaviest</b>.');
      const b = Number(await pick('', left.map((w, i) => ({ value: i, ok: i !== a && w === max2 })), 'The biggest of the others.'));
      T.mark(b, 'gold');
      const y = left[a];
      const x = left[b];
      if (mode !== 'quick' || x !== y) {
        say(`💥 ${y} smashes ${x}. What's left?`);
        await num('', y - x, `${y} − ${x}. Equal stones both vanish (0).`, [y + x, x]);
      }
      Kit.burstAt(T.items[a], 16);
      left = left.filter((_, i) => i !== a && i !== b);
      if (y !== x) left.push(y - x);
      await sleep(350);
    }
    const ans = left.length ? left[0] : 0;
    scene(title, row(left.length ? [{ ico: '🪨', val: ans }] : [{ ico: '💨', val: 'none' }]).el);
    say(left.length ? `One stone left, weighing <b>${ans}</b>. ${Kit.vibe()}` : `Nothing left: answer <b>0</b>. ${Kit.vibe()}`);
    return ans;
  }

  async function play() {
    await Kit.banner('🪨 Stone Smash', 'Grab the <b>two heaviest</b> stones and smash them. Equal? Both turn to dust. Different? The difference stays. What is left at the end?', "Let's smash ➡️", '💥');
    Kit.round(1, 3, 'Round 1 of 3');
    await smash([2, 7, 4, 1, 8, 1], 'guided', '🪨 Six stones');
    await Kit.next('Next pile ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await smash([3, 3, 5, 5], 'guided', '🪨 Twins!');
    await Kit.next('Think about it ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · why a heap?');
    Boards.scene('⛰️ A max-heap', row([9, 6, 5, 2, 1].map((v) => ({ ico: '🪨', val: v }))).el);
    say('Scanning <b>all</b> stones for the heaviest, every turn, is slow. A <b>max-heap</b> keeps the heaviest on top.');
    await Kit.ask('How fast can a heap hand you the heaviest?', Kit.shuffle([{ label: 'O(log n)', value: 'l', ok: true }, { label: 'O(n)', value: 'n', hint: 'That\'s scanning everything.' }, { label: 'O(n²)', value: 'q', hint: 'Way too slow.' }]));
    say('Python\'s heapq is a <b>min</b>-heap, so we store <b>−weight</b> to make the heaviest come out first.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Pile ${i + 1} of 3`);
      const s = Array.from({ length: 3 + (i % 2) }, () => rand(1, 12));
      await smash(s, 'quick', `👾 [${s.join(', ')}]`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('heap/last-stone', { play, boss, art: () => Art.badge('🪨', 'heap-sig') });
})();
