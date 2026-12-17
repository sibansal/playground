/* World 11 · Bitwise Operations */
Levels.add('bitwise/single-number', {
  conv: '_',
  story: 'Every sock 🧦 has a twin, except one lonely sock. Each number is a <b>light switch</b> 💡. Flip a switch once: on. Flip it again: off. Flip every number\'s switch, and twins cancel out. Only the lonely sock\'s light stays on! That flip is called <b>XOR</b> (^).',
  rules: [['💡', 'XOR (^) flips switches.'], ['🔁', 'Same number twice → back to off: a ^ a = 0.'], ['0️⃣', 'Start with everything off: 0.'], ['🧦', 'What\'s left on is the lonely number.']],
  map: [['All lights off', '<code>ans = 0</code>'], ['Flip', '<code>ans ^= x</code>'], ['Twins cancel', '<code>a ^ a = 0</code>']],
  rule: {
    s: 'Start at [zero]. XOR every number: twins [cancel] out, and the [lonely] number is left.',
    d: ['add', 'one', 'biggest'],
    card: { emoji: '🧦', title: 'XOR cancels pairs', text: 'a ^ a = 0 and a ^ 0 = a, in any order. XOR everything and only the unpaired value survives. O(N) time, O(1) space.' },
  },
  gaps: [
    ['ans ^= x', 'do', ['ans += x', 'ans |= x'], 'XOR is the light switch: flip twice and it\'s back to off. Adding or OR-ing never turns lights back off.'],
    ['ans = 0', 'do', ['ans = 1', 'ans = nums[0]'], 'Start with every light <b>off</b>: 0.'],
  ],
  tests: [[[2, 2, 1]], [[4, 1, 2, 1, 2]], [[1]], [[7, 3, 7]], [[0, 5, 5]]],
  boss: [[[6, 9, 6]], [[3, 3, 8, 1, 1]], [[10, 2, 10, 4, 2]], [[0]]],
  quiz: [
    ['What is 5 ^ 5?', ['0', '10', '25'], 'Flipping the same switches twice turns them all back off.'],
    ['Does the order of the numbers matter for XOR?', ['No: twins cancel wherever they are', 'Yes: twins must be next to each other', 'Only for big numbers'], 'XOR is commutative and associative.'],
  ],
});

Levels.add('bitwise/counting-bits', {
  conv: '_',
  story: 'For every number from 0 to n, count its lit-up switches 🔢 (its 1-bits). Trick: chop off the last switch (shift right, i >> 1) and you get a smaller number you already counted! Add 1 if the switch you chopped was on.',
  rules: [['✂️', 'i >> 1 drops the last bit: a smaller number.'], ['📝', 'Its count is already written down.'], ['➕', 'Add the last bit: i & 1.'], ['📋', 'Fill the list from 0 up to n.']],
  map: [['Answers', '<code>ans = [0] * (n + 1)</code>'], ['Smaller twin', '<code>ans[i >> 1]</code>'], ['Last bit', '<code>i & 1</code>']],
  rule: {
    s: 'Ones in i = ones in i [shifted] right, plus the [last] bit. Build answers from [small] to big.',
    d: ['first', 'big', 'doubled'],
    card: { emoji: '🔢', title: 'Reuse smaller answers', text: 'bits(i) = bits(i >> 1) + (i & 1). Each answer comes from an earlier one in O(1): O(N) total. (A tiny DP!)' },
  },
  gaps: [
    ['ans[i >> 1] + (i & 1)', 'val', ['ans[i - 1] + 1', 'ans[i >> 1] + 1'], 'Half the number (shift right) has the same ones, plus the <b>last bit</b> (i & 1), which may be 0.'],
    ['[0] * (n + 1)', 'val', ['[0] * n', '[1] * (n + 1)'], 'One box for every number from 0 to n: that\'s n + 1 boxes, all starting at 0.'],
  ],
  tests: [[2], [5], [0], [8]],
  boss: [[3], [6], [1], [10]],
  quiz: [
    ['How many 1-bits does 6 (110) have?', ['2', '3', '1'], '110 has two lit switches.'],
    ['Why is ans[i >> 1] already known when we reach i?', ['i >> 1 is smaller than i', 'It is always 0', 'We sort first'], 'We fill from small to big.'],
  ],
});

