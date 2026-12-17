/* World 9 · Binary Search */
Levels.add('binary-search/binary-search', {
  conv: '_',
  story: 'A super-long shelf of books 📚 sorted by number. Find book <b>#target</b> fast! Open the <b>middle</b> book. Too small? The answer can only be on the right, so ignore the whole left half. Too big? Ignore the right half. Each peek throws away half the shelf!',
  rules: [['👀', 'Peek at the middle book.'], ['🎯', 'Found it? Done!'], ['➡️', 'Middle too small → look right of it.'], ['⬅️', 'Middle too big → look left of it.'], ['🚫', 'Nothing left to look at? It isn\'t there: −1.']],
  map: [['Shelf edges', '<code>lo, hi</code>'], ['Middle', '<code>mid = (lo + hi) // 2</code>'], ['Too small', '<code>lo = mid + 1</code>'], ['Too big', '<code>hi = mid - 1</code>']],
  rule: {
    s: 'Peek at the [middle]. Too small? Go [right]. Too big? Go [left]. Each peek throws away half.',
    d: ['up', 'end', 'start'],
    card: { emoji: '📖', title: 'Halve the search', text: 'Sorted data lets one comparison discard half the candidates. 1,000,000 books need only ~20 peeks: O(log N).' },
  },
  gaps: [
    ['lo <= hi', 'cond', ['lo < hi', 'lo != hi'], 'Keep looking while there is at least <b>one</b> book left (lo can equal hi).'],
    ['lo = mid + 1', 'do', ['lo = mid', 'hi = mid - 1'], 'Too small → throw away the left half <b>including</b> mid.'],
    ['hi = mid - 1', 'do', ['hi = mid', 'lo = mid - 1'], 'Too big → throw away the right half <b>including</b> mid.'],
  ],
  tests: [[[-1, 0, 3, 5, 9, 12], 9], [[-1, 0, 3, 5, 9, 12], 2], [[5], 5], [[1, 3], 3], [[2, 4, 6, 8], 1], [[2, 4, 6, 8], 9]],
  boss: [[[1, 4, 6, 8, 10], 10], [[3, 7, 11], 7], [[2, 5], 1], [[0, 10, 20, 30, 40, 50, 60], 40]],
  quiz: [
    ['The middle book is #40 and you want #15. Where next?', ['The left half', 'The right half', 'Start over'], '15 is smaller, so it can only be on the left.'],
    ['About how many peeks for 1,000 books?', ['About 10', 'About 500', '1,000'], 'Each peek halves: 1000 → 500 → 250 → … → 1.'],
  ],
});

Levels.add('binary-search/rotated-search', {
  conv: '_',
  story: 'Someone spun the sorted shelf 🌀 so it starts in the middle: <b>4 5 6 7 0 1 2</b>. Still, if you peek in the middle, at least one half is perfectly sorted. Check if the target fits in that sorted half. If yes, go there. If not, go to the other half!',
  rules: [['👀', 'Peek at the middle.'], ['📏', 'Find the sorted half: if left end ≤ middle, the left half is sorted.'], ['🎯', 'Target inside the sorted half? Search there.'], ['↩️', 'Otherwise search the other half.']],
  map: [['Left half sorted', '<code>nums[lo] <= nums[mid]</code>'], ['In the left half', '<code>nums[lo] <= target < nums[mid]</code>'], ['In the right half', '<code>nums[mid] < target <= nums[hi]</code>']],
  rule: {
    s: 'One half is always [sorted]. If the target fits [inside] it, go there. Otherwise go to the [other] half.',
    d: ['empty', 'outside', 'same'],
    card: { emoji: '🌀', title: 'Find the sorted half', text: 'A rotated sorted array still has one sorted half at every mid. Range-check the target against that half to pick a side: O(log N).' },
  },
  gaps: [
    ['nums[lo] <= nums[mid]', 'cond', ['nums[lo] < nums[mid]', 'nums[mid] <= nums[hi]'], 'The left half is sorted when its first book ≤ the middle book (they can be the same book!).'],
    ['nums[lo] <= target < nums[mid]', 'cond', ['nums[lo] < target < nums[mid]', 'target < nums[mid]'], 'Is the target inside the sorted <b>left</b> half (not counting mid)?'],
    ['nums[mid] < target <= nums[hi]', 'cond', ['nums[mid] <= target < nums[hi]', 'nums[lo] < target <= nums[hi]'], 'Is the target inside the sorted <b>right</b> half (not counting mid)?'],
  ],
  tests: [[[4, 5, 6, 7, 0, 1, 2], 0], [[4, 5, 6, 7, 0, 1, 2], 3], [[1], 0], [[3, 1], 1], [[5, 1, 3], 5], [[4, 5, 6, 7, 0, 1, 2], 4], [[4, 5, 6, 7, 0, 1, 2], 2], [[6, 7, 1, 2, 3, 4, 5], 5]],
  boss: [[[6, 7, 1, 2, 3, 4, 5], 7], [[3, 4, 5, 1, 2], 2], [[2, 3, 4, 5, 1], 1], [[1, 3], 0]],
  quiz: [
    ['Shelf 6 7 1 2 3 4 5, middle is 2. Which half is sorted?', ['The right half: 2 3 4 5', 'The left half: 6 7 1', 'Neither'], 'Left end 6 > middle 2, so the left half has the break.'],
    ['Why does at least one half stay sorted?', ['The spin creates only one break point', 'Shelves are always sorted', 'Because the middle is the smallest'], 'The break can only be on one side.'],
  ],
});

