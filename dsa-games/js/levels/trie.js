/* World 20 · Trie */
Levels.add('trie/lcp', {
  conv: '_',
  story: 'Which letters do <b>all</b> the words start with 🔡? Trick: sort them like a dictionary. The first and the last words are the <b>most different</b>. Whatever those two share at the start, every word in between shares too!',
  rules: [['📖', 'Find the alphabetically first and last words.'], ['🔍', 'Compare them letter by letter.'], ['✋', 'Stop at the first letter that differs.'], ['🎯', 'Everything before that is the common start.']],
  map: [['First and last', '<code>min(strs), max(strs)</code>'], ['Differ', '<code>c != last[i]</code>'], ['Common part', '<code>first[:i]</code>']],
  rule: {
    s: 'Compare only the alphabetically [first] and [last] words. Stop at the first letter that is [different].',
    d: ['middle', 'longest', 'same'],
    card: { emoji: '🔡', title: 'Extremes decide', text: 'In sorted order the min and max differ the most, so their common prefix is everyone\'s common prefix. O(S) total.' },
  },
  gaps: [
    ['min(strs), max(strs)', 'val', ['strs[0], strs[-1]', 'min(strs), min(strs)'], 'Compare the <b>alphabetically</b> first and last words, not just the first and last in the list.'],
    ['c != last[i]', 'cond', ['c == last[i]', 'c != first[i]'], 'Stop at the first letter that <b>differs</b>.'],
    ['return first[:i]', 'do', ['return first[:i + 1]', 'return last[i:]'], 'The common part is everything <b>before</b> position i.'],
  ],
  tests: [[['flower', 'flow', 'flight']], [['dog', 'racecar', 'car']], [['a']], [['ab', 'a']], [['cir', 'car']], [['abc', 'x', 'abd']]],
  boss: [[['team', 'tea', 'teal']], [['same', 'same']], [['x', 'y']], [['prefix', 'pre', 'prelude']]],
  quiz: [
    ['Why compare only the first and last in sorted order?', ['They differ the most, so their shared start works for all', 'They are the shortest', 'To skip sorting'], 'Words in between sit between them alphabetically.'],
    ['Common start of "car", "cat", "cab"?', ['"ca"', '"c"', '"cat"'], 'The third letter differs.'],
  ],
});

Levels.add('trie/trie', {
  conv: 'ops', fname: 'Trie',
  story: 'Grow a word tree 🌲! Each branch is a letter. Words that start the same <b>share</b> branches: "car" and "cat" share c → a. At the end of a word, hang a little flag 🚩 so you know a real word ends there.',
  rules: [['🌱', 'Insert: walk letter by letter, growing branches that don\'t exist yet.'], ['🚩', 'Put an end flag on the last letter.'], ['🔍', 'Search: follow the letters; it\'s a word only if the end has a flag.'], ['🌿', 'startsWith: just follow the letters, no flag needed.']],
  map: [['Root', '<code>self.root = {}</code>'], ['Grow a branch', '<code>cur.setdefault(c, {})</code>'], ['End flag', '<code>cur["$"] = True</code>']],
  rule: {
    s: 'Each [letter] is a branch. Words with the same start [share] branches. A [flag] marks where a real word ends.',
    d: ['word', 'copy', 'leaf'],
    card: { emoji: '🌲', title: 'Prefix tree', text: 'Shared prefixes are stored once. Insert, search and startsWith all take O(L) for a word of length L.' },
  },
  gaps: [
    ['cur = cur.setdefault(c, {})', 'do', ['cur.setdefault(c, {})', 'cur = {}'], 'Walk <b>into</b> the child branch, growing it if it doesn\'t exist yet.'],
    ["cur['$'] = True", 'do', ["cur['$'] = False", "self.root['$'] = True"], 'Hang an end flag on the <b>last letter\'s</b> branch.'],
    ["return '$' in cur", 'do', ['return True', 'return cur != {}'], 'A word is only found if its last letter <b>has the end flag</b>.'],
  ],
  tests: [
    [['Trie', 'insert', 'search', 'search', 'startsWith', 'insert', 'search'], [[], ['apple'], ['apple'], ['app'], ['app'], ['app'], ['app']]],
    [['Trie', 'insert', 'insert', 'search', 'startsWith', 'search'], [[], ['car'], ['cat'], ['ca'], ['cab'], ['cat']]],
    [['Trie', 'search', 'startsWith'], [[], ['a'], ['']]],
    [['Trie', 'insert', 'search', 'search'], [[], ['ab'], ['a'], ['abc']]],
  ],
  boss: [
    [['Trie', 'insert', 'search', 'startsWith'], [[], ['dog'], ['do'], ['do']]],
    [['Trie', 'insert', 'insert', 'search'], [[], ['to'], ['tea'], ['te']]],
    [['Trie', 'insert', 'search', 'startsWith'], [[], ['go'], ['go'], ['gone']]],
  ],
  quiz: [
    ['After inserting "apple", is "app" a word?', ['No: "app" has no end flag', 'Yes: the letters are there', 'Only with startsWith'], 'startsWith("app") is true, search("app") is false.'],
    ['Why do tries save work?', ['Shared beginnings are stored and walked once', 'They sort words', 'They use no memory'], 'car / cat / cab share c → a.'],
  ],
});

