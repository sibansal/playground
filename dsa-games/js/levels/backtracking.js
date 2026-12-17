/* World 25 · Backtracking */
Levels.add('backtracking/letter-case', {
  conv: '_>sort',
  story: 'Every letter can dress up <b>small</b> or <b>BIG</b> 🔠! "a1b" can be a1b, a1B, A1b, A1B. Digits never change. Walk through the word: each letter <b>doubles</b> the list of outfits (small and big versions), and each digit just gets added to every outfit.',
  rules: [['🔤', 'Letter: every outfit splits into a small and a big version.'], ['🔢', 'Digit: add it to every outfit as-is.'], ['🌳', 'It\'s a choice tree: 2 branches per letter.']],
  map: [['Outfits so far', '<code>ans</code>'], ['Letter splits', '<code>(c.lower(), c.upper())</code>'], ['Digit', '<code>sub + c</code>']],
  rule: {
    s: 'Each [letter] doubles the outfits: small and [big]. A [digit] is added unchanged.',
    d: ['space', 'twice', 'number'],
    card: { emoji: '🔠', title: 'Branch on each choice', text: 'Every letter is a 2-way choice, so there are 2^(letters) results. Build them level by level (or with DFS). O(N · 2^L).' },
  },
  gaps: [
    ['c.isalpha()', 'cond', ['c.isdigit()', 'c.isupper()'], 'Only <b>letters</b> can change size.'],
    ['(c.lower(), c.upper())', 'val', ['(c.lower(),)', '(c, c)'], 'Each letter splits every outfit in two: small <b>and</b> BIG.'],
    ['[sub + c for sub in ans]', 'val', ['[sub for sub in ans]', '[c + sub for sub in ans]'], 'Digits are added to the <b>end</b> of every outfit.'],
  ],
  tests: [['a1b2'], ['3z4'], ['12345'], ['C'], ['0']],
  boss: [['ab'], ['7'], ['x9'], ['1a']],
  quiz: [
    ['How many outfits for "abc"?', ['8', '6', '3'], '2 × 2 × 2.'],
    ['What happens to digits?', ['They stay the same in every outfit', 'They double too', 'They are removed'], 'Only letters have two sizes.'],
  ],
});

Levels.add('backtracking/subsets', {
  conv: '_>sort2',
  story: 'Pizza party 🍕! For every topping you can say <b>yes</b> or <b>no</b>. List every possible pizza, including the plain one. Start with the plain pizza. For each new topping, copy every pizza so far and add the topping to the copies.',
  rules: [['🍕', 'Start with one plain pizza: [].'], ['🫑', 'New topping: copy every pizza so far, with the topping added.'], ['✌️', 'Each topping doubles the number of pizzas.'], ['📋', 'n toppings → 2ⁿ pizzas.']],
  map: [['Pizzas so far', '<code>ans = [[]]</code>'], ['Add topping', '<code>sub + [x]</code>'], ['Keep both', '<code>ans += ...</code>']],
  rule: {
    s: 'Start with the [plain] pizza. Each topping [doubles] the list: every pizza with and [without] it.',
    d: ['biggest', 'halves', 'twice'],
    card: { emoji: '🍕', title: 'Yes or no for each item', text: 'Every element is in or out: 2ⁿ subsets. Build them iteratively, or with DFS that chooses, recurses, then un-chooses. O(N · 2ⁿ).' },
  },
  gaps: [
    ['ans = [[]]', 'do', ['ans = []', 'ans = [nums]'], 'Start with the <b>plain</b> pizza (no toppings) as the one choice.'],
    ['[sub + [x] for sub in ans]', 'val', ['[[x] for sub in ans]', '[sub + [x] for sub in ans[1:]]'], 'Every pizza so far gets a copy <b>with</b> the new topping.'],
  ],
  tests: [[[1, 2, 3]], [[0]], [[]], [[4, 5]]],
  boss: [[[7]], [[1, 2]], [[3, 6, 9]], [[8, 0]]],
  quiz: [
    ['How many pizzas with 3 toppings?', ['8', '6', '3'], '2 × 2 × 2, including plain.'],
    ['Is the plain pizza [] a subset?', ['Yes', 'No', 'Only if the list is empty'], 'Saying "no" to every topping is a valid choice.'],
  ],
});

