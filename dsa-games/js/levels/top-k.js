/* World 13 · Top K Elements */
Levels.add('top-k/kth-largest-stream', {
  conv: 'ops', fname: 'KthLargest',
  story: 'A game leaderboard 🏆 shows only the <b>top k</b> scores. A guard stands at the door: the <b>lowest</b> score on the podium. A new score beats the guard? It gets in, and the guard is kicked out. The guard is always the k-th best!',
  rules: [['🚪', 'The podium holds the best k scores (a min-heap).'], ['🆕', 'New score: push it in.'], ['👋', 'More than k? The lowest leaves.'], ['💂', 'The guard (top of the heap) is the k-th largest.']],
  map: [['Podium', '<code>self.hp</code>'], ['Trim to k', '<code>while len(self.hp) > k</code>'], ['Guard', '<code>self.hp[0]</code>']],
  rule: {
    s: 'Keep only the best [k] scores in a min-heap. When there are too many, the [lowest] leaves. The [guard] is the answer.',
    d: ['highest', 'first', 'all'],
    card: { emoji: '🏆', title: 'Guard at the door', text: 'A size-k min-heap keeps the top k of a stream; its root is the k-th largest. Each add is O(log k).' },
  },
  gaps: [
    ['len(self.hp) > k', 'cond', ['len(self.hp) >= k', 'len(self.hp) > k + 1'], 'At the start, trim the podium down to exactly <b>k</b> scores.'],
    ['len(self.hp) > self.k', 'cond', ['len(self.hp) < self.k', 'len(self.hp) >= self.k'], 'After a new score joins, if there are <b>more than k</b>, the lowest leaves.'],
    ['return self.hp[0]', 'do', ['return self.hp[-1]', 'return max(self.hp)'], 'The guard at the door (smallest of the top k) is the k-th largest.'],
  ],
  tests: [
    [['KthLargest', 'add', 'add', 'add', 'add', 'add'], [[3, [4, 5, 8, 2]], [3], [5], [10], [9], [4]]],
    [['KthLargest', 'add', 'add', 'add'], [[1, []], [-3], [-2], [-4]]],
    [['KthLargest', 'add', 'add'], [[2, [0]], [-1], [1]]],
    [['KthLargest', 'add', 'add', 'add'], [[3, [5, 6, 7, 8]], [1], [9], [6]]],
  ],
  boss: [
    [['KthLargest', 'add', 'add'], [[2, [1, 5]], [3], [7]]],
    [['KthLargest', 'add', 'add', 'add'], [[1, [2]], [1], [4], [3]]],
    [['KthLargest', 'add', 'add'], [[3, [9, 8, 7, 6]], [10], [5]]],
  ],
  quiz: [
    ['k = 3, podium is {5, 8, 9}. Score 6 arrives. New guard?', ['6', '5', '8'], '6 beats the guard 5, so 5 leaves and 6 is now the lowest.'],
    ['Why not keep every score ever?', ['Only the top k matter, and a small heap is faster', 'Scores expire', 'Heaps can\'t hold many items'], 'O(log k) instead of O(log N).'],
  ],
});

Levels.add('top-k/kth-largest-quick', {
  conv: '_',
  story: 'Same medal question 🥇, but Python has a power tool: <b>nlargest(k, nums)</b> grabs the top k numbers, biggest first, using a heap inside. The k-th largest is the <b>last</b> one it returns.',
  rules: [['🧰', 'nlargest(k, nums) = the top k, biggest first.'], ['🔚', 'The last of those is the k-th largest.'], ['⛰️', 'Inside, it keeps a size-k heap.']],
  map: [['Top k', '<code>nlargest(k, nums)</code>'], ['k-th largest', '<code>[-1]</code>']],
  rule: {
    s: 'Take the top [k] numbers, biggest [first]. The [last] one is the k-th largest.',
    d: ['smallest', 'middle', 'two'],
    card: { emoji: '🥇', title: 'Know your tools', text: 'heapq.nlargest uses a size-k heap: O(N log k). Same idea as the hand-written heap, in one line.' },
  },
  gaps: [
    ['nlargest(k, nums)', 'val', ['nlargest(k - 1, nums)', 'sorted(nums)'], 'Grab the top <b>k</b> numbers, biggest first.'],
    ['[-1]', 'val', ['[0]', '[k]'], 'The <b>last</b> of the top k is the k-th largest.'],
  ],
  tests: [[[3, 2, 1, 5, 6, 4], 2], [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], [[1], 1], [[9, 3, 5], 3], [[2, 1], 1]],
  boss: [[[8, 6, 7], 2], [[1, 1, 2], 2], [[5, 9, 3, 4], 4], [[10], 1]],
  quiz: [
    ['nlargest(3, [4, 9, 1, 7]) returns…', ['[9, 7, 4]', '[1, 4, 7]', '[4, 9, 1]'], 'Top 3, biggest first.'],
    ['What does nlargest use inside?', ['A heap of size k', 'A full sort', 'Binary search'], 'That\'s why it is O(N log k).'],
  ],
});

