/* World 2 signature game · Middle Car (Middle of the Linked List)
   Tortoise walks 1 car, Hare jumps 2. When Hare runs out of train, Tortoise is in the middle. */
(function () {
  'use strict';
  const { h, $, sleep, say } = Kit;
  const { row, pick, panel } = Boards;

  async function ride(n, mode, opts = {}) {
    const stage = $('#stage');
    stage.innerHTML = '';
    const vals = Array.from({ length: n }, (_, i) => i + 1);
    const cars = vals.map((v, i) => ({ ico: i === 0 ? '🚂' : '🚃', val: v, aria: `car ${v}` }));
    cars.push({ ico: '🛑', val: '', cls: 'dim', aria: 'end of the track' });
    const T = row(cars, { gap: 6, w: 52 });
    const P = panel([['slow', '🐢 Tortoise on car', 1], ['fast', '🐇 Hare on car', 1]]);
    stage.append(h('div', { class: 'stage-title' }, opts.title || `🚂 A train with ${n} cars`), T.el, P.el);
    const tort = T.sprite('t', '🐢', 0);
    const hare = T.sprite('h', '🐇', 0);
    let slow = 0;
    let fast = 0;

    if (mode === 'predict') {
      say(opts.prompt || `No walking yet! Hare jumps 2, Tortoise walks 1. <b>Tap the car where Tortoise will stop.</b>`);
      const mid = Math.floor(n / 2);
      await pick('', vals.map((v, i) => ({ value: i, ok: i === mid })),
        'Tortoise goes half as far as Hare. Hare goes all the way to the end, so Tortoise ends halfway. For an even train, it\'s the <b>second</b> middle car.');
    }
    while (fast < n - 1) {
      const land = fast + 2;
      if (mode === 'guided' || mode === 'hare') {
        say(`🐇 Hare jumps <b>2 cars</b>. Tap where he lands!${land >= n ? ' (Careful, is there even a car there?)' : ''}`);
        await pick('', [...vals.map((v, i) => ({ value: i, ok: i === land })), { value: n, ok: land === n }],
          `Count 2 cars forward from car ${fast + 1}.`);
      }
      fast = land;
      hare.to(fast);
      P.set('fast', fast < n ? fast + 1 : 'off! 💨');
      if (fast >= n) say('💨 Hare hopped right off the end of the train!');
      if (mode === 'guided') {
        say('🐢 Now Tortoise walks <b>1 car</b>. Tap her new car!');
        await pick('', vals.map((v, i) => ({ value: i, ok: i === slow + 1 })), 'Tortoise is slow: just <b>one</b> car forward.');
      } else await sleep(mode === 'predict' ? 380 : 260);
      slow++;
      tort.to(slow);
      P.set('slow', slow + 1);
      if (mode !== 'predict') await sleep(250);
    }
    if (mode === 'guided' || mode === 'hare') {
      say(fast === n - 1 ? '🐇 Hare is on the <b>last car</b>: no room for 2 more jumps. Tap the <b>middle</b> car!' : '🐇 Hare is off the train. Tap the <b>middle</b> car!');
      await pick('', vals.map((v, i) => ({ value: i, ok: i === slow })), 'Look where Tortoise is standing! 🐢');
    }
    T.mark(slow, 'gold');
    Kit.burstAt(T.items[slow], 20);
    return slow;
  }

  async function play() {
    await Kit.banner('🚂 Middle Car', 'Tortoise 🐢 walks 1 car. Hare 🐇 jumps 2. Let\'s see where they end up!', "Let's ride ➡️", '🐢🐇');
    Kit.round(1, 3, 'Ride 1 of 3 · you move both');
    await ride(7, 'guided');
    say(`🎯 Car <b>4</b> is the middle of 7 cars, and Tortoise is standing on it! ${Kit.vibe()}`);
    await Kit.next('Next train ➡️');

    Kit.round(2, 3, 'Ride 2 of 3 · an even train');
    await ride(6, 'hare', { title: '🚂 6 cars: two middles?' });
    say('With 6 cars there are two middles (3 and 4). Tortoise lands on the <b>second</b> one, car 4. That\'s exactly what LeetCode wants!');
    await Kit.next('Next train ➡️');

    Kit.round(3, 3, 'Ride 3 of 3 · predict it');
    await ride(9, 'predict', { title: '🚂 9 cars: predict first!' });
    say('🐢 Tortoise always goes <b>half as far</b> as Hare. So when Hare reaches the end, Tortoise is in the middle. One trip, no counting!');
    Kit.xp(20, $('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    const sizes = [[5, 8, 11], [6, 9, 12], [7, 10, 4]][attempt % 3];
    for (let i = 0; i < sizes.length; i++) {
      Kit.round(i + 1, sizes.length, `👾 Train ${i + 1} of ${sizes.length}`);
      await ride(sizes[i], 'predict', { title: `👾 ${sizes[i]} cars. Where does Tortoise stop?`, prompt: `Tap the car where 🐢 stops. No practice run!` });
      await sleep(500);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('fast-slow/middle-node', { play, boss, art: () => Art.badge('🐢', 'fast-slow-sig') });
})();
