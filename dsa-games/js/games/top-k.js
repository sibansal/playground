/* World 13 signature game · Top 3 Podium (Kth Largest Element in a Stream)
   Keep only the top k. The guard at the door is the k-th place: beat them to get in. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, panel, num, scene } = Boards;
  const MED = ['🥇', '🥈', '🥉', '🏅', '🎖️'];

  async function stream(k, start, adds, title, quick) {
    let pod = start.slice().sort((a, b) => b - a).slice(0, k);
    const draw = (incoming) => {
      const T = row(Array.from({ length: k }, (_, i) => ({ ico: MED[i], val: pod[i] !== undefined ? pod[i] : '—', cls: i === k - 1 ? 'on' : '' })), { gap: 10, w: 58 });
      const P = panel([['new', '🏃 New score', incoming], ['kth', `🛡️ Guard (${k}th place)`, pod.length === k ? pod[k - 1] : '—']]);
      scene(title, T.el, P.el);
      return T;
    };
    for (const s of adds) {
      draw(s);
      const full = pod.length === k;
      const guard = pod[k - 1];
      if (full) {
        say(`A new score <b>${s}</b> arrives. The guard (${k}th place) has <b>${guard}</b>.`);
        await Kit.ask('Does it make the podium?', [
          { label: 'Gets in: guard is kicked out 🚪', value: 'in', ok: s >= guard, hint: `${s} is lower than ${guard}.` },
          { label: 'Stays out ✋', value: 'out', ok: s <= guard, hint: `${s} beats ${guard}!` },
        ]);
      } else say(`Score <b>${s}</b>: the podium has room, it walks right in.`);
      pod = pod.concat([s]).sort((a, b) => b - a).slice(0, k);
      const T = draw(s);
      if (!quick || full) {
        say('Who is the guard now?');
        await num(`${k}th largest = ?`, pod[k - 1] !== undefined ? pod[k - 1] : '—', 'The lowest score on the podium.', [pod[0], s, pod[1]]);
      }
      T.mark(k - 1, 'gold');
      await sleep(200);
    }
    say(`The guard is always the <b>smallest of the top ${k}</b>: a min-heap of size ${k} keeps it on top. ${Kit.vibe()}`);
  }

  async function play() {
    await Kit.banner('🏆 Top 3 Podium', 'Scores stream in. The podium only holds the <b>top 3</b>. The 3rd place is the guard: beat it to get in!', "Let's race ➡️", '🏆');
    Kit.round(1, 2, 'Round 1 of 2 · LeetCode stream');
    await stream(3, [4, 5, 8, 2], [3, 5, 10, 9, 4], '🏆 k = 3, starting with [4, 5, 8, 2]');
    await Kit.next('Next race ➡️');
    Kit.round(2, 2, 'Round 2 of 2 · k = 2');
    await stream(2, [6], [1, 9, 7, 3], '🏆 k = 2, starting with [6]');
    say('Only the guard matters: anything lower is ignored forever. That\'s why the heap holds just <b>k</b> items, not the whole stream.');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [[3, [10, 2, 7], [6, 12, 1, 8]], [2, [5, 9], [3, 11, 10, 4]], [3, [1, 2, 3, 4], [6, 0, 5, 7]]];
  async function boss(attempt) {
    for (let i = 0; i < 2; i++) {
      const [k, start, adds] = SETS[(attempt + i) % 3];
      Kit.round(i + 1, 2, `👾 Race ${i + 1} of 2`);
      await stream(k, start, adds, `👾 k = ${k}, start [${start.join(', ')}]`, true);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('top-k/kth-largest-stream', { play, boss, art: () => Art.badge('🏆', 'top-k-sig') });
})();
