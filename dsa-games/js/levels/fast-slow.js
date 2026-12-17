/* World 2 · Fast & Slow Pointers */
Levels.add('fast-slow/middle-node', {
  conv: 'll>ll',
  story: 'A toy train is chugging along! 🚂 <b>Tortoise</b> 🐢 and <b>Hare</b> 🐇 both start on the first car. Hare jumps <b>2 cars</b> every turn; Tortoise walks <b>1 car</b>. When Hare runs out of train, where is Tortoise standing?',
  rules: [['🐢', 'Tortoise walks <b>1</b> car each turn.'], ['🐇', 'Hare jumps <b>2</b> cars each turn.'], ['🛑', 'Hare stops when there aren\'t 2 more cars to jump.'], ['🎯', 'Tortoise is on the <b>middle</b> car!']],
  map: [['🐢 Tortoise', '<code>slow</code> moves 1 node'], ['🐇 Hare', '<code>fast</code> moves 2 nodes'], ['Hare can\'t jump', '<code>while fast and fast.next</code> ends'], ['Tortoise\'s car', '<code>return slow</code>']],
  rule: {
    s: 'The [hare] jumps [two] cars while the [tortoise] walks one. When the hare runs out of track, the tortoise is in the [middle].',
    d: ['three', 'end', 'front'],
    card: { emoji: '🐢🐇', title: 'Fast & slow find the middle', text: 'Slow moves 1, fast moves 2. When fast runs off the end, slow is standing on the middle. One trip, no counting!' },
  },
  gaps: [
    ['fast and fast.next', 'cond', ['fast.next and fast.next.next', 'slow and fast'], 'Hare needs room for <b>two</b> jumps: <code>fast</code> must exist and so must <code>fast.next</code>.'],
    ['slow.next, fast.next.next', 'val', ['slow.next, fast.next', 'slow.next.next, fast.next'], 'Tortoise takes <b>1</b> step (<code>.next</code>), Hare takes <b>2</b> (<code>.next.next</code>).'],
    ['return slow', 'do', ['return fast', 'return head'], 'The answer is where <b>Tortoise</b> is standing.'],
  ],
  tests: [[[1, 2, 3, 4, 5]], [[1, 2, 3, 4, 5, 6]], [[1]], [[1, 2]]],
  boss: [[[10, 20, 30, 40, 50, 60, 70]], [[5, 6, 7, 8]], [[9, 8, 7]], [[2, 4, 6, 8, 10, 12, 14, 16]], [[1, 2, 3, 4, 5, 6, 7, 8, 9]]],
  quiz: [
    ['Hare moves 2 cars, Tortoise moves 1. When Hare reaches the end, how far has Tortoise gone?', ['Half as far: the middle', 'Just as far: the end', 'Nowhere: still at the start'], 'Tortoise is always half as fast, so when Hare is at the end, Tortoise is halfway.'],
    ['Why is this better than counting all the cars first?', ['It finds the middle in one trip', 'It skips the first car', 'It needs a second train'], 'Counting first means walking the train twice. Fast & slow does it in a single walk.'],
  ],
});

