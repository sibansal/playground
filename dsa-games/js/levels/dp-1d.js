/* World 23 · Dynamic Programming 1D */
Levels.add('dp-1d/climb-stairs', {
  conv: '_',
  story: 'You climb stairs 🪜 taking <b>1 or 2 steps</b> at a time. How many different ways to reach the top? Think backwards: to stand on a step, your last hop came from <b>one step below</b> or <b>two steps below</b>. So ways(step) = ways(one below) + ways(two below). Write answers down as you go up!',
  rules: [['🏠', 'The ground (step 0): 1 way (just stand there).'], ['1️⃣', 'Step 1: 1 way.'], ['➕', 'Every other step: ways(one below) + ways(two below).'], ['📝', 'Only the last two answers are needed: keep two numbers.']],
  map: [['Two answers', '<code>a, b</code>'], ['Next step', '<code>a, b = b, a + b</code>'], ['Repeat n times', '<code>range(n)</code>']],
  rule: {
    s: 'Ways to reach a step = ways to the step one [below] + ways to the step [two] below. Build from the [bottom] up.',
    d: ['above', 'three', 'top'],
    card: { emoji: '🪜', title: 'Build from smaller answers', text: 'f(n) = f(n−1) + f(n−2): each answer reuses two earlier ones. Keep just two variables: O(N) time, O(1) space.' },
  },
  gaps: [
    ['a, b = b, a + b', 'do', ['a, b = b, a * b', 'a, b = a + b, b'], 'Ways to the next step = ways one below + ways two below.'],
    ['range(n)', 'val', ['range(n - 1)', 'range(n + 1)'], 'Climb up one step at a time, <b>n</b> times.'],
    ['a, b = 1, 1', 'do', ['a, b = 0, 1', 'a, b = 1, 2'], 'The ground (step 0) has 1 way, and so does step 1.'],
  ],
  tests: [[2], [3], [1], [5], [4]],
  boss: [[6], [7], [8], [10]],
  quiz: [
    ['Ways to step 4 are 5, ways to step 5 are 8. Ways to step 6?', ['13', '40', '9'], '5 + 8 = 13.'],
    ['Why write down earlier answers?', ['So each step is computed once instead of again and again', 'To check the stairs', 'Because steps change'], 'That\'s the heart of dynamic programming.'],
  ],
});

Levels.add('dp-1d/house-robber', {
  conv: '_',
  story: 'Trick-or-treat 🏠🍬! Each house has some candy, but if you visit <b>two neighbors</b> in a row, the alarm rings. Most candy possible? At each house choose: <b>skip it</b> (keep the best so far) or <b>take it</b> (best from two houses back + this candy).',
  rules: [['🚫', 'Never visit two houses next to each other.'], ['🤔', 'At each house: skip or take?'], ['⏭️', 'Skip: keep the best total so far.'], ['🍬', 'Take: best total from two houses back + this house.']],
  map: [['Best two back', '<code>rob1</code>'], ['Best so far', '<code>rob2</code>'], ['Choose', '<code>max(rob1 + x, rob2)</code>']],
  rule: {
    s: 'At each house, choose the bigger of [skipping] it or [taking] it plus the best from [two] houses back.',
    d: ['three', 'doubling', 'running'],
    card: { emoji: '🏠', title: 'Take or skip', text: 'best[i] = max(best[i−1], best[i−2] + nums[i]). Two rolling variables: O(N) time, O(1) space.' },
  },
  gaps: [
    ['rob1, rob2 = rob2, max(rob1 + x, rob2)', 'do', ['rob1, rob2 = rob2, rob1 + x', 'rob1, rob2 = rob2, max(rob2 + x, rob1)'], 'Best now = max(take: two-back + x, skip: best so far).'],
    ['return rob2', 'do', ['return rob1', 'return max(rob1, rob2) + 1'], 'The best total after the last house.'],
    ['rob1 = rob2 = 0', 'do', ['rob1 = rob2 = 1', 'rob1 = 0; rob2 = nums[0]'], 'Before any house, you have 0 candy.'],
  ],
  tests: [[[1, 2, 3, 1]], [[2, 7, 9, 3, 1]], [[5]], [[2, 1, 1, 2]], [[0, 0]]],
  boss: [[[3, 10, 3]], [[4, 1, 2, 7]], [[1, 1, 1, 1, 1]], [[6, 0, 0, 6]]],
  quiz: [
    ['Houses [3, 10, 3]. Best haul?', ['10', '6', '16'], 'Taking 10 blocks both 3s, but 10 > 3 + 3.'],
    ['How many earlier answers do you need at each house?', ['Two: one back and two back', 'All of them', 'None'], 'So two variables are enough.'],
  ],
});

