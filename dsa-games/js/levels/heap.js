/* World 12 · Heap / Priority Queue */
Levels.add('heap/last-stone', {
  conv: '_',
  story: 'A pile of stones 🪨. Every turn, grab the <b>two heaviest</b> and smash them! Same weight: both crumble. Different: the leftover piece (big − small) goes back on the pile. What\'s left at the end? A magic pile (a <b>heap</b>) always hands you the heaviest stone instantly.',
  rules: [['⛰️', 'The heap always gives the heaviest stone first.'], ['💥', 'Smash the two heaviest.'], ['🔁', 'Leftover piece goes back on the pile.'], ['🏁', 'Stop when 0 or 1 stone is left.']],
  map: [['Magic pile', '<code>heapify(hp)</code> (negatives for max)'], ['Two heaviest', '<code>-heappop(hp)</code> twice'], ['Leftover back', '<code>heappush(hp, -(y - x))</code>']],
  rule: {
    s: 'A [heap] hands you the heaviest stones. Smash the [two] heaviest and push the [leftover] back.',
    d: ['list', 'three', 'lightest'],
    card: { emoji: '🪨', title: 'Always take the top', text: 'A heap gives the largest item in O(log N), and lets you push new items back. Python\'s heapq is a min-heap, so store negatives.' },
  },
  gaps: [
    ['-x for x in stones', 'val', ['x for x in stones', 'abs(x) for x in stones'], 'Python heaps keep the <b>smallest</b> on top, so store <b>negatives</b> to get the heaviest first.'],
    ['len(hp) > 1', 'cond', ['len(hp) > 0', 'len(hp) > 2'], 'Keep smashing while at least <b>two</b> stones are left.'],
    ['heappush(hp, -(y - x))', 'do', ['heappush(hp, y - x)', 'heappush(hp, -(y + x))'], 'The leftover piece (y − x) goes back on the pile, stored negative.'],
  ],
  tests: [[[2, 7, 4, 1, 8, 1]], [[1]], [[2, 2]], [[3, 7, 2]], [[10, 4, 2, 10]]],
  boss: [[[5, 3]], [[4, 4, 4]], [[9, 3, 2]], [[1, 1, 1, 1]]],
  quiz: [
    ['Stones 8 and 7 smash. What goes back?', ['A stone of 1', 'A stone of 15', 'Nothing'], '8 − 7 = 1.'],
    ['Why store negative weights in Python\'s heap?', ['heapq gives the smallest first; negatives flip it to the biggest', 'Stones are negative', 'It is faster'], 'A standard max-heap trick.'],
  ],
});

Levels.add('heap/kth-largest-array', {
  conv: '_',
  story: 'Award the 🥉 <b>k-th place</b> medal. Keep a small club of the <b>k biggest</b> numbers seen so far. The weakest member guards the door (top of a min-heap). New number arrives: join the club; if it\'s too big now, the weakest leaves. At the end, the guard is the k-th largest!',
  rules: [['🚪', 'The club holds at most k numbers.'], ['➕', 'Every number joins the club.'], ['👋', 'Too many? The smallest leaves.'], ['🥉', 'The guard (smallest in the club) is the answer.']],
  map: [['Club', '<code>hp</code> (min-heap)'], ['Join', '<code>heappush(hp, x)</code>'], ['Too many', '<code>len(hp) > k</code>'], ['Guard', '<code>hp[0]</code>']],
  rule: {
    s: 'Keep a [min-heap] of size k. When it grows too big, pop the [smallest]. The [top] is the k-th largest.',
    d: ['stack', 'biggest', 'bottom'],
    card: { emoji: '🥉', title: 'Size-k min-heap', text: 'Only k items ever sit in the heap, so each push/pop is O(log k): O(N log k) total.' },
  },
  gaps: [
    ['heappush(hp, x)', 'do', ['heappush(hp, -x)', 'hp.append(x)'], 'Every number gets a chance to join (with a real heap push, not a plain append).'],
    ['len(hp) > k', 'cond', ['len(hp) >= k', 'len(hp) > k + 1'], 'The club has room for exactly <b>k</b>: overflow → the smallest leaves.'],
    ['return hp[0]', 'do', ['return hp[-1]', 'return max(hp)'], 'The smallest in the top-k club (the top of the min-heap) is the k-th largest.'],
  ],
  tests: [[[3, 2, 1, 5, 6, 4], 2], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], [[1], 1], [[9, 3, 5], 3], [[2, 1], 1]],
  boss: [[[7, 1, 5, 3], 2], [[4, 4, 8], 1], [[10, 20, 30], 3], [[6, 2, 9, 2], 2]],
  quiz: [
    ['Why a <b>min</b>-heap to find a large number?', ['The smallest of the top k is exactly the k-th largest', 'Min-heaps are faster', 'It sorts everything'], 'The guard is the weakest club member.'],
    ['How big does the heap get?', ['At most k + 1 for a moment', 'N', '1'], 'That\'s why it\'s O(N log k).'],
  ],
});

