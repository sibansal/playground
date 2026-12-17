/* World 15 signature game · Left, Me, Right (Binary Tree Inorder Traversal)
   Visit the whole LEFT side, then ME, then the whole RIGHT side. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { tree, scene, rand } = Boards;

  function inorder(n, out = []) { if (!n) return out; inorder(n.left, out); out.push(n); inorder(n.right, out); return out; }

  async function walk(arr, mode, title) {
    const T = tree(arr);
    scene(title, T.el);
    const seq = inorder(T.root);
    for (let k = 0; k < seq.length; k++) {
      const want = seq[k];
      if (mode === 'guided') {
        say(k === 0 ? 'Start at the root, and go <b>left, left, left</b> as far as you can. <b>Tap the first node to visit.</b>' : 'Next in <b>left → me → right</b> order?');
      } else if (k === 0) say('Tap the nodes in <b>inorder</b>: left subtree, then the node, then right subtree.');
      await Kit.ask('', T.nodes.filter((n) => !n.done).map((n) => ({
        label: String(n.val), value: n.i, spot: true, ok: n === want,
        hint: n.left && !n.left.done ? `${n.val} still has an unvisited <b>left</b> side. Go there first!` : 'Finish the left side and the parent before the right side.',
      })));
      want.done = true;
      T.mark(want.i, 'good');
      T.tag(want.i, `#${k + 1}`);
      await sleep(90);
    }
    say(`Order: <b>${seq.map((n) => n.val).join(', ')}</b>. ${Kit.vibe()}`);
    Kit.burstAt(T.el, 22);
    return seq.map((n) => n.val);
  }

  function randomTree(n) {
    const vals = Kit.shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, n);
    const root = { v: vals[0] };
    const all = [root];
    for (let k = 1; k < n; k++) {
      for (;;) {
        const p = all[rand(0, all.length - 1)];
        const side = Math.random() < 0.5 ? 'l' : 'r';
        if (!p[side]) { p[side] = { v: vals[k] }; all.push(p[side]); break; }
      }
    }
    const arr = [];
    const q = [root];
    while (q.length) {
      const x = q.shift();
      if (!x) { arr.push(null); continue; }
      arr.push(x.v);
      q.push(x.l || null, x.r || null);
    }
    while (arr[arr.length - 1] === null) arr.pop();
    return arr;
  }

  async function play() {
    await Kit.banner('🌳 Left, Me, Right', 'Every node says: "First visit <b>everything on my left</b>, then <b>me</b>, then <b>everything on my right</b>."', "Let's climb ➡️", '🌳');
    Kit.round(1, 3, 'Round 1 of 3');
    await walk([2, 1, 3], 'guided', '🌳 A tiny tree');
    await Kit.next('Next tree ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · LeetCode tree');
    await walk([1, null, 2, 3], 'guided', '🌳 [1, null, 2, 3]');
    say('Node 2 had a left child (3), so 3 came before 2!');
    await Kit.next('Magic tree ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · a search tree');
    const out = await walk([4, 2, 6, 1, 3, 5, 7], 'quick', '🌳 A binary search tree');
    say(`Look: <b>${out.join(', ')}</b> came out <b>sorted</b>! Inorder of a binary search tree is always sorted.`);
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss() {
    for (let i = 0; i < 3; i++) {
      Kit.round(i + 1, 3, `👾 Tree ${i + 1} of 3`);
      await walk(randomTree(5 + i), 'quick', `👾 Inorder walk`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('trees/inorder', { play, boss, art: () => Art.badge('🌳', 'trees-sig') });
})();
