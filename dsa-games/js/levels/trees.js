/* World 15 · Trees & Traversals */
Levels.add('trees/inorder', {
  conv: 'tree',
  story: 'A treehouse village 🌳: every room has a <b>left</b> door and a <b>right</b> door. The visiting rule is always: <b>Left, Me, Right</b>. Go all the way left first, write down the room, then explore the right side. A stack remembers rooms you passed on the way down.',
  rules: [['⬅️', 'Go left as far as you can, remembering each room.'], ['✍️', 'No more left? Write down the last remembered room.'], ['➡️', 'Then go to its right room and repeat.'], ['🏁', 'Done when there are no rooms left to visit or remember.']],
  map: [['Remembered rooms', '<code>stack</code>'], ['Go left', '<code>cur = cur.left</code>'], ['Visit', '<code>ans.append(cur.val)</code>'], ['Go right', '<code>cur = cur.right</code>']],
  rule: {
    s: 'Inorder means [left], [me], [right]. Go all the way left, visit, then try the right side.',
    d: ['up', 'down', 'skip'],
    card: { emoji: '🌳', title: 'Left, Me, Right', text: 'Inorder traversal with an explicit stack: push while going left, pop to visit, then go right. O(N) time, O(H) space. On a search tree it gives sorted order!' },
  },
  gaps: [
    ['stack.append(cur); cur = cur.left', 'do', ['stack.append(cur); cur = cur.right', 'cur = cur.left'], 'Go <b>left</b> as far as you can, remembering each room on the way.'],
    ['ans.append(cur.val)', 'do', ['ans.append(cur)', 'ans.insert(0, cur.val)'], 'Visit the room: write its <b>number</b> at the end of the list.'],
    ['cur = cur.right', 'do', ['cur = cur.left', 'cur = None'], 'After visiting, go to the <b>right</b> room.'],
  ],
  tests: [[[1, null, 2, 3]], [[]], [[1]], [[2, 1, 3]], [[4, 2, 6, 1, 3, 5, 7]]],
  boss: [[[5, 3, 8]], [[1, 2]], [[3, null, 4, null, 5]], [[6, 4, 9, 2, 5]]],
  quiz: [
    ['Inorder of the tree 2 (left 1, right 3)?', ['[1, 2, 3]', '[2, 1, 3]', '[1, 3, 2]'], 'Left (1), me (2), right (3).'],
    ['What does the stack remember?', ['Rooms passed on the way down, still to be visited', 'Rooms already visited', 'Only leaves'], 'We come back to them after finishing the left side.'],
  ],
});

Levels.add('trees/level-order', {
  conv: 'tree',
  story: 'Tour the treehouse <b>floor by floor</b> 🏢: everyone on floor 1, then everyone on floor 2… Use a line (queue). At the start of each floor, the line holds exactly that floor\'s rooms. Visit them, and their kids join the back of the line for the next floor.',
  rules: [['🚶', 'The line starts with the top room.'], ['🔢', 'Floor size = how many are in line right now.'], ['👶', 'Visiting a room adds its left and right kids to the line.'], ['📋', 'Each floor becomes one list.']],
  map: [['Line', '<code>deque([root])</code>'], ['One floor', '<code>for _ in range(len(q))</code>'], ['Floor list', '<code>level</code>']],
  rule: {
    s: 'Use a [queue]. The rooms in line at the start of a floor are exactly that [floor]. Their [kids] join for the next one.',
    d: ['stack', 'parents', 'roof'],
    card: { emoji: '🏢', title: 'BFS by levels', text: 'Snapshot len(q) at the start of each level and pop exactly that many. O(N).' },
  },
  gaps: [
    ['range(len(q))', 'val', ['range(1)', 'range(len(level))'], 'Visit exactly the rooms that were in line when this floor <b>started</b>.'],
    ['level.append(node.val)', 'do', ['ans.append(node.val)', 'level.append(node)'], 'Write the number into <b>this floor\'s</b> list.'],
    ['ans.append(level)', 'do', ['ans.extend(level)', 'ans.append(q)'], 'Finished a floor: add its list to the answer as one group.'],
  ],
  tests: [[[3, 9, 20, null, null, 15, 7]], [[1]], [[]], [[1, 2, 3, 4, null, null, 5]], [[1, 2, null, 3]]],
  boss: [[[5, 1, 8]], [[1, null, 2, null, 3]], [[4, 2, 6, 1, 3]], [[9]]],
  quiz: [
    ['Why save len(q) before visiting a floor?', ['Kids added during the floor belong to the next one', 'It makes the queue faster', 'To count leaves'], 'The line grows while you visit.'],
    ['Which tool fits floor-by-floor?', ['A queue (first in, first out)', 'A stack', 'A sorted list'], 'Earlier floors leave first.'],
  ],
});