Levels.add('binary-search/koko', {
  conv: '_',
  story: 'Koko the monkey 🐒 has piles of bananas 🍌 and <b>h hours</b> before the guards return. Each hour she picks one pile and eats up to <b>speed</b> bananas from it. What\'s the slowest speed that still finishes? Don\'t try every speed: binary search the speed itself!',
  rules: [['🍌', 'At speed s, a pile p takes ceil(p / s) hours.'], ['⏱️', 'Fast enough if all piles take ≤ h hours.'], ['⬇️', 'Fast enough → try slower (keep this one as a maybe).'], ['⬆️', 'Too slow → must go faster.']],
  map: [['Speeds to try', '<code>lo, hi = 1, max(piles)</code>'], ['Hours needed', '<code>sum(ceil(p / mid) ...)</code>'], ['Fast enough', '<code>hi = mid</code>'], ['Too slow', '<code>lo = mid + 1</code>']],
  rule: {
    s: 'Binary search the [speed]. If it finishes in time, try [slower]. If not, try [faster].',
    d: ['pile', 'random', 'louder'],
    card: { emoji: '🍌', title: 'Binary search on the answer', text: 'If speed s works, every faster speed works too. Search the smallest "yes" in 1..max(piles), checking each guess in O(N).' },
  },
  gaps: [
    ['lo, hi = 1, max(piles)', 'do', ['lo, hi = 0, max(piles)', 'lo, hi = 1, min(piles)'], 'Speeds go from 1 (can\'t be 0!) up to the biggest pile (faster never helps).'],
    ['sum(ceil(p / mid) for p in piles) <= h', 'cond', ['sum(p // mid for p in piles) <= h', 'sum(ceil(p / mid) for p in piles) < h'], 'A half-eaten pile still costs a <b>whole</b> hour (round up), and finishing exactly at h is fine.'],
    ['hi = mid', 'do', ['hi = mid - 1', 'lo = mid'], 'Fast enough → this speed might be the answer, so keep <b>mid</b> in the range.'],
  ],
  tests: [[[3, 6, 7, 11], 8], [[30, 11, 23, 4, 20], 5], [[30, 11, 23, 4, 20], 6], [[1], 1], [[5, 5], 4], [[312884470], 312884469]],
  boss: [[[4, 4, 4], 3], [[9, 2], 3], [[1, 1, 1, 1], 4], [[8, 3, 5], 5]],
  quiz: [
    ['Speed 3 works. Does speed 5 work?', ['Yes: faster always works', 'No', 'Only if piles are small'], 'That "works from here on" line is what makes binary search possible.'],
    ['A pile of 7 at speed 3 takes how many hours?', ['3', '2', '2.33'], 'ceil(7 / 3) = 3: the last hour eats only 1 banana.'],
  ],
});

Levels.add('binary-search/median-two-arrays', {
  conv: '_',
  story: 'Two sorted lines of kids ⚖️. Find the <b>middle</b> kid of both lines together, without merging! Cut each line so the left parts hold half of all kids. A cut is perfect when every kid on the left is ≤ every kid on the right. Binary search where to cut the shorter line.',
  rules: [['✂️', 'Cut line A at i; then line B must be cut at j = half − i.'], ['⚖️', 'Perfect cut: maxA ≤ minB and maxB ≤ minA.'], ['⬅️', 'maxA too big → cut A further left.'], ['➡️', 'Otherwise cut A further right.']],
  map: [['Cut in A', '<code>i</code>'], ['Cut in B', '<code>j = (m + n + 1) // 2 - i</code>'], ['Perfect cut', '<code>maxA <= minB and maxB <= minA</code>']],
  rule: {
    s: 'Cut both lines so the left side has [half] of everyone. A perfect cut has every left kid ≤ every [right] kid. Binary search the cut in the [shorter] line.',
    d: ['longer', 'all', 'middle'],
    card: { emoji: '⚖️', title: 'Binary search the partition', text: 'Choosing i in A fixes j in B. Compare the four border values to move i. O(log(min(M, N))).' },
  },
  gaps: [
    ['j = (m + n + 1) // 2 - i', 'do', ['j = (m + n) // 2 - i', 'j = (m + n + 1) // 2 + i'], 'The left side must hold half of everyone: j = half − i.'],
    ['maxA <= minB and maxB <= minA', 'cond', ['maxA <= minB', 'maxA < minB and maxB < minA'], 'A perfect cut: everything left ≤ everything right, checked across <b>both</b> lines.'],
    ['hi = i - 1', 'do', ['lo = i + 1', 'lo = i - 1'], 'maxA is too big → cut A further <b>left</b>.'],
  ],
  tests: [[[1, 3], [2]], [[1, 2], [3, 4]], [[], [1]], [[0, 0], [0, 0]], [[1, 3, 8], [7, 9, 10, 11]], [[2], [1, 3, 4]], [[3, 4], [1, 2]], [[5, 6, 7], [1, 2, 3, 4]]],
  boss: [[[1, 5], [2, 3]], [[4], [1, 2, 3]], [[1, 2, 3], []], [[2, 6, 9], [1, 3, 4, 10]]],
  quiz: [
    ['Why binary search the shorter line?', ['Fewer possible cuts, and j always stays valid', 'The shorter line is always sorted', 'It gives a different answer'], 'Cuts in the short line keep j inside the long line.'],
    ['What makes a cut perfect?', ['Every kid on the left is ≤ every kid on the right', 'Both sides have the same sum', 'The cut is in the exact middle of A'], 'Then the median sits at the border.'],
  ],
});
