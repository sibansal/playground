/* Classic · Rate limiter service — exact limits across many limiter instances with shared counters. */
Lab.registerCase({
  id: 'rate-limiter-svc',
  world: 'classic',
  title: 'Rate limiter service',
  icon: '🧮',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Your API gateway serves thousands of customers. Each API key gets <b>100 requests/minute</b>. You need several limiter instances to handle the traffic, and limits must hold no matter which instance a request lands on.',
    functional: ['Count requests per API key', 'Reject over-limit requests with 429 + Retry-After', 'Same limit whichever instance answers'],
    nonFunctional: ['Adds ≤ ~2ms per request', 'p99 latency ≤ 50ms', '≤ 3% of abusive traffic gets through', 'Survive losing a counter node'],
    numbers: [['Real traffic', '10,000 req/s'], ['Abusive traffic', '60,000 req/s'], ['One limiter', '~50,000 req/s'], ['One cache node', '~50,000 ops/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Limiter instances needed for 70,000 req/s at ~50% busy (~50,000 each)?',
      unit: 'instances', min: 1, max: 10, step: 1, answer: 3, accept: [3, 4],
      work: '70,000 ÷ (50,000 × 0.5) = 2.8 → <b>3 instances</b>. Bots count too: the limiter sees everything.',
    },
    {
      type: 'estimate',
      q: 'Counter updates per second in the shared store (one per request)?',
      unit: 'ops/s', min: 1000, max: 1000000, log: true, answer: 70000, tol: 0.2,
      work: 'Every request increments its key’s counter: <b>70,000 ops/s</b> → at least 2 cache nodes, 3 for headroom.',
    },
    {
      type: 'estimate',
      q: 'Memory for counters: 1M active keys × ~100 bytes each, in MB?',
      unit: 'MB', min: 1, max: 10000, log: true, answer: 100, tol: 0.3,
      work: '1M × 100 B ≈ <b>100 MB</b>. Tiny: the counter store is limited by ops/s, not memory.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Which algorithm gives a smooth per-minute limit without storing every timestamp?',
      options: [
        { t: 'Sliding window counter (current + previous window, weighted)', ok: true, why: 'Two counters per key, close to exact, no 2× burst at window edges.' },
        { t: 'Sliding window log', why: 'Exact, but stores a timestamp per request: heavy for 100/min × millions of keys.' },
        { t: 'Fixed window', why: 'Cheap, but a client can send 200 in a few seconds around the minute boundary.' },
      ],
    },
    {
      type: 'choice',
      q: 'Two limiter instances read a counter (99), both allow, both write 100. What went wrong?',
      options: [
        { t: 'A race: read-then-write is not atomic', ok: true, why: 'Use an atomic increment (INCR) or a small script that checks and increments in one step.' },
        { t: 'Clock skew', why: 'Clocks are not involved in this race.' },
      ],
    },
    {
      type: 'choice',
      q: 'The counter store is down. What should the limiter do?',
      options: [
        { t: 'Fail open: allow traffic (maybe with a local fallback limit) and alert', ok: true, why: 'A limiter outage should not become a full API outage. A coarse local limit still stops the worst abuse.' },
        { t: 'Fail closed: reject everything', why: 'Safe from abuse, but you just took the whole API down yourself.' },
      ],
    },
    {
      type: 'multi',
      q: 'Which response headers help well-behaved clients?',
      options: [
        { t: '<code>X-RateLimit-Remaining</code>', ok: true },
        { t: '<code>Retry-After</code>', ok: true },
        { t: '<code>X-Powered-By</code>', why: 'Says nothing about limits.' },
      ],
    },
  ],

  design: {
    intro: 'Handle <b>70,000 req/s</b> (60,000 of them abusive). Let ≤ 3% of abuse through. Local counters are not enough: each instance would give a client its own full limit.',
    palette: ['limiter', 'cache', 'lb', 'app', 'kv'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, label: 'Clients + abusers', locked: true },
        { id: 'lb', type: 'lb', x: 520, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 740, y: 230, cfg: { n: 8 } },
        { id: 'kv', type: 'kv', x: 960, y: 230, cfg: { n: 3 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
    },
    scenario: { rps: 10000, read: 0.95, ticks: 60, abuse: 60000, capScale: { app: 2 } },
    slo: { p99: 50, err: 0.001, availability: 0.999, leak: 0.03 },
    rules: [],
    budget: 1700,
    hints: [
      'Users → Rate limiter → Load balancer. Three limiter instances for 70,000 req/s.',
      'With 3 instances counting on their own, a client gets 3× its limit (6% leaks). Wire the limiter to a <b>Cache</b> as the shared counter store.',
      'The counter store takes one increment per request: ~70,000 ops/s → 2–3 cache nodes.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> the abusers double (120,000 req/s) for 20s. At <b>40s</b> a counter node dies.',
    events: [
      { at: 15, kind: 'attack', x: 2, dur: 20, ramp: 3, label: 'Abuse doubles: 120,000 req/s' },
      { at: 40, kind: 'kill', target: 'cache', count: 1, label: 'Counter node crashed' },
    ],
    slo: { p99: 80, err: 0.005, availability: 0.999, leak: 0.03 },
    rules: ['noSPOF'],
    hints: [
      'During the attack, the limiter tier and the counter store both see ~130,000 req/s.',
      'Size both for the attack, not the average.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Clients + abusers' },
      { id: 'rl', type: 'limiter', x: 300, y: 230, cfg: { n: 4 } },
      { id: 'counters', type: 'cache', x: 300, y: 420, cfg: { n: 4, size: 'S' } },
      { id: 'lb', type: 'lb', x: 520, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 230, cfg: { n: 8 } },
      { id: 'kv', type: 'kv', x: 960, y: 230, cfg: { n: 3 } },
    ],
    wires: [['users', 'rl'], ['rl', 'counters'], ['rl', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Clients + abusers' },
      { id: 'rl', type: 'limiter', x: 300, y: 230, cfg: { n: 4 } },
      { id: 'lb', type: 'lb', x: 520, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 230, cfg: { n: 8 } },
      { id: 'kv', type: 'kv', x: 960, y: 230, cfg: { n: 3 } },
    ],
    wires: [['users', 'rl'], ['rl', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },

  debrief: {
    summary: 'A distributed limiter needs a shared, atomic counter per key: a fast in-memory store with INCR + expiry. Size the limiter tier and the counter store for attack traffic, decide fail-open vs fail-closed up front, and return 429 with Retry-After.',
    tradeoffs: [
      { title: 'Shared counters vs local + sync', a: 'Shared store: exact, one ~1ms hop per request.', b: 'Local counters synced every few hundred ms: no hop, slightly over-admits.' },
      { title: 'Fail open vs fail closed', a: 'Open: availability first; abuse slips through during the outage.', b: 'Closed: protection first; you cause your own outage.' },
      { title: 'Where to limit', a: 'At the gateway: one place, every service protected.', b: 'In each service: limits that know business context (e.g. per endpoint cost).' },
      { title: 'Hot keys', a: 'One giant customer’s key is one hot counter.', b: 'Shard its counter into N sub-counters and sum them.' },
    ],
    interview: [
      'Clarify: limit per what (key, user, IP), window, burst, global or per region.',
      'Algorithm: sliding window counter or token bucket; atomic INCR + TTL.',
      'Architecture: limiter tier at the edge + sharded in-memory counter store.',
      'Scale: ops/s = total requests (including abuse); memory is small.',
      'Failure: fail open with a local fallback; alert. Headers: Remaining, Retry-After.',
    ],
  },

  card: {
    id: 'rate-limiter-svc',
    front: 'Distributed rate limiter: the key ideas?',
    back: 'Per-key counter in a shared in-memory store, updated atomically (INCR + TTL) with a sliding window or token bucket. Size for attack traffic (every request is an op). Local-only counters multiply the limit by the instance count. Decide fail-open vs closed; return 429 + Retry-After.',
  },
});
