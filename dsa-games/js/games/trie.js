/* World 20 signature game · Word Tree (Implement Trie)
   Words share their beginnings. Walk letter by letter; a ⭐ marks where a whole word ends. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { graph, scene } = Boards;

  function build(words) {
    const root = { id: 'root', ch: '•', kids: {}, end: false, depth: 0 };
    words.forEach((w) => {
      let n = root;
      for (const ch of w) {
        const id = (n === root ? '' : n.id) + ch;
        n.kids[ch] = n.kids[ch] || { id, ch, kids: {}, end: false, depth: n.depth + 1 };
        n = n.kids[ch];
      }
      n.end = true;
    });
    return root;
  }

  function draw(root, title, words, path = []) {
    let x = 0;
    let depth = 0;
    const nodes = [];
    const edges = [];
    (function walk(n) {
      depth = Math.max(depth, n.depth);
      const ks = Object.keys(n.kids).sort().map((k) => n.kids[k]);
      if (!ks.length) n.x = x++;
      else { ks.forEach(walk); n.x = (ks[0].x + ks[ks.length - 1].x) / 2; }
      nodes.push(n);
      ks.forEach((k) => edges.push([n.id, k.id]));
    })(root);
    const W = Math.max(x, 2) * 72;
    const H = (depth + 1) * 70 + 16;
    const G = graph(nodes.map((n) => ({ id: n.id, x: n.x * 72 + 36, y: n.depth * 70 + 32, label: n.ch })), edges, { W, H, r: 20 });
    G.el.style.maxWidth = Math.min(640, W * 1.25) + 'px';
    nodes.forEach((n) => { if (n.end) { G.mark(n.id, 'gold'); G.tag(n.id, '⭐'); } });
    path.forEach((id) => G.mark(id, 'on'));
    scene(title, h('div', { class: 'gm-note' }, `📖 Words: ${words.join(', ') || '(none)'}`), G.el);
    return G;
  }

  /* mode: insert | search | prefix. Returns the answer for search/prefix. */
  async function walk(words, word, mode, title) {
    let root = build(words);
    let G = draw(root, title, words);
    let n = root;
    const path = ['root'];
    G.mark('root', 'on');
    for (let k = 0; k < word.length; k++) {
      const ch = word[k];
      const next = n.kids[ch];
      say(`Letter <b>${ch}</b>: does <b>${n === root ? 'the root' : n.ch}</b> have a "${ch}" child? Tap it, or say no.`);
      const all = [];
      (function each(x) { all.push(x); Object.values(x.kids).forEach(each); })(root);
      const opts = all.filter((x) => x !== root).map((x) => ({ label: x.ch, value: x.id, spot: true, ok: next === x, hint: next ? `Only <b>children</b> of the glowing letter count. Look for "${ch}" right below it.` : `The glowing letter has no "${ch}" child.` }));
      opts.push({ label: mode === 'insert' ? `No "${ch}": grow a new branch 🌱` : `No "${ch}" child: stop ❌`, value: 'none', ok: !next, hint: `There is a "${ch}" right below the glowing letter!` });
      await Kit.ask('', opts);
      if (next) { n = next; path.push(n.id); G.mark(n.id, 'on'); await sleep(120); continue; }
      if (mode !== 'insert') {
        say(`The path breaks at "${ch}". <b>${word}</b> is not in the tree: ${mode === 'search' ? 'search' : 'startsWith'} returns <b>false</b>.`);
        return false;
      }
      words.push(word);
      root = build(words);
      let x = root;
      for (const c of word) { x = x.kids[c]; if (!path.includes(x.id)) path.push(x.id); }
      G = draw(root, title, words, path);
      say(`🌱 New letters <b>${word.slice(k)}</b> grow from there, and the last one gets a ⭐ (a word ends here).`);
      Kit.burstAt(G.el, 18);
      return true;
    }
    if (mode === 'insert') {
      words.push(word);
      G = draw(build(words), title, words, path);
      say(`Every letter was already there! Just add a ⭐ on the last "${word[word.length - 1]}".`);
      return true;
    }
    if (mode === 'prefix') {
      say('The whole path exists. For <b>startsWith</b>, is that enough?');
      await Kit.ask('', [{ label: 'Yes: return true ✅', value: 'y', ok: true }, { label: 'Only if there is a ⭐', value: 's', hint: 'Stars matter for full words, not prefixes.' }]);
      return true;
    }
    say(`Path found. For <b>search</b>, a whole word must end here. Is there a ⭐ on "${n.ch}"?`);
    await Kit.ask('', [{ label: '⭐ yes: true ✅', value: 'y', ok: n.end, hint: 'No star: it\'s only the start of a longer word.' }, { label: 'No ⭐: false ❌', value: 'n', ok: !n.end, hint: 'Look: the letter has a ⭐!' }]);
    return n.end;
  }

  async function play() {
    await Kit.banner('🌳 Word Tree', 'Words that start the same <b>share a branch</b>. Walk down one letter at a time. A ⭐ marks where a word ends.', "Let's grow ➡️", '🔤');
    const words = ['car', 'cat'];
    Kit.round(1, 3, 'Round 1 of 3 · insert');
    await walk(words, 'cart', 'insert', '🌱 insert("cart")');
    await Kit.next('Grow another ➡️');
    await walk(words, 'dog', 'insert', '🌱 insert("dog")');
    await Kit.next('Search ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · search');
    await walk(words, 'car', 'search', '🔎 search("car")');
    await Kit.next('Next ➡️');
    await walk(words, 'ca', 'search', '🔎 search("ca")');
    say('"ca" is a path but has no ⭐: not a word you inserted.');
    await Kit.next('Prefixes ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · startsWith');
    await walk(words, 'ca', 'prefix', '🔎 startsWith("ca")');
    await Kit.next('Next ➡️');
    await walk(words, 'cow', 'prefix', '🔎 startsWith("cow")');
    say('A trie answers in <b>one step per letter</b>, however many words it holds.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [
    [['tea', 'ten', 'to'], [['te', 'search'], ['te', 'prefix'], ['tea', 'search'], ['tin', 'prefix']]],
    [['sun', 'sung', 'sky'], [['sun', 'search'], ['su', 'search'], ['sk', 'prefix'], ['sea', 'prefix']]],
    [['ant', 'and', 'an'], [['an', 'search'], ['and', 'prefix'], ['ane', 'search'], ['a', 'prefix']]],
  ];
  async function boss(attempt) {
    const [words, qs] = SETS[attempt % 3];
    for (let i = 0; i < qs.length; i++) {
      const [w, mode] = qs[i];
      Kit.round(i + 1, qs.length, `👾 Query ${i + 1} of ${qs.length}`);
      await walk(words.slice(), w, mode, `👾 ${mode === 'search' ? 'search' : 'startsWith'}("${w}")`);
      await sleep(500);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('trie/trie', { play, boss, art: () => Art.badge('🔤', 'trie-sig') });
})();