Levels.add('trees/right-side', {
  conv: 'tree',
  story: 'Stand on the <b>right side</b> of the treehouse 👀 and look in. On each floor you can only see the room furthest to the right! Go floor by floor with a line. Kids join left-then-right, so the <b>last</b> room in line is the one you see.',
  rules: [['🏢', 'Go floor by floor with a queue.'], ['👀', 'The last room in line on each floor is visible.'], ['👶', 'Add kids left first, then right.']],
  map: [['Visible room', '<code>q[-1].val</code>'], ['One floor', '<code>for _ in range(len(q))</code>']],
  rule: {
    s: 'Go floor by [floor]. Kids join [left] first, so the [last] room in line is what you see.',
    d: ['first', 'right', 'middle'],
    card: { emoji: '👀', title: 'Last of each level', text: 'Level-order traversal; the rightmost node of each level is the last one in the queue. O(N).' },
  },
  gaps: [
    ['ans.append(q[-1].val)', 'do', ['ans.append(q[0].val)', 'ans.append(q[-1])'], 'The last room in line (the back) is what you see from the right. Save its <b>number</b>.'],
    ['range(len(q))', 'val', ['range(1)', 'range(2)'], 'Visit exactly this floor\'s rooms.'],
    ['if node.left: q.append(node.left)', 'do', ['if node.left: q.appendleft(node.left)', 'if node.right: q.append(node.right)'], 'The left kid joins the <b>back</b> of the line first, so the right kid ends up last.'],
  ],
  tests: [[[1, 2, 3, null, 5, null, 4]], [[1, null, 3]], [[]], [[1, 2]], [[1, 2, 3, 4]]],
  boss: [[[1, 2, 3]], [[5, 4, null, 3]], [[2, 1, 3, null, null, 4]], [[7]]],
  quiz: [
    ['Tree 1 with kids 2 and 3. What do you see from the right?', ['[1, 3]', '[1, 2]', '[1, 2, 3]'], 'On floor 2, room 3 hides room 2.'],
    ['A floor has only a left room. Is it visible?', ['Yes: nothing blocks it', 'No: only right rooms count', 'Only if it has kids'], 'The rightmost room on the floor, whatever side it is.'],
  ],
});

Levels.add('trees/codec', {
  conv: 'codec', fname: 'Codec',
  story: 'Squeeze a whole tree into a message in a bottle 🍾, then rebuild it on the other side! Write the rooms in <b>me, left, right</b> order, and write <b>#</b> for every empty spot. Reading it back in the same order rebuilds the exact same tree.',
  rules: [['✍️', 'Write me, then my left side, then my right side.'], ['#️⃣', 'Empty spot? Write #.'], ['🔗', 'Glue everything with commas.'], ['🔁', 'Rebuild by reading in the same order.']],
  map: [['Write', '<code>serialize</code> (preorder)'], ['Empty', '<code>"#"</code>'], ['Rebuild', '<code>deserialize</code>']],
  rule: {
    s: 'Write the tree in [preorder] and mark empty spots with [#]. Rebuild by reading in the [same] order.',
    d: ['random', 'zero', 'reverse'],
    card: { emoji: '🍾', title: 'Preorder + null markers', text: 'With explicit null markers, a preorder list describes exactly one tree. Both directions are O(N).' },
  },
  gaps: [
    ['vals.append("#"); return', 'do', ['return', 'vals.append("#")'], 'Empty spots must be <b>written down</b> too, and then stop: there\'s nothing inside.'],
    ['node.left, node.right = dfs(), dfs()', 'do', ['node.right, node.left = dfs(), dfs()', 'node.left = dfs()'], 'Rebuild in the same order you wrote: left first, then right.'],
    ['",".join(vals)', 'val', ['"".join(vals)', '",".join(vals[1:])'], 'Glue all the notes with commas (and keep every one).'],
  ],
  tests: [[[1, 2, 3, null, null, 4, 5]], [[]], [[1]], [[1, 2]], [[5, 4, 7, 3, null, 2, null, -1, null, 9]]],
  boss: [[[1, null, 2]], [[3, 1, 4]], [[2, 2, null, 2]], [[10, -3]]],
  quiz: [
    ['Why write # for empty spots?', ['Without them, different trees could give the same message', 'To make it longer', 'Because # means zero'], 'The markers make the shape unambiguous.'],
    ['How is tree 1 (left 2) written?', ['"1,2,#,#,#"', '"1,2"', '"2,1,#"'], 'Me (1), left (2 with two empties), right (#).'],
  ],
});