Levels.add('top-k/top-k-counter', {
  conv: '_>sort',
  story: 'What\'s trending 📊? Python\'s <b>Counter</b> counts everything, and <b>most_common(k)</b> hands back the k most popular items as (item, count) pairs. Keep just the items!',
  rules: [['🧮', 'Counter(nums) counts every number.'], ['🏆', 'most_common(k) gives the top k (item, count) pairs.'], ['✂️', 'Keep only the item from each pair.']],
  map: [['Counts', '<code>Counter(nums)</code>'], ['Top k pairs', '<code>.most_common(k)</code>'], ['Just the item', '<code>x[0]</code>']],
  rule: {
    s: '[Count] everything, ask for the most [common] k, and keep the [item] from each pair.',
    d: ['sort', 'rarest', 'count'],
    card: { emoji: '📊', title: 'Counter.most_common', text: 'most_common(k) uses a heap internally (O(N log k)). Each result is an (item, count) pair.' },
  },
  gaps: [
    ['most_common(k)', 'val', ['most_common(k + 1)', 'most_common()'], 'Ask for just the top <b>k</b>.'],
    ['x[0]', 'val', ['x[1]', 'x'], 'Each pair is (number, count): keep the <b>number</b>.'],
  ],
  tests: [[[1, 1, 1, 2, 2, 3], 2], [[1], 1], [[4, 4, 5, 5, 5, 6], 1], [[1, 2, 2, 3, 3, 3], 2], [[7, 7, 8, 9, 9, 9], 2]],
  boss: [[[2, 2, 3], 1], [[6, 6, 6, 7, 7, 8], 2], [[1, 2, 3, 3], 1], [[5, 5, 4, 4, 4, 9], 2]],
  quiz: [
    ['What does most_common(1) return for [3, 3, 5]?', ['[(3, 2)]', '[3]', '[(5, 1)]'], 'A list with one (item, count) pair.'],
    ['Why x[0]?', ['The item is first in each pair', 'It is the biggest', 'It is the count'], 'x[1] would be the count.'],
  ],
});

Levels.add('top-k/sliding-median', {
  conv: '_',
  story: 'A window 🪟 of k numbers slides along. At every stop, what\'s the <b>middle</b> number? Keep the window\'s numbers in a <b>sorted</b> list. When it slides, binary-search the old number to remove it, and insert the new one in its sorted spot.',
  rules: [['📏', 'Keep the window sorted.'], ['➖', 'Remove the number that slid out (find it with binary search).'], ['➕', 'Insert the new number in sorted order.'], ['⚖️', 'Median = middle (or the average of the two middles).']],
  map: [['Sorted window', '<code>win</code>'], ['Remove old', '<code>win.pop(bisect_left(win, ...))</code>'], ['Insert new', '<code>insort(win, nums[i])</code>']],
  rule: {
    s: 'Keep the window [sorted]. [Remove] the number that slid out, [insert] the new one, read the middle.',
    d: ['shuffled', 'double', 'skip'],
    card: { emoji: '🪟', title: 'Sorted window', text: 'bisect finds positions in O(log k); list insert/remove shifts O(k). O(N·k) total, simple and fast for moderate k.' },
  },
  gaps: [
    ['win.pop(bisect_left(win, nums[i - k]))', 'do', ['win.pop(0)', 'win.pop()'], 'Remove the exact number that slid <b>out</b>: find it with binary search.'],
    ['insort(win, nums[i])', 'do', ['win.append(nums[i])', 'insort(win, nums[i - k])'], 'Insert the <b>new</b> number in sorted order.'],
    ['sorted(nums[:k])', 'val', ['nums[:k]', 'sorted(nums)[:k]'], 'The first window is the first k numbers, <b>sorted</b>.'],
  ],
  tests: [[[1, 3, -1, -3, 5, 3, 6, 7], 3], [[1, 2, 3, 4, 2, 3, 1, 4, 2], 3], [[1, 4, 2, 3], 4], [[5, 2], 1], [[2, 1, 3], 2]],
  boss: [[[4, 1, 7], 2], [[3, 3, 3, 3], 2], [[1, 9, 2, 8], 3], [[6, 2, 4], 1]],
  quiz: [
    ['Median of the window [7, 1, 4]?', ['4', '1', '7'], 'Sorted: 1, 4, 7. The middle is 4.'],
    ['Why not just pop the first number of the sorted list?', ['The number that slid out might be anywhere in it', 'Popping is slow', 'The first is always the median'], 'Sorted order ≠ arrival order.'],
  ],
});