Levels.add('trie/word-dictionary', {
  conv: 'ops', fname: 'WordDictionary',
  story: 'A word tree 🃏 where searches can use a wildcard: a dot <b>.</b> means "any letter". A normal letter must match its branch. A dot tries <b>every</b> branch at that spot, exploring deep (DFS) until one works.',
  rules: [['🌲', 'Add words like a normal trie, with end flags.'], ['🔤', 'Normal letter: that branch must exist.'], ['🃏', 'Dot: try every branch (but not the end flag).'], ['🚩', 'At the end of the search word: is there an end flag?']],
  map: [['End reached', '<code>i == len(word)</code>'], ['Dot', '<code>word[i] == "."</code>'], ['Try all', '<code>any(... for k in node)</code>']],
  rule: {
    s: 'A normal letter follows its [branch]. A dot tries [every] branch. At the end, check for the [flag].',
    d: ['first', 'root', 'vowel'],
    card: { emoji: '🃏', title: 'Trie + DFS for wildcards', text: 'Exact letters walk one child; wildcards branch the search over all children. Worst case grows with dots, normal letters stay O(1) each.' },
  },
  gaps: [
    ["return '$' in node", 'do', ['return True', 'return node != {}'], 'At the end of the search word, it only counts if a word <b>ends</b> here.'],
    ["k != '$' and dfs(node[k], i + 1)", 'cond', ['dfs(node[k], i + 1)', "k != '$'"], 'A dot can be <b>any</b> letter: try each branch (skip the end flag) and keep searching.'],
    ['word[i] in node and dfs(node[word[i]], i + 1)', 'cond', ['dfs(node[word[i]], i + 1)', 'word[i] in node'], 'A normal letter must exist as a branch, <b>and</b> the rest must match too.'],
  ],
  tests: [
    [['WordDictionary', 'addWord', 'addWord', 'addWord', 'search', 'search', 'search', 'search'], [[], ['bad'], ['dad'], ['mad'], ['pad'], ['bad'], ['.ad'], ['b..']]],
    [['WordDictionary', 'addWord', 'search', 'search'], [[], ['a'], ['.'], ['a.']]],
    [['WordDictionary', 'addWord', 'search', 'search'], [[], ['ab'], ['a'], ['.c']]],
  ],
  boss: [
    [['WordDictionary', 'addWord', 'search'], [[], ['cat'], ['c.t']]],
    [['WordDictionary', 'addWord', 'search'], [[], ['hi'], ['h']]],
    [['WordDictionary', 'addWord', 'addWord', 'search'], [[], ['sun'], ['sky'], ['s..']]],
  ],
  quiz: [
    ['Words: bad, dad. Does ".ad" match?', ['Yes', 'No: dots don\'t match', 'Only "bad"'], 'The dot can be b or d.'],
    ['What does a dot make the search do?', ['Try every branch at that position', 'Skip the rest of the word', 'Match only vowels'], 'That\'s where the DFS comes in.'],
  ],
});

Levels.add('trie/word-search-trie', {
  conv: '_>sort',
  story: 'Back to the letter grid 🔎, now from the trie\'s point of view! Grow all the words into one letter tree. Then walk the grid, and only step onto a square if its letter is a <b>branch</b> of where you are in the tree. Dead branches get pruned away.',
  rules: [['🌲', 'Grow every word into a trie.'], ['🚶', 'Start wherever the first letter is a trie branch.'], ['🌿', 'Step only onto letters that continue the branch.'], ['🏆', 'Reach a word end? Collect it.']],
  map: [['Grow', '<code>node = node.setdefault(c, {})</code>'], ['Continue?', '<code>board[nr][nc] in cur</code>'], ['Start?', '<code>board[r][c] in trie</code>']],
  rule: {
    s: 'Grow all words into one [trie]. Only step on letters that [continue] a branch. Start where the [first] letter is a branch.',
    d: ['list', 'end', 'random'],
    card: { emoji: '🔎', title: 'Let the trie steer', text: 'The trie answers "can this path still become a word?" instantly, pruning the grid search. Remove finished branches to speed it up more.' },
  },
  gaps: [
    ['node = node.setdefault(c, {})', 'do', ['node.setdefault(c, {})', 'node = {}'], 'Walk <b>into</b> each letter\'s branch while growing the word.'],
    ['board[nr][nc] in cur', 'cond', ['board[nr][nc] in trie', "board[nr][nc] != '#'"], 'Only step to a letter that continues the <b>current</b> branch.'],
    ['board[r][c] in trie', 'cond', ['board[r][c] in words', "board[r][c] != '#'"], 'Start only where the letter is a <b>first letter</b> in the trie.'],
  ],
  tests: [
    [[['o', 'a', 'a', 'n'], ['e', 't', 'a', 'e'], ['i', 'h', 'k', 'r'], ['i', 'f', 'l', 'v']], ['oath', 'pea', 'eat', 'rain']],
    [[['a', 'b'], ['c', 'd']], ['abcb']],
    [[['a', 'b'], ['b', 'a']], ['ab', 'aba', 'abab']],
    [[['a', 'b'], ['c', 'd']], ['ab', 'ca', 'bd', 'x']],
  ],
  boss: [[[['s', 'e', 'e']], ['see', 'sea']], [[['a', 't'], ['o', 'n']], ['at', 'on', 'no', 'ant']], [[['b', 'e']], ['be', 'eb', 'bee']]],
  quiz: [
    ['When does the search step onto a square?', ['When its letter is a branch from where you are in the trie', 'Always', 'Only on vowels'], 'The trie prunes every hopeless path.'],
    ['Why grow all words into one trie first?', ['So one grid search finds every word', 'To sort the words', 'To save the grid'], 'Shared prefixes are explored once.'],
  ],
});
