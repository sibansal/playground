/* Classic · URL shortener — read-heavy traffic, unique IDs, hot links. */
Lab.registerCase({
  id: 'url-shortener',
  world: 'classic',
  title: 'URL shortener',
  icon: '🔗',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Build a service that turns a long link into a short one like <code>sho.rt/aZ3k9Q</code>, and redirects anyone who opens it. Creators want to see how many clicks they get.',
    functional: ['Create a short link for a long URL', 'Redirect a short link to its URL', 'Count clicks per link'],
    nonFunctional: ['p99 redirect ≤ 100ms', 'Errors ≤ 0.1%', 'Availability ≥ 99.9%', 'Codes never collide', 'Survive a viral link'],
    numbers: [['New links', '100M / month'], ['Reads : writes', '100 : 1'], ['Peak vs average', '2×'], ['Keep links', '5 years']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Average <b>writes</b> per second (100M new links a month)?',
      unit: 'writes/s', min: 1, max: 10000, log: true, answer: 40, tol: 0.35,
      work: '100M ÷ (30 × 24 × 3,600 ≈ 2.6M seconds) ≈ <b>40 writes/s</b>.',
    },
    {
      type: 'estimate',
      q: '<b>Peak reads</b> per second? (reads are 100× writes; peak is 2× average)',
      unit: 'reads/s', min: 10, max: 1000000, log: true, answer: 8000, tol: 0.35,
      work: '40 × 100 = 4,000 reads/s on average; × 2 at peak ≈ <b>8,000 reads/s</b>.',
    },
    {
      type: 'estimate',
      q: 'Storage for <b>5 years</b> at ~500 bytes per link?',
      unit: 'TB', min: 0.01, max: 1000, log: true, answer: 3, tol: 0.35,
      work: '100M × 12 × 5 = 6B links × 500 B ≈ <b>3 TB</b>. Small enough for a few database nodes.',
    },
    {
      type: 'choice',
      q: 'Codes use base62 (a–z, A–Z, 0–9). How many characters for 6B links?',
      options: [
        { t: '4 characters (14.8M codes)', why: 'Runs out in about 5 days.' },
        { t: '6 characters (56.8B codes)', ok: true, why: '62⁶ ≈ 56.8B: room for 6B links with lots to spare, and still short.' },
        { t: '10 characters (839 quadrillion codes)', why: 'Works, but longer than it needs to be. Short is the whole point.' },
      ],
    },
  ],

  api: [
    {
      type: 'multi',
      q: 'Which endpoints does v1 need? Pick all that apply.',
      options: [
        { t: '<code>POST /links {url}</code> → <code>{code}</code>', ok: true },
        { t: '<code>GET /{code}</code> → redirect', ok: true },
        { t: '<code>GET /links</code> → every link ever made', why: 'An unbounded scan of 6B rows. Not needed.' },
        { t: '<code>PUT /links/{code}</code> → change the destination', why: 'Out of scope for v1, and it breaks redirects that browsers already cached.' },
      ],
      why: 'Two endpoints: create and redirect. Keep v1 small.',
    },
    {
      type: 'choice',
      q: 'Which redirect status code fits, given creators want click counts?',
      options: [
        { t: '301 Moved Permanently', why: 'Browsers cache a 301 and stop asking you, so you lose the click counts. Less load, though.' },
        { t: '302 Found (temporary)', ok: true, why: 'Every click comes back to you, so you can count it. It costs more traffic, which is why the cache matters.' },
      ],
    },
    {
      type: 'choice',
      q: 'What is the key you look links up by?',
      options: [
        { t: 'The short code', ok: true, why: 'Every redirect is “give me the URL for this code”: a single-key lookup.' },
        { t: 'The long URL', why: 'Long, and not what redirects ask for.' },
        { t: 'The creator’s user id', why: 'Useful for “my links”, but redirects do not know the user.' },
      ],
    },
    {
      type: 'choice',
      q: 'Which store fits best?',
      options: [
        { t: 'Key-value store', ok: true, why: 'Lookups by key, no joins, and it scales out by adding nodes.' },
        { t: 'SQL with joins', why: 'It works, but you never join, and scaling past one primary means sharding by hand.' },
      ],
    },
    {
      type: 'order',
      q: 'Order the redirect path for a cache hit and a miss.',
      items: ['Users', 'Load balancer', 'App service', 'Cache', 'Key-value store'],
    },
  ],

  design: {
    intro: 'Serve <b>8,000 req/s</b> (99% redirects) with p99 ≤ 100ms. Codes must never collide.',
    palette: ['lb', 'app', 'cache', 'kv', 'sql', 'idgen', 'cdn'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }],
      wires: [],
    },
    scenario: { rps: 8000, read: 0.99, ticks: 60, profile: 'steady', capScale: { app: 2 } },
    slo: { p99: 100, err: 0.001, availability: 0.999 },
    rules: ['uniqueIds', 'durableWrites'],
    budget: 1500,
    hints: [
      'Start with the path: Users → Load balancer → App service → Key-value store.',
      'Redirects are light: here one app instance serves ~2,000 req/s. 8,000 ÷ 2,000 at ~65% busy ≈ 6.',
      'Wire an <b>ID generator</b> to the app service so codes never collide.',
      'A cache in front of the store answers repeat lookups in ~1ms.',
    ],
  },

  chaos: {
    intro: 'A link goes viral at <b>15s</b>: traffic climbs to <b>3×</b> and most clicks hit the same key. At <b>40s</b> a cache node dies.',
    scenario: { skew: 3 },
    events: [
      { at: 15, kind: 'spike', x: 3, dur: 20, ramp: 8, label: 'Link goes viral: 3× traffic, one hot key' },
      { at: 40, kind: 'kill', target: 'cache', count: 1, label: 'A cache node crashed' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999 },
    rules: ['noSPOF', 'uniqueIds', 'durableWrites'],
    hints: [
      'A hot key lands on one store partition. A cache in front absorbs repeat reads of the same key.',
      'With one cache node, losing it sends every read to the store at once. Use 2+ nodes.',
      'Turn on <b>Autoscale</b> so the app tier grows during the spike. New instances take a couple of seconds to boot, so keep some headroom too.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 8, auto: true } },
      { id: 'ids', type: 'idgen', x: 520, y: 420, cfg: { n: 2 } },
      { id: 'cache', type: 'cache', x: 740, y: 120, cfg: { n: 2, size: 'M' } },
      { id: 'kv', type: 'kv', x: 960, y: 240, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'kv'], ['app', 'kv'], ['app', 'ids']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 1 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 6 } },
      { id: 'db', type: 'sql', x: 760, y: 240, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Read-heavy and key-addressed: put a cache in front of a key-value store, hand out codes from an ID generator, and scale the stateless tier for spikes.',
    tradeoffs: [
      { title: 'Codes: counter vs hash', a: 'Counter / ID ranges → base62: short and never collide. Needs an ID service, and codes are guessable.', b: 'Hash the URL (take 6 chars): no coordination, but collisions need a check-and-retry.' },
      { title: '301 vs 302', a: '301: browsers cache it, so much less load, but no click counts.', b: '302: every click reaches you, so you can count it. Needs a cache to stay cheap.' },
      { title: 'Key-value vs SQL', a: 'Key-value: fits single-key lookups, scales by adding nodes.', b: 'SQL: familiar and transactional; you would shard by code yourself at scale.' },
      { title: 'Cache eviction', a: 'LRU keeps hot links in memory: viral links stay hot.', b: 'TTL-only is simpler but can evict a hot key mid-spike and stampede the store.' },
      { title: 'Counting clicks', a: 'Increment a counter per click: simple, but a hot link hammers one key.', b: 'Log clicks to a stream and aggregate in batches: scales, slightly delayed counts.' },
    ],
    interview: [
      'Clarify: create + redirect + click counts; 100M links/month; 100:1 reads; 5-year retention.',
      'Estimate: ~40 writes/s, ~8k reads/s at peak, ~3 TB over 5 years; 6 base62 characters.',
      'API: POST /links → code; GET /{code} → 302. Key = code.',
      'Design: LB pair → stateless app (autoscale) → cache (LRU) → key-value store (3+ nodes); ID generator for codes.',
      'Scale & failure: hot keys live in cache; 2+ cache nodes; autoscale for spikes; async click logging.',
    ],
  },

  card: {
    id: 'url-shortener',
    front: 'URL shortener in one breath?',
    back: 'Key = short code (6 base62 chars from an ID generator). Reads ≫ writes, so LB → stateless app → cache → key-value store. 302 if you need click counts. Hot links live in cache; 2+ cache nodes and autoscale for viral spikes.',
  },
});
