/* World 6 · Stack */
Levels.add('stack/valid-parentheses', {
  conv: '_',
  story: 'Jars 🫙 need lids! Opening brackets <b>( [ {</b> are jars you stack up. Closing brackets <b>) ] }</b> are lids, and a lid must fit the jar on <b>top</b> of the stack. Wrong lid, or no jar to close? Broken! At the end, no jar may be left open.',
  rules: [['🫙', 'Opening bracket: put a jar on the stack.'], ['🔝', 'Closing bracket: it must match the jar on <b>top</b>.'], ['💥', 'Wrong lid or empty stack? Not valid.'], ['✅', 'At the end the stack must be empty.']],
  map: [['Jar stack', '<code>stack</code>'], ['Lid → jar', '<code>mp = {")": "(", ...}</code>'], ['Check the top', '<code>stack.pop() != mp[c]</code>'], ['All closed', '<code>return not stack</code>']],
  rule: {
    s: 'Open brackets go on the [stack]. A closing bracket must match the [top]. At the end the stack must be [empty].',
    d: ['bottom', 'full', 'queue'],
    card: { emoji: '🫙', title: 'Last opened, first closed', text: 'Brackets nest, so the most recent open bracket must close first: exactly what a stack (LIFO) gives you. O(N).' },
  },
  gaps: [
    ['c in mp', 'cond', ['c not in mp', 'c in mp.values()'], 'Closing brackets are the <b>keys</b> of the map: <code>c in mp</code>.'],
    ['not stack or stack.pop() != mp[c]', 'cond', ['stack.pop() != mp[c]', 'not stack or stack.pop() == mp[c]'], 'Fail if the stack is <b>empty</b> or the top jar doesn\'t match the lid.'],
    ['return not stack', 'do', ['return True', 'return stack'], 'Every jar must be closed: the stack must be <b>empty</b> at the end.'],
  ],
  tests: [['()'], ['()[]{}'], ['(]'], ['([)]'], ['{[]}'], ['(('], [')']],
  boss: [['[({})]'], ['({)}'], [']'], ['{}[]()('], ['(([]){})']],
  quiz: [
    ['You see <code>( [</code> and then <code>)</code>. Valid so far?', ['No: the top jar is [ but the lid is )', 'Yes: there is a ( somewhere', 'Yes: lids can go anywhere'], 'The lid must fit the jar on top.'],
    ['Why is a stack the right tool?', ['The last opened bracket must be the first closed', 'It sorts the brackets', 'It counts letters'], 'Nesting = last in, first out.'],
  ],
});

Levels.add('stack/min-stack', {
  conv: 'ops', fname: 'MinStack',
  story: 'A pancake tower 🥞 that can always tell you its <b>smallest</b> pancake instantly. Secret: a second tower where every floor remembers "the smallest pancake from here down". Push and pop both towers together!',
  rules: [['🥞', 'Main tower: the real pancakes.'], ['📝', 'Helper tower: smallest-so-far at every floor.'], ['⬆️', 'Push: add the pancake, and add min(new, helper top).'], ['⬇️', 'Pop: remove from <b>both</b> towers.']],
  map: [['Main tower', '<code>self.stack</code>'], ['Helper tower', '<code>self.min_stack</code>'], ['Smallest now', '<code>self.min_stack[-1]</code>']],
  rule: {
    s: 'Keep a [helper] stack. Each floor stores the [smallest] value so far. Pop [both] stacks together.',
    d: ['biggest', 'queue', 'one'],
    card: { emoji: '🥞', title: 'Remember the min per floor', text: 'Store the running minimum alongside each element. Every operation, including getMin, is O(1).' },
  },
  gaps: [
    ['min(val, self.min_stack[-1] if self.min_stack else val)', 'val', ['max(val, self.min_stack[-1] if self.min_stack else val)', 'val'], 'Each floor remembers the smallest pancake <b>so far</b>: the smaller of the new one and the floor below.'],
    ['self.stack.pop(); self.min_stack.pop()', 'do', ['self.stack.pop()', 'self.min_stack.pop()'], 'Both towers must lose their top floor <b>together</b>.'],
    ['return self.min_stack[-1]', 'do', ['return self.min_stack[0]', 'return self.stack[-1]'], 'The <b>top</b> of the helper tower is the smallest right now.'],
  ],
  tests: [
    [['MinStack', 'push', 'push', 'push', 'getMin', 'pop', 'top', 'getMin'], [[], [-2], [0], [-3], [], [], [], []]],
    [['MinStack', 'push', 'push', 'getMin', 'pop', 'getMin'], [[], [5], [3], [], [], []]],
    [['MinStack', 'push', 'push', 'push', 'top', 'getMin'], [[], [1], [1], [2], [], []]],
    [['MinStack', 'push', 'getMin', 'top'], [[], [7], [], []]],
  ],
  boss: [
    [['MinStack', 'push', 'push', 'getMin', 'pop', 'getMin'], [[], [4], [9], [], [], []]],
    [['MinStack', 'push', 'push', 'push', 'pop', 'getMin'], [[], [3], [1], [2], [], []]],
    [['MinStack', 'push', 'push', 'pop', 'top'], [[], [6], [8], [], []]],
  ],
  quiz: [
    ['After push 5, push 2, push 7, pop: what is getMin()?', ['2', '5', '7'], 'The tower is [5, 2] and the helper says 2.'],
    ['Why store a minimum for every floor, not just one number?', ['When the smallest pops off, you still know the next smallest', 'It uses less memory', 'To sort the stack'], 'One number would be wrong after popping the min.'],
  ],
});

