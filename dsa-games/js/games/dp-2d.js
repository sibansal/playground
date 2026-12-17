/* World 24 signature game · Robot Paths (Unique Paths)
   Every box can be entered from above or from the left: paths(box) = up + left. */
(function () {
  'use strict';
  const { sleep, say } = Kit;
  const { grid, num, scene } = Boards;

  async function garden(R, C, mode, title) {
    const G = grid(R, C, (r, c) => ({ text: r === 0 && c === 0 ? '🤖' : r === R - 1 && c === C - 1 ? '🌼' : '?' }), { cell: 54 });
    scene(title, G.el);
    const dp = Array.from({ length: R }, () => Array(C).fill(0));
    if (mode === 'guided') {
      say('The robot only moves <b>right ➡️ or down ⬇️</b>. How many paths reach a box in the <b>top row</b>?');
      await num('', 1, 'Only one way: keep going right.', [2, 0]);
    }
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (r === 0 || c === 0) { dp[r][c] = 1; G.set(r, c, r + c ? '1' : '🤖1', 'good'); }
    }
    await sleep(250);
    for (let r = 1; r < R; r++) {
      for (let c = 1; c < C; c++) {
        const up = dp[r - 1][c];
        const left = dp[r][c - 1];
        dp[r][c] = up + left;
        G.cell(r, c).classList.add('on');
        G.cell(r - 1, c).classList.add('gold');
        G.cell(r, c - 1).classList.add('gold');
        say(mode === 'guided' ? `Into this box from above (<b>${up}</b> paths) or from the left (<b>${left}</b> paths). Total?` : 'Up + left?');
        await num('', dp[r][c], `${up} + ${left}`, [up * left, up + left + 1, Math.max(up, left)]);
        G.clear('gold', 'on');
        G.set(r, c, String(dp[r][c]), 'good');
        await sleep(80);
      }
    }
    G.set(R - 1, C - 1, `🌼${dp[R - 1][C - 1]}`, 'gold');
    Kit.burstAt(G.cell(R - 1, C - 1), 22);
    say(`<b>${dp[R - 1][C - 1]}</b> different paths to the flower! ${Kit.vibe()}`);
    return dp[R - 1][C - 1];
  }

  async function play() {
    await Kit.banner('🤖 Robot Paths', 'A robot crosses a garden moving only <b>right</b> or <b>down</b>. How many different paths reach the 🌼? Fill each box with its number of paths!', "Let's roll ➡️", '🌼');
    Kit.round(1, 3, 'Round 1 of 3');
    await garden(3, 3, 'guided', '🤖 A 3 × 3 garden');
    await Kit.next('Bigger garden ➡️');
    Kit.round(2, 3, 'Round 2 of 3');
    await garden(3, 5, 'quick', '🤖 A 3 × 5 garden');
    say('Each box only looks at its <b>up</b> and <b>left</b> neighbors, which are already filled in.');
    await Kit.next('Shortcut ➡️');
    Kit.round(3, 3, 'Round 3 of 3 · LeetCode garden');
    scene('🤖 3 rows × 7 columns', grid(3, 7, (r, c) => ({ text: r === 0 && c === 0 ? '🤖' : r === 2 && c === 6 ? '🌼' : '' }), { cell: 40 }).el);
    say('Every path is exactly <b>2 downs and 6 rights</b>, in some order. Filling the grid gives…?');
    await num('', 28, 'Choose where the 2 downs go among 8 moves: 8 × 7 ÷ 2.', [21, 36]);
    say('Grid DP: answer[box] = answer[up] + answer[left]. Or use the combination shortcut!');
    Kit.xp(20, Kit.$('#stage'));
    await Kit.next('Rule card time 🃏');
  }

  async function boss(attempt) {
    const sizes = [[[2, 4], [3, 4]], [[4, 3], [3, 3]], [[2, 5], [4, 3]]][attempt % 3];
    for (let i = 0; i < sizes.length; i++) {
      const [R, C] = sizes[i];
      Kit.round(i + 1, sizes.length, `👾 Garden ${i + 1} of ${sizes.length}`);
      await garden(R, C, 'quick', `👾 ${R} × ${C} garden`);
      await sleep(400);
    }
    say(`Boss down! ${Kit.vibe()}`);
  }

  Games.add('dp-2d/unique-paths', { play, boss, art: () => Art.badge('🤖', 'dp-2d-sig') });
})();
