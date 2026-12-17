/* World 8 signature game · Two Card Piles (Merge Sorted Array)
   Fill nums1 from the BACK: compare the two biggest leftover cards, place the bigger one. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { row, scene, rand } = Boards;

  async function merge(a, b, title) {
    const m = a.length;
    const n = b.length;
    const A = row(a.concat(Array(n).fill(0)).map((v, i) => ({ val: i < m ? v : '·', sub: i < m ? '' : 'empty', choice: 'a' + i, cls: i < m ? '' : 'dim' })), { gap: 6, w: 48 });
    const B = row(b.map((v, j) => ({ val: v, choice: 'b' + j })), { gap: 6, w: 48 });
    scene(title, h('div', { class: 'gm-note' }, '🃏 nums1 (with room at the end)'), A.el, h('div', { class: 'gm-note' }, '🃏 nums2'), B.el);
    const nums = a.concat(Array(n).fill(0));
    let i = m - 1;
    let j = n - 1;
    let k = m + n - 1;
    const pi = A.sprite('i', '🔵', i);
    const pk = A.sprite('k', '✍️', k);
    const pj = B.sprite('j', '🟣', j);
    while (j >= 0) {
      if (i < 0) pi.hide(); else pi.to(i);
      pj.to(j);
      pk.to(k);
      const opts = [];
      if (i >= 0) opts.push({ label: String(nums[i]), value: 'a' + i, spot: true, ok: nums[i] >= b[j], hint: 'Pick the <b>bigger</b> of the two back cards.' });
      opts.push({ label: String(b[j]), value: 'b' + j, spot: true, ok: i < 0 || b[j] >= nums[i], hint: i < 0 ? 'nums1 is out of cards!' : 'Pick the <b>bigger</b> of the two back cards.' });
      say(i >= 0 ? `Back cards: 🔵 <b>${nums[i]}</b> vs 🟣 <b>${b[j]}</b>. Tap the bigger one: it goes to ✍️ slot ${k}.` : `nums1 has no cards left. Tap 🟣 <b>${b[j]}</b> to place it.`);
      const pickVal = await Kit.ask('', opts);
      if (pickVal === 'a' + i) {
        nums[k] = nums[i];
        A.mark(i, 'dim');
        i--;
      } else {
        nums[k] = b[j];
        B.mark(j, 'gone');
        j--;
      }
      A.set(k, nums[k], '');
      A.mark(k, 'dim', false);
      A.mark(k, 'good');
      k--;
      await sleep(150);
    }
    pi.hide();
    pj.hide();
    pk.hide();
    nums.forEach((_, x) => { A.mark(x, 'dim', false); A.mark(x, 'good'); });
    say(i >= 0 ? `nums2 is empty. The cards left in nums1 are <b>already in place</b>! ${Kit.vibe()}` : `All placed! ${Kit.vibe()}`);
    Kit.burstAt(A.el, 22);
  }

  const sorted = (n, lo, hi) => Array.from({ length: n }, () => rand(lo, hi)).sort((x, y) => x - y);

  async function play() {
    await Kit.banner('🃏 Two Card Piles', 'Two sorted piles must become one, inside the first row. Trick: fill from the <b>back</b> with the <b>biggest</b> card, so nothing gets squashed.', "Let's deal ➡️", '🃏');
    Kit.round(1, 3, 'Round 1 of 3');
    await merge([1, 3, 5], [2, 4, 6], '🃏 [1,3,5] + [2,4,6]');
    await Kit.next('Next deal ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · uneven');
    await merge([4, 8, 9], [1, 5], '🃏 [4,8,9] + [1,5]');
    await Kit.next('Last deal ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · small first');
    await merge([5, 6], [1, 2, 3], '🃏 [5,6] + [1,2,3]');
    say('✍️ Filling from the back means every write lands on an <b>empty or already-used</b> slot. No extra row needed!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    for (let r = 0; r < 3; r++) {
      Kit.round(r + 1, 3, `👾 Deal ${r + 1} of 3`);
      const a = sorted(2 + ((r + attempt) % 3), 1, 9);
      const b = sorted(3 - (r % 2), 1, 9);
      await merge(a, b, `👾 [${a}] + [${b}]`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('sorting/merge-sorted-array', { play, boss, art: () => Art.badge('🃏', 'sorting-sig') });
})();
