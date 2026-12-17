/* World 18 · Graphs */
Levels.add('graphs/star-center', {
  conv: '_',
  story: 'In a star-shaped friend web ⭐, one popular kid is friends with <b>everyone</b>, and nobody else is friends with each other. Each friendship bracelet lists two kids. You don\'t need to read all the bracelets: the popular kid is on <b>every</b> bracelet, so just compare the <b>first two</b>!',
  rules: [['📿', 'Each bracelet = one friendship (two kids).'], ['⭐', 'The center is on every bracelet.'], ['✌️', 'Only look at bracelets 1 and 2.'], ['🎯', 'The kid on both is the center.']],
  map: [['Bracelets', '<code>edges</code>'], ['On both', '<code>edges[0][0] in edges[1]</code>'], ['Otherwise', '<code>edges[0][1]</code>']],
  rule: {
    s: 'The center is on [every] bracelet, so compare just the first [two]. The kid on [both] is the center.',
    d: ['one', 'all', 'neither'],
    card: { emoji: '⭐', title: 'Use the structure', text: 'Knowing the graph\'s shape (a star) means two edges are enough: O(1) instead of counting degrees in O(N).' },
  },
  gaps: [
    ['edges[0][0] in edges[1]', 'cond', ['edges[0][0] in edges[0]', 'edges[0][1] in edges[1]'], 'Is the first kid on bracelet 1 also on <b>bracelet 2</b>?'],
    ['else edges[0][1]', 'val', ['else edges[1][1]', 'else edges[1][0]'], 'If it isn\'t the first kid, it must be the <b>other kid on bracelet 1</b>.'],
  ],
  tests: [[[[1, 2], [2, 3], [4, 2]]], [[[1, 2], [5, 1], [1, 3], [1, 4]]], [[[3, 1], [2, 1]]], [[[2, 5], [3, 5]]], [[[4, 7], [7, 1], [7, 2]]]],
  boss: [[[[6, 1], [6, 2], [6, 3]]], [[[1, 9], [9, 2]]], [[[3, 4], [2, 3], [1, 3]]], [[[8, 5], [5, 7]]]],
  quiz: [
    ['Bracelets [3, 8] and [8, 1]. Who is the center?', ['8', '3', '1'], '8 is on both.'],
    ['Why are two bracelets enough?', ['The center is on every bracelet, and only the center is on two', 'Stars have two points', 'Bracelets are sorted'], 'Any other kid has exactly one friend.'],
  ],
});

Levels.add('graphs/clone-graph-bfs', {
  conv: 'graph>graph',
  story: 'Copy the whole friend web 👯 again, this time like ripples! Copy the first person. Then for each person in line, make sure every friend has a copy (copy them if new and add them to the line), and connect the copies.',
  rules: [['📒', 'Notebook: original → copy.'], ['🌊', 'Walk the web with a queue.'], ['🆕', 'A friend without a copy? Copy them and add them to the line.'], ['🔗', 'Connect my copy to my friend\'s copy.']],
  map: [['Notebook', '<code>clones</code>'], ['New friend', '<code>neighbor not in clones</code>'], ['Connect copies', '<code>clones[cur].neighbors.append(...)</code>']],
  rule: {
    s: 'Use a [queue] and a notebook. Copy each [new] friend once, then connect [copies] to copies.',
    d: ['stack', 'old', 'originals'],
    card: { emoji: '👯', title: 'BFS with a clone map', text: 'The clone map is also the visited set. Every node is copied once and every edge is linked once: O(V + E).' },
  },
  gaps: [
    ['neighbor not in clones', 'cond', ['neighbor in clones', 'cur not in clones'], 'Only copy a friend who doesn\'t have a copy <b>yet</b>.'],
    ['clones[cur].neighbors.append(clones[neighbor])', 'do', ['clones[cur].neighbors.append(neighbor)', 'cur.neighbors.append(clones[neighbor])'], 'Connect <b>my copy</b> to my friend\'s <b>copy</b>.'],
    ['return clones[node]', 'do', ['return node', 'return clones'], 'Return the <b>copy</b> of the starting person.'],
  ],
  tests: [[[[2, 4], [1, 3], [2, 4], [1, 3]]], [[[]]], [[]], [[[2], [1]]], [[[2, 3], [1, 3], [1, 2]]]],
  boss: [[[[2, 3], [1], [1]]], [[[2], [1, 3], [2, 4], [3]]], [[[4], [4], [4], [1, 2, 3]]]],
  quiz: [
    ['When does a friend join the line?', ['The first time we copy them', 'Every time we see them', 'Never'], 'Copy once, visit once.'],
    ['What does the notebook prevent?', ['Copying someone twice and looping forever', 'Losing the start node', 'Sorting friends'], 'It\'s the visited set.'],
  ],
});

