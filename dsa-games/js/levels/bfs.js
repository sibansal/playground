/* World 17 · Breadth First Search */
Levels.add('bfs/min-depth', {
  conv: 'tree',
  story: 'You\'re in the top room of the treehouse and want to reach the <b>nearest exit</b> 🚪: a room with no doors below it (a leaf). Explore like ripples: all rooms 1 floor down, then 2 floors down… The <b>first</b> leaf you reach is the closest!',
  rules: [['🌊', 'Explore floor by floor with a queue.'], ['🏷️', 'Each room in line carries its floor number.'], ['🚪', 'No left and no right door? That\'s the nearest exit!'], ['⚡', 'Stop as soon as you find it.']],
  map: [['Line with floors', '<code>deque([(root, 1)])</code>'], ['Leaf', '<code>not node.left and not node.right</code>'], ['One floor deeper', '<code>depth + 1</code>']],
  rule: {
    s: 'Explore in [ripples] with a queue. The [first] room with no kids is the nearest [leaf].',
    d: ['last', 'deepest', 'root'],
    card: { emoji: '🚪', title: 'BFS finds the closest', text: 'BFS reaches nodes in order of distance, so the first leaf popped is at minimum depth: stop early. O(N) worst case.' },
  },
  gaps: [
    ['not node.left and not node.right', 'cond', ['not node.left or not node.right', 'not node.left'], 'An exit is a room with <b>no</b> doors at all: no left <b>and</b> no right.'],
    ['q.append((node.left, depth + 1))', 'do', ['q.append((node.left, depth))', 'q.append((node.right, depth + 1))'], 'The left kid is one floor deeper: <code>depth + 1</code>.'],
    ['deque([(root, 1)])', 'val', ['deque([(root, 0)])', 'deque([root])'], 'Start at the top room, which is floor <b>1</b>.'],
  ],
  tests: [[[3, 9, 20, null, null, 15, 7]], [[2, null, 3, null, 4, null, 5, null, 6]], [[]], [[1, 2]], [[1, 2, 3, 4]]],
  boss: [[[1, 2, 3, null, null, 4]], [[5]], [[1, 2, null, 3]], [[8, 3, 9, 1, null, null, 10]]],
  quiz: [
    ['Why is BFS better than DFS here?', ['It reaches the closest leaf first and can stop', 'It uses no memory', 'DFS can\'t find leaves'], 'DFS might dive down a long path first.'],
    ['A room with only a right kid: is it an exit?', ['No: an exit has no kids at all', 'Yes', 'Only on floor 1'], 'Leaf = no left and no right.'],
  ],
});

Levels.add('bfs/level-order-bfs', {
  conv: 'tree',
  story: 'Throw a pebble at the top of the tree 🌊 and watch the ripple spread one floor at a time. A queue keeps the order: rooms on this floor leave the front, their kids join the back.',
  rules: [['🌊', 'Each ripple is one floor.'], ['🔢', 'Count how many are in line before the floor starts.'], ['👶', 'Kids join the back for the next ripple.']],
  map: [['Queue', '<code>deque([root])</code>'], ['This ripple', '<code>for _ in range(len(q))</code>'], ['Ripple list', '<code>level</code>']],
  rule: {
    s: 'A [queue] spreads one floor per ripple. Count the line [before] each floor. Kids join the [back].',
    d: ['stack', 'after', 'front'],
    card: { emoji: '🌊', title: 'BFS level by level', text: 'BFS visits nodes in order of distance from the root. Snapshot the queue length to split levels. O(N).' },
  },
  gaps: [
    ['range(len(q))', 'val', ['range(1)', 'range(len(level) + 1)'], 'Visit exactly the rooms in line when this ripple <b>started</b>.'],
    ['level.append(n.val)', 'do', ['ans.append(n.val)', 'level.append(n)'], 'Write the number into <b>this ripple\'s</b> list.'],
    ['if n.right: q.append(n.right)', 'do', ['if n.right: q.appendleft(n.right)', 'if n.left: q.append(n.left)'], 'The right kid joins the <b>back</b> of the line too, after the left kid.'],
  ],
  tests: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[]], [[1, 2, 3, 4, null, null, 5]], [[1, 2, null, 3]]],
  boss: [[[2, 1, 3]], [[1, null, 2, 3]], [[6, 3, 8, 1]], [[4, 2]]],
  quiz: [
    ['Which tree floor does BFS finish first?', ['The top one', 'The deepest one', 'The left side'], 'Ripples start at the pebble.'],
    ['Why a queue and not a stack?', ['First in, first out keeps floors in order', 'Stacks are slower', 'Queues sort'], 'A stack would dive deep instead.'],
  ],
});

