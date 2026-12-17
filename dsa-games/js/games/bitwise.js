/* World 11 signature game · Lonely Sock (Single Number)
   Every sock flips its lamp. Pairs flip twice (off again), so only the lonely sock's lamp stays on. XOR! */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { row, pick, num, scene } = Boards;
  const bin = (x, w = 4) => x.toString(2).padStart(w, '0');

  async function socks(list, title) {
    const colors = [...new Set(list)];
    const S = row(list.map((c, i) => ({ ico: c, val: '', choice: 's' + i, cls: 'dim' })), { gap: 6, w: 44 });
    const Lm = row(colors.map((c, i) => ({ ico: '⚫', val: '', sub: c, choice: 'L' + i })), { gap: 10, w: 50 });
    scene(title, h('div', { class: 'gm-note' }, '🧦 Socks from the laundry'), S.el, h('div', { class: 'gm-note' }, '💡 One lamp per color'), Lm.el);
    const on = colors.map(() => false);
    for (let i = 0; i < list.length; i++) {
      S.mark(i, 'dim', false);
      S.mark(i, 'on');
      const ci = colors.indexOf(list[i]);
      say(`Sock ${list[i]} comes out. <b>Tap its lamp</b> to flip it.`);
      await pick('', colors.map((c, k) => ({ value: 'L' + k, ok: k === ci })), 'The lamp with the same color underneath.');
      on[ci] = !on[ci];
      Lm.items[ci].querySelector('.gm-ico').textContent = on[ci] ? '💡' : '⚫';
      Lm.mark(ci, 'gold', on[ci]);
      S.mark(i, 'on', false);
      await sleep(120);
    }
    const lonely = on.indexOf(true);
    say('Only <b>one lamp</b> is still on. Which sock has no partner?');
    await pick('', colors.map((c, k) => ({ value: 'L' + k, ok: k === lonely })), 'Pairs flipped their lamp twice: off again.');
    Kit.burstAt(Lm.items[lonely], 22);
  }

  async function xorRun(nums, title, fast) {
    const T = row(nums.map((v) => ({ val: v, sub: bin(v), cls: 'dim' })), { gap: 6, w: 52 });
    const B = row([3, 2, 1, 0].map((b) => ({ ico: '⚫', val: '', sub: `${1 << b}s`, choice: 'b' + b })), { gap: 10, w: 50 });
    scene(title, T.el, h('div', { class: 'gm-note' }, '💡 Lamps = bits of the running XOR'), B.el);
    let acc = 0;
    const draw = () => [3, 2, 1, 0].forEach((b, k) => { const lit = (acc >> b) & 1; B.items[k].querySelector('.gm-ico').textContent = lit ? '💡' : '⚫'; B.mark(k, 'gold', !!lit); });
    for (let i = 0; i < nums.length; i++) {
      const x = nums[i];
      T.mark(i, 'dim', false);
      T.mark(i, 'on');
      if (!fast || i === nums.length - 1) {
        say(`Lamps show <b>${bin(acc)}</b> (${acc}). ${x} is <b>${bin(x)}</b>: flip the lamps where ${x} has a 1.`);
        await num(`${acc} ⊕ ${x} = ?`, acc ^ x, `${bin(acc)} ⊕ ${bin(x)} = ${bin(acc ^ x)}`, [acc + x, acc | x, Math.abs(acc - x)]);
      }
      acc ^= x;
      draw();
      T.mark(i, 'on', false);
      await sleep(fast ? 200 : 120);
    }
    say(`The lamps spell <b>${bin(acc)}</b> = <b>${acc}</b>: the lonely number! ${Kit.vibe()}`);
    Kit.burstAt(B.el, 22);
    return acc;
  }

  async function play() {
    await Kit.banner('🧦 Lonely Sock', 'Every sock has a twin… except one. Each sock <b>flips</b> a lamp. Twins flip it twice, so it ends up off!', "Let's sort ➡️", '🧦');
    Kit.round(1, 3, 'Round 1 of 3 · color lamps');
    await socks(['🟥', '🟦', '🟥', '🟩', '🟦'], '🧦 Five socks');
    await Kit.next('Number socks ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · bit lamps');
    await xorRun([4, 1, 2, 1, 2], '🔢 Socks with numbers');
    say('Numbers use the <b>same trick</b>, one lamp per bit. Flipping is <b>XOR</b> (⊕): x ⊕ x = 0, and 0 ⊕ x = x.');
    await Kit.next('Last pile ➡️');
    Kit.round(3, 3, 'Round 3 of 3');
    await xorRun([7, 3, 5, 3, 7], '🔢 Find the lonely number');
    say('XOR everything together: twins cancel out, the lonely one survives. No notebook needed!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [[[6, 2, 6], [9, 4, 1, 4, 1]], [[5, 8, 5], [2, 11, 3, 11, 2]], [[12, 10, 10], [6, 1, 9, 1, 6]]];
  async function boss(attempt) {
    const s = SETS[attempt % 3];
    Kit.round(1, 3, '👾 Pile 1 of 3');
    await socks(['🟨', '🟪', '🟦', '🟪', '🟦', '🟨', '🟧'], '👾 Seven socks');
    for (let i = 0; i < 2; i++) {
      Kit.round(i + 2, 3, `👾 Pile ${i + 2} of 3`);
      await xorRun(s[i], `👾 [${s[i].join(', ')}]`, i === 1);
      await sleep(300);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('bitwise/single-number', { play, boss, art: () => Art.badge('🧦', 'bitwise-sig') });
})();
