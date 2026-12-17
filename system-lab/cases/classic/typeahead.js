/* Classic · Typeahead — precomputed suggestions served from the edge and memory. */
Lab.registerCase({
  id: 'typeahead',
  world: 'classic',
  title: 'Typeahead',
  icon: '⌨️',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'As people type in a search box, show the top 5 completions within <b>50ms</b>. Every keystroke is a request: <b>50,000 requests/s</b> at peak. Suggestions come from what everyone searches.',
    functional: ['Return the top 5 completions for a prefix', 'Learn from new searches (rankings update every few minutes)'],
    nonFunctional: ['p99 ≤ 50ms (it must feel instant)', 'Errors ≤ 0.1%', 'Survive a trending event'],
    numbers: [['Peak', '50,000 prefix requests/s'], ['Popular prefixes', '~50% served by the CDN'], ['Searches logged', '~50/s (sampled)']],
  },

  estimate: [
    {
      type: 'estimate',
      q: '10M daily users × 10 searches × ~6 keystrokes each, spread over a day. Average prefix requests per second?',
      unit: 'req/s', min: 100, max: 1000000, log: true, answer: 7000, tol: 0.35,
      work: '10M × 10 × 6 = 600M/day ÷ 86,400 ≈ <b>~7,000/s</b> on average; peaks run several times higher.',
    },
    {
      type: 'choice',
      q: 'How do you cut the number of requests without hurting the feel?',
      options: [
        { t: 'Debounce in the client (wait ~100ms after the last keystroke)', ok: true, why: 'Fast typists send far fewer requests; slow typists see no difference.' },
        { t: 'Only suggest after 10 characters', why: 'The whole point is to help early.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'What makes a lookup fast?',
      options: [
        { t: 'A precomputed prefix → top-5 map (a trie with the top results stored at each node)', ok: true, why: 'One lookup, no ranking at request time.' },
        { t: '<code>SELECT … WHERE query LIKE \'abc%\' ORDER BY count DESC LIMIT 5</code>', why: 'Scans and sorts millions of rows per keystroke.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do new searches change the suggestions?',
      options: [
        { t: 'Log searches, aggregate counts in the background, rebuild the top-5 data every few minutes', ok: true, why: 'Reads never wait on writes, and trending terms still show up in minutes.' },
        { t: 'Update the trie on every search, inside the request', why: 'Write contention on hot prefixes, in the latency path.' },
      ],
    },
    {
      type: 'choice',
      q: 'Can the CDN cache <code>GET /suggest?q=pyt</code>?',
      options: [
        { t: 'Yes, for a short TTL: the same prefix gives the same answer for everyone', ok: true, why: 'Popular prefixes are answered at the edge. (Personalized suggestions would need to bypass it.)' },
        { t: 'No, search is always dynamic', why: 'Non-personalized suggestions are identical for everyone for minutes at a time.' },
      ],
    },
  ],

  design: {
    intro: 'Serve <b>50,000 prefix requests/s</b> within <b>50ms</b>. Ranking happens offline; requests only look up precomputed answers.',
    palette: ['cdn', 'lb', 'app', 'cache', 'search', 'sql', 'queue', 'worker'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }],
      wires: [],
    },
    scenario: { rps: 50000, read: 0.999, ticks: 60, edgeHit: 0.5, readStore: ['search'], job: true, capScale: { app: 3, sql: 0.05, search: 4 } },
    slo: { p99: 50, err: 0.001, availability: 0.999 },
    rules: ['asyncWork'],
    budget: 2500,
    hints: [
      'Users → CDN → LB → App → Cache → Search index. The CDN answers popular prefixes.',
      'Search logs go App → Queue → Workers → Search index (rebuilds in the background).',
      'A SQL LIKE query per keystroke will not keep up.',
    ],
  },

  chaos: {
    intro: 'Breaking news at <b>15s</b>: <b>2×</b> traffic for 20s. At <b>40s</b> a cache node dies.',
    events: [
      { at: 15, kind: 'spike', x: 2, dur: 20, ramp: 4, label: 'Breaking news: 2× traffic' },
      { at: 40, kind: 'kill', target: 'cache', count: 1, label: 'Cache node crashed' },
    ],
    slo: { p99: 80, err: 0.005, availability: 0.999 },
    rules: ['asyncWork', 'noSPOF'],
    hints: [
      'Autoscale the app tier for the spike.',
      'When a cache node dies, its share of prefixes falls through to the index. Give the index a replica.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'cdn', type: 'cdn', x: 280, y: 240, cfg: { edge: true } },
      { id: 'lb', type: 'lb', x: 480, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 680, y: 240, cfg: { n: 12, auto: true } },
      { id: 'cache', type: 'cache', x: 880, y: 120, cfg: { n: 2, size: 'L' } },
      { id: 'idx', type: 'search', x: 1080, y: 240, cfg: { replicas: 1, shards: 1 } },
      { id: 'q', type: 'queue', x: 880, y: 380, cfg: { n: 2 } },
      { id: 'agg', type: 'worker', x: 1080, y: 420, cfg: { n: 2 } },
    ],
    wires: [['users', 'cdn'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'idx'], ['app', 'q'], ['q', 'agg'], ['agg', 'idx']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 20 } },
      { id: 'db', type: 'sql', x: 760, y: 240, cfg: { replicas: 2, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Do the work before the keystroke: aggregate search logs offline into prefix → top-K tables (a trie), serve them from memory, and let the CDN and client debounce absorb most traffic. Updates flow through a queue in minutes, never in the request.',
    tradeoffs: [
      { title: 'Trie in memory vs search index', a: 'Trie service: fastest, you own sharding by prefix and rebuilds.', b: 'Search engine with prefix queries: less custom code, a bit slower.' },
      { title: 'Freshness vs cost', a: 'Rebuild every few minutes: trending terms appear quickly.', b: 'Rebuild hourly/daily: cheaper; add a small “trending” overlay.' },
      { title: 'Global vs personalized', a: 'Global: cacheable at the CDN.', b: 'Personalized: better results, but per-user and not edge-cacheable; merge on the client.' },
      { title: 'Shard by prefix', a: 'By first letters: simple, but “s” is much bigger than “x”.', b: 'By hash of prefix: even spread, any prefix on any shard.' },
    ],
    interview: [
      'Clarify: top K, latency target, freshness, personalization, languages.',
      'Estimate keystroke QPS; mention debounce and CDN caching.',
      'Data: trie with top-K at each node, built offline from aggregated logs.',
      'Serve: CDN → app → cache → trie/index; updates via log → queue → aggregator → rebuild.',
      'Extras: filtering bad terms, multi-language, sharding the trie.',
    ],
  },

  card: {
    id: 'typeahead',
    front: 'Typeahead in one breath?',
    back: 'Precompute prefix → top-K (trie) offline from aggregated search logs; serve from memory behind a CDN; client debounces. Updates: log → queue → aggregator → periodic rebuild. Never rank at request time.',
  },
});
