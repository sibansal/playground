/* World 10 · Merge Intervals */
Levels.add('intervals/summary-ranges', {
  conv: '_',
  story: 'Runners 🏃 wear sorted numbers. Write a short summary: runs of numbers in a row become <b>"start->end"</b>, and a lonely number is just itself. Walk along: keep going while the next number is exactly +1.',
  rules: [['🏁', 'Remember where this run started.'], ['➕', 'Keep going while the next number is exactly one more.'], ['📝', 'Write "start->end", or just "start" if the run is one number.'], ['➡️', 'Jump to the next run.']],
  map: [['Run start', '<code>start = nums[i]</code>'], ['Keep going', '<code>nums[i + 1] == nums[i] + 1</code>'], ['Summary', '<code>f"{start}->{nums[i]}"</code>']],
  rule: {
    s: 'Remember the run\'s [start]. Extend while the next number is exactly [one] more. Write start->[end].',
    d: ['two', 'middle', 'sum'],
    card: { emoji: '🏃', title: 'Extend a run', text: 'Sorted input means consecutive values sit next to each other. One pointer walks each run to its end: O(N).' },
  },
  gaps: [
    ['nums[i + 1] == nums[i] + 1', 'cond', ['nums[i + 1] == nums[i]', 'nums[i + 1] > nums[i]'], 'The run continues only if the next number is exactly <b>+1</b>.'],
    ['i + 1 < len(nums)', 'cond', ['i < len(nums)', 'i + 1 <= len(nums)'], 'Make sure a next number <b>exists</b> before peeking at it.'],
    ['str(start) if start == nums[i] else f"{start}->{nums[i]}"', 'val', ['f"{start}->{nums[i]}"', 'str(start)'], 'A one-number run is written alone; longer runs get an arrow.'],
  ],
  tests: [[[0, 1, 2, 4, 5, 7]], [[0, 2, 3, 4, 6, 8, 9]], [[]], [[5]], [[1, 3]]],
  boss: [[[1, 2, 3]], [[-2, -1, 4]], [[2, 4, 6]], [[7, 8, 10, 11, 12]]],
  quiz: [
    ['How is <code>[4, 5, 6]</code> summarized?', ['"4->6"', '"4,5,6"', '"4->5->6"'], 'One run, start to end.'],
    ['Why does the input need to be sorted?', ['So numbers in a row sit next to each other', 'So the output is shorter', 'It doesn\'t matter'], 'Runs would be scattered otherwise.'],
  ],
});

Levels.add('intervals/merge-intervals', {
  conv: '_',
  story: 'Friends write down their nap times 😴 like [1, 3] and [2, 6]. Naps that <b>overlap</b> melt into one big nap. Line the naps up by when they <b>start</b>. Then each nap either overlaps the last merged nap (stretch it!) or starts a new one.',
  rules: [['📏', 'Sort naps by start time.'], ['🧲', 'Starts before the last nap ends (or right when it ends)? Overlap: stretch the end.'], ['🆕', 'Starts after it ends? A brand-new nap.'], ['⏰', 'Stretch to the <b>later</b> end.']],
  map: [['Sort by start', '<code>intervals.sort(key=lambda x: x[0])</code>'], ['No overlap', '<code>merged[-1][1] < x[0]</code>'], ['Stretch', '<code>max(merged[-1][1], x[1])</code>']],
  rule: {
    s: 'Sort by [start]. If a nap begins before the last one [ends], merge and keep the [later] end.',
    d: ['earlier', 'length', 'middle'],
    card: { emoji: '😴', title: 'Sort, then sweep', text: 'After sorting by start, overlaps can only happen with the last merged interval. One sweep after an O(N log N) sort.' },
  },
  gaps: [
    ['intervals.sort(key=lambda x: x[0])', 'do', ['intervals.sort(key=lambda x: x[1])', 'intervals.reverse()'], 'Line the naps up by <b>start</b> time first.'],
    ['merged[-1][1] < x[0]', 'cond', ['merged[-1][1] <= x[0]', 'merged[-1][0] < x[0]'], 'A new nap is separate only if it starts <b>after</b> the last one ended (touching counts as overlapping).'],
    ['max(merged[-1][1], x[1])', 'val', ['x[1]', 'merged[-1][1] + x[1]'], 'Stretch to whichever end is <b>later</b>.'],
  ],
  tests: [[[[1, 3], [2, 6], [8, 10], [15, 18]]], [[[1, 4], [4, 5]]], [[[1, 4], [2, 3]]], [[[4, 7], [1, 4]]], [[[1, 4], [0, 0]]]],
  boss: [[[[1, 5], [2, 3], [6, 8]]], [[[5, 6], [1, 2], [2, 4]]], [[[1, 2], [3, 4]]], [[[1, 10], [2, 3], [4, 5], [11, 12]]]],
  quiz: [
    ['Do [1, 4] and [4, 5] merge?', ['Yes: they touch at 4', 'No: they only touch', 'Only if sorted by end'], 'Touching counts as overlapping here.'],
    ['Why sort by start time first?', ['Then a nap can only overlap the last merged one', 'Sorting makes naps shorter', 'To find the longest nap'], 'Without sorting you\'d compare everything with everything.'],
  ],
});

