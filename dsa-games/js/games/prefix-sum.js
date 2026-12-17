/* World 4 signature game · Piggy Bank (Running Sum of 1d Array)
   Each day's total = yesterday's total + today's coins. Then any range = big total − earlier total. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, panel, num, scene, rand } = Boards;

  async function bank(coins, title, ranges = []) {
    const T = row(coins.map((c, i) => ({ ico: '🪙', val: c, sub: `day ${i + 1}`, aria: `day ${i + 1}: ${c} coins` })), { gap: 6, w: 56 });
    const P = panel([['total', '🐷 In the piggy bank', 0]]);
    scene(title, T.el, P.el);
    const pig = T.sprite('pig', '🐷', 0);
    let total = 0;
    const run = [];
    for (let i = 0; i < coins.length; i++) {
      pig.to(i);
      T.mark(i, 'on');
      say(i === 0 ? `Day 1: you drop in <b>${coins[0]}</b> coins. What's in the bank?` : `Day ${i + 1}: bank had <b>${total}</b>, you add <b>${coins[i]}</b>.`);
      await num('', total + coins[i], `Yesterday's total + today's coins: ${total} + ${coins[i]}.`, [coins[i], total + coins[i] + coins[i - 1 >= 0 ? i - 1 : 0]]);
      total += coins[i];
      run.push(total);
      T.set(i, total, `day ${i + 1}`);
      T.mark(i, 'on', false);
      T.mark(i, 'good');
      P.set('total', total);
      await sleep(120);
    }
    say(`The coins became <b>running totals</b>: [${run.join(', ')}]. That list is the answer!`);
    for (const [a, b] of ranges) {
      await sleep(300);
      T.clear('on', 'gold');
      for (let i = a; i <= b; i++) T.mark(i, 'on');
      say(`How many coins went in from <b>day ${a + 1} to day ${b + 1}</b>? Hint: total on day ${b + 1} minus total before day ${a + 1}.`);
      const before = a > 0 ? run[a - 1] : 0;
      await num('', run[b] - before, `${run[b]} − ${before}`, [run[b], run[b] - run[a]]);
      T.mark(b, 'gold');
      if (a > 0) T.mark(a - 1, 'gold');
    }
    return run;
  }

  async function play() {
    await Kit.banner('🐷 Piggy Bank', 'Every day you drop coins in. How much is in the bank <b>each day</b>? Never recount the whole bank!', "Let's save ➡️", '🪙');
    Kit.round(1, 3, 'Round 1 of 3 · running totals');
    await bank([3, 1, 4, 1, 5], '🐷 Five days of saving');
    say(`Each total just adds <b>today</b> to <b>yesterday's total</b>. ${Kit.vibe()}`);
    await Kit.next('Next week ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · bigger week');
    await bank([2, 6, 1, 8, 3, 5], '🐷 Six days of saving');
    await Kit.next('Bonus trick ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · coins between two days');
    await bank([4, 2, 7, 1, 3], '🐷 How much in the middle days?', [[1, 3], [2, 4]]);
    say('🪄 With running totals, <b>any stretch of days</b> is one subtraction. That\'s the prefix-sum superpower.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Bank ${i + 1} of 3`);
      const n = 4 + ((attempt + i) % 2);
      const coins = Array.from({ length: n }, () => rand(1, 9));
      const a = rand(1, n - 2);
      await bank(coins, `👾 ${n} days of coins`, [[a, rand(a + 1, n - 1)]]);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('prefix-sum/running-sum', { play, boss, art: () => Art.badge('🐷', 'prefix-sum-sig') });
})();
