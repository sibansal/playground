/* Social · Leaderboard — sorted sets in memory, durable score log behind them. */
Lab.registerCase({
  id: 'leaderboard',
  world: 'social',
  title: 'Leaderboard',
  icon: '🏆',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A mobile game with a live global leaderboard: players’ scores change constantly, and everyone wants the <b>top 10</b> and <b>their own rank</b> among 50M players, right now.',
    functional: ['Update a player’s score', 'Show the top 10', 'Show my rank'],
    nonFunctional: ['p99 ≤ 50ms', 'Errors ≤ 0.1%', 'Scores survive a restart', 'Survive the final-minute rush'],
    numbers: [['Traffic', '40,000 req/s'], ['Score updates', '40%'], ['Players ranked', '50M'], ['SQL rank query', 'ORDER BY over 50M rows']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Memory for 50M (player id, score) entries at ~100 bytes each, in GB?',
      unit: 'GB', min: 0.1, max: 1000, log: true, answer: 5, tol: 0.3,
      work: '50M × 100 B = <b>5 GB</b>. Fits in memory on one node; replicate it for safety.',
    },
    {
      type: 'choice',
      q: 'In a sorted set (skip list), what does “what is my rank?” cost?',
      options: [
        { t: 'O(log n): about 26 steps for 50M players', ok: true, why: 'log₂(50M) ≈ 26. The SQL alternative counts rows above you: O(n).' },
        { t: 'O(n): it must count everyone above you', why: 'That is the SQL COUNT(*) WHERE score > mine approach.' },
      ],
    },
  ],

  api: [
    {
      type: 'multi',
      q: 'Which sorted-set operations do you need?',
      options: [
        { t: '<code>ZINCRBY board delta player</code> (update score)', ok: true },
        { t: '<code>ZREVRANGE board 0 9</code> (top 10)', ok: true },
        { t: '<code>ZREVRANK board player</code> (my rank)', ok: true },
        { t: '<code>SELECT * FROM scores</code>', why: 'Loads all 50M rows.' },
      ],
    },
    {
      type: 'choice',
      q: 'The sorted set lives in memory. How do scores survive a crash?',
      options: [
        { t: 'Also log score events to a durable store (via a queue, in batches); rebuild the set from it if needed', ok: true, why: 'Memory is the fast index; the durable log is the source of truth.' },
        { t: 'They don’t need to', why: 'Players notice when their score resets.' },
      ],
    },
    {
      type: 'choice',
      q: 'Everyone reads the same top 10 thousands of times a second. Cheapest fix?',
      options: [
        { t: 'Cache the top 10 for a second or two', ok: true, why: 'One computation serves thousands of reads; a 1–2s delay is invisible.' },
        { t: 'Add more sorted-set nodes', why: 'Works, but a tiny cache is far cheaper for an identical answer.' },
      ],
    },
  ],

  design: {
    intro: 'Handle <b>16,000 score updates/s</b> and <b>24,000 rank reads/s</b> with p99 ≤ 50ms. Scores must survive a restart.',
    palette: ['lb', 'app', 'zset', 'cache', 'sql', 'kv', 'queue', 'worker'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 240, label: 'Players', locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 14 } },
        { id: 'db', type: 'sql', x: 980, y: 240, cfg: { replicas: 2, shards: 1 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
    },
    scenario: { rps: 40000, read: 0.6, ticks: 60, readStore: ['zset'], jobs: 0.1, capScale: { app: 4, sql: 0.1, lb: 2, worker: 2 } },
    slo: { p99: 50, err: 0.001, availability: 0.999 },
    rules: ['durableWrites'],
    budget: 3200,
    hints: [
      'Rank queries in SQL do not scale. Add a <b>Sorted-set store</b>: App → Sorted set.',
      'Put a <b>Cache</b> in front for the top 10 (App → Cache → Sorted set).',
      'Memory is not durable: log scores through a Queue → Workers → Key-value store (batched, 1 job per 10 updates).',
    ],
  },

  chaos: {
    intro: 'Final minutes of the season at <b>15s</b>: <b>2.5×</b> traffic for 20s. At <b>40s</b> a sorted-set node dies.',
    events: [
      { at: 15, kind: 'spike', x: 2.5, dur: 20, ramp: 4, label: 'Final-minute rush: 2.5× traffic' },
      { at: 40, kind: 'kill', target: 'zset', count: 1, label: 'Sorted-set node crashed' },
    ],
    slo: { p99: 100, err: 0.005, availability: 0.999 },
    rules: ['durableWrites', 'noSPOF'],
    hints: [
      'Everything in front grows 2.5×: a third load balancer and app autoscale.',
      'Three sorted-set nodes keep copies, so one can die.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Players' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 3 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 14, auto: true } },
      { id: 'top', type: 'cache', x: 760, y: 100, cfg: { n: 2, size: 'S' } },
      { id: 'board', type: 'zset', x: 1000, y: 200, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 760, y: 380, cfg: { n: 2 } },
      { id: 'persist', type: 'worker', x: 1000, y: 400, cfg: { n: 6, auto: true } },
      { id: 'log', type: 'kv', x: 1230, y: 400, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'top'], ['top', 'board'], ['app', 'board'], ['app', 'q'], ['q', 'persist'], ['persist', 'log']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Players' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 14, auto: true } },
      { id: 'board', type: 'zset', x: 760, y: 240, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'board']],
  },

  debrief: {
    summary: 'Keep the live ranking in an in-memory sorted set (O(log n) updates and rank lookups), cache the top N for a second or two, and treat memory as an index: log every score change durably (batched through a queue) so you can rebuild.',
    tradeoffs: [
      { title: 'Sorted set vs SQL', a: 'Sorted set: O(log n) rank, all in memory.', b: 'SQL: durable and flexible, but rank = counting rows above you.' },
      { title: 'One global set vs sharded', a: 'One set: exact ranks; limited by one node’s throughput (replicas for reads).', b: 'Sharded by score range or player: scales writes, rank needs merging/approximation.' },
      { title: 'Exact vs approximate rank', a: 'Exact for the top 1,000 (people care).', b: 'Percentile buckets for everyone else (“top 12%”): cheap and good enough.' },
      { title: 'Durability', a: 'Write-behind via a queue: fast, can lose the last few seconds in a disaster.', b: 'Synchronous DB write per update: safe, slow.' },
    ],
    interview: [
      'Clarify: global vs per-region/friends boards, exact vs approximate, time windows (daily/weekly).',
      'Sorted set ops: ZINCRBY, ZREVRANGE, ZREVRANK; memory estimate.',
      'Cache the top N; replicate the set; write-behind to a durable log.',
      'Hot key: the single board. Replicas for reads; shard or approximate if writes outgrow a node.',
      'Resets per season: new key per period.',
    ],
  },

  card: {
    id: 'leaderboard',
    front: 'Live leaderboard design?',
    back: 'In-memory sorted set: ZINCRBY to update, ZREVRANGE for top N, ZREVRANK for my rank, all O(log n). Cache the top N for 1–2s. Memory is an index: log score changes durably via a queue and rebuild from it. Approximate ranks for the long tail.',
  },
});
