/* World 22 · Dijkstra's Algorithm */
Levels.add('dijkstra/network-delay', {
  conv: '_',
  story: 'An ice-cream truck 🍦 drives from town k along one-way roads, each taking some minutes. When does the <b>last</b> town get its ice cream? Always drive to the <b>closest</b> town you haven\'t locked in yet. Once a town is the closest, its time can never get better: lock it!',
  rules: [['⛰️', 'A heap of (time, town) notes: smallest time first.'], ['🔒', 'Pop the smallest. Already locked? Skip the old note.'], ['📝', 'Lock its time, then add notes for its roads.'], ['🏁', 'Answer: the biggest locked time (or −1 if a town is unreachable).']],
  map: [['Notes', '<code>hp = [(0, k)]</code>'], ['Locked times', '<code>dist</code>'], ['Skip old note', '<code>if u in dist: continue</code>'], ['New note', '<code>heappush(hp, (d + w, v))</code>']],
  rule: {
    s: 'Always lock the [closest] unlocked town. Its time can never get [better]. The answer is the [slowest] town.',
    d: ['farthest', 'worse', 'first'],
    card: { emoji: '🍦', title: 'Dijkstra', text: 'With non-negative weights, the smallest tentative distance in the heap is final. Pop, lock, relax neighbors. O(E log V).' },
  },
  gaps: [
    ['u in dist', 'cond', ['u not in dist', 'd > 0'], 'Town already locked with a smaller time? Skip this <b>old</b> note.'],
    ['heappush(hp, (d + w, v))', 'do', ['heappush(hp, (w, v))', 'heappush(hp, (d + w, u))'], 'Reaching v through u takes u\'s time <b>plus</b> the road.'],
    ['max(dist.values()) if len(dist) == n else -1', 'val', ['max(dist.values())', 'sum(dist.values()) if len(dist) == n else -1'], 'Everyone has ice cream when the <b>slowest</b> town does. A town never reached? −1.'],
  ],
  tests: [[[[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2], [[[1, 2, 1]], 2, 1], [[[1, 2, 1]], 2, 2], [[[1, 2, 1], [2, 3, 2], [1, 3, 4]], 3, 1], [[[1, 2, 5], [1, 3, 1], [3, 2, 1]], 3, 1]],
  boss: [[[[1, 2, 2], [1, 3, 3]], 3, 1], [[[1, 2, 4], [2, 3, 1], [1, 3, 6]], 3, 1], [[[2, 1, 3]], 2, 1], [[[1, 2, 1], [2, 3, 1], [3, 4, 1], [1, 4, 5]], 4, 1]],
  quiz: [
    ['Why is the closest unlocked town safe to lock?', ['Any other route would pass a farther town first, so it can\'t be shorter', 'It is always the next town on the list', 'Because roads are one-way'], 'Non-negative roads can only add time.'],
    ['The heap has an old note for an already-locked town. What happens?', ['Skip it', 'Lock it again with the new time', 'Stop the search'], 'The locked time is already the best.'],
  ],
});

Levels.add('dijkstra/min-effort', {
  conv: '_',
  story: 'Hike across a height map 🥾 from the top-left to the bottom-right. A path\'s <b>effort</b> is its single <b>biggest climb</b> (height difference between neighbors). Find the gentlest path! It\'s Dijkstra, but a path\'s cost is the max step, not the sum.',
  rules: [['⛰️', 'Heap of (effort, row, col), easiest first.'], ['🧗', 'Effort of a step = max(effort so far, this climb).'], ['📝', 'Found an easier way to a square? Remember it and push it.'], ['🏁', 'Popping the corner gives the answer.']],
  map: [['Path effort', '<code>max(effort, abs(...))</code>'], ['Best known', '<code>dist</code>'], ['Corner', '<code>r == R - 1 and c == C - 1</code>']],
  rule: {
    s: 'A path is as hard as its [biggest] climb. Always continue from the [easiest] spot so far. Popping the [corner] gives the answer.',
    d: ['total', 'hardest', 'start'],
    card: { emoji: '🥾', title: 'Dijkstra with max', text: 'Dijkstra works for any path cost that never decreases along a path, including "max edge". O(R·C log(R·C)).' },
  },
  gaps: [
    ['max(effort, abs(heights[nr][nc] - heights[r][c]))', 'val', ['effort + abs(heights[nr][nc] - heights[r][c])', 'abs(heights[nr][nc] - heights[r][c])'], 'A path is as hard as its <b>biggest</b> single climb.'],
    ['r == R - 1 and c == C - 1', 'cond', ['r == R - 1 or c == C - 1', 'r == R and c == C'], 'Done when you pop the <b>bottom-right</b> corner (last row and last column).'],
    ['nxt_eff < dist.get((nr, nc), float("inf"))', 'cond', ['nxt_eff > dist.get((nr, nc), float("inf"))', 'nxt_eff == dist.get((nr, nc), float("inf"))'], 'Only keep the new route if it is <b>easier</b> than the best known.'],
  ],
  tests: [[[[1, 2, 2], [3, 8, 2], [5, 3, 5]]], [[[1, 2, 3], [3, 8, 4], [5, 3, 5]]], [[[1, 2, 1, 1, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 2, 1, 2, 1], [1, 1, 1, 2, 1]]], [[[5]]], [[[1, 10], [2, 3]]], [[[1, 9, 9]]]],
  boss: [[[[1, 3], [6, 4]]], [[[4, 4, 4]]], [[[1], [9]]], [[[2, 5, 2], [2, 9, 2], [2, 2, 2]]]],
  quiz: [
    ['A path climbs 2, then 5, then 1. Its effort?', ['5', '8', '1'], 'Effort is the biggest single climb.'],
    ['Why does Dijkstra still work with "max" instead of "+"?', ['Effort never goes down as a path gets longer', 'Because heights are small', 'It doesn\'t; this is BFS'], 'That monotonic property is all Dijkstra needs.'],
  ],
});

Levels.add('dijkstra/cheapest-flights', {
  conv: '_',
  story: 'Find the cheapest trip ✈️ from src to dst with at most <b>k stops</b>. Plan in rounds: after round 1 you know the best prices using 1 flight, after round 2 using up to 2 flights… Each round works on a <b>copy</b> of the prices so it adds only one more flight.',
  rules: [['🔁', 'k stops = up to k + 1 flights = k + 1 rounds.'], ['📋', 'Each round starts from a copy of the prices.'], ['✈️', 'Try every flight: better price through u? Write it in the copy.'], ['❓', 'Still unreachable after all rounds? −1.']],
  map: [['Rounds', '<code>range(k + 1)</code>'], ['Copy', '<code>temp = dist[:]</code>'], ['Relax', '<code>min(temp[v], dist[u] + w)</code>']],
  rule: {
    s: 'Do k + [1] rounds. Each round works on a [copy] so it adds only [one] more flight.',
    d: ['2', 'sorted list', 'many'],
    card: { emoji: '✈️', title: 'Bellman-Ford with a limit', text: 'Round i finds the best prices using at most i edges. Copying the array per round prevents chaining several flights in one round. O(k · E).' },
  },
  gaps: [
    ['range(k + 1)', 'val', ['range(k)', 'range(n)'], 'k stops means up to <b>k + 1</b> flights, so k + 1 rounds.'],
    ['temp = dist[:]', 'do', ['temp = dist', 'temp = [float("inf")] * n'], 'Work on a <b>copy</b> of the prices so one round adds only one more flight.'],
    ['min(temp[v], dist[u] + w)', 'val', ['min(temp[v], temp[u] + w)', 'dist[u] + w'], 'Use last round\'s price for u (<code>dist</code>), and keep the cheaper option.'],
  ],
  tests: [[4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1], [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 1], [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0], [3, [[0, 1, 2], [1, 2, 1], [2, 0, 10]], 1, 2, 1], [4, [[0, 1, 1], [0, 2, 5], [1, 2, 1], [2, 3, 1]], 0, 3, 1]],
  boss: [[3, [[0, 1, 5], [1, 2, 5], [0, 2, 20]], 0, 2, 1], [3, [[0, 1, 5], [1, 2, 5], [0, 2, 20]], 0, 2, 0], [2, [[1, 0, 3]], 0, 1, 2], [4, [[0, 1, 2], [1, 2, 2], [2, 3, 2], [0, 3, 10]], 0, 3, 1]],
  quiz: [
    ['k = 1 stop. How many flights can you take?', ['2', '1', '3'], 'One stop in the middle = two flights.'],
    ['Why copy the prices each round?', ['So one round can\'t chain several flights', 'To save memory', 'Copies are faster'], 'Otherwise round 1 might use 3 flights.'],
  ],
});

Levels.add('dijkstra/swim', {
  conv: '_',
  story: 'Rain fills a pool 🏊: at time t, the water is t deep, and you can swim onto any square whose height is ≤ t. When can you swim from the top-left to the bottom-right? Always swim next to the <b>lowest</b> square you can reach. The answer is the highest square you ever had to wait for.',
  rules: [['⛰️', 'Heap of reachable squares, lowest first.'], ['🌊', 'Pop the lowest; the water must be at least that high.'], ['📈', 'Answer so far = max of the heights you popped.'], ['🏁', 'Popped the corner? Done!']],
  map: [['Lowest reachable', '<code>heappop(hp)</code>'], ['Water needed', '<code>ans = max(ans, t)</code>'], ['Corner', '<code>r == c == n - 1</code>']],
  rule: {
    s: 'Always swim to the [lowest] reachable square. The answer is the [highest] square on the way. Stop at the [corner].',
    d: ['farthest', 'first', 'middle'],
    card: { emoji: '🏊', title: 'Min-max path', text: 'A heap always expands the lowest frontier cell; the running max of popped heights is the minimum time needed. O(N² log N).' },
  },
  gaps: [
    ['ans = max(ans, t)', 'do', ['ans = t', 'ans += t'], 'You must wait for the <b>highest</b> square on your path: keep the max.'],
    ['r == c == n - 1', 'cond', ['r == n - 1', 'r + c == n - 1'], 'Done when you reach the <b>bottom-right</b> corner.'],
    ['heappush(hp, (grid[nr][nc], nr, nc))', 'do', ['heappush(hp, (grid[r][c], nr, nc))', 'hp.append((grid[nr][nc], nr, nc))'], 'Push each new square with <b>its own height</b>, using a real heap push.'],
  ],
  tests: [[[[0, 2], [1, 3]]], [[[0, 1, 2, 3, 4], [24, 23, 22, 21, 5], [12, 13, 14, 15, 16], [11, 17, 18, 19, 20], [10, 9, 8, 7, 6]]], [[[0]]], [[[3, 2], [0, 1]]], [[[0, 1, 3], [5, 4, 2], [8, 6, 7]]]],
  boss: [[[[0, 3], [2, 1]]], [[[1, 0], [2, 3]]], [[[0, 5, 1], [2, 4, 3], [6, 7, 8]]], [[[2, 0], [1, 3]]]],
  quiz: [
    ['Your path crosses heights 0, 4, 2, 3. When can you swim it?', ['At time 4', 'At time 9', 'At time 3'], 'The water must cover the highest square.'],
    ['Why swim to the lowest reachable square first?', ['It never forces the water higher than necessary', 'It is closest to the corner', 'Squares must be visited in order'], 'Greedy expansion like Dijkstra.'],
  ],
});
