/* World 19 · Greedy */
Levels.add('greedy/assign-cookies', {
  conv: '_',
  story: 'Kids 🧒 each need a cookie 🍪 at least as big as their hunger. Make as many kids happy as you can! Line up kids from least to most hungry and cookies from smallest to biggest. Give each kid the <b>smallest cookie that works</b>, so big cookies are saved for hungry kids.',
  rules: [['📏', 'Sort kids by hunger and cookies by size.'], ['🍪', 'Offer the smallest cookie left to the least hungry kid.'], ['😊', 'Big enough? That kid is happy, next kid!'], ['🗑️', 'Too small? That cookie won\'t help anyone hungrier: skip it.']],
  map: [['Sort', '<code>g.sort(); s.sort()</code>'], ['Fits', '<code>s[j] >= g[i]</code>'], ['Happy kids', '<code>i</code>']],
  rule: {
    s: 'Sort both lines. Give the least hungry kid the [smallest] cookie that is [big] enough. A cookie that is too small gets [skipped].',
    d: ['biggest', 'shared', 'eaten twice'],
    card: { emoji: '🍪', title: 'Smallest that works', text: 'Greedy: matching the least hungry kid with the smallest sufficient cookie never hurts the future. O(N log N) for sorting.' },
  },
  gaps: [
    ['g.sort(); s.sort()', 'do', ['g.sort()', 's.sort(); g.sort(reverse=True)'], 'Line up <b>both</b>: kids by hunger and cookies by size, smallest first.'],
    ['s[j] >= g[i]', 'cond', ['s[j] > g[i]', 's[j] <= g[i]'], 'A cookie works if it is <b>at least</b> as big as the kid\'s hunger.'],
    ['return i', 'do', ['return j', 'return len(g)'], '<code>i</code> counts the happy kids.'],
  ],
  tests: [[[1, 2, 3], [1, 1]], [[1, 2], [1, 2, 3]], [[10, 9, 8, 7], [5, 6, 7, 8]], [[2], []], [[3, 1], [1, 2, 3]], [[1, 2], [3, 1]]],
  boss: [[[1, 1], [1]], [[2, 3], [3, 1, 2]], [[5], [4, 4]], [[1, 2, 3], [3]]],
  quiz: [
    ['Why give the smallest cookie that works, not the biggest?', ['Big cookies are saved for hungrier kids', 'Small cookies taste better', 'It is random'], 'Wasting a big cookie on a small hunger can cost a kid later.'],
    ['A cookie is too small for the least hungry kid left. What now?', ['Skip it: it is too small for everyone left', 'Give it anyway', 'Stop'], 'Everyone else is even hungrier.'],
  ],
});

Levels.add('greedy/jump-game', {
  conv: '_',
  story: 'A frog 🐸 on lily pads. Each pad has a number: the frog can jump <b>up to</b> that many pads ahead. Can it reach the last pad? Walk along and remember the <b>farthest pad</b> you could reach so far. Ever standing past that? Stuck!',
  rules: [['🏁', 'Farthest reachable starts at pad 0.'], ['🐸', 'From pad i you can reach i + jump.'], ['📏', 'Update the farthest reach.'], ['🛑', 'If pad i is past the farthest reach, you can\'t get there.']],
  map: [['Farthest reach', '<code>reach</code>'], ['Stuck', '<code>i > reach</code>'], ['Update', '<code>max(reach, i + x)</code>']],
  rule: {
    s: 'Track the [farthest] pad you can reach. If you stand [past] it, you are stuck. Otherwise [update] it.',
    d: ['closest', 'before', 'reset'],
    card: { emoji: '🐸', title: 'Keep the best reach', text: 'Greedy: only the farthest reachable index matters, not which jumps got you there. One pass, O(N).' },
  },
  gaps: [
    ['i > reach', 'cond', ['i >= reach', 'reach > i'], 'Stuck only if this pad is <b>beyond</b> the farthest reach.'],
    ['max(reach, i + x)', 'val', ['max(reach, x)', 'reach + x'], 'From pad i you can reach pad <b>i + x</b>; keep the farthest.'],
  ],
  tests: [[[2, 3, 1, 1, 4]], [[3, 2, 1, 0, 4]], [[0]], [[1, 0, 1]], [[2, 0, 0]]],
  boss: [[[1, 1, 1]], [[2, 0, 1, 0]], [[4, 0, 0, 0, 0]], [[0, 2]]],
  quiz: [
    ['Pads [3, 2, 1, 0, 4]. Why is the frog stuck?', ['Every path lands on the 0 pad', 'The first jump is too short', 'The last pad is too big'], 'The farthest reach stays at pad 3.'],
    ['Does it matter which jumps the frog takes?', ['No: only the farthest reach matters', 'Yes: always jump the max', 'Yes: always jump 1'], 'That\'s the greedy insight.'],
  ],
});

