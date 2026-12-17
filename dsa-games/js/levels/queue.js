/* World 7 · Queue */
Levels.add('queue/recent-counter', {
  conv: 'ops', fname: 'RecentCounter',
  story: 'A bouncy castle 🏰 has a rule: you can only stay for <b>3000 milliseconds</b>! Kids line up as they arrive. Each time a new kid shows up, everyone at the <b>front</b> who arrived too long ago has to leave. How many kids are inside right now?',
  rules: [['🙋', 'A new kid joins at the <b>back</b>.'], ['⏰', 'Too-old kids leave from the <b>front</b>.'], ['📏', 'Too old means arrived before t − 3000.'], ['🔢', 'The answer is how many are still in line.']],
  map: [['The line', '<code>self.q = deque()</code>'], ['Join', '<code>self.q.append(t)</code>'], ['Leave', '<code>self.q.popleft()</code>'], ['Too old', '<code>self.q[0] < t - 3000</code>']],
  rule: {
    s: 'New arrivals join the [back]. Kids older than t minus [3000] leave from the [front]. Count who is left.',
    d: ['middle', '1000', 'top'],
    card: { emoji: '⏱️', title: 'First in, first out', text: 'Times arrive in order, so the oldest is always at the front of a queue. Pop from the front until everything is inside the window.' },
  },
  gaps: [
    ['self.q.append(t)', 'do', ['self.q.appendleft(t)', 'self.q.append(t - 3000)'], 'Every new ping joins the <b>back</b> of the line.'],
    ['self.q[0] < t - 3000', 'cond', ['self.q[0] <= t - 3000', 'self.q[-1] < t - 3000'], 'The <b>front</b> kid leaves if they arrived before <code>t - 3000</code> (exactly 3000 ago still counts).'],
    ['return len(self.q)', 'do', ['return len(self.q) - 1', 'return self.q[0]'], 'The answer is how many are still in line.'],
  ],
  tests: [
    [['RecentCounter', 'ping', 'ping', 'ping', 'ping'], [[], [1], [100], [3001], [3002]]],
    [['RecentCounter', 'ping', 'ping'], [[], [1], [3001]]],
    [['RecentCounter', 'ping', 'ping', 'ping'], [[], [5], [6000], [6001]]],
  ],
  boss: [
    [['RecentCounter', 'ping', 'ping', 'ping'], [[], [1000], [2000], [5000]]],
    [['RecentCounter', 'ping', 'ping', 'ping', 'ping'], [[], [10], [20], [3010], [3021]]],
    [['RecentCounter', 'ping', 'ping'], [[], [100], [9000]]],
  ],
  quiz: [
    ['Why do the old kids always leave from the <b>front</b>?', ['They arrived first, so they are the oldest', 'The front is closest to the door', 'Queues are sorted by name'], 'Arrival order = age order.'],
    ['Pings at 1, 100, 3001, 3002. How many count at 3002?', ['3', '4', '2'], '3002 − 3000 = 2, so the ping at 1 is too old.'],
  ],
});

