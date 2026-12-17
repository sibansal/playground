/* World 4 · Prefix Sum */
Levels.add('prefix-sum/running-sum', {
  conv: '_',
  story: 'Piggy 🐷 saves coins every day. Each day we write the <b>total so far</b> on the calendar. Today\'s total is easy: yesterday\'s total + today\'s coins. And the magic? "How many coins from Tuesday to Friday?" is just <b>one subtraction</b>!',
  rules: [['🪙', 'Each day adds some coins.'], ['📅', 'Write the total so far under every day.'], ['➕', 'Today\'s total = yesterday\'s total + today\'s coins.'], ['➖', 'Coins between two days = later total − earlier total.']],
  map: [['Coins each day', '<code>nums[i]</code>'], ['Total so far', '<code>nums[i] += nums[i - 1]</code>'], ['Start at day 1', '<code>range(1, len(nums))</code>']],
  rule: {
    s: 'Today\'s total is [yesterday\'s] total plus [today\'s] coins. Any range is one [subtraction] of two totals.',
    d: ['tomorrow\'s', 'multiplication', 'first'],
    card: { emoji: '🐷', title: 'Running totals', text: 'prefix[i] = prefix[i-1] + nums[i]. Then sum(l..r) = prefix[r] − prefix[l-1], instantly.' },
  },
  gaps: [
    ['range(1, len(nums))', 'val', ['range(len(nums))', 'range(1, len(nums) - 1)'], 'Start at day <b>1</b>: day 0 has nothing before it, and go all the way to the last day.'],
    ['nums[i] += nums[i - 1]', 'do', ['nums[i] += nums[i]', 'nums[i] = nums[i - 1]'], 'Today\'s total = today\'s coins <b>+</b> yesterday\'s total.'],
  ],
  tests: [[[1, 2, 3, 4]], [[1, 1, 1, 1, 1]], [[3, 1, 2, 10, 1]], [[5]]],
  boss: [[[2, 2, 2]], [[0, 5, 0, 5]], [[-1, 4, -2]], [[10, 20, 30, 40]]],
  quiz: [
    ['Totals so far are [3, 5, 9, 12]. How many coins on days 2 to 4 (the 5→12 part)?', ['12 − 3 = 9', '12 + 5 = 17', '12 − 5 = 7'], 'Days 2..4 = total up to day 4 − total up to day 1.'],
    ['How do you get today\'s total?', ['Yesterday\'s total + today\'s coins', 'Add every day again', 'Today\'s coins × 2'], 'Each total builds on the one before it.'],
  ],
});

Levels.add('prefix-sum/subarray-sum-k', {
  conv: '_',
  story: 'You need <b>exact change</b> 🪙: how many stretches of coins in a row add up to exactly <b>k</b>? Keep a running total. If an earlier running total was exactly <b>k less</b> than now, the coins in between add up to k! A notebook counts how often each total appeared.',
  rules: [['➕', 'Keep a running total as you walk.'], ['🔎', 'Ask the notebook: how many times did I see total − k?'], ['📒', 'Then write today\'s total in the notebook.'], ['0️⃣', 'Before you start, total 0 has been seen once.']],
  map: [['Running total', '<code>cur</code>'], ['Notebook', '<code>mp</code> (total → times seen)'], ['Look for', '<code>mp[cur - k]</code>'], ['Starting note', '<code>mp[0] = 1</code>']],
  rule: {
    s: 'Keep a [running] total. Each step, count earlier totals equal to total [minus] k. Start with total [0] seen once.',
    d: ['plus', 'sorted', 'one'],
    card: { emoji: '🪙', title: 'Prefix sum + notebook', text: 'sum(i..j) = k ⇔ prefix[j] − prefix[i−1] = k. Count how many earlier prefixes equal prefix − k with a hashmap: O(N), works with negatives.' },
  },
  gaps: [
    ['mp[0] = 1', 'do', ['mp[0] = 0', 'mp[k] = 1'], 'Before any coins, total 0 has been seen <b>once</b> (that\'s how a stretch starting at the very beginning gets counted).'],
    ['mp[cur - k]', 'val', ['mp[cur + k]', 'mp[k - cur]'], 'We need an earlier total that is exactly <b>k less</b> than now: <code>cur - k</code>.'],
    ['mp[cur] += 1', 'do', ['mp[cur] = 1', 'mp[x] += 1'], 'Write today\'s <b>total</b> in the notebook, and count it: the same total can show up many times.'],
  ],
  tests: [[[1, 1, 1], 2], [[1, 2, 3], 3], [[1, -1, 0], 0], [[0, 0, 0], 0], [[3, 4, 7, 2, -3, 1, 4, 2], 7]],
  boss: [[[1, 2, 1, 2, 1], 3], [[-1, -1, 1], 0], [[2, 2, 2, 2], 4], [[5, -5, 5, -5], 0]],
  quiz: [
    ['Your running total is 10 and k = 4. Which earlier total do you look for?', ['6', '14', '4'], 'Earlier total + 4 = 10 means the coins in between add up to 4.'],
    ['Why can\'t we use a sliding window here?', ['Negative numbers can make the sum go down again', 'Windows only work on strings', 'k is too big'], 'With negatives, growing the window doesn\'t always grow the sum.'],
  ],
});

