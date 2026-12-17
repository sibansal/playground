/* World 9 signature game · Book Hunt (Binary Search)
   Open the middle book. Too small? Throw away the left half. Too big? The right half. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, pick, panel, scene, rand } = Boards;

  async function hunt(arr, target, mode, title) {
    const T = row(arr.map((v) => ({ ico: '📕', val: v })), { gap: 5, w: 46 });
    const P = panel([['target', '🔎 Looking for', target], ['range', '📚 Still possible', `0…${arr.length - 1}`], ['steps', '👀 Books opened', 0]]);
    scene(title, T.el, P.el);
    let lo = 0;
    let hi = arr.length - 1;
    let steps = 0;
    const L = T.sprite('lo', '🟢', lo);
    const H = T.sprite('hi', '🔴', hi);
    const paint = () => { arr.forEach((_, i) => T.mark(i, 'dim', i < lo || i > hi)); P.set('range', lo <= hi ? `${lo}…${hi}` : 'nothing!'); };
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      L.to(lo);
      H.to(hi);
      if (mode === 'guided') {
        say(`🟢 lo = ${lo}, 🔴 hi = ${hi}. <b>Tap the middle book</b> (${lo} + ${hi}) ÷ 2, rounded down.`);
        await pick('', arr.map((v, i) => ({ value: i, ok: i === mid })), `(${lo} + ${hi}) ÷ 2 = ${(lo + hi) / 2}, round down → ${mid}.`);
      }
      T.clear('on');
      T.mark(mid, 'on');
      steps++;
      P.set('steps', steps);
      const v = arr[mid];
      say(`📖 The middle book is <b>${v}</b>. We want <b>${target}</b>.`);
      await Kit.ask('Which way?', [
        { label: '⬅️ Go left', value: 'L', ok: target < v, keys: ['ArrowLeft', 'a'], hint: target > v ? `${v} is too small: the answer can only be to the right.` : 'It\'s right here!' },
        { label: '🎉 Found it!', value: 'F', ok: target === v, keys: ['Enter', 'f'], hint: `${v} isn't ${target}.` },
        { label: 'Go right ➡️', value: 'R', ok: target > v, keys: ['ArrowRight', 'd'], hint: target < v ? `${v} is too big: the answer can only be to the left.` : 'It\'s right here!' },
      ]);
      if (target === v) {
        T.mark(mid, 'on', false);
        T.mark(mid, 'gold');
        Kit.burstAt(T.items[mid], 22);
        say(`Found at index <b>${mid}</b> after only ${steps} look${steps > 1 ? 's' : ''}! ${Kit.vibe()}`);
        return mid;
      }
      if (target > v) lo = mid + 1; else hi = mid - 1;
      paint();
      await sleep(250);
    }
    L.hide();
    H.hide();
    T.clear('on');
    say('🟢 lo walked past 🔴 hi: there are <b>no books left</b> to check.');
    await Kit.ask('So the answer is…', [{ label: 'Not here: return −1', value: 'x', ok: true }, { label: 'Keep looking', value: 'k', hint: 'The search range is empty.' }]);
    return -1;
  }

  const shelf = (n) => { const s = new Set(); while (s.size < n) s.add(rand(1, 60)); return [...s].sort((a, b) => a - b); };

  async function play() {
    await Kit.banner('📚 Book Hunt', 'The shelf is <b>sorted</b>. Open the middle book, and you instantly know which half to throw away!', "Let's hunt ➡️", '🔎');
    Kit.round(1, 3, 'Round 1 of 3 · you pick the middle');
    await hunt([2, 5, 8, 12, 16, 23, 38, 56, 72], 23, 'guided', '📚 Find 23');
    await Kit.next('Next hunt ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await hunt([3, 7, 11, 19, 24, 31, 40, 45, 52, 60, 68], 7, 'quick', '📚 Find 7 on 11 books');
    await Kit.next('Tricky hunt ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · missing book?');
    await hunt([4, 9, 13, 18, 27, 33, 41], 20, 'quick', '📚 Find 20');
    say('Each look throws away <b>half</b> the shelf: 1000 books need only about 10 looks. That\'s O(log n)!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Hunt ${i + 1} of 3`);
      const s = shelf(9 + i * 2);
      const target = i === 2 ? s[0] + 1 + (s.includes(s[0] + 1) ? 100 : 0) : s[rand(0, s.length - 1)];
      await hunt(s, target, 'quick', `👾 Find ${target}`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('binary-search/binary-search', { play, boss, art: () => Art.badge('📚', 'binary-search-sig') });
})();
