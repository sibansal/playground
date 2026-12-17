/* World 21 · Topological Sort */
Levels.add('topo-sort/course-schedule', {
  conv: '_',
  story: 'Getting dressed 🧦👟: socks before shoes, shirt before jacket. Each item counts how many things it is still <b>waiting for</b>. Start with everything that waits for nothing. Each time you finish one, the items waiting for it wait one less, and if one hits zero, it\'s ready! Can you finish everything?',
  rules: [['➡️', 'Arrow from "before" to "after".'], ['🔢', 'Each item counts what it is waiting for.'], ['🟢', 'Waiting for 0? Ready: into the line.'], ['🔁', 'Finish an item → its followers wait one less.'], ['🔄', 'Some never get ready? There is a loop: impossible.']],
  map: [['Arrows', '<code>graph[v].append(u)</code>'], ['Waiting count', '<code>indeg[u]</code>'], ['Ready line', '<code>deque(...)</code>'], ['All done?', '<code>taken == numCourses</code>']],
  rule: {
    s: 'Start with items waiting for [nothing]. Finishing one makes its followers wait one [less]. If any never get ready, there is a [loop].',
    d: ['everything', 'more', 'tree'],
    card: { emoji: '👟', title: 'Kahn\'s algorithm', text: 'Repeatedly take nodes with in-degree 0 and lower their neighbors\' in-degrees. If you can\'t take them all, the graph has a cycle. O(V + E).' },
  },
  gaps: [
    ['graph[v].append(u); indeg[u] += 1', 'do', ['graph[u].append(v); indeg[u] += 1', 'graph[v].append(u); indeg[v] += 1'], 'Pair [u, v] means v comes first: arrow v → u, and u has one more thing to wait for.'],
    ['indeg[i] == 0', 'cond', ['indeg[i] > 0', 'indeg[i] == 1'], 'Start with everything that waits for <b>nothing</b>.'],
    ['indeg[v] -= 1', 'do', ['indeg[v] += 1', 'indeg[u] -= 1'], 'Finishing u means v has one <b>less</b> thing to wait for.'],
  ],
  tests: [[2, [[1, 0]]], [2, [[1, 0], [0, 1]]], [3, []], [4, [[1, 0], [2, 1], [3, 2]]], [3, [[0, 1], [1, 2], [2, 0]]], [3, [[1, 0], [2, 0]]]],
  boss: [[3, [[1, 0], [2, 1]]], [2, [[0, 1], [1, 0]]], [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [3, [[0, 2], [1, 0], [2, 1]]]],
  quiz: [
    ['Shoes wait for socks, socks wait for shoes. Can you get dressed?', ['No: it\'s a loop', 'Yes: start with shoes', 'Yes: start with socks'], 'Neither ever waits for 0 things.'],
    ['Which items go in the line first?', ['Those waiting for nothing', 'The most important ones', 'The last ones'], 'In-degree 0 = ready.'],
  ],
});

Levels.add('topo-sort/course-schedule-ii', {
  conv: '_,_>topo',
  story: 'Now write down the actual dressing <b>order</b> 👕! Same trick: whenever an item is ready (waiting for nothing), put it on next and write it in the list. If the list doesn\'t include everything, there\'s a loop: return an empty list.',
  rules: [['🟢', 'Ready items go in the line.'], ['📝', 'Taking one from the line writes it in the order.'], ['🔁', 'Its followers wait one less.'], ['🚫', 'Order too short? Loop → [].']],
  map: [['Order', '<code>order.append(u)</code>'], ['Ready', '<code>indeg[v] == 0</code>'], ['Loop check', '<code>len(order) == numCourses</code>']],
  rule: {
    s: 'Write items in the [order] they become ready. If the list is too [short], there is a loop, so return an [empty] list.',
    d: ['long', 'reverse', 'full'],
    card: { emoji: '👕', title: 'Topological order', text: 'The sequence Kahn\'s algorithm removes nodes in is a valid topological order. Any valid order is accepted.' },
  },
  gaps: [
    ['indeg[i] == 0', 'cond', ['indeg[i] > 0', 'indeg[i] == 1'], 'Start with every item waiting for <b>nothing</b>.'],
    ['u = q.popleft(); order.append(u)', 'do', ['u = q.popleft()', 'u = q.pop(); order.insert(0, u)'], 'Take the next ready item and <b>write it at the end</b> of the order.'],
    ['order if len(order) == numCourses else []', 'val', ['order', 'order if order else []'], 'If some item never became ready, there is a loop: return [].'],
  ],
  tests: [[2, [[1, 0]]], [4, [[1, 0], [2, 0], [3, 1], [3, 2]]], [1, []], [2, [[0, 1], [1, 0]]], [3, [[1, 0], [1, 2], [0, 1]]], [3, [[2, 1], [1, 0]]]],
  boss: [[3, [[1, 0], [2, 1]]], [2, [[1, 0], [0, 1]]], [3, [[0, 2], [1, 2]]], [4, [[3, 2], [2, 1], [1, 0]]]],
  quiz: [
    ['Can there be more than one correct order?', ['Yes, any order that respects every arrow', 'No, exactly one', 'Only for 2 items'], 'Independent items can swap.'],
    ['How do you detect a loop?', ['The order ends up shorter than the number of items', 'An item appears twice', 'The line never starts'], 'Items in a loop never reach 0.'],
  ],
});

Levels.add('topo-sort/parallel-courses', {
  conv: '_',
  story: 'Team cooking 🧑‍🍳! Each dish takes some minutes, some dishes need others finished first, and any number of dishes can cook <b>at the same time</b>. When is everything done? A dish can finish at: its own time + the <b>latest</b> finish among the dishes it waits for.',
  rules: [['⏱️', 'Each dish starts with its own cooking time.'], ['🟢', 'Go through dishes in ready order.'], ['⏳', 'finish[v] = max(finish[v], finish[u] + time[v]).'], ['🏁', 'Everything is done at the latest finish.']],
  map: [['Finish times', '<code>dist</code>'], ['Wait for the slowest', '<code>max(dist[v], dist[u] + time[v - 1])</code>'], ['All done', '<code>max(dist)</code>']],
  rule: {
    s: 'Process dishes in [ready] order. A dish finishes after its [slowest] prerequisite plus its own time. The answer is the [latest] finish.',
    d: ['random', 'fastest', 'first'],
    card: { emoji: '🧑‍🍳', title: 'Longest path in a DAG', text: 'With unlimited parallel work, the total time is the longest weighted path. Topological order lets you relax each edge once: O(V + E).' },
  },
  gaps: [
    ['dist[v] = max(dist[v], dist[u] + time[v - 1])', 'do', ['dist[v] = dist[u] + time[v - 1]', 'dist[v] = max(dist[v], dist[u] + time[u - 1])'], 'A dish finishes after its <b>slowest</b> prerequisite plus <b>its own</b> cooking time.'],
    ['return max(dist)', 'do', ['return dist[n]', 'return sum(time)'], 'Everything is done when the <b>last</b> dish finishes, whichever it is.'],
    ['indeg[v] -= 1', 'do', ['indeg[v] += 1', 'indeg[u] -= 1'], 'Finishing u means v waits for one <b>less</b> dish.'],
  ],
  tests: [[3, [[1, 3], [2, 3]], [3, 2, 5]], [5, [[1, 5], [2, 5], [3, 5], [3, 4], [4, 5]], [1, 2, 3, 4, 5]], [1, [], [7]], [3, [], [1, 2, 3]], [4, [[1, 2], [1, 3], [3, 4], [2, 4]], [2, 9, 1, 1]], [3, [[1, 2]], [1, 1, 9]], [3, [[1, 2]], [5, 5, 1]]],
  boss: [[2, [[1, 2]], [4, 6]], [3, [[1, 3], [2, 3]], [5, 1, 1]], [3, [], [2, 8, 3]], [4, [[1, 2], [2, 3], [3, 4]], [1, 1, 1, 1]]],
  quiz: [
    ['Dish C needs A (done at 5) and B (done at 9). C takes 2. When is C done?', ['11', '7', '16'], 'It waits for the slowest (9), then cooks for 2.'],
    ['Why take the max over prerequisites?', ['A dish can\'t start until all of them are done', 'To pick the fastest helper', 'Max is cheaper'], 'The slowest one decides.'],
  ],
});
