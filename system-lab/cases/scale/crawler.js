/* Heavy scale · Web crawler — a frontier feeding a fetcher fleet; dedupe and politeness. */
Lab.registerCase({
  id: 'crawler',
  world: 'scale',
  title: 'Web crawler',
  icon: '🕷️',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Crawl the web for a search engine: take URLs from a <b>frontier</b>, fetch pages, store them, extract new links, and repeat. Never hammer one website, and never fetch or store the same page twice.',
    functional: ['Fetch pages from the URL frontier', 'Store page content', 'Record which URLs were seen'],
    nonFunctional: ['Enqueue p99 ≤ 50ms', 'Errors ≤ 0.1%', 'URLs fetched within 10s of enqueue (15s on a bad day)', 'No duplicate fetches after crashes'],
    numbers: [['Target', '2,000 pages/s'], ['Fetch time', '~800ms (slow sites wait longer)'], ['One fetcher', '~100 pages/s (async I/O)'], ['Average page', '100 KB']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Pages per month at 2,000 pages/s?',
      unit: 'billion', min: 0.1, max: 100, log: true, answer: 5.2, tol: 0.25,
      work: '2,000 × 2.6M seconds ≈ <b>5.2 billion pages/month</b>.',
    },
    {
      type: 'estimate',
      q: 'Raw storage per month at 100 KB per page, in TB?',
      unit: 'TB', min: 10, max: 10000, log: true, answer: 520, tol: 0.3,
      work: '5.2B × 100 KB ≈ <b>520 TB/month</b> before compression. Object storage.',
    },
    {
      type: 'estimate',
      q: 'Fetchers needed for 2,000 pages/s at ~100 each, ~70% busy?',
      unit: 'fetchers', min: 1, max: 100, step: 1, answer: 29, accept: [26, 32],
      work: '2,000 ÷ (100 × 0.7) ≈ <b>29 fetchers</b>.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How do you avoid fetching the same URL twice?',
      options: [
        { t: 'Normalize the URL and check a “seen” set (a KV store or Bloom filter) before enqueueing', ok: true, why: 'Billions of URLs: an exact set in a KV store, with a Bloom filter in front to skip most lookups.' },
        { t: 'Trust that links are unique', why: 'Every popular page is linked from millions of others.' },
      ],
    },
    {
      type: 'choice',
      q: 'What does “politeness” mean for a crawler?',
      options: [
        { t: 'Respect robots.txt and limit requests per host (e.g. one at a time, with a delay)', ok: true, why: 'The frontier keeps a queue per host so one site never gets thousands of requests per second.' },
        { t: 'Send a nice User-Agent and nothing else', why: 'Still a denial of service for small sites.' },
      ],
    },
    {
      type: 'choice',
      q: 'A fetcher crashes after storing a page but before acking the job. With at-least-once delivery…',
      options: [
        { t: 'The page may be fetched and stored again unless jobs are idempotent (keyed by URL + crawl round)', ok: true, why: 'Idempotent writes make the redelivery harmless.' },
        { t: 'Nothing happens: queues deliver exactly once', why: 'Most queues are at-least-once.' },
      ],
    },
  ],

  design: {
    intro: 'Fetch <b>2,000 pages/s</b>. Fetches take ~800ms, so they must run off a queue in a fetcher fleet; store pages and the seen-set.',
    palette: ['queue', 'worker', 'obj', 'kv', 'lb', 'app'],
    start: {
      nodes: [{ id: 'frontier', type: 'client', x: 80, y: 240, label: 'URL frontier', locked: true }],
      wires: [],
    },
    scenario: { rps: 2000, read: 0, ticks: 60, job: true, jobMs: 800, workerStore: true },
    slo: { p99: 50, err: 0.001, lag: 10 },
    rules: ['durableWrites'],
    budget: 2100,
    hints: [
      'URL frontier → <b>Queue</b> → <b>Workers</b> (fetchers). The frontier only enqueues.',
      'Fetchers write pages to <b>Object storage</b> and mark URLs in a <b>Key-value store</b>.',
      '2,000 pages/s ÷ ~100 per fetcher at ~70% ≈ 29 fetchers.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> many sites get slow: fetches take <b>3×</b> longer for 15s. At <b>40s</b> five fetchers crash mid-fetch.',
    events: [
      { at: 15, kind: 'slow', target: 'worker', x: 3, dur: 15, label: 'Slow websites: fetches take 3×' },
      { at: 40, kind: 'kill', target: 'worker', count: 5, label: 'Five fetchers crashed' },
    ],
    slo: { p99: 80, err: 0.005, lag: 15, dupes: 0 },
    rules: ['durableWrites', 'idempotent', 'noSPOF'],
    hints: [
      'Autoscale fetchers on backlog: slow sites cut throughput to a third.',
      'Make fetch jobs idempotent so redelivered URLs are not stored twice.',
      'Two brokers keep the frontier queue up if one dies.',
    ],
  },

  reference: {
    nodes: [
      { id: 'frontier', type: 'client', x: 80, y: 240, label: 'URL frontier' },
      { id: 'q', type: 'queue', x: 320, y: 240, cfg: { n: 2 } },
      { id: 'fetch', type: 'worker', x: 560, y: 240, cfg: { n: 28, auto: true, dedupe: true } },
      { id: 'pages', type: 'obj', x: 800, y: 140 },
      { id: 'seen', type: 'kv', x: 800, y: 340, cfg: { n: 3 } },
    ],
    wires: [['frontier', 'q'], ['q', 'fetch'], ['fetch', 'pages'], ['fetch', 'seen']],
  },
  naive: {
    nodes: [
      { id: 'frontier', type: 'client', x: 80, y: 240, label: 'URL frontier' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 4 } },
      { id: 'fetch', type: 'worker', x: 740, y: 240, cfg: { n: 30 } },
      { id: 'pages', type: 'obj', x: 960, y: 140 },
      { id: 'seen', type: 'kv', x: 960, y: 340, cfg: { n: 3 } },
    ],
    wires: [['frontier', 'lb'], ['lb', 'app'], ['app', 'fetch'], ['fetch', 'pages'], ['fetch', 'seen']],
  },

  debrief: {
    summary: 'A crawler is a loop: frontier → per-host queues → fetcher fleet → store pages → extract links → dedupe → frontier. Politeness lives in the frontier (per-host queues and delays), dedupe in a seen-set, and resilience in idempotent jobs and autoscaled fetchers.',
    tradeoffs: [
      { title: 'BFS vs priority frontier', a: 'Breadth-first: simple, fair coverage.', b: 'Priority (PageRank, freshness, change rate): better pages first, more bookkeeping.' },
      { title: 'Exact seen-set vs Bloom filter', a: 'Exact (KV store): no false positives, more memory and lookups.', b: 'Bloom filter: tiny and fast, occasionally skips a new URL (false positive).' },
      { title: 'Content dedupe', a: 'URL dedupe only: mirrors and tracking params slip through.', b: 'Content hash / SimHash: catches near-duplicates, extra compute.' },
      { title: 'Recrawl policy', a: 'Fixed schedule: simple.', b: 'Adaptive by observed change rate: fresher index for the same budget.' },
    ],
    interview: [
      'Clarify scale (pages/s), freshness, politeness rules, what “page” includes.',
      'Estimate pages/month, storage, fetchers from fetch latency.',
      'Components: frontier (per-host queues), DNS cache, fetchers, parser, seen-set, content store.',
      'Politeness: robots.txt, per-host rate limits, backoff on errors.',
      'Traps: infinite URL spaces, duplicates, crawler traps; idempotent jobs and checkpoints.',
    ],
  },

  card: {
    id: 'crawler',
    front: 'Web crawler architecture?',
    back: 'Frontier (prioritized, with per-host queues for politeness) → queue → autoscaled fetcher fleet → object storage for pages → link extraction → URL normalize + seen-set (KV/Bloom) → back to the frontier. Jobs idempotent by URL; respect robots.txt.',
  },
});