Levels.add('backtracking/combination-sum', {
  conv: '_,_>sort2',
  story: 'Make exactly the target amount 💰 using coins, and you can reuse a coin as many times as you like! Try a coin, then keep going with what\'s left. When you hit exactly 0, write the combo down. To avoid the same combo in a different order, never go back to <b>earlier</b> coins.',
  rules: [['🪙', 'Pick a coin no bigger than what\'s left.'], ['🔁', 'You can pick the same coin again.'], ['⬅️🚫', 'Never pick an earlier coin (no duplicate orders).'], ['🎯', 'Exactly 0 left? Save the combo.']],
  map: [['Remaining', '<code>target</code>'], ['Same coin again', '<code>dfs(i, ...)</code>'], ['Found', '<code>target == 0</code>']],
  rule: {
    s: 'Try a coin and recurse on what is [left]. Pass the same index to allow [reuse]. Stop and save at exactly [zero].',
    d: ['first', 'skip', 'ten'],
    card: { emoji: '💰', title: 'Choose, explore, move on', text: 'DFS over choices with a start index: reuse allowed (pass i), no permutations (never go below i). Prune when the coin exceeds the target.' },
  },
  gaps: [
    ['dfs(i, target - x, path + [x])', 'do', ['dfs(i + 1, target - x, path + [x])', 'dfs(0, target - x, path + [x])'], 'Stay on the <b>same</b> coin (you may reuse it): pass i, not i + 1, and never 0.'],
    ['x <= target', 'cond', ['x < target', 'x >= target'], 'Only use a coin that fits in what\'s left (an exact fit is great!).'],
    ['target == 0', 'cond', ['target < 0', 'target <= x'], 'Exactly <b>0</b> left means the combo is complete.'],
  ],
  tests: [[[2, 3, 6, 7], 7], [[2, 3, 5], 8], [[2], 1], [[1], 2], [[3, 4], 7]],
  boss: [[[2, 4], 6], [[5], 5], [[3, 5], 4], [[1, 2], 3]],
  quiz: [
    ['Coins [2, 3], target 6. Combos?', ['[2,2,2] and [3,3]', '[2,2,2] only', '[2,3] and [3,3]'], 'Order doesn\'t matter, reuse is allowed.'],
    ['Why never go back to earlier coins?', ['So [2,3] and [3,2] aren\'t both listed', 'Earlier coins are used up', 'To find bigger combos'], 'Keep combos in one order.'],
  ],
});

Levels.add('backtracking/n-queens', {
  conv: '_>sort',
  story: 'Seat <b>n</b> queens 👑 on an n×n board so none can attack another (same column or diagonal). Place one queen per row. Try each column; if it\'s safe, place her and go to the next row. Stuck? <b>Pick her back up</b> and try the next column. That\'s backtracking!',
  rules: [['👑', 'One queen per row, top to bottom.'], ['🛡️', 'Safe = no queen in the same column or either diagonal.'], ['⬇️', 'Safe? Place her and solve the next row.'], ['↩️', 'Then pick her back up and try the next column.']],
  map: [['Used columns', '<code>cols</code> (bit mask)'], ['Diagonals', '<code>diag1, diag2</code>'], ['Undo', '<code>board[r][c] = "."</code>']],
  rule: {
    s: 'Place one queen per [row]. Only place her where it is [safe]. After exploring, [undo] the move and try the next column.',
    d: ['column', 'random', 'keep'],
    card: { emoji: '👑', title: 'Choose, explore, un-choose', text: 'Backtracking builds a solution step by step and undoes choices that lead to dead ends. Bitmasks make the safety check O(1).' },
  },
  gaps: [
    ['cols & (1 << c) or diag1 & (1 << (r - c + n)) or diag2 & (1 << (r + c))', 'cond', ['cols & (1 << c) or diag1 & (1 << (r - c + n))', 'cols & (1 << c)'], 'A square is unsafe if a queen already guards its column <b>or either</b> diagonal.'],
    ["board[r][c] = '.'", 'do', ["board[r][c] = 'Q'", 'pass'], 'Pick the queen back <b>up</b> before trying the next column.'],
    ['r == n', 'cond', ['r == n - 1', 'c == n'], 'All <b>n</b> rows have a queen → a solution!'],
  ],
  tests: [[4], [1], [2], [3], [5]],
  boss: [[4], [1], [3], [6]],
  quiz: [
    ['How many ways to seat 4 queens?', ['2', '1', '4'], 'Two mirror-image solutions.'],
    ['Why undo the move after exploring?', ['So the board is clean for the next column', 'To save the queen', 'It isn\'t needed'], 'That\'s the "back" in backtracking.'],
  ],
});