Levels.add('intervals/insert-interval', {
  conv: '_',
  story: 'Your calendar 📅 has sorted, non-overlapping blocks. A new block needs to <b>squeeze in</b>! Three parts: blocks that end before it (copy them), blocks that overlap it (melt them together), and blocks after it (copy them).',
  rules: [['⬅️', 'Blocks that end before the new one starts: copy.'], ['🧲', 'Blocks that start before the new one ends: melt into it.'], ['📥', 'Add the melted new block.'], ['➡️', 'Copy the rest.']],
  map: [['Before', '<code>intervals[i][1] < newInterval[0]</code>'], ['Overlap', '<code>intervals[i][0] <= newInterval[1]</code>'], ['After', '<code>intervals[i:]</code>']],
  rule: {
    s: 'Copy blocks that end [before] the new one. [Melt] the overlapping ones into it. Copy the blocks [after].',
    d: ['delete', 'inside', 'sort'],
    card: { emoji: '📅', title: 'Before, overlap, after', text: 'Because the list is already sorted and disjoint, three simple loops place the new interval in O(N).' },
  },
  gaps: [
    ['intervals[i][1] < newInterval[0]', 'cond', ['intervals[i][0] < newInterval[0]', 'intervals[i][1] <= newInterval[0]'], 'Copy blocks that <b>end before</b> the new one starts.'],
    ['intervals[i][0] <= newInterval[1]', 'cond', ['intervals[i][0] < newInterval[1]', 'intervals[i][1] <= newInterval[1]'], 'A block that <b>starts before (or when)</b> the new one ends overlaps it.'],
    ['ans.extend(intervals[i:])', 'do', ['ans.extend(intervals[i + 1:])', 'ans.append(intervals[i:])'], 'Every block after the merge stays as it is.'],
  ],
  tests: [[[[1, 3], [6, 9]], [2, 5]], [[[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]], [[], [5, 7]], [[[1, 5]], [6, 8]], [[[1, 5]], [5, 7]], [[[3, 5]], [1, 2]]],
  boss: [[[[1, 2], [5, 6]], [3, 4]], [[[1, 3], [4, 6]], [2, 5]], [[[2, 4]], [0, 9]], [[[1, 2], [8, 9]], [9, 10]]],
  quiz: [
    ['Which blocks get melted into the new one?', ['Those that overlap it', 'Only the first block', 'All blocks'], 'Overlap = start ≤ new end and end ≥ new start.'],
    ['Why is this only O(N), with no sorting?', ['The calendar was already sorted and disjoint', 'Because N is small', 'Sorting happens inside'], 'We just walk it once.'],
  ],
});

Levels.add('intervals/skyline', {
  conv: '_',
  story: 'Draw the outline of a city 🏙️! Walk left to right through every building <b>edge</b>. A heap remembers which buildings are still standing, tallest on top. Whenever the tallest height changes, draw a key point.',
  rules: [['🚩', 'Events: each building starts (left edge) and ends (right edge).'], ['⛰️', 'A heap keeps standing buildings, tallest first.'], ['🧹', 'Throw away buildings that already ended.'], ['✏️', 'Height changed? Add a point.']],
  map: [['Start event', '<code>(l, -h, r)</code>'], ['End event', '<code>(r, 0, 0)</code>'], ['Remove ended', '<code>hp[0][1] <= x</code>'], ['New point', '<code>ans[-1][1] != -hp[0][0]</code>']],
  rule: {
    s: 'Sweep through building [edges]. A heap keeps the [tallest] standing building. Add a point when the height [changes].',
    d: ['shortest', 'stays', 'colors'],
    card: { emoji: '🏙️', title: 'Sweep line + heap', text: 'Process sorted edge events; a max-heap of active buildings (lazily removed) gives the current height. O(N log N).' },
  },
  gaps: [
    ['events.append((l, -h, r))', 'do', ['events.append((l, h, r))', 'events.append((r, -h, l))'], 'A start event at <b>l</b> uses a <b>negative</b> height so taller buildings come first.'],
    ['hp[0][1] <= x', 'cond', ['hp[0][1] < x', 'hp[0][0] <= x'], 'Throw away buildings whose right edge is at or before the current x.'],
    ['ans[-1][1] != -hp[0][0]', 'cond', ['ans[-1][1] == -hp[0][0]', 'ans[-1][0] != x'], 'Only add a point when the tallest height <b>changes</b>.'],
  ],
  tests: [[[[2, 9, 10], [3, 7, 15], [5, 12, 12], [15, 20, 10], [19, 24, 8]]], [[[0, 2, 3], [2, 5, 3]]], [[[1, 2, 1]]], [[[1, 5, 3], [2, 4, 5]]], [[[1, 3, 4], [3, 6, 2]]]],
  boss: [[[[1, 4, 2]]], [[[1, 3, 3], [2, 4, 4]]], [[[0, 5, 1], [1, 2, 3]]], [[[2, 4, 5], [6, 8, 5]]]],
  quiz: [
    ['When do you add a point to the skyline?', ['When the tallest standing height changes', 'At every building edge', 'Only at building starts'], 'Same height means the outline keeps going flat.'],
    ['Why store start heights as negative numbers?', ['Python\'s heap is a min-heap, so negatives make the tallest come first', 'Buildings can be underground', 'To save memory'], 'A common max-heap trick.'],
  ],
});
