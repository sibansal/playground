/* World 24 · Dynamic Programming 2D */
Levels.add('dp-2d/unique-paths', {
  conv: '_',
  story: 'A robot 🤖 in the top-left of a garden grid can only move <b>right</b> or <b>down</b>. How many different paths reach the bottom-right flower 🌼? Each box can be reached from the box <b>above</b> or the box to the <b>left</b>, so its count is their sum. (There\'s even a one-line math shortcut!)',
  rules: [['➡️', 'Moves: only right or down.'], ['1️⃣', 'Top row and left column: exactly 1 path each.'], ['➕', 'Any other box = paths from above + paths from the left.'], ['🧮', 'Shortcut: choose which of the (m−1)+(n−1) moves go down.']],
  map: [['Box count', '<code>dp[r][c] = dp[r-1][c] + dp[r][c-1]</code>'], ['Shortcut', '<code>comb(m + n - 2, m - 1)</code>']],
  rule: {
    s: 'Each box\'s count is the count from [above] plus the count from the [left]. The edges have exactly [one] path.',
    d: ['below', 'right', 'zero'],
    card: { emoji: '🤖', title: 'Sum of above + left', text: 'Grid DP: dp[r][c] = dp[r−1][c] + dp[r][c−1]. Or count arrangements of downs and rights: C(m+n−2, m−1).' },
  },
  gaps: [
    ['comb(m + n - 2, m - 1)', 'val', ['comb(m + n, m)', 'comb(m + n - 2, m)', 'm * n'], 'There are (m−1) downs and (n−1) rights: choose where the <b>m − 1</b> downs go among <b>m + n − 2</b> moves.'],
  ],
  tests: [[3, 7], [3, 2], [1, 1], [2, 2], [4, 4]],
  boss: [[2, 3], [3, 3], [1, 5], [5, 2]],
  quiz: [
    ['Box above has 3 paths, box to the left has 3. This box?', ['6', '9', '3'], 'Paths add up: 3 + 3.'],
    ['Why does the top row have only 1 path per box?', ['You can only keep moving right to get there', 'It is the start', 'Boxes there are blocked'], 'No downs allowed before you arrive.'],
  ],
});

Levels.add('dp-2d/min-path-sum', {
  conv: '_',
  story: 'Each garden box has a toll 🪙. Walk from top-left to bottom-right moving only right or down, paying as little as possible. The cheapest cost to reach a box = its toll + the <b>cheaper</b> of (from above) and (from the left). One row of numbers is all you need!',
  rules: [['🪙', 'Each box adds its toll.'], ['⬇️⬅️', 'Come from above or from the left, whichever is cheaper.'], ['📏', 'Keep one row: dp[c + 1] is the cost to reach column c.'], ['🚫', 'Outside the grid costs ∞ (never chosen).']],
  map: [['One row', '<code>dp</code>'], ['Cheaper way in', '<code>min(dp[c + 1], dp[c])</code>'], ['Start', '<code>dp[1] = 0</code>']],
  rule: {
    s: 'Cost of a box = its toll + the [cheaper] of the box [above] and the box to the [left].',
    d: ['pricier', 'below', 'right'],
    card: { emoji: '🪙', title: 'Grid DP with min', text: 'dp[r][c] = grid[r][c] + min(dp[r−1][c], dp[r][c−1]). Rolling one row: O(R·C) time, O(C) space.' },
  },
  gaps: [
    ['row[c] + min(dp[c + 1], dp[c])', 'val', ['row[c] + max(dp[c + 1], dp[c])', 'row[c] + dp[c]'], 'Come from above (<code>dp[c + 1]</code>) or the left (<code>dp[c]</code>), whichever is <b>cheaper</b>.'],
    ['dp[1] = 0', 'do', ['dp[0] = 0', 'dp[1] = 1'], 'Before the start box, the cost is 0, placed right above it.'],
  ],
  tests: [[[[1, 3, 1], [1, 5, 1], [4, 2, 1]]], [[[1, 2, 3], [4, 5, 6]]], [[[5]]], [[[1, 2], [1, 1]]]],
  boss: [[[[1, 9], [1, 1]]], [[[2, 2, 2]]], [[[1, 4], [2, 8], [3, 1]]], [[[0, 0], [9, 0]]]],
  quiz: [
    ['From above costs 7, from the left costs 4, toll here is 2. Total?', ['6', '9', '13'], '2 + min(7, 4).'],
    ['Why is one row enough?', ['Each box only needs the row above and the box to its left', 'Grids are always one row', 'To skip boxes'], 'Overwrite the row as you go.'],
  ],
});

