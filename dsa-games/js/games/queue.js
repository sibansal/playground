/* World 7 signature game · Last 3 Seconds (Number of Recent Calls)
   New pings join the back; old pings leave from the front. Count who's left. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { row, panel, num, scene } = Boards;
  const W = 3000;

  async function line(times, mode, title) {
    const T = row(times.map((t, i) => ({ ico: '📞', val: t, choice: i, cls: 'dim' })), { gap: 6, w: 58 });
    const P = panel([['win', '⏱️ Keep pings from', '—'], ['count', '👥 Pings in line', 0]]);
    scene(title, T.el, P.el);
    let front = 0;
    for (let i = 0; i < times.length; i++) {
      const t = times[i];
      T.mark(i, 'dim', false);
      T.mark(i, 'on');
      P.set('win', `${t - W} to ${t}`);
      say(`📞 Ping at <b>${t}</b> joins the back. Keep only pings from <b>${t - W}</b> on.`);
      if (mode === 'guided') {
        for (;;) {
          const old = times[front] < t - W;
          const opts = [];
          for (let j = front; j <= i; j++) opts.push({ label: String(times[j]), value: j, spot: true, ok: old && j === front, hint: old ? 'Old pings leave from the <b>front</b> (left).' : `${times[j]} is not older than ${t - W}.` });
          opts.push({ label: 'Nobody (else) leaves ✋', value: 'none', ok: !old, hint: `${times[front]} is older than ${t - W}: it must go!` });
          await Kit.ask('Tap a ping that leaves, front first:', opts);
          if (!old) break;
          T.mark(front, 'on', false);
          T.mark(front, 'gone');
          front++;
        }
      } else {
        while (times[front] < t - W) { T.mark(front, 'on', false); T.mark(front, 'gone'); front++; }
        await sleep(250);
      }
      const n = i - front + 1;
      if (mode !== 'watch' || i === times.length - 1) await num(`How many pings are in the line now?`, n, 'Count the glowing pings.', [i + 1]);
      P.set('count', n);
    }
  }

  async function play() {
    await Kit.banner('📞 Last 3 Seconds', 'Pings arrive at a help desk. We only care about the last <b>3000 ms</b>. New pings join the back of the line, old ones leave from the front.', "Let's go ➡️", '📞');
    Kit.round(1, 3, 'Round 1 of 3 · you kick them out');
    await line([1, 100, 3001, 3002], 'guided', '📞 4 pings');
    say(`The oldest pings are always at the <b>front</b>, so they leave first. ${Kit.vibe()}`);
    await Kit.next('Busier desk ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await line([500, 2000, 3600, 4100, 7000], 'guided', '📞 5 pings');
    await Kit.next('Speed round ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · just count');
    await line([10, 1500, 2900, 3500, 5000, 6200], 'quick', '📞 Count only');
    say('🚶 A queue: join at the back, leave from the front. First in, first out!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  const SETS = [[[200, 1800, 3300, 4000, 6500], [1, 2, 3, 3004, 6006]], [[700, 2500, 3800, 4600, 9000], [5, 3010, 3020, 6020, 6025]], [[1000, 2000, 3000, 4001, 7002], [50, 60, 3055, 3070, 6100]]];
  async function boss(attempt) {
    const list = SETS[attempt % 3];
    for (let i = 0; i < list.length; i++) {
      Kit.round(i + 1, list.length, `👾 Desk ${i + 1} of ${list.length}`);
      await line(list[i], 'quick', `👾 ${list[i].length} pings`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('queue/recent-counter', { play, boss, art: () => Art.badge('📞', 'queue-sig') });
})();