Levels.add('greedy/gas-station', {
  conv: '_',
  story: 'A road trip ⛽ around a circle of gas stations. Each station gives some gas, and driving to the next costs some gas. Where should you start? If the total gas is less than the total cost: impossible. Otherwise drive along; whenever your tank goes <b>below 0</b>, none of the stations so far can be the start, so try the <b>next</b> one.',
  rules: [['🧮', 'Total gas < total cost? No answer (−1).'], ['🚗', 'Drive, adding gas − cost to the tank.'], ['🫗', 'Tank below 0? Start fresh at the next station.'], ['🏁', 'The last fresh start is the answer.']],
  map: [['Impossible', '<code>sum(gas) < sum(cost)</code>'], ['Tank', '<code>total</code>'], ['Fresh start', '<code>start = i + 1; total = 0</code>']],
  rule: {
    s: 'If total gas is [less] than total cost, it\'s impossible. When the tank goes [below] zero, restart at the [next] station.',
    d: ['more', 'above', 'first'],
    card: { emoji: '⛽', title: 'Restart after a failure', text: 'If you run dry between a and b, no station in a..b can be the start. With enough total gas, the last restart works. O(N).' },
  },
  gaps: [
    ['sum(gas) < sum(cost)', 'cond', ['sum(gas) <= sum(cost)', 'sum(gas) > sum(cost)'], 'Not enough gas <b>in total</b>? Then no start can work (equal is OK!).'],
    ['total < 0', 'cond', ['total <= 0', 'total > 0'], 'Ran dry (<b>below</b> zero)? None of the stations so far can be the start.'],
    ['start = i + 1; total = 0', 'do', ['start = i; total = 0', 'start = i + 1'], 'Try the <b>next</b> station as the new start, with an empty tank.'],
  ],
  tests: [[[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]], [[2, 3, 4], [3, 4, 3]], [[5], [4]], [[3, 1, 1], [1, 2, 2]], [[1, 2], [2, 1]]],
  boss: [[[2, 2], [1, 3]], [[1, 1, 3], [2, 2, 1]], [[4, 0], [2, 3]], [[3, 3], [4, 3]]],
  quiz: [
    ['Your tank goes negative at station 4 after starting at 1. What next?', ['Start again at station 5', 'Start again at station 2', 'Give up'], 'Stations 1–4 all fail as starts.'],
    ['Why does the total gas check come first?', ['If total gas < total cost, no start can work', 'It is the fastest line', 'To find the start'], 'You can\'t create gas from nowhere.'],
  ],
});

Levels.add('greedy/candy', {
  conv: '_',
  story: 'Kids in a line 🍭 each have a rating. Everyone gets at least 1 candy, and a kid with a higher rating than a neighbor must get <b>more</b> than that neighbor. Fewest candies total? Two sweeps: left-to-right fixes the left neighbor rule, right-to-left fixes the right neighbor rule.',
  rules: [['1️⃣', 'Everyone starts with 1 candy.'], ['➡️', 'Left to right: beat your left neighbor? Get one more than them.'], ['⬅️', 'Right to left: beat your right neighbor? Get at least one more than them.'], ['➕', 'Add them all up.']],
  map: [['Start', '<code>[1] * n</code>'], ['Left rule', '<code>candies[i - 1] + 1</code>'], ['Right rule', '<code>max(candies[i], candies[i + 1] + 1)</code>']],
  rule: {
    s: 'Everyone starts with [one]. Sweep left to right for the left rule, then [right] to left for the right rule, keeping the [bigger] count.',
    d: ['zero', 'middle', 'smaller'],
    card: { emoji: '🍭', title: 'Two greedy sweeps', text: 'Each sweep satisfies one neighbor constraint; taking the max keeps both. O(N) time.' },
  },
  gaps: [
    ['candies[i - 1] + 1', 'val', ['candies[i] + 1', 'candies[i - 1]'], 'Higher rating than the left neighbor → one more than <b>that neighbor</b>.'],
    ['range(n - 2, -1, -1)', 'val', ['range(n - 1, -1, -1)', 'range(n - 2, 0, -1)'], 'The second sweep walks right-to-left from the second-to-last kid down to kid 0.'],
    ['max(candies[i], candies[i + 1] + 1)', 'val', ['candies[i + 1] + 1', 'candies[i] + 1'], 'Keep whichever is <b>bigger</b>: the left rule or the right rule.'],
  ],
  tests: [[[1, 0, 2]], [[1, 2, 2]], [[1, 3, 4, 5, 2]], [[5]], [[1, 2, 87, 87, 87, 2, 1]]],
  boss: [[[3, 2, 1]], [[1, 1, 1]], [[2, 4, 3]], [[1, 6, 10, 8, 7, 3, 2]]],
  quiz: [
    ['Ratings [1, 2, 2]. Candies?', ['[1, 2, 1] = 4', '[1, 2, 3] = 6', '[1, 1, 1] = 3'], 'Equal ratings don\'t need more.'],
    ['Why two sweeps instead of one?', ['Each sweep handles one neighbor direction', 'One sweep is too fast', 'To count twice'], 'A single pass can\'t see what comes later.'],
  ],
});