Levels.add('dp-2d/lcs', {
  conv: '_',
  story: 'Two words 🔗. What\'s the longest string of letters both contain <b>in order</b> (not necessarily next to each other)? Fill a table: same letters? Diagonal + 1. Different? The best of skipping a letter from either word (up or left).',
  rules: [['🔤', 'Compare letter i of word 1 with letter j of word 2.'], ['↘️', 'Same: 1 + the answer without both letters (diagonal).'], ['⬆️⬅️', 'Different: best of skipping one letter (up or left).'], ['📏', 'Keep one row plus the old diagonal value.']],
  map: [['Table row', '<code>dp</code>'], ['Diagonal', '<code>prev</code>'], ['Same letter', '<code>prev + 1</code>']],
  rule: {
    s: 'Same letters: [diagonal] plus one. Different letters: the [best] of up and [left].',
    d: ['zero', 'worst', 'down'],
    card: { emoji: '🔗', title: 'Match or skip', text: 'dp[i][j] = dp[i−1][j−1] + 1 if equal else max(dp[i−1][j], dp[i][j−1]). O(M·N) time, one row of space.' },
  },
  gaps: [
    ['prev + 1 if c1 == c2 else max(dp[j + 1], dp[j])', 'val', ['dp[j] + 1 if c1 == c2 else max(dp[j + 1], dp[j])', 'prev + 1 if c1 == c2 else dp[j]'], 'Same letter: the <b>diagonal</b> (prev) + 1. Different: the best of up and left.'],
    ['prev = cur', 'do', ['prev = dp[j]', 'cur = prev'], 'Save the old value (before overwriting): it is the next box\'s diagonal.'],
  ],
  tests: [['abcde', 'ace'], ['abc', 'abc'], ['abc', 'def'], ['bl', 'yby'], ['oxcpqrsvwf', 'shmtulqrypy'], ['ab', 'bb']],
  boss: [['abc', 'ac'], ['dog', 'god'], ['aaaa', 'aa'], ['xyz', 'zyx']],
  quiz: [
    ['LCS of "abc" and "ac"?', ['2', '1', '3'], '"ac" appears in both, in order.'],
    ['Letters differ. What do you write?', ['The best of up and left', 'Zero', 'Diagonal + 1'], 'Skip a letter from one of the words.'],
  ],
});

Levels.add('dp-2d/edit-distance', {
  conv: '_',
  story: 'Fix a word 🛠️ into another word using the fewest edits: <b>insert</b>, <b>delete</b>, or <b>replace</b> one letter. Fill a table of "edits to turn the first i letters into the first j letters". Same letter: free, copy the diagonal. Different: 1 + the cheapest of the three moves.',
  rules: [['✅', 'Same letter: no edit (diagonal).'], ['🔁', 'Replace: diagonal + 1.'], ['➖', 'Delete: up + 1.'], ['➕', 'Insert: left + 1.']],
  map: [['Row', '<code>dp</code>'], ['Diagonal', '<code>prev</code>'], ['Different', '<code>1 + min(prev, dp[j], dp[j - 1])</code>']],
  rule: {
    s: 'Same letter: copy the [diagonal]. Different: [one] plus the cheapest of replace, delete and [insert].',
    d: ['row', 'two', 'swap'],
    card: { emoji: '🛠️', title: 'Three moves', text: 'dp[i][j] = dp[i−1][j−1] if equal else 1 + min(replace, delete, insert). O(M·N) time, one row of space.' },
  },
  gaps: [
    ['1 + min(prev, dp[j], dp[j - 1])', 'val', ['min(prev, dp[j], dp[j - 1])', '1 + min(dp[j], dp[j - 1])'], 'Different letters: <b>1 edit</b> + the cheapest of replace (diagonal), delete (up) and insert (left).'],
    ['if c1 == c2: dp[j] = prev', 'do', ['if c1 == c2: dp[j] = prev + 1', 'if c1 == c2: dp[j] = dp[j - 1]'], 'Same letter: free! Copy the diagonal.'],
    ['prev = dp[0]; dp[0] = i', 'do', ['dp[0] = i', 'prev = dp[0]; dp[0] = 0'], 'Remember the old corner as the diagonal, then: turning i letters into "" takes <b>i</b> deletes.'],
  ],
  tests: [['horse', 'ros'], ['intention', 'execution'], ['', 'a'], ['abc', 'abc'], ['ab', 'ba']],
  boss: [['cat', 'cut'], ['a', ''], ['sun', 'sunny'], ['abc', 'cab']],
  quiz: [
    ['Edits to turn "cat" into "cut"?', ['1 (replace a with u)', '2', '3'], 'One replace.'],
    ['Which move is the diagonal?', ['Replace (or a free match)', 'Insert', 'Delete'], 'Both words lose one letter.'],
  ],
});
