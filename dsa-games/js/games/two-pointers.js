/* World 1 · Two Pointers Island: four hand-built lessons (play, rule, JS robot, boss, code lab).
   Each registers a full Lesson config; the shared engine (level.html?id=two-pointers/<slug>) runs it. */

/* Level 1 · Mirror Words — LeetCode 125 Valid Palindrome */
(function () {
  'use strict';

  const isAlnum = (c) => typeof c === 'string' && /^[a-z0-9]$/i.test(c);

  /* Step list that mirrors the reference solution (drives the guided game). */
  function palSteps(s) {
    const out = [];
    let l = 0;
    let r = s.length - 1;
    while (l < r) {
      if (!isAlnum(s[l])) { out.push({ t: 'skipL', l, r }); l++; continue; }
      if (!isAlnum(s[r])) { out.push({ t: 'skipR', l, r }); r--; continue; }
      const same = s[l].toLowerCase() === s[r].toLowerCase();
      out.push({ t: 'cmp', l, r, same });
      if (!same) { out.push({ t: 'end', ok: false, l, r }); return out; }
      l++; r--;
    }
    out.push({ t: 'end', ok: true, l, r });
    return out;
  }

  /* ---------- Robot: Python skeleton with gaps, executed by a generator ---------- */
  const LINES = [
    'def is_mirror(s):',
    '    l, r = 0, len(s) - 1',
    '    while {loop}:',
    '        if not s[l].isalnum():',
    '            {skipL}',
    '        elif not s[r].isalnum():',
    '            {skipR}',
    '        elif {differ}:',
    '            return False',
    '        else:',
    '            {step}',
    '    return True',
  ];
  const SLOTS = { loop: 'cond', skipL: 'do', skipR: 'do', differ: 'cond', step: 'do' };
  const BLOCKS = [
    { id: 'lt', code: 'l < r', kind: 'cond', fn: (st) => st.l < st.r },
    { id: 'ne', code: 'l != r', kind: 'cond', fn: (st) => st.l !== st.r,
      why: 'With an even number of letters (like "noon"), Bunny and Bear hop <b>past</b> each other and are never equal, so they walk right off the word!' },
    { id: 'low', code: 's[l].lower() != s[r].lower()', kind: 'cond', fn: (st) => st.s[st.l].toLowerCase() !== st.s[st.r].toLowerCase() },
    { id: 'raw', code: 's[l] != s[r]', kind: 'cond', fn: (st) => st.s[st.l] !== st.s[st.r],
      why: 'Big <b>T</b> and small <b>t</b> would count as different! Use <code>.lower()</code> on both.' },
    { id: 'eq', code: 's[l] == s[r]', kind: 'cond', fn: (st) => st.s[st.l] === st.s[st.r],
      why: 'This says "say False when they <b>match</b>", which is the opposite of what we want.' },
    { id: 'linc', code: 'l += 1', kind: 'do', fn: (st) => { st.l++; } },
    { id: 'ldec', code: 'l -= 1', kind: 'do', fn: (st) => { st.l--; }, why: '<code>l -= 1</code> walks Bunny <b>backwards</b>, off the start of the word!' },
    { id: 'rdec', code: 'r -= 1', kind: 'do', fn: (st) => { st.r--; } },
    { id: 'rinc', code: 'r += 1', kind: 'do', fn: (st) => { st.r++; }, why: '<code>r += 1</code> walks Bear <b>backwards</b>, off the end of the word!' },
    { id: 'both', code: 'l += 1; r -= 1', kind: 'do', fn: (st) => { st.l++; st.r--; } },
    { id: 'away', code: 'l -= 1; r += 1', kind: 'do', fn: (st) => { st.l--; st.r++; }, why: 'That walks Bunny and Bear <b>away</b> from each other!' },
  ];
  const ACCEPT = { loop: ['lt'], skipL: ['linc'], skipR: ['rdec'], differ: ['low'], step: ['both'] };

  function* program(S, s) {
    const st = { s, l: 0, r: s.length - 1 };
    const at = (i, who) => {
      if (i < 0 || i >= s.length) throw new Error(`${who} walked off the end of the word! 🫨`);
      return s[i];
    };
    yield { line: 1, st };
    for (;;) {
      yield { line: 2, st };
      if (!S.loop(st)) break;
      yield { line: 3, st };
      if (!isAlnum(at(st.l, '🐰 Bunny'))) { yield { line: 4, st }; S.skipL(st); continue; }
      yield { line: 5, st };
      if (!isAlnum(at(st.r, '🐻 Bear'))) { yield { line: 6, st }; S.skipR(st); continue; }
      yield { line: 7, st };
      if (S.differ(st)) { yield { line: 8, st }; return false; }
      yield { line: 10, st };
      S.step(st);
    }
    yield { line: 11, st };
    return true;
  }

  const ROBOT_TESTS = [
    { input: 'racecar', expect: true, label: '"racecar" → True' },
    { input: 'noon', expect: true, label: '"noon" → True' },
    { input: 'Top spot!', expect: true, label: '"Top spot!" → True' },
    { input: 'race a car', expect: false, label: '"race a car" → False' },
    { input: '!wow', expect: true, label: '"!wow" → True' },
    { input: '(no)', expect: false, label: '"(no)" → False' },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { palSteps, program, BLOCKS, ACCEPT, ROBOT_TESTS, SLOTS };
    return;
  }

  /* ================================================================== */
  const { h, $, say, ask, next, sleep, sfx, pick } = Kit;
  const NAMES = { ' ': 'space', ',': 'comma', '.': 'dot', '!': 'exclamation mark', '?': 'question mark', ':': 'colon', "'": 'apostrophe', '-': 'dash' };
  const pyBool = (v) => (v === true ? 'True' : v === false ? 'False' : String(v));

  /* ---------- Board with persistent sprites (smooth hops) ---------- */
  let B = null;
  function build(s) {
    const stage = $('#stage');
    stage.innerHTML = '';
    const board = h('div', { class: 'pal-board' });
    board.style.setProperty('--n', s.length);
    board.style.setProperty('--size', `min(58px, calc((min(100vw, 1000px) - 110px) / ${s.length} - 4px))`);
    const sprites = h('div', { class: 'pal-sprites' });
    const bunny = h('div', { class: 'pal-sprite' }, '🐰');
    const bear = h('div', { class: 'pal-sprite' }, '🐻');
    sprites.append(bunny, bear);
    const row = h('div', { class: 'pal-row' });
    const tiles = [...s].map((ch) => {
      const t = h('div', { class: 'pal-tile' + (isAlnum(ch) ? '' : ' puddle'), title: isAlnum(ch) ? ch : (NAMES[ch] || 'symbol') }, isAlnum(ch) ? ch : '💧');
      row.append(t);
      return t;
    });
    board.append(sprites, row);
    stage.append(board, h('p', { class: 'legend' }, '🐰 Bunny checks from the front · 🐻 Bear checks from the back · 💧 splashes are not letters'));
    B = { s, bunny, bear, tiles, marks: {} };
  }
  function update(l, r) {
    const showL = l <= r ? l : r;
    const showR = l <= r ? r : l;
    B.bunny.style.setProperty('--i', showL);
    B.bear.style.setProperty('--i', showR);
    B.bunny.textContent = showL === showR ? '🐰🐻' : '🐰';
    B.bear.classList.toggle('gone', showL === showR);
    B.tiles.forEach((t, i) => {
      t.classList.remove('active', 'match', 'nomatch', 'skipped');
      if (B.marks[i]) t.classList.add(B.marks[i]);
      else if (i === l || i === r) t.classList.add('active');
    });
  }

  async function playWord(s, boss) {
    let l = 0;
    let r = s.length - 1;
    build(s);
    update(l, r);
    say(`Is <b>“${s}”</b> a mirror word?<br>🐰 Bunny starts at the <b>front</b>. 🐻 Bear starts at the <b>back</b>.`);
    await next(boss ? 'Go! ⚔️' : "Let's check! ➡️");

    for (const st of palSteps(s)) {
      if (st.t === 'skipL' || st.t === 'skipR') {
        const left = st.t === 'skipL';
        const idx = left ? st.l : st.r;
        const who = left ? '🐰 Bunny' : '🐻 Bear';
        say(`Splash! ${who} is standing on a <b>${NAMES[s[idx]] || 'symbol'}</b>. That's not a letter.`);
        await ask(`What should ${who} do?`, [
          { label: left ? '🦘 Hop forward →' : '← Hop back 🦘', ok: true, keys: ['h'] },
          { label: '🔍 Compare letters', ok: false, keys: ['c'], hint: 'Splashes are not letters, so we never compare them. Just hop over!' },
        ]);
        B.marks[idx] = 'skipped';
        if (left) l++; else r--;
        sfx.step();
        update(l, r);
      } else if (st.t === 'cmp') {
        const a = s[st.l];
        const b = s[st.r];
        say(`🐰 Bunny has <b class="big-letter">${a}</b> and 🐻 Bear has <b class="big-letter">${b}</b>.`);
        await ask('Are they the same letter?', [
          { label: '👍 Same', ok: st.same, keys: ['y', 's'], hint: `Look closely: <b>${a}</b> and <b>${b}</b> are different letters.` },
          {
            label: '👎 Different', ok: !st.same, keys: ['n', 'd'],
            hint: a !== b
              ? `Big <b>${a.toUpperCase()}</b> and small <b>${a.toLowerCase()}</b> are the same letter. One is just wearing a bigger hat!`
              : `Both are <b>${a}</b>. They match!`,
          },
        ]);
        if (st.same) {
          B.marks[st.l] = 'match';
          B.marks[st.r] = 'match';
          update(l, r);
          say('Match! ✨ Both friends take one step closer.');
          await sleep(500);
          l = st.l + 1; r = st.r - 1;
          sfx.step();
          update(l, r);
          await sleep(300);
        } else {
          B.marks[st.l] = 'nomatch';
          B.marks[st.r] = 'nomatch';
          update(l, r);
        }
      } else if (st.t === 'end') {
        if (st.ok) {
          if (st.l === st.r) { B.marks[st.l] = 'match'; update(l, r); }
          say(st.l === st.r
            ? 'Bunny and Bear met on the <b>middle</b> letter. A letter always matches itself!'
            : 'Bunny and Bear met in the <b>middle</b>. Every pair matched!');
          await ask('So… is it a mirror word?', [
            { label: '✅ Yes!', ok: true, keys: ['y'] },
            { label: '❌ No', ok: false, keys: ['n'], hint: 'Every pair they checked was the same. Nothing was different, so it IS a mirror word!' },
          ]);
          Kit.cheer(B.tiles[Math.max(0, Math.min(l, s.length - 1))]);
          say(`🎉 <b>“${s}”</b> is a mirror word! It reads the same from both ends.`);
        } else {
          say(`Uh-oh! <b>${s[st.l]}</b> and <b>${s[st.r]}</b> are different.`);
          await ask('Is it a mirror word?', [
            { label: '✅ Yes', ok: false, keys: ['y'], hint: 'Just ONE different pair means it is not a mirror word.' },
            { label: '❌ No', ok: true, keys: ['n'] },
          ]);
          say(`<b>“${s}”</b> is <b>not</b> a mirror word. One different pair was enough, so we stopped early! 🛑`);
        }
        await next('Next ➡️');
      }
    }
  }

  /* ---------- Robot screen ---------- */
  function drawMini(el, st) {
    el.innerHTML = '';
    const row = h('div', { class: 'mini-row' });
    [...st.s].forEach((ch, i) => {
      let who = '';
      if (i === st.l && i === st.r) who = '🐰🐻';
      else if (i === st.l) who = '🐰';
      else if (i === st.r) who = '🐻';
      const inside = i >= Math.min(st.l, st.r) && i <= Math.max(st.l, st.r);
      row.append(h('div', { class: 'mini-cell' }, h('span', { class: 'who' }, who),
        h('span', { class: 'box' + (who ? ' on' : '') + (inside ? '' : ' dim') + (isAlnum(ch) ? '' : ' wet') }, ch === ' ' ? '␣' : ch)));
    });
    el.append(h('div', null, row));
  }

  const TRUE_WORDS = ['Was it a cat I saw?', 'Step on no pets!', 'No lemon, no melon', 'Never odd or even'];
  const FALSE_WORDS = ['Top cat!', 'Hello, world', 'Rabbit, bear'];

  Games.add("two-pointers/valid-palindrome", {
    art: () => Art.level('mirror'),
    lesson: {

      async play() {
        const words = [['racecar', 'Warm-up'], ['Top spot!', 'Splashes!']];
        for (let k = 0; k < words.length; k++) {
          Kit.round(k + 1, words.length, `Word ${k + 1} of ${words.length} · ${words[k][1]}`);
          await playWord(words[k][0], false);
        }
      },

      async boss() {
        const words = [pick(TRUE_WORDS), pick(FALSE_WORDS)];
        for (let k = 0; k < words.length; k++) {
          Kit.round(k + 1, words.length, `👾 Boss word ${k + 1} of ${words.length}`);
          await playWord(words[k], true);
        }
      },

      rule: {
        sentence: 'Bunny 🐰 starts at the [front] and Bear 🐻 starts at the [back]. Splashes are not letters, so we [hop] over them. If the letters are the [same], both step closer. One [different] pair means it is NOT a mirror word.',
        distractors: ['middle', 'compare', 'bigger'],
        card: {
          emoji: '🪞', title: 'Two ends, walk inward',
          text: 'Start at <b>both ends</b>. Skip what doesn\'t count. Compare, then <b>both step inward</b>. One mismatch → <b>No</b>. They meet → <b>Yes</b>.',
        },
      },

      robot: {
        say: 'Robot 🤖 wants to check mirror words too, but it only understands <b>code</b>. Drag the blocks into the gaps, then press <b>Run</b>. Robot will try your code on 6 words!',
        lines: LINES, slots: SLOTS, blocks: BLOCKS, accept: ACCEPT, tests: ROBOT_TESTS,
        program,
        start: (s) => ({ s, l: 0, r: s.length - 1 }),
        vars: (st) => ({ l: st.l, r: st.r, 's[l]': JSON.stringify(st.s[st.l] ?? ''), 's[r]': JSON.stringify(st.s[st.r] ?? '') }),
        draw: drawMini,
        show: pyBool,
      },

      code: {
        task: 'Write <code>is_palindrome(s)</code>: return <code>True</code> if <code>s</code> reads the same both ways, ignoring upper/lower case and anything that isn\'t a letter or digit. Use two pointers, without making a reversed copy!',
        fn: { py: 'is_palindrome', js: 'isPalindrome' },
        starter: {
          py: 'def is_palindrome(s):\n    l, r = 0, len(s) - 1   # 🐰 Bunny, 🐻 Bear\n    # your code here\n    \n    return True\n',
          js: 'function isPalindrome(s) {\n  let l = 0, r = s.length - 1; // 🐰 Bunny, 🐻 Bear\n  // your code here\n  \n  return true;\n}\n',
        },
        solution: {
          py: 'def is_palindrome(s):\n    l, r = 0, len(s) - 1\n    while l < r:\n        if not s[l].isalnum():\n            l += 1\n        elif not s[r].isalnum():\n            r -= 1\n        elif s[l].lower() != s[r].lower():\n            return False\n        else:\n            l += 1\n            r -= 1\n    return True\n',
          js: 'function isPalindrome(s) {\n  const ok = (c) => /[a-z0-9]/i.test(c);\n  let l = 0, r = s.length - 1;\n  while (l < r) {\n    if (!ok(s[l])) l++;\n    else if (!ok(s[r])) r--;\n    else if (s[l].toLowerCase() !== s[r].toLowerCase()) return false;\n    else { l++; r--; }\n  }\n  return true;\n}\n',
        },
        tests: [
          { args: ['racecar'], expect: true },
          { args: ['A man, a plan, a canal: Panama'], expect: true },
          { args: ['race a car'], expect: false },
          { args: [' '], expect: true },
          { args: ['0P'], expect: false },
          { args: ['Was it a cat I saw?'], expect: true },
        ],
        call: (args) => `is_palindrome(${JSON.stringify(args[0])})`,
        show: pyBool,
      },

      reviews: [
        {
          id: 'meet',
          q: 'Bunny and Bear checked every pair and met in the middle. What does that mean?',
          options: ['It IS a mirror word', 'They have to start over', 'It is NOT a mirror word'], answer: 0,
          why: 'Meeting in the middle means every pair matched. The second half is just the first half in a mirror!',
        },
        {
          id: 'early',
          q: 'Why can we stop as soon as ONE pair is different?',
          options: ['One wrong pair already breaks the mirror', 'The letters in the middle never matter', 'The rest of the pairs are always different'], answer: 0,
          why: 'A mirror word needs EVERY pair to match, so one mismatch settles it. Stopping early saves time.',
        },
        {
          id: 'code',
          q: 'In code, which line moves Bunny and Bear toward each other?',
          options: ['<code>l += 1; r -= 1</code>', '<code>l -= 1; r += 1</code>', '<code>l += 1; r += 1</code>'], answer: 0,
          why: '<code>l</code> goes up (to the right) and <code>r</code> goes down (to the left), so they walk toward each other until <code>l &lt; r</code> is false.',
        },
      ],
    },
  });
})();