Levels.add('prefix-sum/product-except-self', {
  conv: '_',
  story: 'Every kid ✋ wants the product of <b>everyone else\'s</b> numbers. No dividing allowed! Trick: walk left-to-right writing "product of everyone on my <b>left</b>", then walk right-to-left multiplying in "everyone on my <b>right</b>".',
  rules: [['⬅️', 'Pass 1: each spot gets the product of everything to its left.'], ['➡️', 'Pass 2: multiply in the product of everything to its right.'], ['🚫', 'No division, so zeros are fine.'], ['🔁', 'Write your answer first, then add yourself to the running product.']],
  map: [['Left product', '<code>prefix</code>'], ['Right product', '<code>suffix</code>'], ['Answer', '<code>ans[i] = prefix × suffix</code>']],
  rule: {
    s: 'Each answer is the product of everything on the [left] times everything on the [right]. Write your answer [before] you multiply yourself in.',
    d: ['after', 'middle', 'sum'],
    card: { emoji: '✋', title: 'Left products × right products', text: 'Two passes of running products (prefix and suffix) give "everything except me" without division, in O(N).' },
  },
  gaps: [
    ['ans[i] = prefix; prefix *= nums[i]', 'do', ['prefix *= nums[i]; ans[i] = prefix', 'ans[i] = prefix; prefix += nums[i]'], 'First write the product of everything on the <b>left</b>, then multiply yourself in.'],
    ['range(n - 1, -1, -1)', 'val', ['range(n - 1, 0, -1)', 'range(n)'], 'Walk back from the <b>last</b> index all the way to index 0.'],
    ['ans[i] *= suffix; suffix *= nums[i]', 'do', ['suffix *= nums[i]; ans[i] *= suffix', 'ans[i] = suffix; suffix *= nums[i]'], 'Multiply in everything on the <b>right</b> first, then multiply yourself into the suffix.'],
  ],
  tests: [[[1, 2, 3, 4]], [[-1, 1, 0, -3, 3]], [[2, 3]], [[5, 1, 1, 2]]],
  boss: [[[1, 2, 3]], [[4, 0, 5]], [[2, 2, 2, 2]], [[3, -1, 2, 1]]],
  quiz: [
    ['Why not just multiply everything and divide by each number?', ['A zero would break the division', 'Division is too slow', 'It gives negative answers'], 'Dividing by 0 is impossible, and the problem forbids division anyway.'],
    ['What does the first (left-to-right) pass write at each spot?', ['The product of everything to its left', 'Its own number', 'The product of everything'], 'Pass 2 then brings in the right side.'],
  ],
});

Levels.add('prefix-sum/three-subarrays', {
  conv: '_',
  story: 'Pick <b>three treasure chests</b> 🧰, each holding <b>k</b> coins in a row, that don\'t overlap and give the most gold. Trick: first write the gold in every k-window. Then for each middle chest, use notes that already say the best chest on its <b>left</b> and on its <b>right</b>.',
  rules: [['🪟', 'Window sums: gold in every k-long stretch.'], ['⬅️', 'Best-left note: best window that ends before here.'], ['➡️', 'Best-right note: best window that starts after here.'], ['🎯', 'Try every middle window and combine the notes.']],
  map: [['Window sums', '<code>w</code>'], ['Best on the left', '<code>left[i]</code>'], ['Best on the right', '<code>right[i]</code>'], ['Middle window', '<code>j</code>']],
  rule: {
    s: 'Precompute window [sums]. For every [middle] window, combine the best [left] window with the best right window.',
    d: ['random', 'first', 'smallest'],
    card: { emoji: '🧰', title: 'Prefix best on both sides', text: 'Precompute window sums, then "best index so far" from the left and from the right. Fix the middle window and combine in O(1): O(N) total.' },
  },
  gaps: [
    ['w[i] > w[best]', 'cond', ['w[i] >= w[best]', 'w[i] < w[best]'], 'From the left, only switch to a <b>strictly bigger</b> window so ties keep the earliest one.'],
    ['i, l = left[j - k], right[j + k]', 'do', ['i, l = left[j], right[j]', 'i, l = left[j - 1], right[j + 1]'], 'The left chest must end before the middle starts (look <b>k back</b>), the right chest must start after it (<b>k ahead</b>).'],
    ['total > max_sum', 'cond', ['total >= max_sum', 'total < max_sum'], 'Only replace the answer when it is <b>strictly</b> better, so ties keep the earliest answer.'],
  ],
  tests: [[[1, 2, 1, 2, 6, 7, 5, 1], 2], [[1, 2, 1, 2, 1, 2, 1, 2, 1], 2], [[4, 3, 2, 1], 1], [[7, 13, 20, 19, 19, 2, 10, 1, 1, 19], 3]],
  boss: [[[1, 1, 1, 1, 1, 1], 2], [[9, 8, 7, 6, 5, 4], 1], [[2, 6, 2, 6, 2, 6, 2], 2], [[3, 1, 4, 1, 5, 9, 2, 6], 2]],
  quiz: [
    ['Why precompute the best window on each side?', ['So each middle choice is checked instantly', 'To sort the chests', 'To make windows overlap'], 'Without the notes you would search left and right again for every middle.'],
    ['Why use "strictly bigger" when updating?', ['So ties keep the earliest (smallest index) answer', 'It is faster', 'Bigger is always wrong'], 'LeetCode wants the lexicographically smallest answer.'],
  ],
});
