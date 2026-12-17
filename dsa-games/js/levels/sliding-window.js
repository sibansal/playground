/* World 3 · Sliding Window */
Levels.add('sliding-window/max-average', {
  conv: '_',
  story: 'A row of candy jars 🍬 and a magic <b>window</b> that shows exactly <b>k</b> jars at a time. Slide it along to find the spot with the most candy. Don\'t recount everything! When the window slides, one jar comes <b>in</b> and one jar falls <b>out</b>.',
  rules: [['🪟', 'The window always holds <b>k</b> jars.'], ['➕', 'A jar slides in: add its candy.'], ['➖', 'A jar slides out: take its candy away.'], ['🏆', 'Remember the best total you ever saw.']],
  map: [['First window', '<code>sum(nums[:k])</code>'], ['Slide', '<code>cur += nums[i] - nums[i - k]</code>'], ['Best so far', '<code>max_s = max(max_s, cur)</code>'], ['Average', '<code>max_s / k</code>']],
  rule: {
    s: 'When the window slides, [add] the jar coming in and [subtract] the jar going out. Keep the [best] total.',
    d: ['recount', 'double', 'first'],
    card: { emoji: '🪟', title: 'Slide, don\'t recount', text: 'A fixed window moves one step: new total = old total + new item − old item. One pass, O(N).' },
  },
  gaps: [
    ['sum(nums[:k])', 'val', ['sum(nums)', 'nums[0]'], 'The first window is the first <b>k</b> jars.'],
    ['nums[i] - nums[i - k]', 'val', ['nums[i]', 'nums[i] - nums[i - 1]'], 'Add the jar coming <b>in</b> and remove the jar falling <b>out</b>, k steps behind.'],
    ['max(max_s, cur)', 'val', ['max(cur, 0)', 'cur'], 'Keep the <b>best</b> total seen so far.'],
  ],
  tests: [[[1, 12, -5, -6, 50, 3], 4], [[5], 1], [[-1, -2, -3], 2], [[4, 0, 4, 0, 4], 2], [[0, 4, 0, 3, 2], 1]],
  boss: [[[3, 3, 4, 5, 1, 1], 2], [[7, 1, 1, 1, 7], 3], [[-5, -1, -4], 1], [[2, 8, 1, 9, 3], 2]],
  quiz: [
    ['The window slides one step. How do you get the new total?', ['Old total + new jar − old jar', 'Add up all k jars again', 'Double the old total'], 'Only two jars changed, so only two numbers need to change.'],
    ['Why not just add up every window from scratch?', ['It repeats work: O(N·k) instead of O(N)', 'It gives the wrong answer', 'It uses less memory'], 'Recounting re-adds the same jars again and again.'],
  ],
});

Levels.add('sliding-window/longest-substring', {
  conv: '_',
  story: 'A snake 🐍 eats letters one by one, but it gets a tummy ache if it has the <b>same letter twice</b>. When a repeat comes in, the snake drops letters from its tail until the old copy is gone. How long can the snake get?',
  rules: [['👅', 'The head eats the next letter.'], ['📒', 'A notebook remembers where each letter was last seen.'], ['✂️', 'Repeat inside the snake? Cut the tail to just after the old copy.'], ['📏', 'Measure the snake every time: right − left + 1.']],
  map: [['Head', '<code>r</code>'], ['Tail', '<code>l</code>'], ['Notebook', '<code>seen[c] = r</code>'], ['Cut the tail', '<code>l = seen[c] + 1</code>']],
  rule: {
    s: 'Grow the window on the [right]. If a letter repeats [inside] the window, move the left edge just [after] the old copy.',
    d: ['before', 'outside', 'middle'],
    card: { emoji: '🐍', title: 'Grow right, shrink left', text: 'Expand with the right pointer; when the window breaks the rule (a repeat), jump the left pointer past the problem. Track the best length.' },
  },
  gaps: [
    ['c in seen and seen[c] >= l', 'cond', ['c in seen', 'seen[c] >= l'], 'Only a repeat <b>inside</b> the window matters: the old copy must be at or after <code>l</code>.'],
    ['l = seen[c] + 1', 'do', ['l = seen[c]', 'l += 1'], 'Jump the tail to just <b>after</b> the old copy.'],
    ['r - l + 1', 'val', ['r - l', 'r + 1'], 'Snake length = head − tail + 1.'],
  ],
  tests: [['abcabcbb'], ['bbbbb'], ['pwwkew'], ['abba'], ['dvdf'], ['tmmzuxt']],
  boss: [['aab'], ['abcdeafg'], ['xyzzyx'], ['ckilbkd'], ['']],
  quiz: [
    ['A repeat letter comes in. What happens to the left edge?', ['It jumps to just after the old copy', 'It goes back to 0', 'It stays where it is'], 'Everything up to the old copy has to leave the window.'],
    ['Why check <code>seen[c] >= l</code>?', ['The old copy might already be outside the window', 'To make the code shorter', 'Letters must be in order'], 'A copy that already fell off the tail is not a problem anymore.'],
  ],
});