Levels.add('queue/circular-queue', {
  conv: 'ops', fname: 'MyCircularQueue',
  story: 'A merry-go-round 🎠 has <b>k</b> seats in a circle. Riders get on at the <b>tail</b> seat and get off at the <b>head</b> seat. When you pass the last seat, you wrap around to seat 0. No seats are ever moved, only the two markers.',
  rules: [['🎠', 'k seats in a circle.'], ['➡️', 'Get on at tail, then tail moves 1 (wrapping around).'], ['⬅️', 'Get off at head, then head moves 1 (wrapping around).'], ['🔢', 'Keep a count: full when count = k, empty when 0.']],
  map: [['Seats', '<code>self.q = [0] * k</code>'], ['Wrap around', '<code>% self.k</code>'], ['Count', '<code>self.size</code>']],
  rule: {
    s: 'Head and tail move forward and [wrap] around with modulo [k]. A size counter tells [full] from empty.',
    d: ['shift', 'zero', 'sorted'],
    card: { emoji: '🎠', title: 'Wrap with modulo', text: 'A fixed array plus head/tail indexes that advance with (i + 1) % k gives O(1) enqueue and dequeue with no shifting.' },
  },
  gaps: [
    ['(self.tail + 1) % self.k', 'val', ['self.tail + 1', '(self.tail + 1) % (self.k - 1)'], 'Past the last seat, wrap back to seat 0: use <code>% k</code>.'],
    ['(self.head + 1) % self.k', 'val', ['self.head + 1', '(self.head - 1) % self.k'], 'The head moves <b>forward</b> around the circle too.'],
    ['self.size == self.k', 'cond', ['self.size == self.k - 1', 'self.size > self.k'], 'Full means every one of the <b>k</b> seats is taken.'],
  ],
  tests: [
    [['MyCircularQueue', 'enQueue', 'enQueue', 'enQueue', 'enQueue', 'Rear', 'isFull', 'deQueue', 'enQueue', 'Rear'], [[3], [1], [2], [3], [4], [], [], [], [4], []]],
    [['MyCircularQueue', 'enQueue', 'deQueue', 'enQueue', 'deQueue', 'enQueue', 'Front', 'Rear'], [[2], [1], [], [2], [], [3], [], []]],
    [['MyCircularQueue', 'enQueue', 'enQueue', 'isFull', 'deQueue', 'Front'], [[2], [5], [6], [], [], []]],
    [['MyCircularQueue', 'Front', 'isEmpty', 'enQueue', 'Rear'], [[1], [], [], [9], []]],
    [['MyCircularQueue', 'enQueue', 'enQueue', 'enQueue', 'deQueue', 'Front', 'deQueue', 'Front'], [[3], [1], [2], [3], [], [], [], []]],
  ],
  boss: [
    [['MyCircularQueue', 'enQueue', 'enQueue', 'enQueue', 'Front'], [[2], [7], [8], [9], []]],
    [['MyCircularQueue', 'enQueue', 'enQueue', 'deQueue', 'enQueue', 'Rear', 'Front'], [[2], [1], [2], [], [3], [], []]],
    [['MyCircularQueue', 'deQueue', 'enQueue', 'isEmpty', 'isFull'], [[1], [], [4], [], []]],
  ],
  quiz: [
    ['k = 4 and tail is at seat 3. Where does tail go next?', ['Seat 0', 'Seat 4', 'Seat 3'], '(3 + 1) % 4 = 0: wrap around.'],
    ['Why keep a size counter?', ['Head == tail happens both when empty and when full', 'To make it faster', 'To sort the riders'], 'The count tells the two cases apart.'],
  ],
});

