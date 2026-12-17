/* World 8 · Sorting */
Levels.add('sorting/merge-sorted-array', {
  conv: '_,_,_,_>@0',
  story: 'Two piles of number cards 🃏, each already sorted. Pile 1 has empty slots at the end, enough for all of pile 2. Fill the slots from the <b>back</b>: compare the biggest card of each pile and put the bigger one in the last empty slot. No card ever gets squished!',
  rules: [['👆', 'Point at the last real card of each pile.'], ['🔍', 'Which is bigger?'], ['📥', 'Put it in the last empty slot, then move that finger left.'], ['🔁', 'Repeat until pile 2 is used up.']],
  map: [['Pile 1 finger', '<code>p1 = m - 1</code>'], ['Pile 2 finger', '<code>p2 = n - 1</code>'], ['Back slot', '<code>p = m + n - 1</code>'], ['Done', '<code>while p2 >= 0</code>']],
  rule: {
    s: 'Fill from the [back]. Put the [bigger] of the two last cards in the empty slot. Stop when pile [two] is empty.',
    d: ['front', 'smaller', 'one'],
    card: { emoji: '🃏', title: 'Merge from the back', text: 'Writing the largest element into the empty tail means you never overwrite an unread value. Three pointers, O(M + N), no extra space.' },
  },
  gaps: [
    ['p1 >= 0 and nums1[p1] > nums2[p2]', 'cond', ['nums1[p1] > nums2[p2]', 'p1 >= 0 and nums1[p1] < nums2[p2]'], 'Take from pile 1 only if it still has cards <b>and</b> its card is bigger.'],
    ['nums1[p] = nums1[p1]; p1 -= 1', 'do', ['nums1[p] = nums1[p1]; p2 -= 1', 'nums1[p1] = nums1[p]; p1 -= 1'], 'Copy pile 1\'s card into the back slot, then move <b>pile 1\'s</b> finger.'],
    ['p -= 1', 'do', ['p += 1', 'p1 -= 1'], 'The back slot moves one step <b>left</b> every time.'],
  ],
  tests: [[[1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3], [[1], 1, [], 0], [[0], 0, [1], 1], [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3], [[2, 0], 1, [1], 1]],
  boss: [[[1, 3, 0, 0], 2, [2, 4], 2], [[5, 0], 1, [6], 1], [[0, 0], 0, [7, 8], 2], [[1, 4, 7, 0, 0], 3, [2, 3], 2]],
  quiz: [
    ['Why fill from the back instead of the front?', ['The back slots are empty, so nothing gets overwritten', 'The front is too small', 'It is easier to count'], 'Writing at the front would erase pile 1\'s cards.'],
    ['Why stop when pile 2 is empty, even if pile 1 has cards left?', ['Pile 1\'s leftovers are already in the right place', 'Pile 1 is always empty first', 'To save time only'], 'They are already sorted at the front.'],
  ],
});

Levels.add('sorting/sort-colors', {
  conv: '_>@0',
  story: 'A box of red 🔴, white ⚪ and blue 🔵 balls (0, 1, 2). Make the flag: all reds left, whites middle, blues right, in <b>one pass</b>! Three markers: the red edge, the finger, and the blue edge. Red? Swap it left. Blue? Swap it right. White? Just move on.',
  rules: [['🔴', '0 → swap to the red edge; both red edge and finger move.'], ['🔵', '2 → swap to the blue edge; only the blue edge moves (check the swapped-in ball!).'], ['⚪', '1 → just move the finger.'], ['🛑', 'Stop when the finger passes the blue edge.']],
  map: [['Red edge', '<code>l</code>'], ['Finger', '<code>cur</code>'], ['Blue edge', '<code>r</code>']],
  rule: {
    s: 'Reds swap to the [left] edge, blues swap to the [right] edge, whites just [stay] in the middle.',
    d: ['top', 'sort', 'jump'],
    card: { emoji: '🎨', title: 'Dutch national flag', text: 'Three pointers split the array into red | white | unknown | blue. One pass, O(N), in place.' },
  },
  gaps: [
    ['l += 1; cur += 1', 'do', ['l += 1', 'cur += 1'], 'After a red swap, <b>both</b> the red edge and the finger move on.'],
    ['r -= 1', 'do', ['r -= 1; cur += 1', 'cur += 1'], 'After a blue swap, only the blue edge moves: the swapped-in ball still needs a look!'],
    ['cur <= r', 'cond', ['cur < r', 'l <= r'], 'Keep going while the finger hasn\'t passed the blue edge (equal still needs checking).'],
  ],
  tests: [[[2, 0, 2, 1, 1, 0]], [[2, 0, 1]], [[0]], [[1, 2, 0]], [[2, 2, 0, 0, 1]]],
  boss: [[[1, 0, 2]], [[2, 1, 2, 0]], [[0, 0, 1, 1]], [[2, 2, 2, 0]]],
  quiz: [
    ['After swapping a blue ball to the right, why doesn\'t the finger move?', ['The ball that came back hasn\'t been checked yet', 'The finger is tired', 'Blues are always last'], 'It could be red, white or blue.'],
    ['How many passes over the balls?', ['One', 'Two', 'Three, one per color'], 'That is the point of the three markers.'],
  ],
});

Levels.add('sorting/sort-array', {
  conv: '_',
  story: 'Sorting a big messy pile 🪓? Split it in half, and split again, until every pile has just <b>one</b> card (one card is always sorted!). Then <b>merge</b> piles back together: always take the smaller front card.',
  rules: [['🪓', 'Split the pile in half.'], ['1️⃣', 'A pile of 0 or 1 card is already sorted.'], ['🤝', 'Merge two sorted piles: take the smaller front card each time.'], ['📚', 'Leftover cards go on the end.']],
  map: [['Split', '<code>merge_sort(arr[:mid])</code>'], ['Stop', '<code>len(arr) <= 1</code>'], ['Merge', '<code>left[i] <= right[j]</code>']],
  rule: {
    s: '[Split] until piles have one card. Then [merge] by taking the [smaller] front card.',
    d: ['bigger', 'shuffle', 'stack'],
    card: { emoji: '🪓', title: 'Divide and conquer', text: 'Merge sort: halve, sort each half recursively, merge in linear time. log N levels × N work = O(N log N), always.' },
  },
  gaps: [
    ['len(arr) <= 1', 'cond', ['len(arr) == 0', 'len(arr) <= 2'], 'A pile of 0 or 1 card is already sorted: stop splitting.'],
    ['left[i] <= right[j]', 'cond', ['left[i] >= right[j]', 'left[i] < right[j] - 1'], 'Take the <b>smaller</b> front card.'],
    ['res + left[i:] + right[j:]', 'val', ['res + left[i:]', 'res'], 'Leftover cards from <b>both</b> piles go on the end.'],
  ],
  tests: [[[5, 2, 3, 1]], [[5, 1, 1, 2, 0, 0]], [[1]], [[3, -1, 2, -1]], [[2, 1]]],
  boss: [[[4, 3, 2, 1]], [[9, 1, 8]], [[0, 0, 7, -7]], [[6, 5, 6]]],
  quiz: [
    ['Why is a pile of one card the stopping point?', ['One card is always sorted', 'You can\'t split a pile', 'It saves memory'], 'That is the base case of the recursion.'],
    ['Merging [1, 4] and [2, 3]: which card goes first?', ['1', '2', '4'], 'Take the smaller of the two front cards.'],
  ],
});

Levels.add('sorting/reverse-pairs', {
  conv: '_',
  story: 'A "giant pair" 🦕 is a number on the left that is more than <b>double</b> a number on its right. Counting every pair is slow. Instead, use merge sort: once both halves are sorted, one sweep counts all giant pairs across the middle.',
  rules: [['🪓', 'Split in halves and count inside each half.'], ['📏', 'Both halves sorted? Sweep: for each left number, push j while left > 2 × right[j].'], ['➕', 'Everything right of the middle and before j makes a pair.'], ['🧹', 'Then sort the piece for the next level.']],
  map: [['Count halves', '<code>sort_and_count(l, mid)</code>'], ['Giant test', '<code>nums[i] > 2 * nums[j]</code>'], ['Add pairs', '<code>j - (mid + 1)</code>']],
  rule: {
    s: 'Count giant pairs in each [half], then across the middle with one [sweep]. A pair means left is more than [double] right.',
    d: ['triple', 'stack', 'whole'],
    card: { emoji: '🦕', title: 'Count during merge sort', text: 'Sorted halves let a single moving pointer count cross pairs in linear time. Total O(N log N).' },
  },
  gaps: [
    ['nums[i] > 2 * nums[j]', 'cond', ['nums[i] >= 2 * nums[j]', 'nums[i] > nums[j]'], 'A giant pair means the left number is <b>more than double</b> the right one.'],
    ['count += j - (mid + 1)', 'do', ['count += j - mid', 'count += 1'], 'Every right-half number before <code>j</code> made a pair with <code>nums[i]</code>.'],
    ['nums[l:r + 1] = sorted(nums[l:r + 1])', 'do', ['nums[l:r] = sorted(nums[l:r])', 'nums.sort()'], 'Sort exactly this piece (l to r, inclusive) for the next level up.'],
  ],
  tests: [[[1, 3, 2, 3, 1]], [[2, 4, 3, 5, 1]], [[5, 4, 3, 2, 1]], [[4, 2]], [[5, 2]], [[-5, -5]]],
  boss: [[[7, 3, 1]], [[1, 2, 3]], [[10, 1, 5, 2]], [[6, 3, 1, 2]]],
  quiz: [
    ['Why do the halves need to be sorted before counting across?', ['So one moving pointer can count every pair', 'Sorting changes the answer', 'So we can skip the left half'], 'In sorted order, if left[i] makes a pair with right[j], so do bigger left values.'],
    ['Is (4, 2) a giant pair?', ['No: 4 is not more than 2 × 2', 'Yes: 4 is bigger than 2', 'Yes: 4 = 2 × 2'], 'It must be strictly more than double.'],
  ],
});
