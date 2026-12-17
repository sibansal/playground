/* Foundations · Sharding — split the data so writes scale; watch for hot shards. */
Lab.registerCase({
  id: 'sharding',
  world: 'foundations',
  title: 'Sharding',
  icon: '🧩',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'An order-tracking service for online shops writes as much as it reads: <b>1,500 writes/s</b> and 1,500 reads/s. A single database primary tops out around 800 writes/s.',
    functional: ['Record order events (50% writes)', 'Show an order’s history (50% reads)'],
    nonFunctional: ['p99 latency ≤ 150ms', 'Errors ≤ 0.1%', 'Survive one big shop’s flash sale'],
    numbers: [['Writes', '1,500/s'], ['One primary', '~800 writes/s'], ['Shard key', 'shop id + order id']],
  },

  predict: [
    {
      type: 'choice',
      q: 'Writes are at 1,500/s and one primary does ~800/s. You add 3 read replicas. What happens?',
      options: [
        { t: 'Writes fit now: 4 copies × 800', why: 'Replicas replay every write; they do not share it. Still one primary.' },
        { t: 'Nothing for writes: the primary is still overloaded', ok: true, why: 'Only splitting the data (sharding) gives each write its own primary.' },
      ],
    },
    {
      type: 'estimate',
      q: 'How many shards keep each primary ≤ ~75% busy at 1,500 writes/s?',
      unit: 'shards', min: 1, max: 8, step: 1, answer: 3, accept: [3, 4],
      work: '1,500 ÷ (800 × 0.75) = 2.5 → <b>3 shards</b> (4 if you want room for a hot shop).',
    },
    {
      type: 'choice',
      q: 'Which shard key spreads load best for order events?',
      options: [
        { t: 'The date of the event', why: 'Every write today hits the same shard: a permanent hot spot.' },
        { t: 'Hash of (shop id, order id)', ok: true, why: 'Spreads writes evenly and keeps an order’s events together for reads.' },
        { t: 'Country of the shop', why: 'Few values and very uneven sizes.' },
      ],
    },
    {
      type: 'choice',
      q: 'One huge shop sends 60% more traffic than average to its shard. What is this called?',
      options: [
        { t: 'A hot shard (hot key)', ok: true, why: 'Hashing spreads keys, not load. One busy key still lands on one shard.' },
        { t: 'Replication lag', why: 'That is replicas trailing the primary.' },
        { t: 'A split brain', why: 'That is two nodes both thinking they are the leader.' },
      ],
    },
  ],

  design: {
    intro: 'The primary is overloaded with writes. Split the database into <b>shards</b> (select the SQL database), then press <b>Run</b>.',
    palette: ['sql', 'app', 'lb'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 3 } },
        { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 0, shards: 1 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
    },
    scenario: { rps: 3000, read: 0.5, ticks: 60, capScale: { app: 2 } },
    slo: { p99: 150, err: 0.001, availability: 0.99 },
    rules: [],
    budget: 1500,
    hints: [
      'Read replicas will not help: every write still goes to one primary.',
      'Raise <b>Shards</b>: each shard has its own primary, so write capacity grows with shards.',
      '1,500 ÷ (800 × 0.75) ≈ 3 shards. A 4th gives headroom for a hot shop.',
    ],
  },

  chaos: {
    intro: 'A big shop runs a flash sale: its shard gets <b>1.6×</b> the average load the whole run, and at <b>30s</b> total traffic rises 20% for 15s.',
    scenario: { skew: 1.6 },
    events: [
      { at: 30, kind: 'spike', x: 1.2, dur: 15, ramp: 3, label: 'Flash sale: +20% traffic' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.99 },
    rules: [],
    hints: [
      'The hottest shard decides when you fall over, not the average.',
      'More shards make each one’s slice smaller, so even the hot one fits.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 3 } },
      { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 0, shards: 4 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 3 } },
      { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 3, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Replicas scale reads; shards scale writes. Pick a shard key with many evenly used values that matches your main query, size for the hottest shard, and plan how you will add shards later (consistent hashing).',
    tradeoffs: [
      { title: 'Hash vs range sharding', a: 'Hash: even spread, but range queries touch every shard.', b: 'Range: range scans are cheap, but new data piles onto the last range.' },
      { title: 'Consistent hashing', a: 'Modulo N: adding a shard moves almost every key.', b: 'Hash ring with virtual nodes: adding a shard moves only ~1/N of the keys.' },
      { title: 'Cross-shard queries', a: 'Keep related rows on one shard (shard by shop + order).', b: 'Scatter-gather across shards: flexible, slower and costlier.' },
      { title: 'Hot keys', a: 'Split the hot key (add a suffix), or give a whale its own shard.', b: 'Cache hot reads; buffer hot writes through a queue.' },
    ],
    interview: [
      'Clarify: write rate, data size, main access pattern.',
      'Estimate shards from the write rate: 1,500 ÷ (800 × 0.75) ≈ 3; size for the hot shard.',
      'Pick the shard key from the main query; avoid monotonic keys (dates, auto-increment).',
      'Discuss resharding with consistent hashing and moving data online.',
      'Failure: each shard still needs a replica for failover.',
    ],
  },

  card: {
    id: 'sharding',
    front: 'Replicas vs shards: which scales writes?',
    back: 'Shards. Each shard owns a slice of the keys and has its own primary. Choose a key with many evenly used values that matches the main query; size for the hottest shard; use consistent hashing so adding shards moves few keys.',
  },
});
