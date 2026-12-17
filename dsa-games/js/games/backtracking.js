/* World 25 signature game · Pizza Toppings (Subsets)
   Every topping is a yes/no choice. Each new topping doubles the pizzas: with it and without it. */
(function () {
  'use strict';
  const { h, sleep, say } = Kit;
  const { row, num, scene } = Boards;
  const name = (p) => (p.length ? p.join('') : 'plain');

  const box = (pizzas) => row(pizzas.map((p) => ({ ico: '🍕', val: name(p) })), { gap: 6, w: 64, wrap: true });

  async function bake(tops, title, guided) {
    let pizzas = [[]];
    scene(title, h('div', { class: 'gm-note' }, `Toppings: ${tops.join(' ')}`), box(pizzas).el);
    if (guided) {
      say('Before any topping, there is just <b>one</b> pizza: plain.');
      await Kit.next('Add a topping ➡️');
    }
    for (const t of tops) {
      say(`New topping ${t}! Keep every pizza, <b>and</b> make a copy of each with ${t}. How many pizzas now?`);
      await num('', pizzas.length * 2, `${pizzas.length} without ${t} + ${pizzas.length} with ${t}.`, [pizzas.length + 1, pizzas.length]);
      const withT = pizzas.map((p) => p.concat([t]));
      pizzas = pizzas.concat(withT);
      const B = box(pizzas);
      scene(title, h('div', { class: 'gm-note' }, `Toppings: ${tops.join(' ')}`), B.el);
      withT.forEach((_, i) => B.mark(pizzas.length - withT.length + i, 'good'));
      await sleep(350);
    }
    say(`${tops.length} toppings → <b>${pizzas.length}</b> pizzas (2${['⁰', '¹', '²', '³', '⁴'][tops.length]}). ${Kit.vibe()}`);
    return pizzas;
  }

  async function missing(tops, title) {
    const all = [[]];
    tops.forEach((t) => all.slice().forEach((p) => all.push(p.concat([t]))));
    const gone = 1 + Math.floor(Math.random() * (all.length - 1));
    const shown = all.filter((_, i) => i !== gone);
    scene(title, h('div', { class: 'gm-note' }, `Toppings: ${tops.join(' ')}`), box(shown).el);
    say(`There should be ${all.length} pizzas, but only ${shown.length} came out. <b>Which one is missing?</b>`);
    const wrong = Kit.shuffle(shown.filter((p) => p.length)).slice(0, 2);
    await Kit.ask('', Kit.shuffle([{ label: name(all[gone]), value: 'ok', ok: true }].concat(wrong.map((p, i) => ({ label: name(p), value: 'w' + i, hint: 'That one is already in the oven! Go topping by topping.' })))));
  }

  async function play() {
    await Kit.banner('🍕 Pizza Toppings', 'For each topping you say <b>yes</b> or <b>no</b>. How many different pizzas can you make? (Plain counts too!)', "Let's bake ➡️", '🍕');
    Kit.round(1, 3, 'Round 1 of 3');
    await bake(['🍄', '🫑', '🍍'], '🍕 Three toppings', true);
    await Kit.next('Find the missing one ➡️');
    Kit.round(2, 3, 'Round 2 of 3 · the choice tree');
    await missing(['🍄', '🫑', '🍍'], '🍕 One pizza is missing');
    say('Thinking topping by topping (yes/no, yes/no, …) makes sure you never miss one. That\'s <b>backtracking</b>: choose, explore, undo.');
    await Kit.next('Bigger party ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · four toppings');
    scene('🍕 Toppings: 🍄 🫑 🍍 🧀', row([{ ico: '🍕', val: '?' }]).el);
    say('Four toppings. Each one doubles the pizzas. How many?');
    await num('', 16, '2 × 2 × 2 × 2', [8, 12]);
    say('n toppings → 2ⁿ pizzas. Subsets grow fast, so code must build them carefully, one choice at a time.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [['🍅', '🧅', '🫒'], ['🌶️', '🥓', '🍄'], ['🧀', '🍍', '🫑']];
  async function boss(attempt) {
    const t = SETS[attempt % 3];
    Kit.round(1, 3, '👾 Oven 1 of 3');
    await bake(t.slice(0, 2), '👾 Two toppings', false);
    await sleep(300);
    Kit.round(2, 3, '👾 Oven 2 of 3');
    await missing(t, '👾 Which pizza is missing?');
    await sleep(300);
    Kit.round(3, 3, '👾 Oven 3 of 3');
    await missing(t, '👾 Another one is missing!');
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('backtracking/subsets', { play, boss, art: () => Art.badge('🍕', 'backtracking-sig') });
})();
