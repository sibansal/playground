/* World 3 signature game · Candy Window (Maximum Average Subarray I)
   A window of k bags slides right: one bag falls out, one joins. Never recount! */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, panel, num, scene, rand } = Boards;

  async function slide(arr, k, mode, title) {
    const T = row(arr.map((v, i) => ({ ico: '🍬', val: v, aria: `bag ${i + 1} with ${v} candies` })), { gap: 6, w: 50 });
    const P = panel([['sum', '🪟 Candy in window', '?'], ['best', '🏆 Best window', '?']]);
    scene(title || `🪟 A window of ${k} bags`, T.el, P.el);
    const paint = (lo) => { T.clear('on', 'dim'); arr.forEach((_, i) => T.mark(i, i >= lo && i < lo + k ? 'on' : 'dim')); };
    paint(0);
    let sum = arr.slice(0, k).reduce((a, b) => a + b, 0);
    say(`First, count the candy in the <b>${k} glowing bags</b>.`);
    await num('', sum, `Add the ${k} glowing bags: ${arr.slice(0, k).join(' + ')}.`);
    let best = sum;
    P.set('sum', sum);
    P.set('best', best);
    const sums = [sum];
    for (let r = k; r < arr.length; r++) {
      const out = r - k;
      if (mode === 'guided') {
        say('The window slides right ➡️. <b>Tap the bag that falls out.</b>');
        await pick('', arr.map((v, i) => ({ value: i, ok: i === out })), 'The <b>leftmost</b> glowing bag leaves.');
      }
      paint(out + 1);
      const nsum = sum - arr[out] + arr[r];
      say(`Don't recount! Old sum <b>${sum}</b>, minus <b>${arr[out]}</b> leaving, plus <b>${arr[r]}</b> joining.`);
      await num('', nsum, `${sum} − ${arr[out]} + ${arr[r]} = ${nsum}`, [sum + arr[r], sum - arr[r] + arr[out]]);
      sum = nsum;
      sums.push(sum);
      P.set('sum', sum);
      if (sum > best) { best = sum; P.set('best', best); }
      await sleep(150);
    }
    say(`🏆 The best window holds <b>${best}</b> candies. <b>Tap the first bag</b> of that window.`);
    await pick('', arr.map((v, i) => ({ value: i, ok: i <= arr.length - k && sums[i] === best })), 'Look for the window whose sum matched the 🏆 box.');
    const at = sums.indexOf(best);
    T.clear('on', 'dim');
    for (let i = at; i < at + k; i++) T.mark(i, 'gold');
    Kit.burstAt(T.items[at], 18);
    return best;
  }

  const randArr = (n) => Array.from({ length: n }, () => rand(1, 9));

  async function play() {
    await Kit.banner('🪟 Candy Window', 'A window covers some candy bags. Slide it along: one bag falls out, one bag joins. Find the window with the <b>most candy</b>!', "Let's slide ➡️", '🍬');
    Kit.round(1, 3, 'Round 1 of 3 · slide it yourself');
    await slide([2, 7, 1, 8, 2, 8], 3, 'guided');
    say(`Each slide is just <b>one minus and one plus</b>, even for a giant window. ${Kit.vibe()}`);
    await Kit.next('Bigger window ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · window of 4');
    await slide([5, 1, 3, 9, 2, 4, 6], 4, 'quick', '🪟 Window of 4 bags');
    say('Same trick, any window size: <b>sum − leaving + joining</b>.');
    await Kit.next('Last one ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · average');
    const best = await slide([4, 6, 2, 8, 2, 2], 2, 'quick', '🪟 Window of 2: then average it');
    say(`The best window holds ${best}. Its <b>average</b> is that divided by the window size (2).`);
    await num('', best / 2, `${best} ÷ 2`, [best, best / 2 + 1]);
    say('🎯 Max average = best window sum ÷ k. LeetCode wants exactly that!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    const ks = [[3, 2, 4], [2, 3, 3], [4, 3, 2]][attempt % 3];
    for (let i = 0; i < ks.length; i++) {
      Kit.round(i + 1, ks.length, `👾 Window ${i + 1} of ${ks.length}`);
      await slide(randArr(ks[i] + 3), ks[i], 'quick', `👾 Window of ${ks[i]}: no recounting!`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('sliding-window/max-average', { play, boss, art: () => Art.badge('🍬', 'sliding-window-sig') });
})();
