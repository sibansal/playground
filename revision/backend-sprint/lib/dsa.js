/* The 21 sprint patterns: a concept and one graded problem each. Tests are [expression, expected]. */
(function () {
  'use strict';
  const { K, M } = window.Lib;
  /* P(id = DSA Adventure world, icon, name, idea, walk, two extra questions, practise, [title, text, starter, solution, tests]) */
  function P(id, icon, name, idea, walk, q, practise, m) {
    K(id, 'dsa', icon, name, { body: idea, walk, q, practise, game: id, code: m[2].replace(/\n\}$/, '\n  console.log("try me");\n}') });
    M('dsa-' + id, { kind: 'js', topic: 'dsa', concept: id, title: m[0], text: m[1], starter: m[2], solution: m[3], tests: m[4] });
  }

  P('two-pointers', '🐰', 'Two Pointers', '<p>Start at both ends (or two positions) and move one pointer by a rule that safely discards options.</p><p><b>Use on</b> sorted arrays and palindromes. Time O(n), extra space O(1).</p>',
    [['Sorted [1,3,4,6,9], target 10', ['L=1, R=9, sum 10']], ['If the sum is too big', ['move R left']], ['If too small', ['move L right']]],
    [['Why does two-sum with two pointers need a sorted array?', 'So moving a pointer changes the sum predictably', 'Sorting saves memory', 'It does not', 'Order is what lets you discard candidates.', 1], ['Time after the array is sorted?', 'O(n)', 'O(n²)', 'O(log n)', 'Each pointer only moves inward.']],
    ['two-sum', 'valid-palindrome', '3sum'],
    ['Pair in a sorted array', 'Return the 0-based indexes of two different numbers that add to target, or null.', 'function pairSum(nums: number[], target: number) {\n\n}', 'function pairSum(n, t) { let l = 0, r = n.length - 1; while (l < r) { const s = n[l] + n[r]; if (s === t) return [l, r]; s < t ? l++ : r--; } return null; }', [['pairSum([1,3,4,6,9], 10)', [0, 4]], ['pairSum([2,5,7], 12)', [1, 2]], ['pairSum([2,5,7], 4)', null]]]);

  P('hashmap', '📒', 'HashMap', '<p>Trade memory for speed: remember what you have seen and look it up in O(1) on average.</p><p><b>Use for</b> counting, grouping and finding complements.</p>',
    [['nums = [2,7,11], target 9', ['seen = {}']], ['At 2, need 7', ['not seen; remember 2']], ['At 7, need 2', ['found: indexes 0 and 1']]],
    [['What do you usually give up for O(1) lookup?', 'Extra memory', 'Correctness', 'Sorted input', 'The map grows with the input.', 1], ['Worst case of a badly hashed map lookup?', 'O(n)', 'O(1) always', 'O(n²)', 'Collisions degrade it.', 1]],
    ['two-sum', 'group-anagrams', 'longest-consecutive-sequence'],
    ['First unique character', 'Return the index of the first character that appears exactly once, or -1.', 'function firstUnique(s: string) {\n\n}', 'function firstUnique(s) { const c = new Map(); for (const x of s) c.set(x, (c.get(x) || 0) + 1); return [...s].findIndex((x) => c.get(x) === 1); }', [['firstUnique("leetcode")', 0], ['firstUnique("aabbc")', 4], ['firstUnique("aabb")', -1]]]);

  P('fast-slow', '🐢', 'Fast & Slow Pointers', '<p>Move one pointer by 1 and another by 2. They reveal the middle, or meet if there is a cycle.</p><p>O(n) time, O(1) space.</p>',
    [['1 → 2 → 3 → 4 → back to 2', ['slow=1, fast=1']], ['Step', ['slow=2, fast=3']], ['Step', ['slow=3, fast=2']], ['Step', ['slow=4, fast=4: cycle']]],
    [['If there is no cycle, what happens?', 'The fast pointer reaches the end', 'They still meet', 'It loops forever', 'Check for null before stepping.'], ['Why prefer it over a visited set for cycle detection?', 'Constant extra memory', 'It is O(log n)', 'It finds all values', 'A set needs O(n) space.', 1]],
    ['middle-of-the-linked-list', 'linked-list-cycle', 'find-the-duplicate-number'],
    ['Cycle in a jump array', 'next[i] is the index after i, or -1 for the end. Return true if starting at 0 you loop forever. Use O(1) extra space.', 'function hasCycle(next: number[]) {\n\n}', 'function hasCycle(n) { let s = 0, f = 0; while (true) { if (f < 0 || n[f] < 0) return false; f = n[n[f]]; s = n[s]; if (f === undefined || f < 0) return false; if (s === f) return true; } }', [['hasCycle([1,2,3,1])', true], ['hasCycle([1,2,-1])', false], ['hasCycle([0])', true], ['hasCycle([-1])', false]]]);

  P('sliding-window', '🪟', 'Sliding Window', '<p>Keep a window over a contiguous range: add what enters, remove what leaves, never recompute from scratch.</p>',
    [['Max sum of 3 in [2,1,5,1,3,2]', ['window [2,1,5] = 8']], ['Slide', ['+1 −2 = 7']], ['Slide', ['+3 −1 = 9: best']]],
    [['What makes sliding window apply?', 'The answer is about a contiguous run', 'The array is sorted', 'Values are unique', 'Windows are contiguous.'], ['Why does a sum window with shrinking fail with negative numbers?', 'Growing no longer always increases the sum', 'Negatives cannot be added', 'It becomes O(n³)', 'The monotonic property is lost.', 1]],
    ['maximum-average-subarray-i', 'longest-substring-without-repeating-characters'],
    ['Longest run without repeats', 'Return the length of the longest substring with all different characters.', 'function longestUnique(s: string) {\n\n}', 'function longestUnique(s) { const last = new Map(); let start = 0, best = 0; for (let i = 0; i < s.length; i++) { if (last.has(s[i]) && last.get(s[i]) >= start) start = last.get(s[i]) + 1; last.set(s[i], i); best = Math.max(best, i - start + 1); } return best; }', [['longestUnique("abcabcbb")', 3], ['longestUnique("abba")', 2], ['longestUnique("")', 0]]]);

  P('prefix-sum', '🐷', 'Prefix Sum', '<p>Store running totals; any range sum is one subtraction. With a map of totals you can count subarrays with sum k.</p>',
    [['[3,1,4]', ['prefix = [0,3,4,8]']], ['Sum of indexes 1..2', ['8 − 3 = 5']]],
    [['Cost of a range sum after building the prefix array?', 'O(1)', 'O(n)', 'O(log n)', 'One subtraction.'], ['When is a plain prefix array a poor choice?', 'Values change often between queries', 'Values are negative', 'The array is large', 'Each update rewrites later totals.', 1]],
    ['running-sum-of-1d-array', 'subarray-sum-equals-k'],
    ['Count subarrays with sum k', 'Return how many contiguous subarrays add to k.', 'function countSum(nums: number[], k: number) {\n\n}', 'function countSum(n, k) { const seen = new Map([[0, 1]]); let t = 0, c = 0; for (const x of n) { t += x; c += seen.get(t - k) || 0; seen.set(t, (seen.get(t) || 0) + 1); } return c; }', [['countSum([1,1,1], 2)', 2], ['countSum([1,-1,0], 0)', 3], ['countSum([3], 4)', 0]]]);

  P('stack', '🥞', 'Stack', '<p>Last in, first out. Use it for matching pairs and for “next greater element” with a monotonic stack.</p>',
    [['"([)]"', ['push (', 'push [']], ['See )', ['top is [, not (: invalid']]],
    [['Which fits a stack?', 'Undo history', 'A print queue', 'Shortest path', 'The latest action is undone first.'], ['A monotonic stack is O(n) because?', 'Each item is pushed and popped at most once', 'It never pops', 'It sorts first', 'Total work is bounded.', 1]],
    ['valid-parentheses', 'daily-temperatures'],
    ['Days until warmer', 'For each day return how many days until a warmer one, or 0.', 'function warmer(t: number[]) {\n\n}', 'function warmer(t) { const out = t.map(() => 0), st = []; t.forEach((x, i) => { while (st.length && t[st[st.length - 1]] < x) { const j = st.pop(); out[j] = i - j; } st.push(i); }); return out; }', [['warmer([73,74,75,71,69,72,76,73])', [1, 1, 4, 2, 1, 1, 0, 0]], ['warmer([30,20])', [0, 0]]]]);

  P('queue', '🎢', 'Queue', '<p>First in, first out. It drives BFS, rate windows and task processing.</p><p><b>Trap:</b> <code>shift()</code> on a large array is slow; keep a head index.</p>',
    [['Requests at 1, 100, 3001, 3002', ['keep the last 3000 ms']], ['At 3001', ['1 leaves?  3001−1 = 3000: stays']], ['At 3002', ['1 leaves']]],
    [['Which order does a queue serve?', 'Oldest first', 'Newest first', 'Smallest first', 'FIFO.'], ['Why use a head index instead of shift() in a hot loop?', 'shift can move every remaining element', 'shift is not allowed', 'It saves typing', 'It keeps dequeue O(1).', 1]],
    ['number-of-recent-calls', 'design-circular-queue'],
    ['Recent calls', 'Given call times in order, return for each how many calls fell in the last 3000 ms (inclusive).', 'function recent(times: number[]) {\n\n}', 'function recent(t) { let h = 0; return t.map((x, i) => { while (t[h] < x - 3000) h++; return i - h + 1; }); }', [['recent([1,100,3001,3002])', [1, 2, 3, 3]], ['recent([])', []]]]);

  P('sorting', '🏭', 'Sorting', '<p>Sorting often turns a hard problem into a scan. Comparison sorts take O(n log n).</p><p><b>Trap:</b> JavaScript sorts as strings unless you pass a comparator.</p>',
    [['[10, 2, 1].sort()', ['[1, 10, 2]']], ['sort((a,b) => a-b)', ['[1, 2, 10]']]],
    [['What does [10,2,1].sort() return?', '[1, 10, 2]', '[1, 2, 10]', '[10, 2, 1]', 'The default compares strings.'], ['What does a stable sort guarantee?', 'Equal items keep their order', 'It never uses extra memory', 'It is O(n)', 'Useful for sorting by two keys.', 1]],
    ['sort-colors', 'sort-an-array'],
    ['Merge two sorted arrays', 'Return one sorted array in O(n + m), without calling sort.', 'function mergeSorted(a: number[], b: number[]) {\n\n}', 'function mergeSorted(a, b) { const o = []; let i = 0, j = 0; while (i < a.length || j < b.length) o.push(j >= b.length || (i < a.length && a[i] <= b[j]) ? a[i++] : b[j++]); return o; }', [['mergeSorted([1,4,9], [2,3,10])', [1, 2, 3, 4, 9, 10]], ['mergeSorted([], [1])', [1]]]]);

  P('binary-search', '🎯', 'Binary Search', '<p>Halve a sorted (or monotonic) search space each step: O(log n).</p><p>Decide what <code>lo</code> and <code>hi</code> mean and keep that true.</p>',
    [['Find 7 in [1,3,5,7,9]', ['mid=5, go right']], ['[7,9]', ['mid=7: found']]],
    [['Steps to search a million sorted items?', 'About 20', 'About 1000', 'A million', 'log₂(1,000,000) ≈ 20.'], ['Besides arrays, when does binary search apply?', 'A yes/no test flips once over a range', 'Data is random', 'Only for strings', 'Search on the answer.', 1]],
    ['binary-search', 'search-in-rotated-sorted-array'],
    ['First position not smaller', 'Return the first index where nums[i] >= target (nums.length if none), in O(log n).', 'function lowerBound(nums: number[], target: number) {\n\n}', 'function lowerBound(n, t) { let l = 0, r = n.length; while (l < r) { const m = (l + r) >> 1; n[m] < t ? (l = m + 1) : (r = m); } return l; }', [['lowerBound([1,3,3,7], 3)', 1], ['lowerBound([1,3], 9)', 2], ['lowerBound([], 1)', 0]]]);

  P('intervals', '📅', 'Merge Intervals', '<p>Sort by start, then extend the last interval while the next one overlaps it.</p>',
    [['[[1,3],[8,10],[2,6]]', ['sort: 1-3, 2-6, 8-10']], ['2 ≤ 3', ['merge: 1-6']], ['8 > 6', ['start a new one']]],
    [['First step of merging intervals?', 'Sort by start', 'Sort by length', 'Remove duplicates', 'Then one pass is enough.'], ['Total time, and why?', 'O(n log n), from sorting', 'O(n²), from comparing all pairs', 'O(n), no work needed', 'The merge pass is linear.', 1]],
    ['merge-intervals', 'insert-interval'],
    ['Merge overlapping intervals', 'Return merged intervals sorted by start. Touching intervals merge.', 'function merge(list: number[][]) {\n\n}', 'function merge(a) { const s = a.slice().sort((x, y) => x[0] - y[0]), o = []; for (const [x, y] of s) { const l = o[o.length - 1]; if (l && x <= l[1]) l[1] = Math.max(l[1], y); else o.push([x, y]); } return o; }', [['merge([[1,3],[8,10],[2,6]])', [[1, 6], [8, 10]]], ['merge([[1,4],[4,5]])', [[1, 5]]], ['merge([[1,9],[2,3]])', [[1, 9]]]]]);

  P('heap', '⛰️', 'Heap / Priority Queue', '<p>A heap returns the smallest (or largest) item fast: insert and remove O(log n), peek O(1).</p><p>JavaScript has no built-in heap.</p>',
    [['Keep the 3 largest of a stream', ['min-heap of size 3']], ['New 9 arrives', ['push, pop the smallest']]],
    [['Cost of removing the top of a heap?', 'O(log n)', 'O(1)', 'O(n)', 'The heap re-settles.'], ['For the k largest of n items, why a min-heap of size k?', 'The weakest of the best sits on top, ready to drop', 'It sorts everything', 'Max-heaps cannot do it', 'O(n log k) time, O(k) space.', 1]],
    ['kth-largest-element-in-a-stream', 'task-scheduler'],
    ['Smash stones', 'Repeatedly smash the two heaviest: the difference goes back (nothing if equal). Return the last weight or 0.', 'function lastStone(stones: number[]) {\n\n}', 'function lastStone(s) { const a = s.slice(); while (a.length > 1) { a.sort((x, y) => x - y); const x = a.pop(), y = a.pop(); if (x !== y) a.push(x - y); } return a[0] || 0; }', [['lastStone([2,7,4,1,8,1])', 1], ['lastStone([3,3])', 0], ['lastStone([5])', 5]]]);

  P('top-k', '🏅', 'Top K Elements', '<p>Count, then pick the k biggest with a size-k heap (O(n log k)) or buckets by frequency (O(n)).</p>',
    [['[1,1,1,2,2,3], k=2', ['counts 1:3 2:2 3:1']], ['Bucket by count', ['3:[1], 2:[2]']], ['Read from the top', ['[1,2]']]],
    [['What do you compute first for top-k frequent?', 'A frequency count', 'A sorted copy only', 'A prefix sum', 'Then rank the counts.'], ['When is a size-k heap better than sorting everything?', 'k is much smaller than n, or data streams in', 'k equals n', 'Never', 'It holds only k items.', 1]],
    ['top-k-frequent-elements', 'k-closest-points-to-origin'],
    ['Top k frequent', 'Return the k most frequent values, most frequent first. Counts are all different.', 'function topK(nums: number[], k: number) {\n\n}', 'function topK(n, k) { const c = new Map(); n.forEach((x) => c.set(x, (c.get(x) || 0) + 1)); return [...c].sort((a, b) => b[1] - a[1]).slice(0, k).map((e) => e[0]); }', [['topK([1,1,1,2,2,3], 2)', [1, 2]], ['topK([4,5,5], 1)', [5]]]]);

  P('trees', '🌳', 'Trees & Traversals', '<p>Recursion fits trees: solve the children, combine at the parent. Pre, in and post order say when you visit the node.</p><p>In a binary search tree, in-order gives sorted values.</p>',
    [['Tree 2(1,3)', ['pre: 2 1 3']], ['in', ['1 2 3']], ['post', ['1 3 2']]],
    [['Which traversal of a BST gives sorted order?', 'In-order', 'Pre-order', 'Level order', 'Left, node, right.'], ['When can recursion on a tree crash?', 'A very deep, skewed tree overflows the stack', 'A balanced tree', 'An empty tree', 'Use an explicit stack.', 1]],
    ['maximum-depth-of-binary-tree', 'binary-tree-level-order-traversal'],
    ['Maximum depth', 'A node is {left, right} (missing = null). Return the number of levels.', 'function depth(node: any): number {\n\n}', 'function depth(n) { return n ? 1 + Math.max(depth(n.left), depth(n.right)) : 0; }', [['depth(null)', 0], ['depth({})', 1], ['depth({left:{right:{}}, right:{}})', 3]]]);

  P('dfs', '🕳️', 'Depth First Search', '<p>Go as far as possible, then backtrack. Mark visited nodes so cycles do not loop.</p>',
    [['Grid with islands', ['find a 1']], ['Flood its neighbours', ['mark visited']], ['Next unvisited 1', ['a new island']]],
    [['What stops DFS looping on a graph with cycles?', 'A visited set', 'Sorting edges', 'A queue', 'Never revisit a node.'], ['DFS time on V nodes and E edges?', 'O(V + E)', 'O(V × E)', 'O(log V)', 'Each node and edge once.', 1]],
    ['number-of-islands', 'flood-fill'],
    ['Count islands', 'grid holds 0 and 1. Return the number of groups of 1s joined up, down, left or right.', 'function islands(grid: number[][]) {\n\n}', 'function islands(g) { const seen = new Set(); let c = 0; const go = (r, k) => { if (!g[r] || g[r][k] !== 1 || seen.has(r + "," + k)) return; seen.add(r + "," + k); go(r + 1, k); go(r - 1, k); go(r, k + 1); go(r, k - 1); }; g.forEach((row, r) => row.forEach((v, k) => { if (v === 1 && !seen.has(r + "," + k)) { c++; go(r, k); } })); return c; }', [['islands([[1,1,0],[0,1,0],[0,0,1]])', 2], ['islands([[0]])', 0], ['islands([[1,0,1]])', 2]]]);

  P('bfs', '🌊', 'Breadth First Search', '<p>Explore level by level with a queue. In an unweighted graph the first time you reach a node is by a shortest path.</p>',
    [['Start A', ['queue [A]']], ['Visit A', ['queue [B, C] distance 1']], ['Visit B, C', ['queue [D] distance 2']]],
    [['BFS finds shortest paths when?', 'All edges cost the same', 'Edges have any weights', 'The graph is a tree only', 'For weights use Dijkstra.', 1], ['Which structure drives BFS?', 'A queue', 'A stack', 'A heap', 'First found, first expanded.']],
    ['rotting-oranges', 'binary-tree-level-order-traversal'],
    ['Fewest hops', 'edges is a list of undirected pairs. Return the fewest edges from a to b, or -1.', 'function hops(edges: number[][], a: number, b: number) {\n\n}', 'function hops(e, a, b) { const g = {}; e.forEach(([x, y]) => { (g[x] = g[x] || []).push(y); (g[y] = g[y] || []).push(x); }); const q = [[a, 0]], seen = new Set([a]); for (let i = 0; i < q.length; i++) { const [n, d] = q[i]; if (n === b) return d; for (const m of g[n] || []) if (!seen.has(m)) { seen.add(m); q.push([m, d + 1]); } } return -1; }', [['hops([[1,2],[2,3],[1,4],[4,5],[5,3]], 1, 3)', 2], ['hops([[1,2]], 1, 1)', 0], ['hops([[1,2]], 1, 9)', -1]]]);

  P('graphs', '🕸️', 'Graphs', '<p>Model things and links as an adjacency list. Union-Find answers “are these connected?” as edges arrive.</p>',
    [['Edges 0-1, 2-3', ['two groups']], ['Add 1-2', ['one group']]],
    [['Adjacency list space?', 'O(V + E)', 'O(V²)', 'O(E²)', 'A matrix needs V².'], ['When is a matrix better than a list?', 'The graph is dense and edge checks must be O(1)', 'The graph is huge and sparse', 'Never', 'It trades memory for lookup speed.', 1]],
    ['find-if-path-exists-in-graph', 'clone-graph'],
    ['Count connected groups', 'Nodes are 0..n-1. Return the number of connected components.', 'function groups(n: number, edges: number[][]) {\n\n}', 'function groups(n, e) { const p = [...Array(n).keys()]; const f = (x) => (p[x] === x ? x : (p[x] = f(p[x]))); let c = n; for (const [a, b] of e) { const x = f(a), y = f(b); if (x !== y) { p[x] = y; c--; } } return c; }', [['groups(4, [[0,1],[2,3]])', 2], ['groups(4, [[0,1],[2,3],[1,2],[0,3]])', 1], ['groups(3, [])', 3]]]);

  P('topo-sort', '🧭', 'Topological Sort', '<p>Order tasks so every dependency comes first. Repeatedly take nodes with no remaining prerequisites; if some remain, there is a cycle.</p>',
    [['db → api → web', ['ready: db']], ['Take db', ['ready: api']], ['Take api', ['ready: web']]],
    [['A topological order exists when?', 'The directed graph has no cycle', 'The graph is connected', 'Always', 'A cycle has no first item.'], ['Real use of it?', 'Build and migration ordering', 'Shortest path', 'Caching', 'Anything with prerequisites.', 1]],
    ['course-schedule', 'course-schedule-ii'],
    ['Can all tasks finish?', 'Tasks 0..n-1; [a,b] means b must be done before a. Return true if all can be done.', 'function canFinish(n: number, pre: number[][]) {\n\n}', 'function canFinish(n, p) { const d = Array(n).fill(0), g = Array.from({ length: n }, () => []); p.forEach(([a, b]) => { g[b].push(a); d[a]++; }); const q = []; d.forEach((x, i) => x || q.push(i)); for (let i = 0; i < q.length; i++) for (const m of g[q[i]]) if (--d[m] === 0) q.push(m); return q.length === n; }', [['canFinish(2, [[1,0]])', true], ['canFinish(2, [[1,0],[0,1]])', false], ['canFinish(3, [])', true]]]);

  P('greedy', '🍪', 'Greedy', '<p>Take the best local choice, but only when you can argue it never blocks a better total.</p>',
    [['Meetings by end time', ['pick the earliest end']], ['It leaves the most room', ['repeat']]],
    [['What must you check before using greedy?', 'That a local choice is safe for the whole answer', 'That input is sorted already', 'That n is small', 'Otherwise use DP.', 1], ['Coins [1,3,4], amount 6: greedy takes 4+1+1. Best is?', '3+3', '4+1+1', '1×6', 'Greedy is not always optimal.', 1]],
    ['assign-cookies', 'jump-game'],
    ['Most non-overlapping meetings', 'Each meeting is [start, end]; one may start when another ends. Return the most you can attend.', 'function attend(m: number[][]) {\n\n}', 'function attend(m) { let end = -Infinity, c = 0; for (const [s, e] of m.slice().sort((a, b) => a[1] - b[1])) if (s >= end) { c++; end = e; } return c; }', [['attend([[1,10],[2,3],[3,4]])', 2], ['attend([[1,2],[2,3]])', 2], ['attend([])', 0]]]);

  P('dp-1d', '🪜', 'Dynamic Programming 1D', '<p>Define what <code>dp[i]</code> means, write it from earlier values, and set the base cases. Often two variables are enough.</p>',
    [['House robber [2,7,9]', ['best at 0: 2']], ['At 1', ['max(2, 7) = 7']], ['At 2', ['max(7, 2+9) = 11']]],
    [['When is DP the right tool?', 'Subproblems repeat and combine into the answer', 'Input is sorted', 'A greedy choice is proven', 'Store each subresult once.'], ['Memoisation versus tabulation?', 'Top-down with a cache versus bottom-up in a table', 'One is always faster', 'Only one is DP', 'Same work, different order.', 1]],
    ['climbing-stairs', 'house-robber'],
    ['House robber', 'Return the largest sum of values with no two adjacent.', 'function rob(a: number[]) {\n\n}', 'function rob(a) { let p = 0, q = 0; for (const x of a) [p, q] = [q, Math.max(q, p + x)]; return q; }', [['rob([2,7,9,3,1])', 12], ['rob([2,1,1,2])', 4], ['rob([])', 0]]]);

  P('backtracking', '🌀', 'Backtracking', '<p>Choose, explore, undo. Prune branches that cannot succeed.</p>',
    [['Subsets of [1,2]', ['[]']], ['Choose 1', ['[1]', '[1,2]']], ['Undo, choose 2', ['[2]']]],
    [['How many subsets do n items have?', '2ⁿ', 'n²', 'n!', 'Each item is in or out.'], ['What does pruning do?', 'Skips branches that cannot lead to an answer', 'Makes it polynomial always', 'Sorts results', 'Worst case can stay exponential.', 1]],
    ['subsets', 'combination-sum'],
    ['All subsets', 'Return every subset of nums (any order; keep element order inside a subset).', 'function subsets(nums: number[]) {\n\n}', 'function subsets(n) { let o = [[]]; for (const x of n) o = o.concat(o.map((s) => s.concat(x))); return o; }', [['subsets([1,2]).map(String).sort()', ['', '1', '1,2', '2']], ['subsets([]).length', 1], ['subsets([1,2,3,4]).length', 16]]]);

  P('dp-2d', '🧱', 'Dynamic Programming 2D', '<p>Two indexes, one table: each cell comes from neighbours above, left or diagonal. You can often keep only one row.</p>',
    [['Paths in a 2×3 grid', ['first row and column = 1']], ['Each cell', ['above + left']], ['Corner', ['3']]],
    [['Typical space saving in grid DP?', 'Keep only the previous row', 'Skip base cases', 'Use recursion', 'O(columns) space.', 1], ['Time for two strings of length n and m (LCS)?', 'O(n × m)', 'O(n + m)', 'O(2ⁿ)', 'One cell per pair.']],
    ['unique-paths', 'longest-common-subsequence'],
    ['Longest common subsequence', 'Return the length of the longest sequence of letters appearing in order in both strings.', 'function lcs(a: string, b: string) {\n\n}', 'function lcs(a, b) { const d = Array(b.length + 1).fill(0); for (const x of a) { let diag = 0; for (let j = 1; j <= b.length; j++) { const up = d[j]; d[j] = x === b[j - 1] ? diag + 1 : Math.max(d[j], d[j - 1]); diag = up; } } return d[b.length]; }', [['lcs("abcde", "ace")', 3], ['lcs("abc", "def")', 0], ['lcs("", "a")', 0]]]);
})();