Levels.add('queue/rotting-oranges-q', {
  conv: '_',
  story: 'Uh-oh, zombie oranges 🧟🍊! Every minute, each rotten orange turns its fresh neighbors (up, down, left, right) rotten. Put all rotten oranges in a <b>line</b>. Each minute, process exactly the oranges that were in line when the minute began.',
  rules: [['🍊', 'All rotten oranges start in the queue.'], ['⏱️', 'One minute = process everyone currently in line.'], ['➡️', 'Newly rotten neighbors join the back of the line.'], ['❓', 'A fresh orange left over? Answer −1.']],
  map: [['The line', '<code>q = deque()</code>'], ['One minute', '<code>for _ in range(len(q))</code>'], ['Fresh count', '<code>fresh</code>']],
  rule: {
    s: 'Start with all rotten oranges in the [queue]. Each [minute] handle everyone in line. If a [fresh] orange is left, return −1.',
    d: ['stack', 'second', 'rotten'],
    card: { emoji: '🍊', title: 'Multi-source BFS', text: 'Put every starting point in the queue at once. Process level by level; the number of levels is the time. O(R × C).' },
  },
  gaps: [
    ['minutes += 1', 'do', ['minutes += 2', 'fresh -= 1'], 'Each round of spreading is one more <b>minute</b>.'],
    ['range(len(q))', 'val', ['range(1)', 'range(fresh)'], 'Handle exactly the oranges in line at the <b>start</b> of this minute.'],
    ['minutes if fresh == 0 else -1', 'val', ['minutes', '-1 if fresh == 0 else minutes'], 'If any fresh orange is never reached, the answer is <b>-1</b>.'],
  ],
  tests: [[[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], [[[0, 2]]], [[[2, 1, 1, 1]]], [[[2, 0, 1], [1, 1, 1]]]],
  boss: [[[[1, 2, 1], [1, 1, 1]]], [[[2, 2], [1, 1]]], [[[1, 0, 2]]], [[[0]]]],
  quiz: [
    ['Why put <b>all</b> rotten oranges in the queue at the start?', ['They all spread at the same time', 'To save memory', 'Only the first one matters'], 'Starting together keeps the minutes correct.'],
    ['How do you know when one minute ends?', ['You processed len(q) oranges from when the minute began', 'The queue is empty', 'Every 4 oranges'], 'New oranges wait for the next minute.'],
  ],
});

Levels.add('queue/sliding-window-max', {
  conv: '_',
  story: 'Giraffes 🦒 walk past a window that shows <b>k</b> of them. Who is the tallest in view? Keep a line of possible winners. When a new giraffe arrives, every giraffe in line that is not taller gives up: the newcomer will stay in view longer, so they can never be the tallest again! The front of the line is always the tallest.',
  rules: [['🦒', 'New giraffe: shorter (or equal) ones at the back leave.'], ['➡️', 'Then the new one joins the back.'], ['🚪', 'The front leaves once it slides out of the window.'], ['👑', 'The front is the tallest in view.']],
  map: [['Line of indexes', '<code>q = deque()</code>'], ['Kick out shorter', '<code>nums[q[-1]] <= x</code>'], ['Out of window', '<code>q[0] <= i - k</code>'], ['Tallest', '<code>nums[q[0]]</code>']],
  rule: {
    s: 'Shorter giraffes at the [back] leave when a taller one arrives. The [front] is the tallest. Drop the front when it slides [out].',
    d: ['middle', 'in', 'shortest'],
    card: { emoji: '🦒', title: 'Monotonic deque', text: 'Keep indexes in a deque with decreasing values. Pop smaller ones from the back, expired ones from the front. Max is at the front: O(N).' },
  },
  gaps: [
    ['nums[q[-1]] <= x', 'cond', ['nums[q[-1]] >= x', 'nums[q[0]] <= x'], 'Giraffes at the <b>back</b> that are not taller than the newcomer can never win again.'],
    ['q[0] <= i - k', 'cond', ['q[0] < i - k', 'q[-1] <= i - k'], 'The front leaves once it is <b>k or more</b> steps behind: out of the window.'],
    ['nums[q[0]]', 'val', ['nums[q[-1]]', 'q[0]'], 'The tallest in view is the giraffe at the <b>front</b> (read its height, not its index).'],
  ],
  tests: [[[1, 3, -1, -3, 5, 3, 6, 7], 3], [[1], 1], [[1, -1], 1], [[9, 8, 7, 6], 2], [[4, 2, 12, 3], 2], [[5, 1, 3, 0], 2]],
  boss: [[[2, 1, 4, 3], 2], [[5, 5, 5], 2], [[1, 2, 3, 4, 5], 3], [[7, 2, 4], 2]],
  quiz: [
    ['A tall giraffe arrives. Why can the shorter ones before it leave?', ['The tall one stays in view longer, so they can never win', 'They are tired', 'The line is full'], 'Newer and taller beats older and shorter for every future window.'],
    ['Where is the tallest giraffe in the line?', ['At the front', 'At the back', 'In the middle'], 'The line is kept in decreasing height.'],
  ],
});
