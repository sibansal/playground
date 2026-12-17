/* World 14 · K-Way Merge */
Levels.add('k-way-merge/merge-sorted-array-kw', {
  conv: '_,_,_,_>@0',
  story: 'The smallest case of k-way merge 🗂️: <b>two</b> sorted piles into one. Pile 1 has empty slots at the back. Fill from the back, always taking the <b>bigger</b> of the two last cards.',
  rules: [['👆', 'i points at pile 1\'s last card, j at pile 2\'s.'], ['🔍', 'Bigger one goes to slot k.'], ['⬅️', 'Move that finger and k left.'], ['🛑', 'Stop when pile 2 is used up.']],
  map: [['Fingers', '<code>i, j</code>'], ['Back slot', '<code>k</code>'], ['Take pile 2', '<code>nums1[k] = nums2[j]; j -= 1</code>']],
  rule: {
    s: 'Merge two sorted piles from the [back]. The [bigger] last card goes into slot k. Stop when pile [two] runs out.',
    d: ['front', 'smaller', 'one'],
    card: { emoji: '🗂️', title: 'Two-way merge', text: 'The 2-list case of k-way merge: compare the heads (here, the tails), take the winner, advance. O(M + N).' },
  },
  gaps: [
    ['i >= 0 and nums1[i] > nums2[j]', 'cond', ['nums1[i] > nums2[j]', 'i >= 0 and nums1[i] < nums2[j]'], 'Take from pile 1 only if it still has cards <b>and</b> its card is bigger.'],
    ['nums1[k] = nums2[j]; j -= 1', 'do', ['nums1[k] = nums2[j]; i -= 1', 'nums1[k] = nums2[i]; j -= 1'], 'Otherwise pile 2\'s card goes into the back slot, and <b>pile 2\'s</b> finger moves.'],
    ['k -= 1', 'do', ['k += 1', 'j -= 1'], 'The back slot moves one step <b>left</b> each time.'],
  ],
  tests: [[[1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3], [[1], 1, [], 0], [[0], 0, [1], 1], [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3], [[2, 0], 1, [1], 1]],
  boss: [[[2, 4, 0, 0], 2, [1, 3], 2], [[9, 0], 1, [1], 1], [[0, 0, 0], 0, [3, 4, 5], 3], [[1, 5, 0], 2, [5], 1]],
  quiz: [
    ['Why is this called a 2-way merge?', ['It merges two sorted lists', 'It runs twice', 'It uses two heaps'], 'With k lists, a heap picks the winner instead.'],
    ['What do you compare at each step?', ['The last real card of each pile', 'All the cards', 'The first cards'], 'Only the two candidates for the biggest.'],
  ],
});

Levels.add('k-way-merge/kth-smallest-matrix', {
  conv: '_',
  story: 'A grid 🔢 where every row and every column is sorted. What\'s the <b>k-th smallest</b> number? Guess a value, then count how many numbers are ≤ the guess (each row is sorted, so binary search each row!). Too few? Guess higher. Enough? Guess lower.',
  rules: [['🎯', 'Guess a value between the smallest and biggest.'], ['🧮', 'Count numbers ≤ guess, row by row.'], ['⬆️', 'Count < k → the answer is bigger.'], ['⬇️', 'Count ≥ k → the answer is this guess or smaller.']],
  map: [['Range', '<code>lo, hi = matrix[0][0], matrix[-1][-1]</code>'], ['Count ≤ mid', '<code>bisect_right(row, mid)</code>'], ['Too few', '<code>lo = mid + 1</code>']],
  rule: {
    s: 'Binary search the [value]. Count how many numbers are [≤] the guess. Too [few]? Go higher.',
    d: ['index', 'many', '≥'],
    card: { emoji: '🔢', title: 'Binary search on value', text: 'Count elements ≤ mid using the sorted rows, then shrink the value range. O(N log N · log(range)) with bisect per row.' },
  },
  gaps: [
    ['sum(bisect_right(row, mid) for row in matrix)', 'val', ['sum(bisect_left(row, mid) for row in matrix)', 'len(matrix) * mid'], 'Count how many numbers are <b>≤ mid</b> (bisect_right counts equal ones too).'],
    ['count < k', 'cond', ['count <= k', 'count > k'], 'Fewer than k numbers ≤ mid? Then the answer is <b>bigger</b>.'],
    ['hi = mid', 'do', ['hi = mid - 1', 'lo = mid'], 'At least k numbers ≤ mid: the answer is <b>mid or smaller</b>, so keep mid.'],
  ],
  tests: [[[[1, 5, 9], [10, 11, 13], [12, 13, 15]], 8], [[[-5]], 1], [[[1, 2], [1, 3]], 2], [[[1, 2], [3, 4]], 3], [[[1, 3, 5], [6, 7, 12], [11, 14, 14]], 6]],
  boss: [[[[1, 2], [3, 4]], 1], [[[2, 4], [6, 8]], 3], [[[1, 1], [1, 2]], 4], [[[5, 6, 7], [6, 7, 8], [7, 8, 9]], 5]],
  quiz: [
    ['Why can we binary search on the <b>value</b> instead of a position?', ['"How many are ≤ x" only grows as x grows', 'The matrix is one list', 'Values are always small'], 'A growing yes/no line = binary search.'],
    ['Why bisect_right and not bisect_left?', ['It counts numbers equal to mid as well', 'It is faster', 'It finds the biggest'], 'We need "≤ mid", not "< mid".'],
  ],
});

Levels.add('k-way-merge/k-pairs', {
  conv: '_>sort',
  story: 'Pick one snack from each of two sorted menus 💸. Which <b>k</b> combos are cheapest? Each line-1 snack starts paired with the cheapest line-2 snack. A heap always gives the cheapest combo next; after taking one, offer the next combo in that row.',
  rules: [['🍱', 'Start: every snack in line 1 + the first of line 2.'], ['⛰️', 'Heap gives the cheapest combo.'], ['➡️', 'After taking (i, j), offer (i, j + 1).'], ['🛑', 'Stop after k combos.']],
  map: [['Start pairs', '<code>(nums1[i] + nums2[0], i, 0)</code>'], ['Cheapest', '<code>heappop(hp)</code>'], ['Next in row', '<code>(…, i, j + 1)</code>']],
  rule: {
    s: 'Each row starts at the [first] item of line 2. A [heap] gives the cheapest pair. Then push the [next] pair in that row.',
    d: ['last', 'stack', 'previous'],
    card: { emoji: '💸', title: 'Lazy k-way merge', text: 'Treat each nums1[i] as a sorted list of pairs. A heap of the list heads pops the k smallest in O(k log k).' },
  },
  gaps: [
    ['heappush(hp, (nums1[i] + nums2[0], i, 0))', 'do', ['heappush(hp, (nums1[i], i, 0))', 'heappush(hp, (nums1[i] + nums2[i], i, i))'], 'Each line-1 snack starts paired with the <b>first</b> line-2 snack, ranked by the pair\'s total.'],
    ['j + 1 < len(nums2)', 'cond', ['j < len(nums2)', 'j + 1 <= len(nums2)'], 'Only move along line 2 if there <b>is</b> a next snack.'],
    ['heappush(hp, (nums1[i] + nums2[j + 1], i, j + 1))', 'do', ['heappush(hp, (nums1[i] + nums2[j + 1], i + 1, j))', 'heappush(hp, (nums1[i] + nums2[j], i, j + 1))'], 'Offer the next pair in that row: same i, next j, with its real total.'],
  ],
  tests: [[[1, 7, 11], [2, 4, 6], 3], [[1, 1, 2], [1, 2, 3], 2], [[1, 2], [3], 3], [[1, 2, 4], [1, 2], 4], [[1, 3], [2, 10], 3], [[1, 5], [10, 11], 2]],
  boss: [[[1, 2], [1, 5], 2], [[2, 3], [1, 9], 3], [[1], [4, 5, 6], 2], [[3, 8], [1, 2], 4]],
  quiz: [
    ['Why start each row with nums2[0]?', ['It is the cheapest partner for that snack', 'It is the last one', 'To keep the heap empty'], 'Rows are sorted, so the first partner is cheapest.'],
    ['After popping (i, j), which pair do you add?', ['(i, j + 1)', '(i + 1, j + 1)', '(0, 0)'], 'The next cheapest pair in the same row.'],
  ],
});

Levels.add('k-way-merge/merge-k-lists', {
  conv: 'lls>ll',
  story: 'Several lunch lines 🍱, each sorted by height, must become <b>one</b> sorted line. Merge them in pairs, like a tournament: line 1 with line 2, line 3 with line 4… then merge the winners, until one line is left. Merging two lines: always take the shorter front kid.',
  rules: [['🤝', 'Merge two sorted lines by taking the smaller front each time.'], ['🏆', 'Merge lines in pairs, like a tournament.'], ['📏', 'Each round, the gap between partners doubles.'], ['🔗', 'When one line is empty, attach the rest of the other.']],
  map: [['Merge two', '<code>mergeTwo(l1, l2)</code>'], ['Pair gap', '<code>interval</code>'], ['Next round', '<code>interval *= 2</code>']],
  rule: {
    s: 'Merge two lines by taking the [smaller] front. Merge lines in [pairs], doubling the [gap] each round.',
    d: ['bigger', 'random', 'line'],
    card: { emoji: '🍱', title: 'Divide and conquer merge', text: 'Pairwise merging halves the number of lists each round: log k rounds of O(N) work = O(N log k). (A heap of heads works too.)' },
  },
  gaps: [
    ['l1.val < l2.val', 'cond', ['l1.val > l2.val', 'l1.val == l2.val'], 'Take the <b>smaller</b> front kid.'],
    ['cur.next = l1 or l2', 'do', ['cur.next = l1', 'cur.next = None'], 'When one line is empty, attach whatever is left of the <b>other</b>.'],
    ['interval *= 2', 'do', ['interval += 2', 'interval += 1'], 'After each round, partners are twice as far apart: double the gap.'],
  ],
  tests: [[[[1, 4, 5], [1, 3, 4], [2, 6]]], [[]], [[[]]], [[[2], [1]]], [[[1, 2, 3], [4, 5], [0], [2, 2]]]],
  boss: [[[[5], [1], [3]]], [[[1, 2], [1, 2]]], [[[], [7, 8]]], [[[2, 6], [3, 4], [1, 9], [5]]]],
  quiz: [
    ['Merging [1, 4] and [2, 3], which kid goes first?', ['1', '2', '4'], 'Always the smaller front.'],
    ['Why merge in pairs instead of one by one into a growing line?', ['Each kid is moved only log k times', 'It uses no memory', 'Lines must be even'], 'One-by-one would move early kids k times.'],
  ],
});
