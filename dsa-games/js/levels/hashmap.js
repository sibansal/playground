/* World 5 · HashMap */
Levels.add('hashmap/two-sum', {
  conv: '_',
  story: 'Kids arrive one at a time with numbers on their shirts 👕. Two of them add up to the <b>target</b> and want to be buddies 🤝. Each new kid asks: "Is my <b>buddy number</b> already here?" A magic notebook 📒 answers instantly. If not, the kid writes their own name in it.',
  rules: [['🎯', 'Buddy number = target − my number.'], ['📒', 'Ask the notebook: is my buddy here?'], ['🤝', 'Yes? We found the pair!'], ['✍️', 'No? Write my number and my spot in the notebook.']],
  map: [['Notebook', '<code>seen = {}</code> (number → index)'], ['Buddy number', '<code>target - x</code>'], ['Found!', '<code>return [seen[target - x], i]</code>'], ['Write it down', '<code>seen[x] = i</code>']],
  rule: {
    s: 'For each number, look up its [buddy] (target minus it) in the [notebook]. If missing, [write] the number down.',
    d: ['twin', 'erase', 'sort'],
    card: { emoji: '🤝', title: 'Look up the complement', text: 'A hashmap turns "search the whole list for my partner" into an O(1) lookup. One pass: check target − x, then store x.' },
  },
  gaps: [
    ['target - x in seen', 'cond', ['x in seen', 'target + x in seen'], 'Ask the notebook for my <b>buddy</b>: the number <code>target - x</code>.'],
    ['[seen[target - x], i]', 'val', ['[seen[x], i]', '[i, seen[target - x]]'], 'Return the buddy\'s position first (they came earlier), then mine.'],
    ['seen[x] = i', 'do', ['seen[i] = x', 'seen[target - x] = i'], 'Write <b>my number → my position</b> in the notebook.'],
  ],
  tests: [[[2, 7, 11, 15], 9], [[3, 2, 4], 6], [[3, 3], 6], [[1, 5, 9, 4], 13], [[-3, 4, 3, 90], 0]],
  boss: [[[1, 2, 3, 4], 7], [[5, 5, 1], 10], [[8, 1, 6, 2], 10], [[0, 4, 3, 0], 0]],
  quiz: [
    ['Target is 10 and a kid with 7 arrives. Who are they looking for?', ['3', '17', '7'], 'Buddy = target − my number = 10 − 7.'],
    ['Why check the notebook <b>before</b> writing your own number?', ['So you never pair a kid with themselves', 'It is faster to write later', 'The notebook is sorted'], 'With target 6 and a 3, writing first would find yourself!'],
  ],
});

Levels.add('hashmap/group-anagrams', {
  conv: '_>sort2',
  story: 'Letter twins 🧩 use the exact same letters, just mixed up: <b>eat</b>, <b>tea</b>, <b>ate</b>. To group them, give each word a <b>secret key</b>: its letters sorted A to Z. Twins get the same key, so they land in the same notebook page.',
  rules: [['🔑', 'Key = the word\'s letters sorted.'], ['📒', 'The notebook has one page per key.'], ['➕', 'Add each word to its key\'s page.'], ['📚', 'The pages are the groups!']],
  map: [['Secret key', '<code>tuple(sorted(s))</code>'], ['Notebook pages', '<code>defaultdict(list)</code>'], ['Groups', '<code>mp.values()</code>']],
  rule: {
    s: 'Sort each word\'s letters to make a [key]. Words with the same key go on the same [page]. The pages are the [groups].',
    d: ['length', 'number', 'colors'],
    card: { emoji: '🧩', title: 'Same key, same bucket', text: 'Map every item to a canonical key (sorted letters, or letter counts). Group with a hashmap of key → list.' },
  },
  gaps: [
    ['tuple(sorted(s))', 'val', ['tuple(s)', 'len(s)'], 'Twins have the same letters in any order: sort them to make a shared <b>key</b>.'],
    ['.append(s)', 'do', ['.append(sorted(s))', '.extend(s)'], 'Add the <b>word itself</b> to its twin page.'],
    ['list(mp.values())', 'val', ['list(mp.keys())', 'list(mp)'], 'The groups are the notebook\'s <b>pages</b> (values), not the keys.'],
  ],
  tests: [[['eat', 'tea', 'tan', 'ate', 'nat', 'bat']], [['']], [['a']], [['ab', 'ba', 'abc', 'cab', 'bca', 'xy']], [['aab', 'aba', 'abb']]],
  boss: [[['dog', 'god', 'cat', 'act', 'tac']], [['a', 'b', 'a']], [['stop', 'pots', 'tops', 'opts', 'post']], [['ab', 'abc', 'b']]],
  quiz: [
    ['What key do "listen" and "silent" share?', ['"eilnst"', '"listen"', '6'], 'Sorting the letters gives the same key for both.'],
    ['Why not use the word length as the key?', ['Different letters can have the same length', 'Lengths are too big', 'It would be slower'], '"abc" and "xyz" have the same length but aren\'t twins.'],
  ],
});

