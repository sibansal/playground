/* World 5 signature game · Buddy Finder (Two Sum)
   Each kid asks "is my buddy (target − me) in the notebook?" One look, no searching. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, panel, num, yesno, scene, rand } = Boards;

  async function party(nums, target, title, fast) {
    const T = row(nums.map((v, i) => ({ ico: '🧒', val: v, aria: `kid ${v}` })), { gap: 6, w: 52 });
    const P = panel([['target', '🎯 Buddies must add to', target], ['book', '📒 Notebook', '{ }']]);
    scene(title, T.el, P.el);
    T.items.forEach((b) => b.classList.add('dim'));
    const book = new Map();
    for (let i = 0; i < nums.length; i++) {
      const x = nums[i];
      T.mark(i, 'dim', false);
      T.mark(i, 'on');
      const need = target - x;
      say(`Kid <b>${x}</b> walks in. Their buddy must be ${target} − ${x} = …?`);
      await num('', need, `${target} − ${x}`, [target + x, x]);
      const has = book.has(need);
      if (!fast) {
        say(`Is <b>${need}</b> written in the 📒 notebook?`);
        await yesno('', has, has ? `Look in the notebook: ${need} is there!` : `The notebook only has: ${[...book.keys()].join(', ') || 'nothing yet'}.`);
      }
      if (has) {
        const j = book.get(need);
        say(`Buddies found! <b>Tap ${x}'s buddy.</b>`);
        await pick('', nums.map((v, k) => ({ value: k, ok: k === j })), `The kid with ${need} on their shirt.`);
        T.clear('on');
        T.mark(i, 'gold');
        T.mark(j, 'gold');
        Kit.burstAt(T.items[i], 22);
        say(`🎉 ${need} + ${x} = ${target}. Answer: positions <b>[${j}, ${i}]</b>.`);
        return [j, i];
      }
      book.set(x, i);
      T.mark(i, 'on', false);
      T.set(i, x, '📒');
      P.set('book', '{ ' + [...book].map(([k, v]) => `${k}:${v}`).join(', ') + ' }');
      await sleep(fast ? 120 : 250);
    }
    return null;
  }

  function makeCase(n, target) {
    for (;;) {
      const nums = Array.from({ length: n }, () => rand(1, target - 1));
      const pairs = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (nums[i] + nums[j] === target) pairs.push([i, j]);
      if (pairs.length === 1 && pairs[0][1] >= 2 && new Set(nums).size === n) return nums;
    }
  }

  async function play() {
    await Kit.banner('🤝 Buddy Finder', 'Kids walk in one by one. Two of them add up to the magic number. Each kid checks the <b>notebook</b> for their buddy, then writes their own name in it.', "Let's party ➡️", '📒');
    Kit.round(1, 3, 'Round 1 of 3');
    await party([5, 12, 3, 9, 7], 16, '🎯 Find two kids that make 16');
    say(`Nobody searched the whole room! Each kid did <b>one</b> quick notebook look. ${Kit.vibe()}`);
    await Kit.next('Next party ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await party([6, 1, 13, 4, 10], 14, '🎯 Find two kids that make 14');
    await Kit.next('Last party ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · faster');
    await party(makeCase(6, 15), 15, '🎯 Make 15, quick mode', true);
    say('📒 A notebook (hash map) remembers everyone you\'ve seen: "is my buddy here?" takes one look.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    const ts = [[12, 17, 20], [11, 19, 16], [13, 18, 14]][attempt % 3];
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Party ${i + 1} of 3`);
      await party(makeCase(5 + (i % 2), ts[i]), ts[i], `👾 Two kids must make ${ts[i]}`, true);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('hashmap/two-sum', { play, boss, art: () => Art.badge('🤝', 'hashmap-sig') });
})();
