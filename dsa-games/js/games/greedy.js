/* World 19 signature game · Cookie Matchmaker (Assign Cookies)
   Sort both. Give the smallest cookie that is big enough to the least hungry kid. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { row, panel, num, scene, rand } = Boards;

  async function match(g0, s0, mode, title) {
    const sortedIn = g0.every((v, i) => !i || g0[i - 1] <= v) && s0.every((v, i) => !i || s0[i - 1] <= v);
    let g = g0.slice();
    let s = s0.slice();
    const K = row(g.map((v) => ({ ico: '🧒', val: v, sub: 'wants' })), { gap: 6, w: 50 });
    const C = row(s.map((v) => ({ ico: '🍪', val: v, sub: 'size' })), { gap: 6, w: 50 });
    const P = panel([['happy', '😋 Happy kids', 0]]);
    scene(title, h('div', { class: 'gm-note' }, 'Kids (how big a cookie they need)'), K.el, h('div', { class: 'gm-note' }, 'Cookies'), C.el, P.el);
    if (!sortedIn) {
      say('Everyone is jumbled! What first?');
      await Kit.ask('', [{ label: 'Sort kids and cookies, small to big 🔢', value: 's', ok: true }, { label: 'Give the biggest cookie to the first kid', value: 'b', hint: 'That wastes big cookies on kids who need little.' }]);
      g = g.slice().sort((a, b) => a - b);
      s = s.slice().sort((a, b) => a - b);
      g.forEach((v, i) => K.set(i, v, 'wants'));
      s.forEach((v, i) => C.set(i, v, 'size'));
      await sleep(250);
    }
    const kp = K.sprite('k', '👉', 0);
    const cp = C.sprite('c', '👉', 0);
    let i = 0;
    let j = 0;
    while (i < g.length && j < s.length) {
      kp.to(i);
      cp.to(j);
      const fits = s[j] >= g[i];
      if (mode === 'guided' || mode === 'quick') {
        say(`Least hungry kid wants <b>${g[i]}</b>. Smallest cookie left is <b>${s[j]}</b>.`);
        await Kit.ask('', [
          { label: 'Give it! 😋', value: 'give', ok: fits, hint: `${s[j]} is smaller than ${g[i]}: not enough!` },
          { label: 'Too small: skip this cookie 🗑️', value: 'skip', ok: !fits, hint: `${s[j]} ≥ ${g[i]}: it fits!` },
        ]);
      } else await sleep(300);
      if (fits) { K.mark(i, 'good'); C.mark(j, 'gone'); i++; P.set('happy', i); } else C.mark(j, 'dim');
      j++;
      await sleep(120);
    }
    kp.hide();
    cp.hide();
    say(i === g.length ? 'Every kid is happy!' : 'Out of cookies!');
    if (mode === 'quick') await num('How many happy kids?', i, 'Count the green kids.', [g.length, Math.min(g.length, s.length)]);
    Kit.burstAt(P.el, 20);
    return i;
  }

  async function play() {
    await Kit.banner('🍪 Cookie Matchmaker', 'Each kid needs a cookie at least <b>this big</b>. Each kid gets at most one cookie. Make as many kids happy as you can!', "Let's share ➡️", '🍪');
    Kit.round(1, 3, 'Round 1 of 3');
    await match([1, 2, 3], [1, 1], 'guided', '🍪 3 kids, 2 tiny cookies');
    await Kit.next('Next party ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · jumbled');
    await match([3, 1, 4, 2], [2, 5, 1, 3], 'guided', '🍪 Jumbled kids and cookies');
    say('A too-small cookie is useless for this kid <b>and</b> every hungrier kid. Toss it and move on.');
    await Kit.next('Think ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · why smallest?');
    say('Kid wants 2. Cookies 3 and 9 both fit. Which should we give?');
    await Kit.ask('', Kit.shuffle([{ label: 'The 3: save the big one 🍪', value: '3', ok: true }, { label: 'The 9: biggest is best', value: '9', hint: 'A hungrier kid might need that 9 later.' }]));
    say('Greedy: the smallest cookie that works never ruins a later match.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let r = 0; r < 3; r++) {
      Kit.round(r + 1, 3, `👾 Party ${r + 1} of 3`);
      const g = Array.from({ length: 3 + (r % 2) }, () => rand(1, 6)).sort((a, b) => a - b);
      const s = Array.from({ length: 4 }, () => rand(1, 7)).sort((a, b) => a - b);
      await match(g, s, 'quick', `👾 ${g.length} kids, ${s.length} cookies`);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('greedy/assign-cookies', { play, boss, art: () => Art.badge('🍪', 'greedy-sig') });
})();
