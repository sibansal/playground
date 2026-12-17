/* World 16 · Depth First Search */
Levels.add('dfs/max-depth', {
  conv: 'tree',
  story: 'How tall is the treehouse 📏? Ask every room: "How tall is the tower under you?" A room answers: <b>1</b> (me) + the <b>taller</b> of my left side and my right side. An empty spot answers 0. Questions go all the way down, answers come all the way back up!',
  rules: [['🕳️', 'Empty spot → height 0.'], ['⬇️', 'Ask the left side and the right side.'], ['➕', 'My height = 1 + the taller one.'], ['⬆️', 'Answers bubble back up to the top.']],
  map: [['Ask both sides', '<code>maxDepth(root.left)</code>, <code>maxDepth(root.right)</code>'], ['Me + taller', '<code>1 + max(...)</code>'], ['Empty', '<code>else 0</code>']],
  rule: {
    s: 'My height is [one] plus the [taller] of my two sides. An empty spot has height [zero].',
    d: ['two', 'shorter', 'ten'],
    card: { emoji: '📏', title: 'Ask the children, combine', text: 'Recursive DFS: solve the subtrees, then combine their answers. Base case: None → 0. O(N) time, O(H) stack.' },
  },
  gaps: [
    ['1 + max(maxDepth(root.left), maxDepth(root.right))', 'val', ['1 + min(maxDepth(root.left), maxDepth(root.right))', 'max(maxDepth(root.left), maxDepth(root.right))'], 'Me (1 floor) + the <b>taller</b> of my two sides.'],
    ['else 0', 'val', ['else 1', 'else -1'], 'An empty spot has height <b>0</b>.'],
  ],
  tests: [[[3, 9, 20, null, null, 15, 7]], [[1, null, 2]], [[]], [[1]], [[1, 2, 3, 4]]],
  boss: [[[1, 2, 3, 4, null, null, null, 5]], [[7, 7]], [[2, null, 3, null, 4]], [[0, 1, 2]]],
  quiz: [
    ['Left side is 3 tall, right side is 1 tall. How tall am I?', ['4', '3', '5'], '1 + max(3, 1).'],
    ['Why does an empty spot return 0?', ['It\'s the stopping point that makes the counting work', 'Empty rooms are short', 'To avoid negative numbers'], 'Every recursion needs a base case.'],
  ],
});

Levels.add('dfs/islands', {
  conv: '_',
  story: 'A map of land 🟩 ("1") and water 🟦 ("0"). How many islands? Scan the map. When you step on land you haven\'t explored, that\'s a <b>new island</b>! Explore every connected land square (up, down, left, right) and sink it as you go, so you never count it twice.',
  rules: [['🔎', 'Scan every square.'], ['🏝️', 'Unexplored land? +1 island!'], ['🕳️', 'Explore deep: visit all connected land.'], ['🌊', 'Sink land you visit ("0") so it isn\'t counted again.']],
  map: [['Sink it', '<code>grid[r][c] = "0"</code>'], ['Neighbors', '<code>(-1,0),(1,0),(0,-1),(0,1)</code>'], ['Count', '<code>dfs(r, c); ans += 1</code>']],
  rule: {
    s: 'When you find new [land], count one island and [explore] all of it. [Sink] what you visit so it is not counted twice.',
    d: ['water', 'skip', 'paint blue'],
    card: { emoji: '🏝️', title: 'Flood fill', text: 'Each DFS from an unvisited land cell marks one whole connected component. Count how many DFS calls you start. O(R × C).' },
  },
  gaps: [
    ["grid[r][c] = '0'", 'do', ["grid[r][c] = '1'", "grid[nr][nc] = '0'"], 'Sink the land you are <b>standing on</b> so you never count it twice.'],
    ["grid[nr][nc] == '1'", 'cond', ["grid[nr][nc] == '0'", "grid[nr][nc] != '#'"], 'Only walk onto <b>land</b> ("1").'],
    ['dfs(r, c); ans += 1', 'do', ['dfs(r, c)', 'ans += 1'], 'Explore the whole island <b>and</b> count it once.'],
  ],
  tests: [
    [[['1', '1', '1', '1', '0'], ['1', '1', '0', '1', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '0', '0', '0']]],
    [[['1', '1', '0', '0', '0'], ['1', '1', '0', '0', '0'], ['0', '0', '1', '0', '0'], ['0', '0', '0', '1', '1']]],
    [[['0']]],
    [[['1', '0', '1'], ['0', '1', '0'], ['1', '0', '1']]],
  ],
  boss: [[[['1', '1'], ['0', '1']]], [[['1', '0', '0', '1']]], [[['0', '1', '0'], ['1', '1', '1'], ['0', '1', '0']]], [[['1', '0'], ['0', '1']]]],
  quiz: [
    ['Do diagonal land squares join into one island?', ['No: only up, down, left, right', 'Yes', 'Only at corners of the map'], 'Neighbors are the 4 directions.'],
    ['Why sink the land you visit?', ['So the scan never counts the same island twice', 'To save memory', 'Islands must disappear'], 'Visited = marked.'],
  ],
});