Levels.add('fast-slow/remove-nth', {
  conv: 'll,_>ll',
  story: 'The train is too long! ✂️ We must unhook the car that is <b>n cars from the end</b>, but we can only walk from the front. Trick: send Hare 🐇 <b>n cars ahead</b> first. Then both walk together. When Hare reaches the last car, Tortoise 🐢 is right <b>before</b> the car to snip!',
  rules: [['🐇', 'Hare gets a head start of <b>n</b> cars.'], ['👣', 'Then both walk <b>1 car</b> at a time.'], ['🛑', 'Stop when Hare is on the <b>last</b> car.'], ['✂️', 'Tortoise unhooks the next car.'], ['🚃', 'A pretend car at the front (a <b>dummy</b>) lets us snip even the first car.']],
  map: [['Pretend front car', '<code>dummy = ListNode(0, head)</code>'], ['Head start', '<code>for _ in range(n): fast = fast.next</code>'], ['Walk together', '<code>slow, fast = slow.next, fast.next</code>'], ['Snip', '<code>slow.next = slow.next.next</code>']],
  rule: {
    s: 'Send fast [n] steps ahead. Then move [both] together. When fast is on the [last] car, slow sits right before the car to snip.',
    d: ['only slow', 'first', 'n + 1'],
    card: { emoji: '✂️', title: 'Head start keeps the gap', text: 'Give fast a head start of n. The gap stays n, so when fast hits the end, slow is just before the n-th car from the end. A dummy node handles snipping the head.' },
  },
  gaps: [
    ['range(n)', 'val', ['range(n - 1)', 'range(n + 1)'], 'The head start must be exactly <b>n</b> cars.'],
    ['slow.next = slow.next.next', 'do', ['slow = slow.next.next', 'slow.next = fast'], 'To snip, Tortoise\'s car must hook onto the car <b>after</b> the next one: <code>slow.next = slow.next.next</code>.'],
    ['return dummy.next', 'do', ['return head', 'return slow'], 'If the first car was snipped, <code>head</code> is gone! The real front is <b>after the dummy</b>.'],
  ],
  tests: [[[1, 2, 3, 4, 5], 2], [[1], 1], [[1, 2], 1], [[1, 2], 2], [[1, 2, 3], 3]],
  boss: [[[10, 20, 30, 40], 1], [[7, 8, 9], 2], [[1, 2, 3, 4, 5, 6], 6], [[4, 5], 1], [[3, 6, 9, 12, 15], 3]],
  quiz: [
    ['Why does Hare get a head start of exactly n cars?', ['So the gap stays n and Tortoise stops n from the end', 'So Hare can rest', 'So the train gets shorter'], 'The gap never changes. When Hare is at the end, Tortoise is n cars behind it.'],
    ['What is the dummy car for?', ['Snipping the very first car without a special case', 'Making the train faster', 'Counting the cars'], 'With a pretend car in front, even the real first car has a car before it.'],
  ],
});

Levels.add('fast-slow/find-duplicate', {
  conv: '_',
  story: 'Every box has a number that says <b>which box to visit next</b>. 📦➡️📦 One number is a <b>copycat</b>: two boxes point to the same place, so following the arrows makes you go round and round in a <b>loop</b>! Tortoise and Hare find where the loop starts, and that is the copycat.',
  rules: [['➡️', 'A number = an arrow to the next box.'], ['🔁', 'The copycat creates a loop.'], ['🐢🐇', 'Phase 1: slow (1 hop) and fast (2 hops) run until they <b>meet</b>.'], ['🏁', 'Phase 2: put slow back at the start. Both hop 1 at a time.'], ['🎯', 'Where they meet again is the copycat!']],
  map: [['Arrow from a box', '<code>nums[i]</code> is the next index'], ['Phase 1 meet', '<code>slow, fast = nums[slow], nums[nums[fast]]</code>'], ['Back to start', '<code>slow = nums[0]</code>'], ['Meet again', '<code>while slow != fast</code>']],
  rule: {
    s: 'Numbers are arrows, and the copycat makes a [loop]. Fast and slow run until they [meet]. Then slow goes back to the [start] and both walk at the same speed to the copycat.',
    d: ['line', 'stop', 'end'],
    card: { emoji: '🔁', title: 'A copycat makes a loop', text: 'Treat each value as an arrow to the next index. The duplicate is where the loop begins: find a meeting point, then walk from the start and the meeting point at the same speed.' },
  },
  gaps: [
    ['nums[slow], nums[nums[fast]]', 'val', ['nums[slow], nums[fast]', 'nums[slow], nums[slow]'], 'Phase 1 needs two speeds: slow hops once (<code>nums[slow]</code>), fast hops twice (<code>nums[nums[fast]]</code>).'],
    ['slow = nums[0]', 'do', ['slow = fast', 'slow = nums[fast]'], 'Phase 2 sends <b>slow</b> back to the start, <code>nums[0]</code>.'],
    ['return slow', 'do', ['return nums[slow]', 'return slow + 1'], 'When they meet again, <b>where they stand</b> is the copycat.'],
  ],
  tests: [[[1, 3, 4, 2, 2]], [[3, 1, 3, 4, 2]], [[1, 1]], [[3, 4, 1, 4, 2]], [[2, 5, 9, 6, 9, 3, 8, 9, 7, 1]]],
  boss: [[[2, 2, 2, 2, 2]], [[1, 1, 2]], [[4, 3, 1, 4, 2]], [[1, 2, 3, 4, 5, 6, 7, 7]], [[1, 4, 4, 2, 4]]],
  quiz: [
    ['Why does a copycat number make a loop?', ['Two boxes point to the same box, so the arrows circle back', 'Copycats are always the biggest number', 'Because the list is sorted'], 'If two arrows land on one box, following arrows must eventually go round in a circle.'],
    ['After slow and fast first meet, what happens next?', ['Slow restarts at the beginning; both move 1 step until they meet', 'Fast goes twice as fast', 'We return the meeting spot'], 'The meeting spot is not the answer yet. Phase 2 finds the loop entrance.'],
  ],
});

