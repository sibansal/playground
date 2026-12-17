/* DSA Adventure — the 25 worlds and their levels.
   Level row: [slug, labIndex (into the lab's DATA), kid name, emoji, signature?]
   A signature level has a hand-built mini-game (js/games/<world>.js); the rest run on the shared engine. */
(function (global) {
  'use strict';
  const W = (slug, n, name, emo, pattern, blurb, levels) => ({ slug, n, name, emo, pattern, blurb, levels });
  const WORLDS = [
    W('two-pointers', 1, 'Two Pointers Island', '🐰🏝️🐻', 'Two Pointers',
      'Two friends start at the two ends and walk toward each other. A simple rule tells <b>one</b> of them to step each turn.', [
        ['valid-palindrome', 0, 'Mirror Words', '🪞', 1],
        ['3sum', 1, 'Zero Balloon Teams', '🎈', 1],
        ['container-with-most-water', 2, 'Biggest Pool', '🏊', 1],
        ['trapping-rain-water', 3, 'Puddle Catcher', '🌧️', 1]]),
    W('fast-slow', 2, 'Tortoise & Hare Track', '🐢🏁🐇', 'Fast & Slow Pointers',
      'A slow friend and a fast friend run the same track. Where they end up tells secrets: the middle, a loop, a gap.', [
        ['middle-node', 4, 'Middle Car', '🚂', 1],
        ['remove-nth', 5, 'Snip the Caboose', '✂️'],
        ['find-duplicate', 6, 'Copycat Number', '🔁'],
        ['longest-dup-substring', 7, 'Echo Hunter', '📣']]),
    W('sliding-window', 3, 'Window Glide', '🔍🪟✨', 'Sliding Window',
      'Look through a window that slides along a line. Add what comes in, drop what falls out. Never start over!', [
        ['max-average', 8, 'Candy Window', '🍬', 1],
        ['longest-substring', 9, 'No-Repeat Snake', '🐍'],
        ['permutation-in-string', 10, 'Scrambled Word Hunt', '🔤'],
        ['min-window', 11, 'Tiny Treasure Net', '🥅']]),
    W('prefix-sum', 4, 'Piggy Bank Bay', '🐷🪙📈', 'Prefix Sum',
      'Keep a running total. Then any "from here to there" sum is just one subtraction.', [
        ['running-sum', 12, 'Piggy Bank', '🐷', 1],
        ['subarray-sum-k', 13, 'Exact Change', '🪙'],
        ['product-except-self', 14, 'Everyone But Me', '✋'],
        ['three-subarrays', 15, 'Three Treasure Chests', '🧰']]),
    W('hashmap', 5, 'Notebook Nook', '📒🔎💡', 'HashMap',
      'Write things in a magic notebook so you can find them again instantly, without searching.', [
        ['two-sum', 16, 'Buddy Finder', '🤝', 1],
        ['group-anagrams', 17, 'Letter Twins', '🧩'],
        ['longest-consecutive', 18, 'Number Train', '🚃'],
        ['concat-words', 19, 'Word Chain Spy', '🕵️']]),
    W('stack', 6, 'Pancake Tower', '🥞🗼🍓', 'Stack',
      'Pile things up. The last thing you put on top is the first thing you take off.', [
        ['valid-parentheses', 20, 'Matching Lids', '🫙', 1],
        ['min-stack', 21, 'Smallest Pancake', '🥞'],
        ['daily-temperatures', 22, 'Warm Day Wait', '🌡️'],
        ['largest-rectangle', 23, 'Biggest Poster', '🖼️']]),
    W('queue', 7, 'Ride Line', '🎢🎟️🙋', 'Queue',
      'First come, first served. People join at the back and leave from the front.', [
        ['recent-counter', 24, 'Last 3 Seconds', '⏱️', 1],
        ['circular-queue', 25, 'Merry-Go-Round Line', '🎠'],
        ['rotting-oranges-q', 26, 'Orange Line-Up', '🍊'],
        ['sliding-window-max', 27, 'Tallest in View', '🦒']]),
    W('sorting', 8, 'Sorting Factory', '🏭🧦🃏', 'Sorting',
      'Put things in order first. Messy problems often become easy when everything is lined up.', [
        ['merge-sorted-array', 28, 'Two Card Piles', '🃏', 1],
        ['sort-colors', 29, 'Flag Colors', '🎨'],
        ['sort-array', 30, 'Split & Merge', '🪓'],
        ['reverse-pairs', 31, 'Giant Pairs', '🦕']]),
    W('binary-search', 9, 'Guess Library', '📚🔦🦉', 'Binary Search',
      'In a sorted line, peek in the middle and throw away the half that cannot hold the answer.', [
        ['binary-search', 32, 'Book Hunt', '📖', 1],
        ['rotated-search', 33, 'Spun Shelf', '🌀'],
        ['koko', 34, 'Banana Speed', '🍌'],
        ['median-two-arrays', 35, 'Middle of Two Lines', '⚖️']]),
    W('intervals', 10, 'Sleepover Schedules', '🛏️⏰🌙', 'Merge Intervals',
      'Line the time blocks up by start time. Overlapping blocks melt into one.', [
        ['summary-ranges', 36, 'Number Runs', '🏃'],
        ['merge-intervals', 37, 'Nap Merger', '😴', 1],
        ['insert-interval', 38, 'Squeeze In', '📅'],
        ['skyline', 39, 'City Skyline', '🏙️']]),
    W('bitwise', 11, 'Light Switch Lab', '💡🔀🧪', 'Bitwise Operations',
      'Numbers are rows of tiny light switches. Flip, mask and shift them for magic tricks.', [
        ['single-number', 40, 'Lonely Sock', '🧦', 1],
        ['counting-bits', 41, 'Count the Ones', '🔢'],
        ['max-xor', 42, 'Opposite Twins', '⚡'],
        ['and-triples', 43, 'Zero Trio', '🔺']]),
    W('heap', 12, 'Mount Heap', '⛰️🪨👑', 'Heap / Priority Queue',
      'A magic pile that always keeps the biggest (or smallest) thing right on top.', [
        ['last-stone', 44, 'Stone Smash', '🪨', 1],
        ['kth-largest-array', 45, 'Bronze Medal', '🥉'],
        ['top-k-frequent', 46, 'Most Popular', '🔥'],
        ['median-finder', 47, 'Live Middle', '📈']]),
    W('top-k', 13, 'Leaderboard League', '🏆📊🎮', 'Top K Elements',
      'Keep only the best K. A guard at the door kicks out the weakest when someone better arrives.', [
        ['kth-largest-stream', 48, 'Top 3 Podium', '🏆', 1],
        ['kth-largest-quick', 49, 'Quick Podium', '🥇'],
        ['top-k-counter', 50, 'Trending Now', '📊'],
        ['sliding-median', 51, 'Middle Window', '🪟']]),
    W('k-way-merge', 14, 'Merge Lanes', '🚦🍱🚗', 'K-Way Merge',
      'Many sorted lines become one: always take the smallest front from all the lines.', [
        ['merge-sorted-array-kw', 52, 'Pile Shuffle', '🗂️'],
        ['kth-smallest-matrix', 53, 'Sorted Grid Guess', '🔢'],
        ['k-pairs', 54, 'Cheapest Pairs', '💸'],
        ['merge-k-lists', 55, 'Lunch Line Merge', '🍱', 1]]),
    W('trees', 15, 'Treehouse Village', '🌳🏠🐿️', 'Trees & Traversals',
      'Every room has a left door and a right door. Visit all rooms in a fixed order.', [
        ['inorder', 56, 'Left, Me, Right', '🌳', 1],
        ['level-order', 57, 'Floor by Floor', '🏢'],
        ['right-side', 58, 'Side Peek', '👀'],
        ['codec', 59, 'Tree in a Bottle', '🍾']]),
    W('dfs', 16, 'Deep Cave', '🕳️🔦🦇', 'Depth First Search',
      'Go as deep as you can down one path. Hit a dead end? Back up and try the next path.', [
        ['max-depth', 60, 'How Tall?', '📏'],
        ['islands', 61, 'Island Counter', '🏝️', 1],
        ['clone-graph-dfs', 62, 'Copy Machine', '🖨️'],
        ['word-search-ii', 63, 'Word Hunt', '🔍']]),
    W('bfs', 17, 'Ripple Pond', '🌊🪨💧', 'Breadth First Search',
      'Spread out like ripples in a pond: everything 1 step away, then 2 steps, then 3.', [
        ['min-depth', 64, 'Nearest Exit', '🚪'],
        ['level-order-bfs', 65, 'Wave by Wave', '🌊'],
        ['rotting-oranges', 66, 'Zombie Oranges', '🍊', 1],
        ['word-ladder', 67, 'Word Ladder', '🪜']]),
    W('graphs', 18, 'Friend Web', '🕸️👫🧶', 'Graphs',
      'Dots and lines: who is friends with whom? Follow the lines to explore.', [
        ['star-center', 68, 'Popular Kid', '⭐', 1],
        ['clone-graph-bfs', 69, 'Copy Party', '👯'],
        ['provinces', 70, 'Friend Groups', '👥'],
        ['critical-connections', 71, 'Weak Bridges', '🌉']]),
    W('greedy', 19, 'Cookie Corner', '🍪🧒🏃', 'Greedy',
      'Make the best-looking choice right now, and it turns out to be the best choice overall.', [
        ['assign-cookies', 72, 'Cookie Matchmaker', '🍪', 1],
        ['jump-game', 73, 'Frog Jumps', '🐸'],
        ['gas-station', 74, 'Road Trip', '⛽'],
        ['candy', 75, 'Fair Candy', '🍭']]),
    W('trie', 20, 'Letter Forest', '🌲🔤🐦', 'Trie',
      'Words grow on a tree, letter by letter. Words that start the same share the same branch.', [
        ['lcp', 76, 'Same Start', '🔡'],
        ['trie', 77, 'Word Tree', '🌲', 1],
        ['word-dictionary', 78, 'Wildcard Words', '🃏'],
        ['word-search-trie', 79, 'Trie Word Hunt', '🔎']]),
    W('topo-sort', 21, 'Getting Dressed', '🧦👟🧥', 'Topological Sort',
      'Some things must happen before others: socks before shoes. Do whatever has nothing left to wait for.', [
        ['course-schedule', 80, 'Socks Before Shoes', '👟', 1],
        ['course-schedule-ii', 81, 'Dress-Up Order', '👕'],
        ['parallel-courses', 82, 'Team Cooking', '🧑‍🍳']]),
    W('dijkstra', 22, 'Shortcut City', '🗺️🍦🚚', "Dijkstra's Algorithm",
      'Always visit the closest place you have not finished yet. Distances only get locked in when they are the smallest.', [
        ['network-delay', 83, 'Ice-Cream Truck', '🍦', 1],
        ['min-effort', 84, 'Gentle Hike', '🥾'],
        ['cheapest-flights', 85, 'Few-Stop Flights', '✈️'],
        ['swim', 86, 'Rising Pool', '🏊']]),
    W('dp-1d', 23, 'Staircase Town', '🪜🏠📝', 'Dynamic Programming 1D',
      'Solve the small steps first and write down the answers. Big answers are built from small ones.', [
        ['climb-stairs', 87, 'Stair Hops', '🪜', 1],
        ['house-robber', 88, 'Candy Houses', '🏠'],
        ['lis', 89, 'Growing Tower', '📶'],
        ['stock-iv', 90, 'Lemonade Stand', '🍋']]),
    W('dp-2d', 24, 'Grid Garden', '🧱🌼🤖', 'Dynamic Programming 2D',
      'Fill a table one box at a time. Each box is built from its neighbors above and to the left.', [
        ['unique-paths', 91, 'Robot Paths', '🤖', 1],
        ['min-path-sum', 92, 'Cheapest Path', '🪙'],
        ['lcs', 93, 'Common Letters', '🔗'],
        ['edit-distance', 94, 'Word Fixer', '🛠️']]),
    W('backtracking', 25, 'Choice Maze', '🍕🌀🧭', 'Backtracking',
      'Try a choice, explore everything after it, then undo it and try the next choice.', [
        ['letter-case', 95, 'Big or Small', '🔠'],
        ['subsets', 96, 'Pizza Toppings', '🍕', 1],
        ['combination-sum', 97, 'Coin Combos', '💰'],
        ['n-queens', 98, 'Queen Party', '👑']]),
  ];

  WORLDS.forEach((w) => {
    w.levels = w.levels.map(([slug, lab, name, emo, sig], i) => ({
      id: `${w.slug}/${slug}`, slug, lab, name, emo, sig: !!sig, n: i + 1, world: w,
      href: `level.html?id=${w.slug}/${slug}`,
    }));
  });
  const ALL = WORLDS.flatMap((w) => w.levels);
  const find = (id) => ALL.find((l) => l.id === id);
  const after = (id) => { const i = ALL.findIndex((l) => l.id === id); return i >= 0 ? ALL[i + 1] : null; };

  global.Worlds = { list: WORLDS, all: ALL, find, after };
  /* content registries filled by js/levels/<world>.js and js/games/<world>.js */
  global.Levels = global.Levels || { data: {}, add(id, d) { this.data[id] = d; } };
  global.Games = global.Games || { data: {}, add(id, g) { this.data[id] = g; } };
  if (typeof module !== 'undefined') module.exports = global.Worlds;
})(typeof window !== 'undefined' ? window : globalThis);