Levels.add('graphs/provinces', {
  conv: '_',
  story: 'A table says who knows whom 👥 (1 = they\'re friends). Friends of friends count as the same <b>friend group</b>. How many groups? For each kid not yet visited: new group! Then visit everyone they can reach.',
  rules: [['📋', 'Row i, column j = 1 means i and j are friends.'], ['🆕', 'Unvisited kid → a new group.'], ['🕳️', 'Visit everyone reachable, deep first.'], ['✅', 'Mark kids visited so they\'re not counted again.']],
  map: [['Visited', '<code>visited</code>'], ['Friend & new', '<code>isConnected[i][j] and j not in visited</code>'], ['New group', '<code>ans += 1</code>']],
  rule: {
    s: 'Each [unvisited] kid starts a new group. Visit everyone they can [reach]. Mark kids [visited] so they are counted once.',
    d: ['ignored', 'skip', 'forget'],
    card: { emoji: '👥', title: 'Count connected components', text: 'One DFS per unvisited node marks its whole component. The number of DFS starts is the number of groups. O(N²) for a matrix.' },
  },
  gaps: [
    ['isConnected[i][j] and j not in visited', 'cond', ['isConnected[i][j]', 'j not in visited'], 'Visit kids who are friends <b>and</b> not visited yet.'],
    ['visited.add(i); dfs(i); ans += 1', 'do', ['visited.add(i); ans += 1', 'visited.add(i); dfs(i)'], 'Mark the kid, explore their whole group, then count the group.'],
    ['visited.add(j); dfs(j)', 'do', ['dfs(j)', 'visited.add(j)'], 'Mark the friend <b>and</b> keep exploring from them (friends of friends!).'],
  ],
  tests: [[[[1, 1, 0], [1, 1, 0], [0, 0, 1]]], [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], [[[1]]], [[[1, 1, 0], [1, 1, 1], [0, 1, 1]]]],
  boss: [[[[1, 0], [0, 1]]], [[[1, 1], [1, 1]]], [[[1, 0, 0, 1], [0, 1, 1, 0], [0, 1, 1, 0], [1, 0, 0, 1]]]],
  quiz: [
    ['A knows B, and B knows C. How many groups?', ['1', '2', '3'], 'Friends of friends are in the same group.'],
    ['What does each new DFS start mean?', ['One more friend group', 'One more friendship', 'An error'], 'A start always finds a group no one visited.'],
  ],
});

Levels.add('graphs/critical-connections', {
  conv: '_>sort2',
  story: 'Islands are linked by bridges 🌉. A bridge is <b>critical</b> if breaking it splits the islands apart. Explore deep and give each island a depth. If an island\'s side can\'t sneak back to an island at your depth or above, the bridge to it is critical!',
  rules: [['🔢', 'Give each island its exploring depth.'], ['🔙', 'Each island reports the smallest depth it can sneak back to.'], ['🚫', 'Don\'t count the bridge you just came over.'], ['🌉', 'Child can\'t reach my depth or above? Critical bridge!']],
  map: [['Depth', '<code>ranks[node]</code>'], ['Lowest reachable', '<code>min_depth</code>'], ['Critical', '<code>child_min > depth</code>']],
  rule: {
    s: 'Each island reports the [lowest] depth it can reach. If a child can\'t get back to my depth or [above], the bridge is [critical].',
    d: ['highest', 'below', 'safe'],
    card: { emoji: '🌉', title: 'Tarjan\'s bridges', text: 'DFS depths plus "lowest depth reachable from my subtree". A bridge is an edge whose child subtree can\'t reach above it. O(V + E).' },
  },
  gaps: [
    ['neighbor == parent', 'cond', ['neighbor != parent', 'neighbor == node'], 'Ignore the bridge you just came over (back to your <b>parent</b>).'],
    ['child_min > depth', 'cond', ['child_min >= depth', 'child_min < depth'], 'If the child\'s side can\'t reach back to my depth or above, our bridge is <b>critical</b>.'],
    ['min_depth = min(min_depth, ranks[neighbor])', 'do', ['min_depth = max(min_depth, ranks[neighbor])', 'min_depth = min(min_depth, depth)'], 'An already-explored neighbor is a sneaky way back: keep the <b>lowest</b> depth.'],
  ],
  tests: [[4, [[0, 1], [1, 2], [2, 0], [1, 3]]], [2, [[0, 1]]], [3, [[0, 1], [1, 2], [2, 0]]], [5, [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4]]], [6, [[0, 1], [1, 2], [2, 0], [1, 3], [3, 4], [4, 5], [5, 3]]]],
  boss: [[3, [[0, 1], [1, 2]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [4, [[0, 1], [0, 2], [1, 2], [2, 3]]]],
  quiz: [
    ['Is a bridge inside a loop of islands ever critical?', ['No: the loop gives another way around', 'Yes, always', 'Only if it is the first bridge'], 'Cycles mean backup routes.'],
    ['Why ignore the edge back to your parent?', ['It\'s the bridge you are testing, not a second way back', 'Parents are always visited', 'To save time'], 'Using it would hide every bridge.'],
  ],
});