/* Level 2 · Zero Balloon Teams — LeetCode 15 3Sum */
(function () {
  'use strict';

  /* Step list for a SORTED array, mirroring the reference solution. */
  function threeSteps(nums) {
    const out = [];
    const n = nums.length;
    for (let i = 0; i < n; i++) {
      if (i > 0 && nums[i] === nums[i - 1]) { out.push({ t: 'dupLeader', i }); continue; }
      if (nums[i] > 0) { out.push({ t: 'stop', i }); break; }
      out.push({ t: 'leader', i });
      let l = i + 1;
      let r = n - 1;
      while (l < r) {
        const s = nums[i] + nums[l] + nums[r];
        if (s < 0) { out.push({ t: 'sum', i, l, r, s, move: 'L' }); l++; }
        else if (s > 0) { out.push({ t: 'sum', i, l, r, s, move: 'R' }); r--; }
        else {
          const step = { t: 'sum', i, l, r, s, move: 'save', skipL: 0, skipR: 0 };
          while (l < r && nums[l] === nums[l + 1]) { l++; step.skipL++; }
          while (l < r && nums[r] === nums[r - 1]) { r--; step.skipR++; }
          l++; r--;
          step.nl = l; step.nr = r;
          out.push(step);
        }
      }
      out.push({ t: 'leaderDone', i });
    }
    out.push({ t: 'end' });
    return out;
  }

  /* ---------- Robot ---------- */
  const LINES = [
    'def three_sum(nums):',
    '    {sort}',
    '    teams = []',
    '    for i in range(len(nums)):',
    '        if i > 0 and nums[i] == nums[i - 1]: continue',
    '        l, r = i + 1, len(nums) - 1',
    '        while l < r:',
    '            total = nums[i] + nums[l] + nums[r]',
    '            if {small}:',
    '                {fixSmall}',
    '            elif total > 0:',
    '                {fixBig}',
    '            else:',
    '                teams.append([nums[i], nums[l], nums[r]])',
    '                while l < r and nums[l] == nums[l + 1]: l += 1',
    '                while l < r and nums[r] == nums[r - 1]: r -= 1',
    '                l += 1; r -= 1',
    '    return teams',
  ];
  const SLOTS = { sort: 'do', small: 'cond', fixSmall: 'do', fixBig: 'do' };
  const BLOCKS = [
    { id: 'sort', code: 'nums.sort()', kind: 'do', fn: (st) => { st.nums.sort((a, b) => a - b); } },
    { id: 'rev', code: 'nums.reverse()', kind: 'do', fn: (st) => { st.nums.reverse(); },
      why: 'Reversing does not put friends in order! We need them lined up from heaviest to lightest, so <code>sort()</code>.' },
    { id: 'pass', code: 'pass', kind: 'do', fn: () => {},
      why: 'Without lining up first, stepping right doesn\'t always make things lighter. The trick only works on a <b>sorted</b> line.' },
    { id: 'lt0', code: 'total < 0', kind: 'cond', fn: (st) => st.total < 0 },
    { id: 'gt0', code: 'total > 0', kind: 'cond', fn: (st) => st.total > 0,
      why: 'The first check should catch "too heavy, sinking", which means <code>total &lt; 0</code>.' },
    { id: 'eq0', code: 'total == 0', kind: 'cond', fn: (st) => st.total === 0,
      why: 'A zero team should be <b>saved</b> (the else part). The first check is for "too heavy": <code>total &lt; 0</code>.' },
    { id: 'linc', code: 'l += 1', kind: 'do', fn: (st) => { st.l++; } },
    { id: 'rdec', code: 'r -= 1', kind: 'do', fn: (st) => { st.r--; } },
    { id: 'ldec', code: 'l -= 1', kind: 'do', fn: (st) => { st.l--; }, why: '<code>l -= 1</code> walks Bunny backwards, toward Fox!' },
    { id: 'rinc', code: 'r += 1', kind: 'do', fn: (st) => { st.r++; }, why: '<code>r += 1</code> walks Bear off the end of the line!' },
  ];
  const ACCEPT = { sort: ['sort'], small: ['lt0'], fixSmall: ['linc'], fixBig: ['rdec'] };

  function* program(S, input) {
    const st = { nums: input.slice(), i: null, l: null, r: null, total: null, teams: [] };
    const n = st.nums.length;
    const check = () => {
      if (st.l <= st.i || st.l < 0) throw new Error('🐰 Bunny walked backwards into Fox! 🫨');
      if (st.r >= n) throw new Error('🐻 Bear walked off the end of the line! 🫨');
    };
    yield { line: 1, st };
    S.sort(st);
    yield { line: 2, st };
    for (st.i = 0; st.i < n; st.i++) {
      st.l = null; st.r = null; st.total = null;
      yield { line: 3, st };
      if (st.i > 0 && st.nums[st.i] === st.nums[st.i - 1]) { yield { line: 4, st }; continue; }
      st.l = st.i + 1; st.r = n - 1;
      yield { line: 5, st };
      for (;;) {
        yield { line: 6, st };
        if (!(st.l < st.r)) break;
        check();
        st.total = st.nums[st.i] + st.nums[st.l] + st.nums[st.r];
        yield { line: 7, st };
        yield { line: 8, st };
        if (S.small(st)) { yield { line: 9, st }; S.fixSmall(st); continue; }
        yield { line: 10, st };
        if (st.total > 0) { yield { line: 11, st }; S.fixBig(st); continue; }
        st.teams.push([st.nums[st.i], st.nums[st.l], st.nums[st.r]]);
        yield { line: 13, st };
        while (st.l < st.r && st.nums[st.l] === st.nums[st.l + 1]) st.l++;
        while (st.l < st.r && st.nums[st.r] === st.nums[st.r - 1]) st.r--;
        st.l++; st.r--;
        yield { line: 16, st };
      }
    }
    yield { line: 17, st };
    return st.teams;
  }

  const normalize = (teams) => (Array.isArray(teams)
    ? teams.map((t) => (Array.isArray(t) ? t.slice().sort((a, b) => a - b) : t)).sort((a, b) => String(a).localeCompare(String(b)))
    : teams);

  const ROBOT_TESTS = [
    { input: [-1, 0, 1, 2, -1, -4], expect: [[-1, -1, 2], [-1, 0, 1]], label: '[-1, 0, 1, 2, -1, -4] → 2 teams' },
    { input: [1, -2, 2, 0, 1], expect: [[-2, 0, 2], [-2, 1, 1]], label: '[1, -2, 2, 0, 1] → 2 teams' },
    { input: [0, 2, 1, -1, -2], expect: [[-2, 0, 2], [-1, 0, 1]], label: '[0, 2, 1, -1, -2] → 2 teams' },
    { input: [0, 0, 0, 0], expect: [[0, 0, 0]], label: '[0, 0, 0, 0] → 1 team (no copies!)' },
    { input: [0, 1, 1], expect: [], label: '[0, 1, 1] → no teams' },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { threeSteps, program, BLOCKS, ACCEPT, ROBOT_TESTS, SLOTS, normalize };
    return;
  }

  /* ================================================================== */
  const { h, $, say, ask, next, sleep, sfx, pick } = Kit;
  const fmt = (v) => (v < 0 ? '−' + -v : v > 0 ? '+' + v : '0');
  const icons = (v) => (v < 0 ? '🪨'.repeat(-v) : v > 0 ? '🎈'.repeat(v) : '🪶');
  const kind = (v) => (v < 0 ? 'neg' : v > 0 ? 'pos' : 'zero');
  const token = (v, extra = '', tag = 'div', attrs = {}) =>
    h(tag, Object.assign({ class: `ts-token ${kind(v)} ${extra}` }, attrs),
      h('span', { class: 'num' }, fmt(v)), h('span', { class: 'ico', 'aria-hidden': 'true' }, icons(v)));

  /* ---------- Phase 1: line up (sorting) ---------- */
  function sortPhase(nums) {
    say('First, line everyone up! Tap the friend with the <b>most rocks 🪨</b> first (they pull <b>down</b> the most). Keep going until the one with the <b>most balloons 🎈</b> is last.');
    Kit.setQuestion('Who comes next in line?');
    $('#choices').innerHTML = '';
    const pile = nums.map((v, id) => ({ v, id }));
    const line = [];
    return new Promise((resolve, reject) => {
      function draw() {
        const stage = $('#stage');
        stage.innerHTML = '';
        const lineRow = h('div', { class: 'ts-row' });
        for (let k = 0; k < nums.length; k++) lineRow.append(line[k] !== undefined ? token(line[k], 'hop') : h('div', { class: 'ts-token slot' }));
        const pileRow = h('div', { class: 'ts-row' });
        pile.forEach((p) => pileRow.append(token(p.v, '', 'button', { type: 'button', 'aria-label': fmt(p.v), onclick: (e) => pickOne(p, e.currentTarget) })));
        stage.append(h('div', { class: 'ts-label' }, '⬇️ Heaviest … lightest ⬆️'), lineRow,
          pile.length ? h('div', { class: 'ts-label' }, 'Tap one:') : null, pile.length ? pileRow : null);
      }
      function pickOne(p, el) {
        const min = Math.min(...pile.map((x) => x.v));
        if (p.v !== min) {
          const over = Kit.miss(min < 0 ? 'Look for the one that pulls <b>down</b> the most. Find the one with the <b>most rocks</b>.' : 'Pick the one with the <b>fewest</b> balloons first.');
          if (over) setTimeout(() => reject(new Kit.GameOver()), 700);
          return;
        }
        Kit.showHint('');
        sfx.pop();
        Kit.burstAt(el, 10);
        pile.splice(pile.indexOf(p), 1);
        line.push(p.v);
        draw();
        if (!pile.length) { Kit.setQuestion(''); resolve(line); }
      }
      draw();
    });
  }

  /* ---------- Phase 2: board with persistent sprites ---------- */
  let B = null;
  let teams = [];
  function build(nums) {
    const stage = $('#stage');
    stage.innerHTML = '';
    const board = h('div', { class: 'ts-board' });
    board.style.setProperty('--n', nums.length);
    const sprites = h('div', { class: 'ts-sprites' });
    const fox = h('div', { class: 'ts-sprite' }, '🦊');
    const bunny = h('div', { class: 'ts-sprite', 'data-choice': 'L', title: 'Bunny' }, '🐰');
    const bear = h('div', { class: 'ts-sprite', 'data-choice': 'R', title: 'Bear' }, '🐻');
    sprites.append(fox, bunny, bear);
    const row = h('div', { class: 'ts-row' });
    const toks = nums.map((v) => { const t = token(v); row.append(t); return t; });
    const bottom = h('div', { class: 'ts-bottom' });
    board.append(sprites, row);
    stage.append(board, bottom);
    B = { nums, fox, bunny, bear, toks, bottom };
  }
  function update(pos, sumStep) {
    const { nums, fox, bunny, bear, toks, bottom } = B;
    const searching = pos.l != null && pos.l < pos.r;
    fox.classList.toggle('gone', pos.i == null);
    if (pos.i != null) fox.style.setProperty('--i', pos.i);
    bunny.classList.toggle('gone', !searching);
    bear.classList.toggle('gone', !searching);
    if (pos.l != null) bunny.style.setProperty('--i', Math.min(pos.l, nums.length - 1));
    if (pos.r != null) bear.style.setProperty('--i', Math.max(pos.r, 0));
    toks.forEach((t, k) => {
      t.classList.toggle('on', k === pos.i || (searching && (k === pos.l || k === pos.r)));
      t.classList.toggle('out', pos.i != null && k < pos.i);
    });
    bottom.innerHTML = '';
    if (sumStep) {
      const s = sumStep.s;
      const mood = s < 0 ? 'Too heavy, sinking! ⬇️' : s > 0 ? 'Too light, flying away! ⬆️' : 'Floating perfectly! ⚖️';
      const gauge = h('div', { class: 'ts-gauge', role: 'img', 'aria-label': `Basket total ${s}`, 'data-choice': 'save', title: 'Save team' });
      const basket = h('div', { class: 'ts-basket' }, s >= 0 ? '🎈\n🧺' : '🧺');
      basket.style.whiteSpace = 'pre';
      basket.style.top = 50 - Math.max(-5, Math.min(5, s)) * 8.5 + '%';
      gauge.append(basket);
      bottom.append(gauge, h('div', { class: 'ts-sum', html:
        `🦊 ${fmt(nums[sumStep.i])} &nbsp;+&nbsp; 🐰 ${fmt(nums[sumStep.l])} &nbsp;+&nbsp; 🐻 ${fmt(nums[sumStep.r])} &nbsp;=&nbsp; <b>${fmt(s)}</b><span class="mood">${mood}</span>` }));
    }
    const shelf = h('div', { class: 'ts-shelf' }, h('span', { class: 'ts-label' }, '📸 Zero teams:'));
    if (!teams.length) shelf.append(h('span', { class: 'ts-label' }, 'none yet'));
    teams.forEach((t) => shelf.append(h('span', { class: 'ts-team' }, t.map(fmt).join(' , '))));
    bottom.append(shelf);
  }

  function hintFor(choice, st) {
    if (st.move === 'save') return 'The total is already <b>0</b>. The basket floats perfectly! Save this team first. 📸';
    if (choice === 'save') return `The total is <b>${fmt(st.s)}</b>, not 0. Only save a team when the basket floats perfectly still.`;
    if (st.move === 'L') return 'If Bear steps left, Bear picks someone heavier and the basket sinks even more! We need <b>Bunny</b> to step right, toward the balloons.';
    return 'If Bunny steps right, Bunny picks someone with more balloons and the basket flies away even faster! We need <b>Bear</b> to step left, toward the rocks.';
  }

  async function playRound(input, boss) {
    teams = [];
    const nums = await sortPhase(input);
    Kit.cheer($('#stage'));
    say('Everyone is in line, from heaviest to lightest! 🎉 Now 🦊 Fox is the team leader, and 🐰 Bunny and 🐻 Bear look for two teammates.<br><small>Tip: you can tap Bunny, Bear or the basket, or use the ← → keys and S to save.</small>');
    await next(boss ? 'Go! ⚔️' : 'Start searching ➡️');
    build(nums);
    const pos = { i: null, l: null, r: null };
    const n = nums.length;
    update(pos);
    for (const st of threeSteps(nums)) {
      if (st.t === 'leader') {
        Object.assign(pos, { i: st.i, l: st.i + 1, r: n - 1 });
        update(pos);
        say(`🦊 Fox stands on <b>${fmt(nums[st.i])}</b> and stays put. 🐰 Bunny starts right next to Fox. 🐻 Bear starts at the far end.`);
        await next('Go! ➡️');
      } else if (st.t === 'dupLeader') {
        Object.assign(pos, { i: st.i, l: null, r: null });
        update(pos);
        say(`🦊 Fox steps to <b>${fmt(nums[st.i])}</b>… but Fox already led a search from <b>${fmt(nums[st.i])}</b>!`);
        await ask('What should Fox do?', [
          { label: '⏭️ Skip it', ok: true, keys: ['k'] },
          { label: '🔁 Search again', ok: false, keys: ['a'], hint: 'Same number means the same teams all over again. We don\'t want copies, so skip!' },
        ]);
      } else if (st.t === 'stop') {
        Object.assign(pos, { i: st.i, l: null, r: null });
        update(pos);
        say(`🦊 Fox is on <b>${fmt(nums[st.i])}</b>, a balloon! Everyone to the right has balloons too, so the basket can only fly <b>up</b>.`);
        await ask('What now?', [
          { label: '🛑 Stop searching', ok: true, keys: ['s'] },
          { label: '🔍 Keep looking', ok: false, keys: ['k'], hint: 'Balloons + balloons + balloons always go UP. A zero team is impossible now.' },
        ]);
      } else if (st.t === 'sum') {
        Object.assign(pos, { l: st.l, r: st.r });
        update(pos, st);
        say(st.s === 0 ? 'Look at the basket! 👀' : `The team adds up to <b>${fmt(st.s)}</b>.`);
        await ask('What should we do?', [
          { label: '🐰 Bunny steps →', value: 'L', ok: st.move === 'L', keys: ['ArrowRight'], hint: hintFor('L', st) },
          { label: '← 🐻 Bear steps', value: 'R', ok: st.move === 'R', keys: ['ArrowLeft'], hint: hintFor('R', st) },
          { label: '📸 Save team!', value: 'save', ok: st.move === 'save', keys: ['s'], hint: hintFor('save', st) },
        ]);
        if (st.move === 'L') { pos.l++; sfx.step(); }
        else if (st.move === 'R') { pos.r--; sfx.step(); }
        else {
          teams.push([nums[st.i], nums[st.l], nums[st.r]]);
          update(pos, st);
          Kit.cheer(B.bottom);
          if (st.skipL || st.skipR) {
            const who = st.skipL && st.skipR ? '🐰 Bunny and 🐻 Bear see twins' : st.skipL ? '🐰 Bunny sees a twin' : '🐻 Bear sees a twin';
            say(`Saved! 📸 ${who} right next to them, the <b>same number</b> again. They hop past the twin so we never save the same team twice.`);
          } else {
            say('Saved! 📸 Now 🐰 Bunny and 🐻 Bear <b>both</b> step inward to look for more teams.');
          }
          await next('Keep going ➡️');
          pos.l = st.nl; pos.r = st.nr;
        }
        update(pos);
        await sleep(120);
      } else if (st.t === 'leaderDone') {
        update(pos);
        say('🐰 Bunny and 🐻 Bear bumped into each other. Fox\'s search is done!');
        await next('Fox moves on ➡️');
      } else if (st.t === 'end') {
        Object.assign(pos, { i: null, l: null, r: null });
        update(pos);
        say(`All done! We found <b>${teams.length}</b> zero team${teams.length === 1 ? '' : 's'}, with no copies. 🎉`);
        await next('Next ➡️');
      }
    }
  }

  /* ---------- Robot screen ---------- */
  function drawMini(el, st) {
    el.innerHTML = '';
    const row = h('div', { class: 'mini-row' });
    st.nums.forEach((v, k) => {
      const who = (k === st.i ? '🦊' : '') + (k === st.l && st.l < st.r ? '🐰' : '') + (k === st.r && st.l < st.r ? '🐻' : '');
      row.append(h('div', { class: 'mini-cell' }, h('span', { class: 'who' }, who), h('span', { class: 'box' + (who ? ' on' : '') }, v)));
    });
    el.append(h('div', null, row, h('div', { class: 'mini-out' }, `teams: ${JSON.stringify(st.teams)}`)));
  }

  const BOSS = [[1, -2, 2, 0, 1], [-3, 1, 2, 0, 3, -1], [2, -1, -1, 0, -2]];

  Games.add("two-pointers/3sum", {
    art: () => Art.level('balloons'),
    lesson: {

      async play() {
        Kit.round(1, 1, 'Six friends');
        await playRound([-1, 0, 1, 2, -1, -4], false);
      },
      async boss(attempt) {
        Kit.round(1, 1, '👾 Boss line-up');
        await playRound(attempt === 0 ? BOSS[0] : pick(BOSS), true);
      },

      rule: {
        sentence: 'First, line everyone up in [order]. Fox 🦊 stays [still]. Basket sinking (total below zero)? [Bunny] steps right. Basket flying away (above zero)? [Bear] steps left. Exactly zero? [Save] the team and skip [copies].',
        distractors: ['Fox', 'backwards', 'random'],
        card: {
          emoji: '🎈', title: 'Sort, fix one, squeeze two',
          text: '<b>Sort</b> first. Fix a leader. Too small → move <b>left</b> pointer right. Too big → move <b>right</b> pointer left. Zero → save, then skip duplicates.',
        },
      },

      robot: {
        say: 'Robot 🤖 wants to find zero teams. Fill the gaps, then <b>Run</b>. Watch out: one test has lots of zeros, so copies are not allowed!',
        lines: LINES, slots: SLOTS, blocks: BLOCKS, accept: ACCEPT, tests: ROBOT_TESTS,
        program, normalize,
        start: (nums) => ({ nums, i: null, l: null, r: null, total: null, teams: [] }),
        vars: (st) => ({ i: st.i ?? '-', l: st.l ?? '-', r: st.r ?? '-', total: st.total ?? '-' }),
        draw: drawMini,
        show: (v) => JSON.stringify(v),
      },

      code: {
        task: 'Write <code>three_sum(nums)</code>: return every <b>different</b> team of 3 numbers that adds up to 0. The order doesn\'t matter, but no copies allowed.',
        fn: { py: 'three_sum', js: 'threeSum' },
        starter: {
          py: 'def three_sum(nums):\n    nums.sort()\n    teams = []\n    for i in range(len(nums)):   # 🦊 Fox\n        # your code here\n        pass\n    return teams\n',
          js: 'function threeSum(nums) {\n  nums.sort((a, b) => a - b);\n  const teams = [];\n  for (let i = 0; i < nums.length; i++) { // 🦊 Fox\n    // your code here\n  }\n  return teams;\n}\n',
        },
        solution: {
          py: 'def three_sum(nums):\n    nums.sort()\n    teams = []\n    for i in range(len(nums)):\n        if i > 0 and nums[i] == nums[i - 1]:\n            continue\n        if nums[i] > 0:\n            break\n        l, r = i + 1, len(nums) - 1\n        while l < r:\n            total = nums[i] + nums[l] + nums[r]\n            if total < 0:\n                l += 1\n            elif total > 0:\n                r -= 1\n            else:\n                teams.append([nums[i], nums[l], nums[r]])\n                while l < r and nums[l] == nums[l + 1]:\n                    l += 1\n                while l < r and nums[r] == nums[r - 1]:\n                    r -= 1\n                l += 1\n                r -= 1\n    return teams\n',
          js: 'function threeSum(nums) {\n  nums.sort((a, b) => a - b);\n  const teams = [];\n  for (let i = 0; i < nums.length; i++) {\n    if (i > 0 && nums[i] === nums[i - 1]) continue;\n    if (nums[i] > 0) break;\n    let l = i + 1, r = nums.length - 1;\n    while (l < r) {\n      const total = nums[i] + nums[l] + nums[r];\n      if (total < 0) l++;\n      else if (total > 0) r--;\n      else {\n        teams.push([nums[i], nums[l], nums[r]]);\n        while (l < r && nums[l] === nums[l + 1]) l++;\n        while (l < r && nums[r] === nums[r - 1]) r--;\n        l++; r--;\n      }\n    }\n  }\n  return teams;\n}\n',
        },
        tests: [
          { args: [[-1, 0, 1, 2, -1, -4]], expect: [[-1, -1, 2], [-1, 0, 1]] },
          { args: [[0, 1, 1]], expect: [] },
          { args: [[0, 0, 0]], expect: [[0, 0, 0]] },
          { args: [[0, 0, 0, 0]], expect: [[0, 0, 0]] },
          { args: [[-2, 0, 1, 1, 2]], expect: [[-2, 0, 2], [-2, 1, 1]] },
          { args: [[-4, -2, -2, -2, 0, 1, 2, 2, 2, 3, 3, 4, 4, 6, 6]], expect: [[-4, -2, 6], [-4, 0, 4], [-4, 1, 3], [-4, 2, 2], [-2, -2, 4], [-2, 0, 2]] },
        ],
        normalize,
        call: (args) => `three_sum(${JSON.stringify(args[0])})`,
        show: (v) => JSON.stringify(v),
      },

      reviews: [
        {
          id: 'sort',
          q: 'Why do we line everyone up (sort) <b>before</b> Bunny and Bear start?',
          options: ['So every step surely makes the total go up or down', 'So we can stop as soon as we find one team', 'So the copies end up far away from each other'], answer: 0,
          why: 'On a sorted line, every step has a known effect. That tells us exactly which friend to move.',
        },
        {
          id: 'small',
          q: 'The team adds up to <b>−3</b> (too small). Who moves?',
          options: ['🐰 Bunny steps right, to a bigger number', '🐻 Bear steps left, to a smaller number', '🦊 Fox steps right, to a new leader'], answer: 0,
          why: 'To make the total bigger we need a bigger number, and bigger numbers are to the right. Only Bunny can move right.',
        },
        {
          id: 'dups',
          q: 'Fox lands on <b>−1</b> again, right after already leading from a −1. What now?',
          options: ['Skip it: it would only find the same teams', 'Search again: there might be brand-new teams', 'Stop: the whole search is over now'], answer: 0,
          why: 'The same leader number gives the same teams, so we skip to avoid copies. That\'s the <code>continue</code> line.',
        },
      ],
    },
  });
})();