Levels.add('dfs/clone-graph-dfs', {
  conv: 'graph>graph',
  story: 'A copy machine 🖨️ must copy a whole web of friends. For each person: make a copy, write "original → copy" in a notebook, then copy all their friends. If someone was already copied, reuse the copy. That\'s what stops you from looping around friend circles forever!',
  rules: [['📒', 'Notebook: original → copy.'], ['✍️', 'Write in the notebook <b>before</b> copying friends.'], ['🔁', 'Already copied? Return the copy.'], ['🤝', 'The copy\'s friends are copies too.']],
  map: [['Notebook', '<code>clones = {}</code>'], ['Already copied', '<code>if n in clones</code>'], ['Copy friends', '<code>dfs(neighbor)</code>']],
  rule: {
    s: 'Copy a person, write it in the [notebook] right away, then copy their [friends]. Already copied? [Reuse] the copy.',
    d: ['erase', 'enemies', 'skip'],
    card: { emoji: '🖨️', title: 'DFS with a visited map', text: 'Map original → clone before recursing into neighbors. The map doubles as the visited set, so cycles are safe. O(V + E).' },
  },
  gaps: [
    ['if n in clones: return clones[n]', 'do', ['if n in clones: return n', 'if n in clones: return None'], 'Already copied? Hand back the <b>copy</b>, don\'t copy again.'],
    ['clones[n] = copy', 'do', ['clones[copy] = n', 'clones[n] = n'], 'Write "original → copy" in the notebook <b>before</b> visiting friends, or you\'ll loop forever.'],
    ['copy.neighbors.append(dfs(neighbor))', 'do', ['copy.neighbors.append(neighbor)', 'n.neighbors.append(dfs(neighbor))'], 'The copy\'s friends must be <b>copies</b> too, added to the copy.'],
  ],
  tests: [[[[2, 4], [1, 3], [2, 4], [1, 3]]], [[[]]], [[]], [[[2], [1]]], [[[2, 3], [1, 3], [1, 2]]]],
  boss: [[[[2], [1, 3], [2]]], [[[2, 3], [1], [1]]], [[[3], [3], [1, 2]]]],
  quiz: [
    ['Why write the copy in the notebook before copying friends?', ['A friend circle leads back to you; the note stops an endless loop', 'It\'s faster to write first', 'Friends need your number'], 'Without it, A → B → A → B … forever.'],
    ['What must the copy\'s friend list contain?', ['Copies of the friends', 'The original friends', 'Nothing'], 'A real deep copy shares no nodes with the original.'],
  ],
});

Levels.add('dfs/word-search-ii', {
  conv: '_>sort',
  story: 'A letter grid 🔍 and a list of words to find. Instead of searching for each word separately, plant all the words in a <b>letter tree</b> (trie). Then explore paths in the grid deep-first, only stepping on letters that continue some word in the tree.',
  rules: [['🌳', 'Put all words in a trie; mark word ends.'], ['🔦', 'From each square, walk deep along trie branches.'], ['🚫', 'Mark squares as used on this path, then unmark when backing up.'], ['🏆', 'Hit a word end? Collect it (only once).']],
  map: [['Word end', '<code>node["$"] = w</code>'], ['Used square', '<code>board[r][c] = "#"</code>'], ['Collect once', '<code>cur.pop("$")</code>']],
  rule: {
    s: 'Put every word in a [trie]. Walk the grid [deep], only along trie [branches]. Undo your marks when you back up.',
    d: ['list', 'wide', 'colors'],
    card: { emoji: '🔍', title: 'DFS guided by a trie', text: 'The trie prunes every path that can\'t become a word, and finds all words in one search. Backtracking restores the board.' },
  },
  gaps: [
    ["node['$'] = w", 'do', ["node['$'] = True", "trie['$'] = w"], 'Mark the end of each word with the <b>word itself</b>, at its last letter.'],
    ["ans.append(cur.pop('$'))", 'do', ["ans.append(cur['$'])", 'ans.append(char)'], 'Found a word: collect it and <b>remove</b> the mark so it is found only once.'],
    ["board[r][c] = '#'", 'do', ['board[r][c] = char', 'pass'], 'Mark the square as used so the path can\'t step on it twice.'],
  ],
  tests: [
    [[['o', 'a', 'a', 'n'], ['e', 't', 'a', 'e'], ['i', 'h', 'k', 'r'], ['i', 'f', 'l', 'v']], ['oath', 'pea', 'eat', 'rain']],
    [[['a', 'b'], ['c', 'd']], ['abcb']],
    [[['a', 'b'], ['b', 'a']], ['ab', 'aba', 'abab']],
    [[['a', 'a']], ['aaa']],
  ],
  boss: [[[['c', 'a', 't']], ['cat', 'tac', 'at']], [[['a', 'b'], ['c', 'd']], ['ab', 'ac', 'ad']], [[['x']], ['x', 'xx']]],
  quiz: [
    ['Why mark a square "#" while on a path?', ['So one word can\'t reuse the same square', 'To find more words', 'It marks a found word'], 'Each square may be used once per word.'],
    ['Why pop the word mark after finding it?', ['So the same word isn\'t collected twice', 'To save memory only', 'To end the search'], 'A word may be reachable along many paths.'],
  ],
});