Levels.add('stack/daily-temperatures', {
  conv: '_',
  story: 'Each day 🌡️ asks: "How many days until it\'s <b>warmer</b> than me?" Days that are still waiting stand in a pile. When a warmer day arrives, it answers everyone on top of the pile who is cooler, then joins the pile itself.',
  rules: [['📚', 'Waiting days stand in a stack (store their day number).'], ['🔥', 'A warmer day answers every cooler day on top.'], ['🧮', 'Answer = today − that day.'], ['⬆️', 'Then today joins the stack to wait.']],
  map: [['Waiting days', '<code>stack</code> of indexes'], ['Warmer arrives', '<code>temperatures[stack[-1]] < t</code>'], ['Days waited', '<code>i - prev</code>']],
  rule: {
    s: 'Waiting days stand in a [stack]. A [warmer] day pops and answers them with today [minus] their day.',
    d: ['colder', 'queue', 'plus'],
    card: { emoji: '🌡️', title: 'Monotonic stack', text: 'Keep a stack of indexes whose answer is unknown, in decreasing temperature. Each index is pushed and popped once: O(N).' },
  },
  gaps: [
    ['temperatures[stack[-1]] < t', 'cond', ['temperatures[stack[-1]] <= t', 'temperatures[stack[-1]] > t'], 'A day is answered only by a <b>strictly warmer</b> day.'],
    ['i - prev', 'val', ['i', 't - temperatures[prev]'], 'The answer is how many <b>days</b> you waited: today − that day.'],
    ['stack.append(i)', 'do', ['stack.append(t)', 'stack.pop()'], 'Every day waits on the stack. Store its <b>index</b>, not its temperature.'],
  ],
  tests: [[[73, 74, 75, 71, 69, 72, 76, 73]], [[30, 40, 50, 60]], [[30, 60, 90]], [[50, 50, 60]], [[90, 80, 70]]],
  boss: [[[60, 50, 55, 70]], [[40, 40, 40]], [[71, 73, 72, 75]], [[35, 31, 33, 36, 34]]],
  quiz: [
    ['Why store day numbers (indexes) in the stack instead of temperatures?', ['We need the day to count how long it waited', 'Temperatures are too big', 'Indexes sort faster'], 'With the index you can read its temperature too.'],
    ['Why is this O(N) even with a while loop inside?', ['Each day is pushed once and popped at most once', 'The while loop never runs', 'Because temperatures are small'], 'Total pops can\'t exceed total pushes.'],
  ],
});

Levels.add('stack/largest-rectangle', {
  conv: '_',
  story: 'Bars of different heights 📊 stand side by side. What\'s the biggest poster 🖼️ you can glue across them? Keep a stack of bars that are getting taller. When a <b>shorter</b> bar shows up, the taller bars on the stack can\'t stretch any further right: measure their posters now!',
  rules: [['📈', 'The stack holds bars of rising height.'], ['📉', 'A shorter bar pops the taller ones.'], ['📐', 'A popped bar\'s poster spans from after the new top to before the shorter bar.'], ['0️⃣', 'A height-0 bar at the end forces every bar to be measured.']],
  map: [['Rising bars', '<code>stack</code> of indexes'], ['Poster height', '<code>heights[stack.pop()]</code>'], ['Poster width', '<code>i - stack[-1] - 1</code>'], ['Sentinel', '<code>heights.append(0)</code>']],
  rule: {
    s: 'Keep bars in a [rising] stack. A [shorter] bar pops taller ones and measures each poster: height times [width].',
    d: ['falling', 'taller', 'depth'],
    card: { emoji: '🖼️', title: 'Pop when it gets shorter', text: 'A bar\'s best rectangle ends where a shorter bar appears. A monotonic stack finds both boundaries in one O(N) pass.' },
  },
  gaps: [
    ['i - stack[-1] - 1', 'val', ['i - stack[-1]', 'i - 1'], 'The poster runs from just after the new top to just before bar <b>i</b>.'],
    ['heights.append(0)', 'do', ['heights.sort()', 'heights.reverse()'], 'Add a zero-height bar at the end so every bar left on the stack gets measured.'],
    ['max(ans, height * width)', 'val', ['max(ans, height + width)', 'height * width'], 'Area = height × width, and keep the <b>biggest</b>.'],
  ],
  tests: [[[2, 1, 5, 6, 2, 3]], [[2, 4]], [[1, 1]], [[6, 2, 5, 4, 5, 1, 6]], [[3]]],
  boss: [[[2, 2, 2]], [[1, 3, 2]], [[4, 2, 0, 3, 2, 5]], [[5, 4, 1, 2]]],
  quiz: [
    ['When is a bar\'s poster finally measured?', ['When a shorter bar arrives on its right', 'As soon as it is pushed', 'Only at the very start'], 'A shorter bar is where its poster has to stop.'],
    ['Why add a 0-height bar at the end?', ['It pops and measures every bar still waiting', 'It makes the answer bigger', 'It sorts the bars'], 'Nothing is shorter than 0.'],
  ],
});