/* Level 3 · Biggest Pool — LeetCode 11 Container With Most Water */
(function () {
  'use strict';

  const poolSize = (H, l, r) => Math.min(H[l], H[r]) * (r - l);
  function maxArea(H) {
    let l = 0, r = H.length - 1, best = 0;
    while (l < r) {
      best = Math.max(best, poolSize(H, l, r));
      if (H[l] < H[r]) l++; else r--;
    }
    return best;
  }

  /* ---------- Robot ---------- */
  const LINES = [
    'def max_area(h):',
    '    l, r, best = 0, len(h) - 1, 0',
    '    while l < r:',
    '        best = max(best, {area})',
    '        if {shorter}:',
    '            {moveA}',
    '        else:',
    '            {moveB}',
    '    return best',
  ];
  const SLOTS = { area: 'val', shorter: 'cond', moveA: 'do', moveB: 'do' };
  const BLOCKS = [
    { id: 'amin', code: 'min(h[l], h[r]) * (r - l)', kind: 'val', fn: (st) => Math.min(st.h[st.l], st.h[st.r]) * (st.r - st.l) },
    { id: 'amax', code: 'max(h[l], h[r]) * (r - l)', kind: 'val', fn: (st) => Math.max(st.h[st.l], st.h[st.r]) * (st.r - st.l),
      why: 'Water spills over the <b>shorter</b> post, so the height is <code>min</code>, not <code>max</code>.' },
    { id: 'amul', code: 'h[l] * h[r]', kind: 'val', fn: (st) => st.h[st.l] * st.h[st.r],
      why: 'Pool size is <b>width × height</b>: <code>(r - l)</code> times the shorter post.' },
    { id: 'lt', code: 'h[l] < h[r]', kind: 'cond', fn: (st) => st.h[st.l] < st.h[st.r] },
    { id: 'gt', code: 'h[l] > h[r]', kind: 'cond', fn: (st) => st.h[st.l] > st.h[st.r],
      why: 'This asks "is Bunny on the <b>taller</b> post?" We want to move the friend on the <b>shorter</b> post.' },
    { id: 'linc', code: 'l += 1', kind: 'do', fn: (st) => { st.l++; } },
    { id: 'rdec', code: 'r -= 1', kind: 'do', fn: (st) => { st.r--; } },
    { id: 'both', code: 'l += 1; r -= 1', kind: 'do', fn: (st) => { st.l++; st.r--; },
      why: 'Moving <b>both</b> friends skips pools that could be the biggest! Only the friend on the shorter post moves.' },
  ];
  const ACCEPT = { area: ['amin'], shorter: ['lt'], moveA: ['linc'], moveB: ['rdec'] };

  function* program(S, H) {
    const st = { h: H, l: 0, r: H.length - 1, best: 0, area: null };
    yield { line: 1, st };
    for (;;) {
      yield { line: 2, st };
      if (!(st.l < st.r)) break;
      st.area = S.area(st);
      st.best = Math.max(st.best, st.area);
      yield { line: 3, st };
      yield { line: 4, st };
      if (S.shorter(st)) { yield { line: 5, st }; S.moveA(st); } else { yield { line: 7, st }; S.moveB(st); }
    }
    yield { line: 8, st };
    return st.best;
  }

  const ROBOT_TESTS = [
    { input: [1, 8, 6, 2, 5, 4, 8, 3, 7], expect: 49, label: '[1,8,6,2,5,4,8,3,7] → 49' },
    { input: [1, 1], expect: 1, label: '[1,1] → 1' },
    { input: [4, 3, 2, 1, 4], expect: 16, label: '[4,3,2,1,4] → 16' },
    { input: [2, 3, 4, 5, 18, 17, 6], expect: 17, label: '[2,3,4,5,18,17,6] → 17' },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { poolSize, maxArea, program, BLOCKS, ACCEPT, ROBOT_TESTS, SLOTS };
    return;
  }

  /* ================================================================== */
  const { h, $, say, ask, next, sleep, sfx, pick } = Kit;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    return el;
  };

  /* ---------- Board: rebuilt layer + persistent sprites ---------- */
  let B = null;
  function build(H) {
    const n = H.length;
    const maxH = Math.max(...H);
    const U = Math.max(14, Math.min(36, Math.floor(300 / maxH)));
    const C = Math.min(56, Math.floor(700 / n));
    const top = 50;
    const ground = top + maxH * U;
    const W = n * C + 20;
    const root = svg('svg', { viewBox: `0 0 ${W} ${ground + 34}`, class: 'svg-stage', role: 'img' });
    root.style.maxWidth = Math.min(760, W * 1.5) + 'px';
    const board = svg('g');
    const sprites = svg('g');
    const bunny = svg('text', { class: 'friend sprite', 'data-choice': 'l' }, '🐰');
    const bear = svg('text', { class: 'friend sprite', 'data-choice': 'r' }, '🐻');
    sprites.append(bunny, bear);
    root.append(board, sprites);
    const panel = h('div', { class: 'panel-row' });
    const stage = $('#stage');
    stage.innerHTML = '';
    stage.append(root, panel);
    B = { H, U, C, ground, root, board, bunny, bear, panel, cx: (i) => 10 + i * C + C / 2 };
  }
  function place(el, i, extraY = 0) {
    const { H, U, ground, cx } = B;
    el.style.transform = `translate(${cx(i)}px, ${ground - H[i] * U - 8 + extraY}px)`;
  }
  function draw({ l = null, r = null, best = null, picks = [], mine = null, note = '' }) {
    const { H, U, ground, board, bunny, bear, panel, cx, root } = B;
    board.innerHTML = '';
    const pool = (a, b, cls) => {
      const m = Math.min(H[a], H[b]);
      const x1 = cx(a), x2 = cx(b);
      if (cls === 'best') { board.append(svg('rect', { class: 'best', x: x1, y: ground - m * U, width: x2 - x1, height: m * U, rx: 4 })); return; }
      board.append(svg('rect', { class: 'water', x: x1, y: ground - m * U, width: x2 - x1, height: m * U }));
      for (let k = 1; k < m; k++) board.append(svg('line', { class: 'gridline', x1, x2, y1: ground - k * U, y2: ground - k * U }));
      const step = (x2 - x1) / (b - a);
      for (let k = 1; k < b - a; k++) board.append(svg('line', { class: 'gridline', x1: x1 + k * step, x2: x1 + k * step, y1: ground - m * U, y2: ground }));
    };
    if (best && best.area > 0) pool(best.l, best.r, 'best');
    if (l != null && r != null && l < r) pool(l, r);
    if (mine) pool(mine[0], mine[1]);
    board.append(svg('rect', { class: 'ground', x: 0, y: ground, width: B.C * H.length + 20, height: 8, rx: 4 }));
    H.forEach((ht, i) => {
      board.append(svg('rect', { class: 'post-hit', x: cx(i) - B.C / 2 + 2, y: 0, width: B.C - 4, height: ground, 'data-post': i, tabindex: picks.length < 2 && l == null ? 0 : -1 }));
      board.append(svg('rect', { class: 'post' + (i === l || i === r ? ' on' : '') + (picks.includes(i) ? ' pick' : ''), x: cx(i) - 5, y: ground - ht * U, width: 10, height: ht * U, rx: 3 }));
      board.append(svg('text', { class: 'hlabel', x: cx(i), y: ground + 28 }, ht));
    });
    const showFriends = l != null;
    bunny.style.display = showFriends ? '' : 'none';
    bear.style.display = showFriends && l < r ? '' : 'none';
    if (showFriends) {
      place(bunny, Math.min(l, H.length - 1));
      bunny.textContent = l < r ? '🐰' : '🐰🐻';
      if (l < r) place(bear, r);
    }
    root.setAttribute('aria-label', `Posts ${H.join(', ')}`);
    panel.innerHTML = '';
    if (l != null && l < r) {
      const m = Math.min(H[l], H[r]);
      panel.append(h('span', { class: 'pill blue', html: `💧 Pool: <b>${r - l}</b> wide × <b>${m}</b> tall = <b>${m * (r - l)}</b> squares` }));
    }
    if (note) panel.append(h('span', { class: 'pill', html: note }));
    if (best) panel.append(h('span', { class: 'pill gold', html: `🏆 Best: <b>${best.area}</b>` }));
  }

  /* ---------- Explore: the slow way (try pairs yourself) ---------- */
  async function explore(H) {
    build(H);
    const n = H.length;
    const pairs = (n * (n - 1)) / 2;
    const target = maxArea(H);
    let picks = [];
    let tries = 0;
    let yourBest = 0;
    draw({ picks });
    say(`🧪 <b>Try it yourself first!</b> Tap <b>two posts</b> to make a pool. Can you find the biggest one? You get <b>4 tries</b>.`);
    Kit.setQuestion('Tap a post…');
    $('#choices').innerHTML = '';
    await new Promise((resolve) => {
      const onPick = (e) => {
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        const t = e.target.closest('[data-post]');
        if (!t) return;
        e.preventDefault();
        const i = Number(t.dataset.post);
        if (picks.includes(i)) return;
        sfx.pop();
        picks.push(i);
        if (picks.length < 2) { draw({ picks, note: `Your best: <b>${yourBest}</b> · try ${tries + 1} of 4` }); Kit.setQuestion('Now tap a second post.'); return; }
        const [a, b] = picks.slice().sort((x, y) => x - y);
        const area = poolSize(H, a, b);
        tries++;
        yourBest = Math.max(yourBest, area);
        draw({ mine: [a, b], picks, note: `Your best: <b>${yourBest}</b> · try ${tries} of 4` });
        say(`That pool is <b>${b - a}</b> wide × <b>${Math.min(H[a], H[b])}</b> tall = <b>${area}</b> squares.${area === target ? ' 🎯 Wow, that\'s the biggest one!' : ''}`);
        picks = [];
        if (tries >= 4 || area === target) {
          B.root.removeEventListener('click', onPick);
          B.root.removeEventListener('keydown', onPick);
          resolve();
        } else Kit.setQuestion('Tap two more posts!');
      };
      B.root.addEventListener('click', onPick);
      B.root.addEventListener('keydown', onPick);
    });
    Kit.setQuestion('');
    await sleep(600);
    say(`Your best was <b>${yourBest}</b>. The biggest is <b>${target}</b>. With ${n} posts there are <b>${pairs}</b> different pairs to try. That's a lot! 😵<br>Bunny and Bear know a trick that needs only <b>${n - 1}</b> steps. Let's learn it!`);
    await next('Show me the trick ➡️');
  }

  /* ---------- Guided / boss walk ---------- */
  async function walk(H, boss) {
    build(H);
    let l = 0, r = H.length - 1, best = null;
    draw({ l, r });
    say('🐰 Bunny and 🐻 Bear hold a sheet between two posts. Water can only go as high as the <b>shorter</b> post, or it spills over! 💦<br><small>Tip: tap Bunny or Bear, or use ← → keys.</small>');
    await next(boss ? 'Go! ⚔️' : "Let's fill it! ➡️");
    let steps = 0;
    while (l < r) {
      const m = Math.min(H[l], H[r]);
      const area = m * (r - l);
      draw({ l, r, best });
      say(`This pool is <b>${r - l}</b> wide and <b>${m}</b> tall (the shorter post). That's <b>${area}</b> squares.`);
      if (!best) {
        await next('Our first pool is the record! 🏆');
        best = { l, r, area };
        sfx.cheer();
      } else {
        const isRecord = area > best.area;
        await ask(`Is ${area} a new record? (Best so far: ${best.area})`, [
          { label: '🏆 Yes, bigger!', ok: isRecord, keys: ['y'], hint: `${area} is not bigger than ${best.area}. The trophy stays!` },
          { label: '👎 No', ok: !isRecord, keys: ['n'], hint: `${area} is bigger than ${best.area}. New record!` },
        ]);
        if (isRecord) { best = { l, r, area }; Kit.cheer(B.panel); }
      }
      draw({ l, r, best });
      const tie = H[l] === H[r];
      const shortWho = H[l] < H[r] ? '🐰 Bunny' : '🐻 Bear';
      const wrongHint = `${shortWho}'s post is the short one, so it decides how high the water goes. If the friend on the tall post moves, the pool gets narrower but can't get any taller. It can only shrink!`;
      const side = await ask('Who should walk inward to look for a bigger pool?', [
        { label: '🐰 Bunny walks →', value: 'l', ok: H[l] <= H[r], keys: ['ArrowRight'], hint: wrongHint },
        { label: '← 🐻 Bear walks', value: 'r', ok: H[r] <= H[l], keys: ['ArrowLeft'], hint: wrongHint },
      ]);
      if (tie) say('Both posts are the same height, so either friend can walk. Nice!');
      if (side === 'l') l++; else r--;
      steps++;
      sfx.step();
      draw({ l, r, best });
      await sleep(tie ? 900 : 250);
    }
    draw({ l, r, best });
    say(`🐰🐻 They met after only <b>${steps}</b> steps! The biggest pool holds <b>${best.area}</b> squares. 🏊`);
    Kit.cheer(B.panel);
    await next('Next ➡️');
  }

  /* ---------- Robot screen ---------- */
  function drawMini(el, st) {
    el.innerHTML = '';
    const row = h('div', { class: 'mini-row' });
    st.h.forEach((v, k) => {
      const who = k === st.l && k === st.r ? '🐰🐻' : k === st.l ? '🐰' : k === st.r ? '🐻' : '';
      const inside = k >= st.l && k <= st.r;
      row.append(h('div', { class: 'mini-cell' }, h('span', { class: 'who' }, who), h('span', { class: 'box' + (who ? ' on' : '') + (inside ? '' : ' dim') }, v)));
    });
    el.append(h('div', null, row, h('div', { class: 'mini-out' }, `pool = ${st.area ?? '-'} · best = ${st.best}`)));
  }

  const BOSS = [[1, 8, 6, 2, 5, 4, 8, 3, 7], [2, 3, 4, 5, 18, 17, 6], [1, 3, 2, 5, 25, 24, 5]];

  Games.add("two-pointers/container-with-most-water", {
    art: () => Art.level('pool'),
    lesson: {

      async play() {
        const H = [3, 1, 4, 2, 5];
        Kit.round(1, 2, '🧪 Try it yourself');
        await explore(H);
        Kit.round(2, 2, '🐰🐻 The two-pointer trick');
        await walk(H, false);
      },
      async boss(attempt) {
        Kit.round(1, 1, '👾 Boss lake');
        await walk(attempt === 0 ? BOSS[0] : pick(BOSS), true);
      },

      rule: {
        sentence: 'Water stops at the [shorter] post. Pool size = [width] × height. Keep a trophy for the [biggest] pool. Then the friend on the [shorter] post walks [inward].',
        distractors: ['taller', 'outward', 'smallest'],
        card: {
          emoji: '🏊', title: 'Move the weaker side',
          text: 'Start <b>widest</b>. Measure. The <b>shorter</b> side is the limit, so <b>move it</b>. Moving the taller side can never help. Each step rules out a whole group of pairs.',
        },
      },

      robot: {
        say: 'Teach Robot 🤖 to find the biggest pool. Fill the gaps and press <b>Run</b>!',
        lines: LINES, slots: SLOTS, blocks: BLOCKS, accept: ACCEPT, tests: ROBOT_TESTS,
        program,
        start: (H) => ({ h: H, l: 0, r: H.length - 1, best: 0, area: null }),
        vars: (st) => ({ l: st.l, r: st.r, 'h[l]': st.h[st.l] ?? '-', 'h[r]': st.h[st.r] ?? '-', best: st.best }),
        draw: drawMini,
        show: (v) => String(v),
      },

      code: {
        task: 'Write <code>max_area(height)</code>: return the most water a pool between two posts can hold. Aim for one pass with two pointers (no checking every pair!).',
        fn: { py: 'max_area', js: 'maxArea' },
        starter: {
          py: 'def max_area(height):\n    l, r = 0, len(height) - 1   # 🐰 Bunny, 🐻 Bear\n    best = 0                    # 🏆\n    # your code here\n    \n    return best\n',
          js: 'function maxArea(height) {\n  let l = 0, r = height.length - 1; // 🐰 Bunny, 🐻 Bear\n  let best = 0;                     // 🏆\n  // your code here\n  \n  return best;\n}\n',
        },
        solution: {
          py: 'def max_area(height):\n    l, r = 0, len(height) - 1\n    best = 0\n    while l < r:\n        best = max(best, min(height[l], height[r]) * (r - l))\n        if height[l] < height[r]:\n            l += 1\n        else:\n            r -= 1\n    return best\n',
          js: 'function maxArea(height) {\n  let l = 0, r = height.length - 1, best = 0;\n  while (l < r) {\n    best = Math.max(best, Math.min(height[l], height[r]) * (r - l));\n    if (height[l] < height[r]) l++;\n    else r--;\n  }\n  return best;\n}\n',
        },
        tests: [
          { args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expect: 49 },
          { args: [[1, 1]], expect: 1 },
          { args: [[4, 3, 2, 1, 4]], expect: 16 },
          { args: [[1, 2, 1]], expect: 2 },
          { args: [[2, 3, 4, 5, 18, 17, 6]], expect: 17 },
        ],
        call: (args) => `max_area(${JSON.stringify(args[0])})`,
        show: (v) => String(v),
      },

      reviews: [
        {
          id: 'height',
          q: 'The posts are <b>2</b> and <b>7</b> tall, and <b>5</b> apart. How much water?',
          options: ['10 (5 × 2)', '35 (5 × 7)', '14 (2 × 7)'], answer: 0,
          why: 'Water stops at the shorter post (2), so it\'s width 5 × height 2 = 10.',
        },
        {
          id: 'move',
          q: 'Why does the friend on the <b>shorter</b> post move?',
          options: ['Moving the taller one can only make the pool smaller', 'The shorter post is always closer to the middle', 'Moving the taller one would make the pool wider'], answer: 0,
          why: 'The short post limits the height. Keep it and move the tall one, and the pool gets narrower with no chance of getting taller. So we drop the short post instead.',
        },
        {
          id: 'speed',
          q: 'With 100 posts, about how many steps do Bunny and Bear need?',
          options: ['About 100', 'About 5,000 (every pair)', 'About 10'], answer: 0,
          why: 'Each step moves one friend inward, so it takes at most n − 1 steps. Trying every pair would take about n²/2. That\'s O(N) vs O(N²)!',
        },
      ],
    },
  });
})();