Levels.add('dp-1d/lis', {
  conv: '_',
  story: 'Build the tallest tower 📶 of numbers that keep getting <b>bigger</b> (you may skip numbers). Keep a row of tower tops: tops[i] is the smallest top of any tower with i + 1 blocks. A new number either starts a taller tower, or makes some tower\'s top <b>smaller</b> (easier to build on later).',
  rules: [['📶', 'tops stays sorted.'], ['🔍', 'Binary search: first top ≥ the new number.'], ['🆕', 'None? The number makes a new, taller tower.'], ['⬇️', 'Otherwise replace that top with the smaller number.']],
  map: [['Tower tops', '<code>tails</code>'], ['Where it fits', '<code>bisect_left(tails, x)</code>'], ['Answer', '<code>len(tails)</code>']],
  rule: {
    s: 'Keep the [smallest] top for every tower height. A new number replaces the first top that is [≥] it, or makes the tower [taller].',
    d: ['biggest', '<', 'shorter'],
    card: { emoji: '📶', title: 'Patience sorting', text: 'tails[i] = smallest possible tail of an increasing subsequence of length i+1. Binary search each number: O(N log N).' },
  },
  gaps: [
    ['bisect_left(tails, x)', 'val', ['bisect_right(tails, x)', 'len(tails)'], 'Find the first top that is <b>≥ x</b> (equal numbers can\'t stack: strictly increasing).'],
    ['tails.append(x)', 'do', ['tails.insert(0, x)', 'tails[-1] = x'], 'Bigger than every top? Start a new, <b>taller</b> tower.'],
    ['tails[idx] = x', 'do', ['tails.append(x)', 'tails[idx - 1] = x'], 'Otherwise lower that tower\'s top to x.'],
  ],
  tests: [[[10, 9, 2, 5, 3, 7, 101, 18]], [[0, 1, 0, 3, 2, 3]], [[7, 7, 7, 7]], [[4, 10, 4, 3, 8, 9]], [[1]]],
  boss: [[[3, 1, 2]], [[5, 6, 1, 2, 3]], [[9, 8, 7]], [[1, 3, 2, 4]]],
  quiz: [
    ['Why replace a top with a smaller number?', ['A smaller top is easier to build on later', 'To make the tower shorter', 'Smaller numbers are rare'], 'It keeps more futures possible.'],
    ['Is tails the actual increasing subsequence?', ['No, but its length is the answer', 'Yes, always', 'Only when sorted'], 'It\'s a clever summary, not the sequence itself.'],
  ],
});

Levels.add('dp-1d/stock-iv', {
  conv: '_',
  story: 'Your lemonade stand 🍋 can buy and sell lemons, at most <b>k</b> times. For each trade number i, track the cheapest effective buy price and the best profit. The trick: buying for trade i can use the profit from trade i − 1! With lots of trades allowed, just grab every price rise.',
  rules: [['🔢', 'buy[i]: cheapest cost to be holding during trade i.'], ['💰', 'profit[i]: best profit after finishing trade i.'], ['🔗', 'buy[i] uses profit[i − 1].'], ['📈', 'k is huge? Add up every upward step.']],
  map: [['Cheapest buy', '<code>min(buy[i], p - profit[i - 1])</code>'], ['Best profit', '<code>max(profit[i], p - buy[i])</code>'], ['Many trades', '<code>max(0, prices[i] - prices[i - 1])</code>']],
  rule: {
    s: 'Track the best [buy] and best [profit] for each trade number. Buying for trade i uses the profit of trade i minus [one].',
    d: ['sell', 'two', 'loss'],
    card: { emoji: '🍋', title: 'States per transaction', text: 'For j = 1..k: buy[j] = min(buy[j], p − profit[j−1]), profit[j] = max(profit[j], p − buy[j]). O(N·k).' },
  },
  gaps: [
    ['min(buy[i], p - profit[i - 1])', 'val', ['min(buy[i], p)', 'min(buy[i], p - profit[i])'], 'Buying for trade i can use the profit already earned in trade <b>i − 1</b>.'],
    ['max(profit[i], p - buy[i])', 'val', ['max(profit[i], p - buy[i - 1])', 'p - buy[i]'], 'Sell today, or keep the best profit so far.'],
    ['max(0, prices[i] - prices[i - 1])', 'val', ['prices[i] - prices[i - 1]', 'max(0, prices[i] - prices[0])'], 'With unlimited trades, add every rise and ignore every drop.'],
  ],
  tests: [[2, [2, 4, 1]], [2, [3, 2, 6, 5, 0, 3]], [1, [1, 2, 3, 4]], [3, [1, 3, 1, 3]], [1, [7, 1, 5, 3, 6, 4]], [2, [1, 2, 4, 2, 5, 7, 2, 4, 9, 0]], [2, [1, 2, 3]]],
  boss: [[1, [5, 1, 4]], [2, [1, 5, 2, 8]], [1, [9, 8, 7]], [2, [3, 3, 5, 0, 0, 3, 1, 4]]],
  quiz: [
    ['With unlimited trades, what\'s the profit on prices [1, 3, 2, 5]?', ['5', '4', '3'], '(3 − 1) + (5 − 2) = 5.'],
    ['Why does buy[i] subtract profit[i − 1]?', ['Earlier profit makes this buy effectively cheaper', 'To count trades', 'It is a bug'], 'Money from trade i−1 pays toward trade i.'],
  ],
});