Levels.add('fast-slow/longest-dup-substring', {
  conv: '_',
  story: 'You shout a word into a cave and listen for <b>echoes</b> 📣: pieces of the word that appear <b>twice</b>. What\'s the longest echo? Instead of trying every length, guess a length in the middle. Echo found? Try <b>longer</b>. No echo? Try <b>shorter</b>.',
  rules: [['📏', 'Guess a length.'], ['👂', 'Slide along the word and keep every piece in a set. Seen it already? Echo!'], ['⬆️', 'Echo found → try longer.'], ['⬇️', 'No echo → try shorter.'], ['🏆', 'Remember the best echo you found.']],
  map: [['Guess a length', '<code>mid = (lo + hi) // 2</code>'], ['Listen for echoes', '<code>check(mid)</code> with a set'], ['Echo → longer', '<code>lo = mid + 1</code>'], ['No echo → shorter', '<code>hi = mid - 1</code>']],
  rule: {
    s: 'Guess a [length]. If some piece of that length appears [twice], try [longer]. If not, try shorter.',
    d: ['once', 'color', 'faster'],
    card: { emoji: '📣', title: 'Binary search the answer', text: 'If an echo of length L exists, an echo of length L-1 exists too. That yes-then-no line lets you binary search the length, checking each guess with a set.' },
  },
  gaps: [
    ['sub in seen', 'cond', ['sub not in seen', 'sub == s'], 'An echo means we have <b>already seen</b> this piece: <code>sub in seen</code>.'],
    ['start, best_len, lo = idx, mid, mid + 1', 'do', ['start, best_len, hi = idx, mid, mid - 1', 'start, best_len, lo = idx, mid, mid'], 'Echo found → remember it and try <b>longer</b>: <code>lo = mid + 1</code>.'],
    ['hi = mid - 1', 'do', ['hi = mid', 'lo = mid - 1'], 'No echo → try <b>shorter</b>: <code>hi = mid - 1</code>.'],
  ],
  tests: [['banana'], ['abcd'], ['aa'], ['abcabc'], ['aabaab']],
  boss: [['mississippi'], ['abab'], ['zzzz'], ['abcbc'], ['xyzxyz']],
  quiz: [
    ['Why can we binary search on the echo length?', ['If a long echo exists, every shorter one does too', 'Because the word is sorted', 'Because echoes are always short'], 'Lengths go "yes, yes, yes, no, no": a perfect line to binary search.'],
    ['What does the set do while checking one length?', ['Remembers pieces already seen, so a repeat is spotted instantly', 'Sorts the pieces', 'Counts the vowels'], 'Checking "have I seen this?" in a set is instant.'],
  ],
});
