/* Foundations · Caching — keep hot data in memory so the database survives. */
Lab.registerCase({
  id: 'caching',
  world: 'foundations',
  title: 'Caching',
  icon: '⚡',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Your shop’s product pages make <b>6,000 requests per second</b> at peak. Each page runs a few joins, so one database copy only handles ~2,000 reads/s. Adding replicas works, but they cost $300 each.',
    functional: ['Show product pages (95% reads)', 'Update stock and prices (5% writes)'],
    nonFunctional: ['p99 latency ≤ 100ms', 'Errors ≤ 0.1%', 'Stay within ~$1,600/month for ★★', 'Survive losing a cache node'],
    numbers: [['Peak traffic', '6,000 req/s'], ['DB reads per copy', '~2,000/s (heavy joins)'], ['A cache node', '~50,000 req/s, ~1ms']],
  },

  predict: [
    {
      type: 'estimate',
      q: 'A cache answers <b>92%</b> of the 5,700 reads/s. How many reads/s still reach the database?',
      unit: 'reads/s', min: 50, max: 6000, log: true, answer: 456, tol: 0.3,
      work: '5,700 × (1 − 0.92) = <b>456 reads/s</b>. A 92% hit ratio cuts database reads by 12×.',
    },
    {
      type: 'choice',
      q: 'Which data is the best fit for a cache?',
      options: [
        { t: 'Product pages: read thousands of times, changed rarely', ok: true, why: 'High read-to-write ratio and tolerant of a few seconds of staleness.' },
        { t: 'A user’s bank balance during a transfer', why: 'Must always be exact. Caching it risks showing (or using) a stale value.' },
        { t: 'A one-time password', why: 'Read once, then useless. A cache would only waste memory.' },
      ],
    },
    {
      type: 'choice',
      q: 'A price changes in the database. How does the cached page stop showing the old price?',
      options: [
        { t: 'Delete (invalidate) the key on write, and give every key a TTL as a safety net', ok: true, why: 'The next read misses and loads the fresh row. The TTL bounds staleness if an invalidation is ever lost.' },
        { t: 'Restart the cache every night', why: 'Prices stay wrong all day, and the restart flushes every key at once.' },
        { t: 'Never cache prices', why: 'Safe, but you lose most of the benefit: prices are on every page.' },
      ],
    },
    {
      type: 'order',
      q: 'Order the steps of a cache-aside read that misses.',
      items: ['App asks the cache', 'Cache says: miss', 'App reads the database', 'App stores the row in the cache', 'App returns the page'],
    },
  ],

  design: {
    intro: 'The database is drowning in reads. Add a <b>cache</b> between the app and the database (App → Cache → SQL), then press <b>Run</b>.',
    palette: ['cache', 'app', 'lb', 'sql'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 520, y: 230, cfg: { n: 9 } },
        { id: 'db', type: 'sql', x: 980, y: 230, cfg: { replicas: 1, shards: 1 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
    },
    scenario: { rps: 6000, read: 0.95, ticks: 60, capScale: { sql: 0.5 } },
    slo: { p99: 100, err: 0.001, availability: 0.999 },
    rules: [],
    budget: 1600,
    hints: [
      'Drag a <b>Cache</b> onto the canvas. Wire App → Cache and Cache → SQL database.',
      'Keep the App → SQL wire too: writes go straight to the database.',
      'Two replicas would also work, but cost $600. A Medium cache node is $120.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> a cache node dies and its keys are gone. At <b>40s</b> an app instance crashes. Will the database survive the misses?',
    events: [
      { at: 20, kind: 'kill', target: 'cache', count: 1, label: 'Cache node crashed: its keys are cold' },
      { at: 40, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' },
    ],
    slo: { p99: 250, err: 0.005, availability: 0.999 },
    rules: ['noSPOF'],
    hints: [
      'With one cache node, losing it sends every read to the database at once (a thundering herd).',
      'With two or more nodes, a crash only cools its share of keys while it refills.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 300, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 230, cfg: { n: 9 } },
      { id: 'cache', type: 'cache', x: 750, y: 110, cfg: { n: 2, size: 'M' } },
      { id: 'db', type: 'sql', x: 980, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'db'], ['app', 'db']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 300, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 230, cfg: { n: 9 } },
      { id: 'db', type: 'sql', x: 980, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Cache what is read often and changes rarely. Cache-aside with invalidate-on-write plus a TTL is the default. Spread the cache over several nodes so one crash only cools a slice of keys.',
    tradeoffs: [
      { title: 'Cache-aside vs write-through', a: 'Cache-aside: the app fills the cache on a miss. Simple, and only caches what is read.', b: 'Write-through: every write updates the cache too. Reads are always warm, but you cache data nobody reads.' },
      { title: 'Short TTL vs long TTL', a: 'Short TTL: fresher data, more misses, more DB load.', b: 'Long TTL: fewer misses, but stale data lives longer if an invalidation is lost.' },
      { title: 'Bigger cache vs more replicas', a: 'Cache: ~1ms reads and cheap per request, but stale-able and cold after a crash.', b: 'Replicas: always consistent with SQL semantics, but every read still pays for a query.' },
      { title: 'Stampede protection', a: 'Let every miss hit the DB: simple, risky when a hot key expires.', b: 'Request coalescing / locks: one request refills, the rest wait a moment.' },
    ],
    interview: [
      'Clarify read/write ratio and how stale data may be (seconds? never?).',
      'Estimate the hit ratio and the DB reads left over: 5,700 × 8% ≈ 460/s.',
      'Draw: LB → app → cache (cache-aside) → DB; writes go to the DB and invalidate the key.',
      'Failure: cache node loss cools its slice; protect the DB with stampede control and spare capacity.',
      'Mention eviction (LRU), TTLs and the hot-key problem.',
    ],
  },

  card: {
    id: 'caching',
    front: 'When and how do you add a cache?',
    back: 'When reads ≫ writes and slight staleness is fine. Cache-aside: read cache → on miss read DB and fill. On write: update DB, delete the key; add a TTL as backup. Several nodes so a crash only cools a slice; guard against stampedes.',
  },
});
