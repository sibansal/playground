/* World 6 signature game · Matching Lids (Valid Parentheses)
   Opening lids go on the stack. A closing lid must match the TOP one. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, panel, scene } = Boards;
  const PAIR = { ')': '(', ']': '[', '}': '{' };

  /* returns {ok, at}: at = index of the first bad char, or s.length for leftovers */
  function check(s) {
    const st = [];
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (!PAIR[c]) st.push(c);
      else if (!st.length || st.pop() !== PAIR[c]) return { ok: false, at: i };
    }
    return st.length ? { ok: false, at: s.length } : { ok: true };
  }

  async function jar(s, title) {
    const T = row([...s].map((c, i) => ({ val: c, aria: `character ${c}`, choice: i })), { gap: 6, w: 46 });
    const P = panel([['stack', '🥫 Stack (top on the right)', '(empty)']]);
    scene(title, T.el, P.el);
    const ptr = T.sprite('p', '👇', 0);
    const st = [];
    const show = () => P.set('stack', st.length ? st.join(' ') : '(empty)');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      ptr.to(i);
      T.mark(i, 'on');
      const PUSH = { label: 'Push it on the stack 📥', value: 'push' };
      if (!PAIR[c]) {
        say(`<b>${c}</b> is an <b>opening</b> lid.`);
        await Kit.ask('What do we do?', [{ ...PUSH, ok: true }, { label: 'Pop the top 📤', value: 'pop', hint: 'Opening lids wait on the stack for their partner.' }]);
        st.push(c);
        show();
      } else {
        const top = st[st.length - 1];
        const good = top === PAIR[c];
        say(st.length ? `<b>${c}</b> closes. The top of the stack is <b>${top}</b>.` : `<b>${c}</b> closes, but the stack is <b>empty</b>!`);
        await Kit.ask('What happens?', [
          { label: 'Match! Pop the top 📤', value: 'pop', ok: good, hint: st.length ? `${c} only matches ${PAIR[c]}, and the top is ${top}.` : 'There is nothing to pop.' },
          { label: 'No match: INVALID 🚫', value: 'bad', ok: !good, hint: `${c} matches ${PAIR[c]}, and the top is ${top}: they fit!` },
          { ...PUSH, hint: 'Closing lids never go on the stack.' },
        ]);
        if (!good) {
          T.mark(i, 'on', false);
          T.items[i].classList.add('spot-wrong');
          return false;
        }
        st.pop();
        show();
        T.mark(i, 'good');
      }
      T.mark(i, 'on', false);
      await sleep(120);
    }
    ptr.hide();
    say('All characters read. Is the stack empty?');
    await Kit.ask('Valid?', [
      { label: 'Stack empty: VALID ✅', value: 'ok', ok: !st.length, hint: `Lids are still waiting: ${st.join(' ')}.` },
      { label: 'Lids left over: INVALID 🚫', value: 'bad', ok: !!st.length, hint: 'Every lid found its partner.' },
    ]);
    if (!st.length) Kit.burstAt(T.el, 24);
    return !st.length;
  }

  async function verdict(s, title) {
    const T = row([...s].map((c, i) => ({ val: c, choice: i })), { gap: 6, w: 46 });
    scene(title, T.el);
    const r = check(s);
    say('Run the stack in your head. Valid or not?');
    await Kit.ask('Valid?', [{ label: 'VALID ✅', value: 'y', ok: r.ok, hint: 'Track the stack: something fails.' }, { label: 'INVALID 🚫', value: 'n', ok: !r.ok, hint: 'Every closer matches the top, and nothing is left.' }]);
    if (r.ok) { T.items.forEach((b) => b.classList.add('good')); return; }
    say('Where does it break? Tap the first bad closer, or pick "leftovers".');
    await Kit.ask('', [...s].map((c, i) => ({ label: c, value: i, spot: true, ok: i === r.at, hint: 'Find the first closer that does not match the top.' }))
      .concat([{ label: 'Leftover lids at the end', value: 'end', ok: r.at === s.length, hint: 'One closer meets the wrong top.' }]));
    if (r.at < s.length) T.mark(r.at, 'gold');
  }

  async function play() {
    await Kit.banner('🥫 Matching Lids', 'Opening lids <b>( [ {</b> stack up. Each closing lid <b>) ] }</b> must fit the lid on <b>top</b>. Everything must match, with nothing left over.', "Let's stack ➡️", '🥫');
    Kit.round(1, 3, 'Round 1 of 3');
    await jar('({[]})', '🥫 ( { [ ] } )');
    say(`Every closer matched the top. ${Kit.vibe()}`);
    await Kit.next('Next jar ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · sneaky');
    await jar('([)]', '🥫 ( [ ) ]');
    say(') arrived while <b>[</b> was on top: right lids, wrong order!');
    await Kit.next('Last jar ➡️');
    Kit.round(3, 3, 'Round 3 of 3');
    await jar('(()', '🥫 ( ( )');
    say('Everything matched, but one lid was left over: still invalid. 🥫 = <b>last in, first out</b>.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [['{[]}()', '(]', '(([]){})', '{(})'], ['[()]{}', '((', '{[()]}', ')('], ['()[]{}', '([]', '[{()}]', '({)}']];
  async function boss(attempt) {
    const list = SETS[attempt % 3];
    for (let i = 0; i < list.length; i++) {
      Kit.round(i + 1, list.length, `👾 Jar ${i + 1} of ${list.length}`);
      await verdict(list[i], `👾 ${list[i].split('').join(' ')}`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('stack/valid-parentheses', { play, boss, art: () => Art.badge('🥫', 'stack-sig') });
})();
