/* Heavy scale · Search — inverted index with shards and replicas, async indexing, cached popular queries. */
Lab.registerCase({
  id: 'search',
  world: 'scale',
  title: 'Search',
  icon: '🔎',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Full-text search over a marketplace’s listings: buyers type words and get the most relevant listings in milliseconds. Sellers add and edit listings constantly, and changes should be searchable within <b>30 seconds</b>.',
    functional: ['Search listings by words', 'Add or edit a listing', 'Edits become searchable soon'],
    nonFunctional: ['Search p99 ≤ 120ms', 'Errors ≤ 0.1%', 'Searchable within 30s', 'Survive losing an index node'],
    numbers: [['Traffic', '20,000 req/s'], ['Listing writes', '5% (1,000/s)'], ['Index copy', '~1,500 queries/s'], ['Index shard', '~600 updates/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'With a cache answering 92% of 19,000 queries/s, how many reach the index?',
      unit: 'queries/s', min: 100, max: 20000, log: true, answer: 1520, tol: 0.25,
      work: '19,000 × 8% = <b>1,520/s</b>, about one index copy’s capacity. Two copies leave headroom and a spare.',
    },
    {
      type: 'estimate',
      q: 'Shards needed for 1,000 updates/s at ~600 per shard, ~60% busy?',
      unit: 'shards', min: 1, max: 8, step: 1, answer: 3, accept: [3, 4],
      work: '1,000 ÷ (600 × 0.6) ≈ 2.8 → <b>3 shards</b>.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'What is an inverted index?',
      options: [
        { t: 'A map from each word to the list of documents containing it', ok: true, why: 'A query intersects a few posting lists instead of scanning every document.' },
        { t: 'A table sorted in reverse order', why: 'Not related.' },
        { t: 'A copy of the database with columns swapped', why: 'Not related.' },
      ],
    },
    {
      type: 'choice',
      q: 'Shard the index by document or by term?',
      options: [
        { t: 'By document: each shard indexes a slice of listings; queries go to all shards and results merge', ok: true, why: 'Even load and simple updates. The cost is a scatter-gather per query, which replicas absorb.' },
        { t: 'By term: each shard owns some words', why: 'Multi-word queries hit several shards and popular words make hot shards.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do listing edits reach the index?',
      options: [
        { t: 'Save to the primary store, publish a change event, indexer workers update the index', ok: true, why: 'The write returns fast; the index is eventually consistent within seconds.' },
        { t: 'Write to the index inside the save request', why: 'Saves get slower and fail whenever the index is busy.' },
      ],
    },
  ],

  design: {
    intro: 'Answer <b>19,000 queries/s</b> within 120ms and index <b>1,000 updates/s</b> within 30s. A SQL <code>LIKE \'%word%\'</code> scan will not keep up.',
    palette: ['lb', 'app', 'cache', 'search', 'kv', 'sql', 'queue', 'worker'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Buyers + sellers', locked: true }],
      wires: [],
    },
    scenario: { rps: 20000, read: 0.95, ticks: 60, readStore: ['search'], job: true, workerStore: true, capScale: { app: 2, sql: 0.05, worker: 5 } },
    slo: { p99: 120, err: 0.001, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 4000,
    hints: [
      'Queries: LB → App → Cache → <b>Search index</b>.',
      'Listings: App → KV store (source of truth) and App → Queue → Workers → Search index.',
      'Index: 1 replica for queries and failover; 3 shards for 1,000 updates/s.',
    ],
  },

  chaos: {
    intro: 'A holiday sale at <b>15s</b>: <b>2×</b> traffic for 20s. At <b>40s</b> an index node dies.',
    events: [
      { at: 15, kind: 'spike', x: 2, dur: 20, ramp: 4, label: 'Holiday sale: 2× traffic' },
      { at: 40, kind: 'kill', target: 'search', count: 1, label: 'Index node crashed' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites', 'noSPOF'],
    hints: [
      'Autoscale the app tier and the indexer workers.',
      'Indexing doubles too: 2,000 updates/s needs more shards or the lag climbs.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Buyers + sellers' },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 14, auto: true } },
      { id: 'cache', type: 'cache', x: 720, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'idx', type: 'search', x: 960, y: 160, cfg: { replicas: 1, shards: 3 } },
      { id: 'listings', type: 'kv', x: 720, y: 400, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 960, y: 400, cfg: { n: 2 } },
      { id: 'indexer', type: 'worker', x: 1180, y: 300, cfg: { n: 3, auto: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'idx'], ['app', 'listings'], ['app', 'q'], ['q', 'indexer'], ['indexer', 'idx']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Buyers + sellers' },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 14 } },
      { id: 'db', type: 'sql', x: 740, y: 240, cfg: { replicas: 3, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Keep the source of truth in a regular store and build a document-sharded inverted index from its change stream. Replicas serve queries and failover, shards absorb indexing, and a cache takes the head of popular queries. Search is eventually consistent by design.',
    tradeoffs: [
      { title: 'Document vs term sharding', a: 'Document: balanced, every query fans out to all shards.', b: 'Term: one shard per word lookup, but hot terms and multi-term joins hurt.' },
      { title: 'Freshness vs throughput', a: 'Refresh the index every second: near-real-time, more segment merging.', b: 'Refresh every 30s+: faster indexing, staler results.' },
      { title: 'Relevance', a: 'BM25 text scores: fast, decent.', b: 'Learning-to-rank on top-k candidates: better, more compute per query.' },
      { title: 'Cache what?', a: 'Full result pages for popular queries.', b: 'Posting lists / filters: help long-tail queries too.' },
    ],
    interview: [
      'Clarify corpus size, QPS, update rate, freshness, ranking needs.',
      'Inverted index basics: tokenize, posting lists, intersect, score.',
      'Shard by document; replicas for QPS; scatter-gather + merge top-k.',
      'Indexing pipeline: store → change events → indexers; eventual consistency.',
      'Extras: typo tolerance, filters/facets, caching, reindexing with aliases.',
    ],
  },

  card: {
    id: 'search',
    front: 'Search system in one breath?',
    back: 'Source of truth in a DB; change events → indexer workers → inverted index (word → posting list), sharded by document, replicated for query load. Query: scatter to shards, score, merge top-k; cache popular queries. Eventually consistent within seconds.',
  },
});