Levels.add('heap/top-k-frequent', {
  conv: '_>sort',
  story: 'Which <b>k</b> songs 🔥 got the most plays? Count plays first. Then keep a club of the k most-played songs: a min-heap ordered by plays. A new song joins; if there are too many, the least-played one leaves.',
  rules: [['🧮', 'Count how often each number shows up.'], ['🎟️', 'Heap entries are (count, number).'], ['👋', 'More than k? The least popular leaves.'], ['🏆', 'What\'s left is the top k.']],
  map: [['Counts', '<code>Counter(nums)</code>'], ['Club entry', '<code>(freq, val)</code>'], ['Answer', '<code>[val for freq, val in hp]</code>']],
  rule: {
    s: '[Count] everything first. Keep a size-k [heap] by count. The least [popular] leaves when it\'s full.',
    d: ['sort', 'newest', 'loudest'],
    card: { emoji: '🔥', title: 'Count, then top-k heap', text: 'Counter + a size-k min-heap keyed by frequency: O(N log k). (Bucket sort can even make it O(N).)' },
  },
  gaps: [
    ['heappush(hp, (freq, val))', 'do', ['heappush(hp, (val, freq))', 'heappush(hp, (-freq, val))'], 'Rank by <b>count</b> first: (freq, val).'],
    ['len(hp) > k', 'cond', ['len(hp) >= k', 'len(hp) > k - 1'], 'Keep only k favorites: pop when there are <b>more than k</b>.'],
    ['[val for freq, val in hp]', 'val', ['[freq for freq, val in hp]', '[val for val, freq in hp]'], 'Return the <b>numbers</b>, not their counts.'],
  ],
  tests: [[[1, 1, 1, 2, 2, 3], 2], [[1], 1], [[4, 4, 5, 5, 5, 6], 1], [[1, 2, 2, 3, 3, 3], 2], [[7, 7, 8, 9, 9, 9], 2]],
  boss: [[[5, 5, 6], 1], [[1, 1, 2, 2, 2, 3], 2], [[9, 8, 8, 7, 7, 7], 3], [[4, 4, 4, 1], 1]],
  quiz: [
    ['What goes into the heap for each number?', ['(count, number)', '(number, count)', 'just the number'], 'Tuples compare by their first item.'],
    ['Why pop when the heap is bigger than k?', ['To kick out the least popular one', 'To make room for the biggest number', 'To sort the heap'], 'A min-heap on count drops the smallest count.'],
  ],
});

Levels.add('heap/median-finder', {
  conv: 'ops', fname: 'MedianFinder',
  story: 'Numbers keep arriving 📈 and someone keeps asking: "What\'s the middle?" Keep two piles: a <b>small half</b> (max-heap, its biggest on top) and a <b>large half</b> (min-heap, its smallest on top). Keep them balanced, and the middle is right at the tops!',
  rules: [['⬇️', 'Small half: max-heap (store negatives).'], ['⬆️', 'Large half: min-heap.'], ['🔀', 'New number: into small, then small\'s biggest moves to large.'], ['⚖️', 'If large gets bigger, move its smallest back.']],
  map: [['Small half', '<code>self.small</code> (negatives)'], ['Large half', '<code>self.large</code>'], ['Balance', '<code>len(self.large) > len(self.small)</code>']],
  rule: {
    s: 'Split numbers into a [small] half and a [large] half. Keep them [balanced] and the middle is at the tops.',
    d: ['sorted', 'medium', 'random'],
    card: { emoji: '📈', title: 'Two heaps', text: 'A max-heap of the lower half and a min-heap of the upper half, sizes within 1. addNum is O(log N), findMedian is O(1).' },
  },
  gaps: [
    ['heappush(self.large, -heappop(self.small))', 'do', ['heappush(self.large, heappop(self.small))', 'heappush(self.small, -heappop(self.large))'], 'Move the <b>biggest</b> of the small half over to the large half (flip the sign back!).'],
    ['len(self.large) > len(self.small)', 'cond', ['len(self.large) >= len(self.small)', 'len(self.small) > len(self.large)'], 'The small half may be one bigger, never smaller.'],
    ['(-self.small[0] + self.large[0]) / 2.0', 'val', ['(self.small[0] + self.large[0]) / 2.0', '(-self.small[0] - self.large[0]) / 2.0'], 'Even count: average the two middle numbers (small is stored negative).'],
  ],
  tests: [
    [['MedianFinder', 'addNum', 'addNum', 'findMedian', 'addNum', 'findMedian'], [[], [1], [2], [], [3], []]],
    [['MedianFinder', 'addNum', 'findMedian', 'addNum', 'findMedian'], [[], [5], [], [1], []]],
    [['MedianFinder', 'addNum', 'addNum', 'addNum', 'addNum', 'findMedian'], [[], [6], [10], [2], [6], []]],
    [['MedianFinder', 'addNum', 'addNum', 'addNum', 'findMedian'], [[], [-1], [-2], [-3], []]],
  ],
  boss: [
    [['MedianFinder', 'addNum', 'addNum', 'findMedian'], [[], [4], [8], []]],
    [['MedianFinder', 'addNum', 'addNum', 'addNum', 'findMedian'], [[], [9], [1], [5], []]],
    [['MedianFinder', 'addNum', 'findMedian', 'addNum', 'addNum', 'findMedian'], [[], [2], [], [7], [3], []]],
  ],
  quiz: [
    ['Where is the median when there is an odd count of numbers?', ['On top of the small half', 'On top of the large half', 'At the bottom of both'], 'The small half holds the extra one.'],
    ['Why two heaps instead of one sorted list?', ['Adding is O(log N) instead of shifting O(N)', 'Heaps are sorted lists', 'To use less memory'], 'Insertion into a sorted list is slow.'],
  ],
});