Levels.add('hashmap/longest-consecutive', {
  conv: '_',
  story: 'Number cards are scattered on the floor 🚃. Find the longest <b>train</b> of numbers in a row, like 1-2-3-4. Put all cards in a magic bag first. A card only starts counting if the number <b>just before it</b> is not in the bag: it\'s the engine of a train!',
  rules: [['👜', 'Put every number in a bag (a set).'], ['🚂', 'A number is an engine if number − 1 is not in the bag.'], ['🚃', 'From each engine, count up while the next number is in the bag.'], ['🏆', 'Keep the longest train.']],
  map: [['Bag', '<code>num_set = set(nums)</code>'], ['Engine check', '<code>x - 1 not in num_set</code>'], ['Count up', '<code>while y in num_set: y += 1</code>'], ['Train length', '<code>y - x</code>']],
  rule: {
    s: 'Put the numbers in a [set]. Only start counting at an [engine]: a number with nothing just [before] it.',
    d: ['list', 'caboose', 'after'],
    card: { emoji: '🚃', title: 'Start only at the front', text: 'A set gives O(1) lookups. Counting only from sequence starts (x−1 missing) means each number is visited about twice: O(N), no sorting.' },
  },
  gaps: [
    ['x - 1 not in num_set', 'cond', ['x + 1 not in num_set', 'x - 1 in num_set'], 'Only start counting at the <b>front</b> of a train: no number just before it.'],
    ['y in num_set', 'cond', ['y not in num_set', 'y + 1 in num_set'], 'Keep counting while the next number <b>is</b> in the bag.'],
    ['y - x', 'val', ['y - x + 1', 'y'], '<code>y</code> stopped one past the end, so the length is <code>y - x</code>.'],
  ],
  tests: [[[100, 4, 200, 1, 3, 2]], [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], [[]], [[1, 2, 0, 1]], [[9]]],
  boss: [[[5, 6, 1, 2, 3]], [[10, 30, 20]], [[-1, 0, 1, 7, 8]], [[4, 4, 5, 6, 1]]],
  quiz: [
    ['Why only start counting when x − 1 is missing?', ['So each train is counted once, from its engine', 'Because x − 1 is always bigger', 'To skip negative numbers'], 'Starting from the middle of a train would repeat work.'],
    ['Why put the numbers in a set?', ['"Is it in the bag?" becomes instant', 'To sort them', 'To remove the train'], 'Set lookups are O(1).'],
  ],
});

Levels.add('hashmap/concat-words', {
  conv: '_>sort',
  story: 'A spy 🕵️ looks for a secret phrase: all the code words glued together in <b>any order</b>, every word used exactly as many times as listed. Read the message in word-sized hops, counting words in a notebook. Too many copies of a word? Drop words from the left.',
  rules: [['📏', 'All code words have the same length: hop that far.'], ['📒', 'Count the words inside your window.'], ['⬅️', 'Too many copies? Drop words from the left.'], ['❌', 'A word that isn\'t a code word breaks the chain: start over after it.']],
  map: [['Needed counts', '<code>word_cnt</code>'], ['Window counts', '<code>seen</code>'], ['Too many', '<code>seen[w] > word_cnt[w]</code>'], ['Full match', '<code>r + w_len - l == total</code>']],
  rule: {
    s: 'Hop one [word] at a time and count words. Too many [copies]? Drop from the [left]. A full window is a match.',
    d: ['letter', 'right', 'sorted'],
    card: { emoji: '🕵️', title: 'Sliding window of words', text: 'Treat each word as one item. For each starting offset, slide a window word by word with a count map; shrink on excess, reset on unknown words.' },
  },
  gaps: [
    ['seen[w] > word_cnt[w]', 'cond', ['seen[w] >= word_cnt[w]', 'seen[w] < word_cnt[w]'], 'Shrink only when there are <b>more</b> copies than allowed.'],
    ['r + w_len - l == total', 'cond', ['r - l == total', 'r + w_len == total'], 'The window is complete when its length equals all words glued together.'],
    ['seen.clear(); l = r + w_len', 'do', ['seen.clear(); l = r', 'l = r + w_len'], 'An unknown word breaks the chain: empty the notebook and restart <b>after</b> it.'],
  ],
  tests: [['barfoothefoobarman', ['foo', 'bar']], ['wordgoodgoodgoodbestword', ['word', 'good', 'best', 'word']], ['barfoofoobarthefoobarman', ['bar', 'foo', 'the']], ['wordgoodgoodgoodbestword', ['word', 'good', 'best', 'good']], ['aaaa', ['aa', 'aa']]],
  boss: [['catdogcat', ['cat', 'dog']], ['abababab', ['ab', 'ba']], ['xyzabc', ['abc']], ['foobarfoo', ['foo', 'foo']]],
  quiz: [
    ['Why hop by a whole word instead of one letter?', ['All words have the same length, so the window moves word by word', 'Letters don\'t matter', 'It finds more answers'], 'We still try every starting offset 0..w_len−1 to cover all positions.'],
    ['What do you do with a word that is not on the list?', ['Clear the counts and restart after it', 'Skip it and keep the window', 'Count it anyway'], 'No valid answer can include an unknown word.'],
  ],
});