Levels.add('bitwise/max-xor', {
  conv: '_',
  story: 'Find two numbers whose XOR is as big as possible ⚡: their switches should be <b>opposite</b>, especially the big switches on the left. Build the answer one switch at a time, from the biggest: "Can I make this switch on?" Check by looking for a partner prefix.',
  rules: [['⬅️', 'Decide bits from the biggest down.'], ['🙋', 'Guess this bit is 1: cand = ans | 1.'], ['🔎', 'Is there a pair of prefixes with p ^ q = cand? Check cand ^ p in the set.'], ['✅', 'Yes → keep the 1. No → it stays 0.']],
  map: [['Make room', '<code>ans <<= 1</code>'], ['Prefixes', '<code>{x >> b for x in nums}</code>'], ['Partner check', '<code>cand ^ p in prefixes</code>']],
  rule: {
    s: 'Decide bits from the [biggest] down. Guess a [1], and keep it if some prefix has a [partner].',
    d: ['smallest', 'zero', 'twin'],
    card: { emoji: '⚡', title: 'Greedy bit by bit', text: 'If p ^ q = cand then p ^ cand = q. Using a set of prefixes, each of 32 bits is decided in O(N): O(32·N).' },
  },
  gaps: [
    ['ans <<= 1', 'do', ['ans >>= 1', 'ans += 1'], 'Make room for the next bit: shift the answer <b>left</b>.'],
    ['cand ^ p in prefixes', 'cond', ['cand & p in prefixes', 'p in prefixes'], 'If a ^ b = cand then a ^ cand = b: look for the <b>partner</b> prefix.'],
    ['{x >> b for x in nums}', 'val', ['{x << b for x in nums}', '{x & b for x in nums}'], 'Keep only the top bits of each number: shift right by b.'],
  ],
  tests: [[[3, 10, 5, 25, 2, 8]], [[14, 70, 53, 83, 49, 91, 36, 80, 92, 51, 66, 70]], [[0]], [[1, 2]], [[8, 1]]],
  boss: [[[4, 6]], [[1, 2, 3]], [[16, 15]], [[5, 5]]],
  quiz: [
    ['Why decide the biggest bit first?', ['One high bit is worth more than all lower bits together', 'It\'s alphabetical', 'Lower bits are always 0'], '1000 beats 0111.'],
    ['If p ^ q = cand, what is p ^ cand?', ['q', 'p', '0'], 'XOR undoes itself.'],
  ],
});

Levels.add('bitwise/and-triples', {
  conv: '_',
  story: 'Pick three numbers (repeats allowed, order matters) whose <b>AND</b> is zero 🔺: no switch is on in all three. Checking every triple is slow. Trick: first count the AND of every <b>pair</b> in a notebook, then try each pair-result with a third number.',
  rules: [['🤝', 'Count every pair\'s AND result.'], ['🔺', 'For each pair-result and each third number: AND is 0?'], ['➕', 'Add how many pairs gave that result.'], ['⚡', 'Pair results repeat a lot, so this is much faster.']],
  map: [['Pair counts', '<code>Counter(x & y ...)</code>'], ['Trio test', '<code>xy & z == 0</code>']],
  rule: {
    s: 'Count every [pair] AND in a notebook. Then a third number works if the AND is [zero]. Add the pair [count].',
    d: ['triple', 'one', 'sum'],
    card: { emoji: '🔺', title: 'Precompute pairs', text: 'Split N³ into N² pair results (with counts) × N thirds. Repeated pair results make the second step cheap.' },
  },
  gaps: [
    ['x & y', 'val', ['x | y', 'x ^ y'], 'First count every pair\'s <b>AND</b> result.'],
    ['xy & z == 0', 'cond', ['xy | z == 0', 'xy & z != 0'], 'A trio works when the AND of all three is <b>0</b>.'],
  ],
  tests: [[[2, 1, 3]], [[0, 0, 0]], [[1]], [[1, 2]], [[4, 1, 2]]],
  boss: [[[0]], [[3, 3]], [[1, 4]], [[7, 8, 1]]],
  quiz: [
    ['What is 6 & 3 (110 & 011)?', ['2 (010)', '7 (111)', '5 (101)'], 'AND keeps only switches on in both.'],
    ['Why count pairs first?', ['Many pairs share the same AND result, so fewer checks', 'Pairs are always zero', 'To sort the numbers'], 'Counting merges repeated work.'],
  ],
});