Levels.add('bfs/rotting-oranges', {
  conv: '_',
  story: 'Zombie oranges 🧟🍊 strike again! Every minute, each rotten orange infects its fresh neighbors (up, down, left, right). All zombies spread <b>at the same time</b>, like ripples from many pebbles. How many minutes until no fresh orange is left? If one can never be reached: −1.',
  rules: [['🧟', 'All rotten oranges start in the queue together.'], ['⏱️', 'One minute = one ripple: everyone in line spreads once.'], ['🍊', 'Infect fresh neighbors and add them to the line.'], ['❓', 'Fresh oranges left at the end? −1.']],
  map: [['Zombies', '<code>q</code> (all rotten at start)'], ['Minute', '<code>mins += 1</code>'], ['Infect', '<code>grid[nr][nc] = 2; fresh -= 1</code>']],
  rule: {
    s: 'Start with [all] rotten oranges in the queue. Each [minute] is one ripple. If a fresh orange is [left], answer −1.',
    d: ['one', 'second', 'eaten'],
    card: { emoji: '🧟', title: 'Multi-source BFS', text: 'Seed the queue with every source. Each BFS level = one time step. Count levels until nothing changes. O(R × C).' },
  },
  gaps: [
    ['mins += 1', 'do', ['mins += 2', 'fresh -= 1'], 'Each ripple is one more <b>minute</b>.'],
    ['range(len(q))', 'val', ['range(1)', 'range(fresh)'], 'Spread from exactly the zombies in line when this minute <b>started</b>.'],
    ['grid[nr][nc] = 2; fresh -= 1', 'do', ['fresh -= 1', 'grid[nr][nc] = 2'], 'Turn the orange rotten <b>and</b> count one less fresh orange.'],
  ],
  tests: [[[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], [[[0, 2]]], [[[2, 1, 1, 1]]], [[[2, 0, 1], [1, 1, 1]]]],
  boss: [[[[1, 1, 2]]], [[[2, 1], [1, 1]]], [[[2, 0, 1]]], [[[1, 2, 1], [1, 1, 1]]]],
  quiz: [
    ['Two zombies on opposite ends of a row of 5. How many minutes?', ['2', '4', '5'], 'They spread toward the middle at the same time.'],
    ['Why do all zombies start in the queue together?', ['They all spread at once, so minutes stay correct', 'To save memory', 'Only the first one matters'], 'Multi-source BFS.'],
  ],
});

Levels.add('bfs/word-ladder', {
  conv: '_',
  story: 'Climb a word ladder 🪜: change <b>one letter</b> at a time, and every step must be a real word from the list. <b>hit → hot → dot → dog → cog</b>. What\'s the shortest ladder? Ripple out: all words 1 change away, then 2 changes away…',
  rules: [['🔤', 'Next words differ by exactly one letter.'], ['📗', 'Only words in the list count.'], ['🌊', 'BFS: the first time you reach the end word is the shortest.'], ['✂️', 'Remove a word from the list once used.']],
  map: [['Queue', '<code>(word, dist)</code>'], ['Try a letter', '<code>word[:i] + c + word[i + 1:]</code>'], ['Done', '<code>word == endWord</code>']],
  rule: {
    s: 'Change [one] letter per step. Use [BFS] so the first time you reach the end word is the [shortest] ladder.',
    d: ['two', 'DFS', 'longest'],
    card: { emoji: '🪜', title: 'Shortest path = BFS', text: 'Words are nodes; one-letter changes are edges. In an unweighted graph BFS finds the fewest steps. O(N · L · 26).' },
  },
  gaps: [
    ['word == endWord', 'cond', ['nxt == endWord', 'word != endWord'], 'Reached the end word? Return how many words are in the ladder.'],
    ['word[:i] + c + word[i + 1:]', 'val', ['word[:i] + c + word[i:]', 'c + word[1:]'], 'Change exactly <b>one</b> letter: the one at position i.'],
    ['q.append((nxt, dist + 1))', 'do', ['q.append((nxt, dist))', 'q.append((word, dist + 1))'], 'The new word is one more step up the ladder.'],
  ],
  tests: [['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log', 'cog']], ['hit', 'cog', ['hot', 'dot', 'dog', 'lot', 'log']], ['a', 'c', ['a', 'b', 'c']], ['hot', 'dog', ['hot', 'dog']], ['red', 'tax', ['ted', 'tex', 'red', 'tax', 'tad', 'den', 'rex', 'pee']]],
  boss: [['cat', 'dog', ['cot', 'cog', 'dog']], ['top', 'tip', ['tip']], ['abc', 'xyz', ['abz', 'ayz']], ['lost', 'cost', ['most', 'cost']]],
  quiz: [
    ['Why BFS and not DFS?', ['BFS finds the shortest ladder first', 'DFS can\'t change letters', 'BFS uses less memory'], 'Ripples reach nearer words first.'],
    ['How many words in hit → hot → dot?', ['3', '2', '4'], 'The ladder length counts words, not steps.'],
  ],
});