/* Level 4 · Puddle Catcher — LeetCode 42 Trapping Rain Water */
(function () {
  'use strict';

  function trap(H) {
    let l = 0, r = H.length - 1, lm = 0, rm = 0, ans = 0;
    while (l < r) {
      if (H[l] < H[r]) { lm = Math.max(lm, H[l]); ans += lm - H[l]; l++; }
      else { rm = Math.max(rm, H[r]); ans += rm - H[r]; r--; }
    }
    return ans;
  }

  /* ---------- Robot ---------- */
  const LINES = [
    'def trap(h):',
    '    l, r = 0, len(h) - 1',
    '    l_max = r_max = water = 0',
    '    while l < r:',
    '        if {shorter}:',
    '            l_max = max(l_max, h[l])',
    '            water += {wl}',
    '            l += 1',
    '        else:',
    '            r_max = max(r_max, h[r])',
    '            water += {wr}',
    '            r -= 1',
    '    return water',
  ];
  const SLOTS = { shorter: 'cond', wl: 'val', wr: 'val' };
  const BLOCKS = [
    { id: 'lt', code: 'h[l] < h[r]', kind: 'cond', fn: (st) => st.h[st.l] < st.h[st.r] },
    { id: 'gt', code: 'h[l] > h[r]', kind: 'cond', fn: (st) => st.h[st.l] > st.h[st.r],
      why: 'Bunny should take the turn when <b>Bunny\'s</b> tower is the shorter one: <code>h[l] &lt; h[r]</code>.' },
    { id: 'lm', code: 'l_max - h[l]', kind: 'val', fn: (st) => st.l_max - st.h[st.l] },
    { id: 'hl', code: 'h[l] - l_max', kind: 'val', fn: (st) => st.h[st.l] - st.l_max,
      why: 'It\'s <b>flag − tower</b>, not tower − flag. Water sits <b>above</b> the tower, up to the flag.' },
    { id: 'rml', code: 'r_max - h[l]', kind: 'val', fn: (st) => st.r_max - st.h[st.l],
      why: 'Bunny uses <b>her own</b> flag, <code>l_max</code>. Bear\'s flag is on the other side.' },
    { id: 'rm', code: 'r_max - h[r]', kind: 'val', fn: (st) => st.r_max - st.h[st.r] },
    { id: 'hr', code: 'h[r] - r_max', kind: 'val', fn: (st) => st.h[st.r] - st.r_max,
      why: 'It\'s <b>flag − tower</b>, not tower − flag.' },
    { id: 'lmr', code: 'l_max - h[r]', kind: 'val', fn: (st) => st.l_max - st.h[st.r],
      why: 'Bear uses <b>his own</b> flag, <code>r_max</code>.' },
  ];
  const ACCEPT = { shorter: ['lt'], wl: ['lm'], wr: ['rm'] };

  function* program(S, H) {
    const st = { h: H, l: 0, r: H.length - 1, l_max: 0, r_max: 0, water: 0, wet: H.map(() => 0) };
    yield { line: 1, st };
    yield { line: 2, st };
    for (;;) {
      yield { line: 3, st };
      if (!(st.l < st.r)) break;
      yield { line: 4, st };
      if (S.shorter(st)) {
        st.l_max = Math.max(st.l_max, st.h[st.l]);
        yield { line: 5, st };
        const w = S.wl(st);
        st.water += w; st.wet[st.l] = w;
        yield { line: 6, st };
        st.l++;
        yield { line: 7, st };
      } else {
        st.r_max = Math.max(st.r_max, st.h[st.r]);
        yield { line: 9, st };
        const w = S.wr(st);
        st.water += w; st.wet[st.r] = w;
        yield { line: 10, st };
        st.r--;
        yield { line: 11, st };
      }
    }
    yield { line: 12, st };
    return st.water;
  }

  const ROBOT_TESTS = [
    { input: [4, 2, 0, 3, 2, 5], expect: 9, label: '[4,2,0,3,2,5] → 9' },
    { input: [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1], expect: 6, label: '[0,1,0,2,1,0,1,3,2,1,2,1] → 6' },
    { input: [3, 0, 3], expect: 3, label: '[3,0,3] → 3' },
    { input: [5, 4, 1, 2], expect: 1, label: '[5,4,1,2] → 1' },
  ];

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { trap, program, BLOCKS, ACCEPT, ROBOT_TESTS, SLOTS };
    return;
  }

  /* ================================================================== */
  const { h, $, say, ask, next, sleep, sfx, pick } = Kit;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    return el;
  };

  let B = null;
  function build(H) {
    const n = H.length;
    const maxH = Math.max(...H, 1);
    const U = Math.min(44, Math.floor(560 / n), Math.floor(260 / maxH));
    const top = 46;
    const ground = top + maxH * U;
    const W = n * U + 20;
    const root = svg('svg', { viewBox: `0 0 ${W} ${ground + 30}`, class: 'svg-stage', role: 'img' });
    root.style.maxWidth = Math.min(760, W * 1.5) + 'px';
    const board = svg('g');
    const sprites = svg('g');
    const bunny = svg('text', { class: 'friend sprite', 'data-choice': 'L' }, '🐰');
    const bear = svg('text', { class: 'friend sprite', 'data-choice': 'R' }, '🐻');
    sprites.append(bunny, bear);
    root.append(board, sprites);
    const panel = h('div', { class: 'panel-row' });
    const stage = $('#stage');
    stage.innerHTML = '';
    stage.append(root, panel);
    B = { H, U, ground, W, root, board, bunny, bear, panel, x0: (i) => 10 + i * U };
  }
  function draw(st, freshIdx) {
    const { H, U, ground, W, board, bunny, bear, panel, x0, root } = B;
    const { l, r, lm, rm, water, total } = st;
    const n = H.length;
    board.innerHTML = '';
    H.forEach((ht, i) => {
      for (let k = 0; k < ht; k++) {
        board.append(svg('rect', { class: 'brick' + (i === l || i === r ? ' on' : ''), x: x0(i) + 1, y: ground - (k + 1) * U + 1, width: U - 2, height: U - 2, rx: 4 }));
      }
      for (let k = 0; k < (water[i] || 0); k++) {
        const d = svg('rect', { class: 'drop', x: x0(i) + 1, y: ground - (ht + k + 1) * U + 1, width: U - 2, height: U - 2, rx: 4 });
        if (i !== freshIdx) d.style.animation = 'none';
        board.append(d);
      }
      board.append(svg('text', { class: 'hlabel', x: x0(i) + U / 2, y: ground + 22 }, ht));
    });
    board.append(svg('rect', { class: 'ground', x: 0, y: ground, width: W, height: 6, rx: 3 }));
    if (lm > 0) board.append(svg('line', { class: 'flagline bunny', x1: x0(0), x2: x0(Math.min(l, n - 1)) + U, y1: ground - lm * U, y2: ground - lm * U }));
    if (rm > 0) board.append(svg('line', { class: 'flagline bear', x1: x0(Math.max(r, 0)), x2: x0(n - 1) + U, y1: ground - rm * U, y2: ground - rm * U }));
    const place = (el, i) => { el.style.transform = `translate(${x0(i) + U / 2}px, ${ground - H[i] * U - 8}px)`; };
    place(bunny, Math.min(l, n - 1));
    bunny.textContent = l < r ? '🐰' : '🐰🐻';
    bear.style.display = l < r ? '' : 'none';
    if (l < r) place(bear, r);
    root.setAttribute('aria-label', `Towers ${H.join(', ')}. Water caught ${total}.`);
    panel.innerHTML = '';
    panel.append(
      h('span', { class: 'pill', html: `🐰🚩 Bunny's flag: <b>${lm}</b>` }),
      h('span', { class: 'pill blue', html: `💧 Water caught: <b>${total}</b>` }),
      h('span', { class: 'pill', html: `🐻🚩 Bear's flag: <b>${rm}</b>` }));
  }

  async function town(H, boss) {
    build(H);
    const st = { l: 0, r: H.length - 1, lm: 0, rm: 0, water: Array(H.length).fill(0), total: 0 };
    const maxH = Math.max(...H);
    draw(st);
    say('It rained on Block Town! 🌧️ Water gets stuck in the dips between towers. 🐰 Bunny walks from the left and 🐻 Bear from the right. Each one carries a <b>flag 🚩</b> that remembers the <b>tallest tower</b> they have seen.<br><small>Tip: tap Bunny or Bear, or use ← → keys. Number keys answer water questions.</small>');
    await next(boss ? 'Go! ⚔️' : "Let's catch puddles! ➡️");

    while (st.l < st.r) {
      const { l, r } = st;
      draw(st);
      say(`🐰 Bunny is on a tower <b>${H[l]}</b> tall. 🐻 Bear is on a tower <b>${H[r]}</b> tall.`);
      const tie = H[l] === H[r];
      const side = await ask('Whose turn is it?', [
        { label: '🐰 Bunny', value: 'L', ok: H[l] <= H[r], keys: ['ArrowLeft'],
          hint: `Bunny's tower (${H[l]}) is taller than Bear's (${H[r]}). The friend on the <b>shorter</b> tower goes, because the other side has a tall wall that keeps the water in.` },
        { label: '🐻 Bear', value: 'R', ok: H[r] <= H[l], keys: ['ArrowRight'],
          hint: `Bear's tower (${H[r]}) is taller than Bunny's (${H[l]}). The friend on the <b>shorter</b> tower goes, because the other side has a tall wall that keeps the water in.` },
      ]);
      if (tie) say('Same height! Either friend can go.');

      const left = side === 'L';
      const idx = left ? l : r;
      const name = left ? '🐰 Bunny' : '🐻 Bear';
      const flag = left ? st.lm : st.rm;
      const ht = H[idx];
      const level = Math.max(flag, ht);
      const w = level - ht;

      if (ht > flag) {
        if (left) st.lm = ht; else st.rm = ht;
        draw(st);
        sfx.pop();
        say(`This tower is <b>${ht}</b> tall. That's taller than ${name}'s flag (${flag})! ${name} raises the flag to <b>${ht}</b>. 🚩`);
      } else {
        say(`${name}'s flag 🚩 is at <b>${flag}</b>. This spot is only <b>${ht}</b> tall.`);
      }
      const maxOpt = Math.min(Math.max(maxH, 3), Math.max(3, w + 1));
      const options = [];
      for (let k = 0; k <= maxOpt; k++) {
        options.push({
          label: k === 0 ? '0' : `${k} 💧`, value: k, ok: k === w, keys: [String(k)],
          hint: w === 0
            ? 'The tower reaches the flag, so water just runs off. Nothing gets caught here: <b>0</b>!'
            : `Water fills up to the flag 🚩 at <b>${level}</b>. The tower is <b>${ht}</b>. So <b>${level} − ${ht} = ${w}</b>.`,
        });
      }
      await ask('How many water squares get caught on this spot?', options);
      st.water[idx] = w;
      st.total += w;
      draw(st, idx);
      if (w > 0) { sfx.cheer(); Kit.burstAt(B.panel.children[1], 10); }
      await sleep(w > 0 ? 500 : 200);
      if (left) st.l++; else st.r--;
      sfx.step();
    }
    draw(st);
    say(`🐰🐻 Bunny and Bear met on the tallest tower! Block Town caught <b>${st.total}</b> squares of water. 💧`);
    Kit.cheer(B.panel);
    await next('Next ➡️');
  }

  function drawMini(el, st) {
    el.innerHTML = '';
    const row = h('div', { class: 'mini-row' });
    st.h.forEach((v, k) => {
      const who = k === st.l && k === st.r ? '🐰🐻' : k === st.l ? '🐰' : k === st.r ? '🐻' : '';
      const w = st.wet[k];
      row.append(h('div', { class: 'mini-cell' }, h('span', { class: 'who' }, who),
        h('span', { class: 'box' + (who ? ' on' : '') + (w ? ' wet' : '') }, w ? `${v}+${w}` : v)));
    });
    el.append(h('div', null, row, h('div', { class: 'mini-out' }, `🐰🚩 ${st.l_max} · 🐻🚩 ${st.r_max} · 💧 ${st.water}`)));
  }

  const BOSS = [[3, 0, 2, 0, 4], [2, 0, 3, 1, 0, 2], [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]];

  Games.add("two-pointers/trapping-rain-water", {
    art: () => Art.level('rain'),
    lesson: {
      winTitle: 'Two Pointers Island complete! 🏝️',

      async play() {
        Kit.round(1, 1, 'Little town');
        await town([4, 2, 0, 3, 2, 5], false);
      },
      async boss(attempt) {
        Kit.round(1, 1, '👾 Boss town');
        await town(attempt === 0 ? BOSS[0] : pick(BOSS), true);
      },

      rule: {
        sentence: 'Each flag remembers the [tallest] tower seen so far. The friend on the [shorter] tower takes the turn. Water on a spot = [flag] − tower. Then that friend steps [inward].',
        distractors: ['smallest', 'taller', 'outward', 'width'],
        card: {
          emoji: '🌧️', title: 'The short side is safe to settle',
          text: 'Keep a running <b>max</b> on each side. Move the side with the <b>lower</b> wall: the other side is guaranteed taller, so this side\'s own max decides the water. <b>water += max − height</b>.',
        },
      },

      robot: {
        say: 'Teach Robot 🤖 to count puddles. It needs to know <b>who goes</b> and <b>how much water</b> each spot catches. Fill the gaps and press <b>Run</b>!',
        lines: LINES, slots: SLOTS, blocks: BLOCKS, accept: ACCEPT, tests: ROBOT_TESTS,
        program,
        start: (H) => ({ h: H, l: 0, r: H.length - 1, l_max: 0, r_max: 0, water: 0, wet: H.map(() => 0) }),
        vars: (st) => ({ l: st.l, r: st.r, l_max: st.l_max, r_max: st.r_max, water: st.water }),
        draw: drawMini,
        show: (v) => String(v),
      },

      code: {
        task: 'Write <code>trap(height)</code>: return how many squares of rain water get trapped. Use two pointers and two flags (<code>l_max</code>, <code>r_max</code>), with no extra arrays.',
        fn: { py: 'trap', js: 'trap' },
        starter: {
          py: 'def trap(height):\n    l, r = 0, len(height) - 1   # 🐰 Bunny, 🐻 Bear\n    l_max = r_max = 0           # 🚩 flags\n    water = 0\n    # your code here\n    \n    return water\n',
          js: 'function trap(height) {\n  let l = 0, r = height.length - 1; // 🐰 Bunny, 🐻 Bear\n  let lMax = 0, rMax = 0;           // 🚩 flags\n  let water = 0;\n  // your code here\n  \n  return water;\n}\n',
        },
        solution: {
          py: 'def trap(height):\n    l, r = 0, len(height) - 1\n    l_max = r_max = 0\n    water = 0\n    while l < r:\n        if height[l] < height[r]:\n            l_max = max(l_max, height[l])\n            water += l_max - height[l]\n            l += 1\n        else:\n            r_max = max(r_max, height[r])\n            water += r_max - height[r]\n            r -= 1\n    return water\n',
          js: 'function trap(height) {\n  let l = 0, r = height.length - 1, lMax = 0, rMax = 0, water = 0;\n  while (l < r) {\n    if (height[l] < height[r]) {\n      lMax = Math.max(lMax, height[l]);\n      water += lMax - height[l];\n      l++;\n    } else {\n      rMax = Math.max(rMax, height[r]);\n      water += rMax - height[r];\n      r--;\n    }\n  }\n  return water;\n}\n',
        },
        tests: [
          { args: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expect: 6 },
          { args: [[4, 2, 0, 3, 2, 5]], expect: 9 },
          { args: [[3, 0, 3]], expect: 3 },
          { args: [[1, 2, 3]], expect: 0 },
          { args: [[5]], expect: 0 },
          { args: [[5, 4, 1, 2]], expect: 1 },
        ],
        call: (args) => `trap(${JSON.stringify(args[0])})`,
        show: (v) => String(v),
      },

      reviews: [
        {
          id: 'water',
          q: 'Bunny\'s flag is at <b>3</b>. Bunny stands on a tower <b>1</b> tall. How much water sits on top?',
          options: ['2', '3', '4'], answer: 0,
          why: 'Water fills up to the flag: 3 − 1 = 2.',
        },
        {
          id: 'who',
          q: 'Bunny is on a tower <b>2</b> tall, Bear on a tower <b>5</b> tall. Who goes?',
          options: ['🐰 Bunny, the shorter side', '🐻 Bear, the taller side', 'Both at once, to finish faster'], answer: 0,
          why: 'Bear\'s side already has a wall of 5, so water on Bunny\'s side can\'t escape to the right. Bunny\'s own flag decides the water, so Bunny can safely settle her spot.',
        },
        {
          id: 'flag',
          q: 'What does each 🚩 flag (<code>l_max</code> / <code>r_max</code>) remember?',
          options: ['The tallest tower seen so far on that side', 'The last tower that friend stood on', 'All the water caught on that side so far'], answer: 0,
          why: 'The flag is a running maximum. Water can rise only as high as the tallest wall behind you.',
        },
      ],
    },
  });
})();