Levels.add('sliding-window/permutation-in-string', {
  conv: '_',
  story: 'A word got scrambled 🔤! Is some mix of its letters hiding inside a longer sentence? Slide a window exactly as long as the word and compare <b>letter counts</b>. Same counts = same letters, just shuffled!',
  rules: [['📏', 'Window size = length of the small word.'], ['🧮', 'Count the letters in the word and in the window.'], ['➡️', 'Slide: +1 for the letter coming in, −1 for the letter going out.'], ['🎯', 'Counts match? Found it!']],
  map: [['Word\'s counts', '<code>c1 = Counter(s1)</code>'], ['Window\'s counts', '<code>c2</code>'], ['Letter in', '<code>c2[s2[i]] += 1</code>'], ['Letter out', '<code>c2[s2[i - n1]] -= 1</code>']],
  rule: {
    s: 'Keep a window as long as the [word]. Slide it: [add] the new letter, [remove] the old one. Equal [counts] means a match.',
    d: ['sentence', 'sort', 'colors'],
    card: { emoji: '🔤', title: 'Same counts = same letters', text: 'Anagram checks don\'t need sorting: compare letter counts. Slide a fixed window and update counts in O(1) per step.' },
  },
  gaps: [
    ['Counter(s2[:n1])', 'val', ['Counter(s2)', 'Counter(s1)'], 'The first window is the first <b>len(s1)</b> letters of s2.'],
    ['c2[s2[i]] += 1', 'do', ['c2[s2[i]] -= 1', 'c2[s2[i - n1]] += 1'], 'The new letter coming <b>in</b> on the right gets +1.'],
    ['c2[s2[i - n1]] -= 1', 'do', ['c2[s2[i - 1]] -= 1', 'c2[s2[i]] -= 1'], 'The letter falling <b>out</b> on the left (n1 steps back) gets −1.'],
  ],
  tests: [['ab', 'eidbaooo'], ['ab', 'eidboaoo'], ['adc', 'dcda'], ['abc', 'ccccbbbbaaaa'], ['a', 'b'], ['hello', 'ooolleoooleh']],
  boss: [['ab', 'ba'], ['xyz', 'zyxw'], ['abc', 'aabbcc'], ['ky', 'ainwkckifykxlribaypk'], ['abcd', 'abc']],
  quiz: [
    ['How do you know two words use the same letters?', ['Their letter counts are equal', 'They start with the same letter', 'They are the same length'], 'Counts capture letters regardless of order.'],
    ['How big is the window?', ['Exactly the length of the small word', 'It grows forever', 'Half the sentence'], 'A shuffled copy must be exactly as long as the word.'],
  ],
});

Levels.add('sliding-window/min-window', {
  conv: '_',
  story: 'Catch every treasure 💎 on your list with the <b>tiniest net</b> 🥅 possible! Stretch the net to the right until it holds everything you need. Then squeeze it from the left as much as you can. Remember the smallest net, then keep going.',
  rules: [['📋', 'A list says how many of each letter you need.'], ['➡️', 'Stretch right until nothing is missing.'], ['⬅️', 'Squeeze left while extra letters can go.'], ['🏆', 'Remember the smallest net that still catches everything.']],
  map: [['Shopping list', '<code>need = Counter(t)</code>'], ['Still missing', '<code>missing</code>'], ['Extra letters', '<code>need[s[l]] < 0</code>'], ['Smallest so far', '<code>start, end</code>']],
  rule: {
    s: 'Stretch the [right] edge until nothing is [missing]. Then shrink from the [left] while the window still has everything.',
    d: ['middle', 'sorted', 'top'],
    card: { emoji: '🥅', title: 'Stretch, then squeeze', text: 'Variable window: expand until valid, contract while still valid, record the best. Each pointer only moves forward: O(N).' },
  },
  gaps: [
    ['need[c] > 0', 'cond', ['need[c] >= 0', 'need[c] < 0'], 'A letter only counts as "found" if we still <b>needed</b> it.'],
    ['need[s[l]] < 0', 'cond', ['need[s[l]] > 0', 'need[s[l]] <= 0'], 'Squeeze while the left letter is <b>extra</b> (count below 0).'],
    ['r - l < end - start', 'cond', ['r - l > end - start', 'r - l <= end - start'], 'Only replace the answer when the new net is <b>strictly smaller</b>.'],
  ],
  tests: [['ADOBECODEBANC', 'ABC'], ['a', 'a'], ['a', 'aa'], ['baab', 'ab'], ['aaflslflsldkalskaaa', 'aaa'], ['bba', 'ab']],
  boss: [['cabwefgewcwaefgcf', 'cae'], ['xyyzyzyx', 'xyz'], ['ab', 'b'], ['abc', 'cba']],
  quiz: [
    ['When do you squeeze the left side of the net?', ['When the net already holds everything you need', 'At every single step', 'Only at the very end'], 'Squeezing only makes sense once the window is valid.'],
    ['Why is this O(N) even with a loop inside a loop?', ['Each edge only ever moves forward', 'Because the list is sorted', 'Because t is short'], 'Left and right each walk the string once.'],
  ],
});
