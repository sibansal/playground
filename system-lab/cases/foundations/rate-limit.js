/* Foundations · Rate limiting — keep abusive clients from taking everyone down. */
Lab.registerCase({
  id: 'rate-limit',
  world: 'foundations',
  title: 'Rate limiting',
  icon: '🚦',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Your public weather API serves <b>5,000 real requests/s</b>. Scrapers now hammer it with <b>20,000 bot requests/s</b>, and real users are timing out.',
    functional: ['Serve forecasts to real clients', 'Reject clients over their limit with HTTP 429'],
    nonFunctional: ['p99 latency ≤ 150ms for real users', 'Errors ≤ 0.1% for real users', '≤ 5% of bot traffic reaches the app'],
    numbers: [['Real traffic', '5,000 req/s'], ['Bot traffic', '20,000 req/s'], ['Limit per client', '10 req/s, bursts of 20']],
  },

  predict: [
    {
      type: 'choice',
      q: 'A token bucket holds up to 20 tokens and refills 10 per second. After a quiet minute, a client fires 50 requests at once. How many pass right away?',
      options: [
        { t: '10', why: 'The bucket filled up to 20 during the quiet minute.' },
        { t: '20', ok: true, why: 'The full bucket allows a burst of 20. The other 30 get 429; after that, ~10 per second pass.' },
        { t: '50', why: 'Each request spends a token, and only 20 are saved up.' },
      ],
    },
    {
      type: 'choice',
      q: 'Where should the limiter sit?',
      options: [
        { t: 'At the front door, before the load balancer and app', ok: true, why: 'Rejected requests should cost almost nothing: no app CPU, no DB query.' },
        { t: 'Inside the database', why: 'By then the request has already used every layer above it.' },
      ],
    },
    {
      type: 'choice',
      q: 'You run 2 limiter instances, each counting on its own. A bot’s limit is 10 req/s. What can it actually get?',
      options: [
        { t: '10 req/s', why: 'Each instance gives it 10.' },
        { t: 'Up to 20 req/s: one limit per instance', ok: true, why: 'Local counters multiply the limit by the number of instances. A shared counter store fixes it (see the Rate limiter service case).' },
      ],
    },
    {
      type: 'multi',
      q: 'What should a rejected client receive?',
      options: [
        { t: 'HTTP 429 Too Many Requests', ok: true },
        { t: 'A Retry-After header', ok: true },
        { t: 'HTTP 500 Internal Server Error', why: '500 says your server broke, and clients may retry even harder.' },
        { t: 'A silent timeout', why: 'Timeouts tie up connections and trigger retries.' },
      ],
      why: 'Fail fast and tell the client when to come back.',
    },
  ],

  design: {
    intro: 'Bots are eating your capacity. Put a <b>Rate limiter</b> in front (Users → Limiter → LB) and press <b>Run</b>.',
    palette: ['limiter', 'lb', 'app', 'kv'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, label: 'Users + bots', locked: true },
        { id: 'lb', type: 'lb', x: 420, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 660, y: 230, cfg: { n: 10 } },
        { id: 'kv', type: 'kv', x: 900, y: 230, cfg: { n: 3 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
    },
    scenario: { rps: 5000, read: 0.95, ticks: 60, abuse: 20000 },
    slo: { p99: 150, err: 0.001, availability: 0.999, leak: 0.05 },
    rules: [],
    budget: 1400,
    hints: [
      'Add a <b>Rate limiter</b>. Wire Users → Rate limiter → Load balancer, and delete Users → Load balancer.',
      'Two limiter instances remove the single point of failure; each lets a bot through once, so the leak doubles (still under 5%).',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> the botnet triples (60,000 req/s) for 15s. At <b>40s</b> a limiter instance crashes.',
    events: [
      { at: 15, kind: 'attack', x: 3, dur: 15, ramp: 2, label: 'Botnet grows: 3× bot traffic' },
      { at: 40, kind: 'kill', target: 'limiter', count: 1, label: 'Limiter instance crashed' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999, leak: 0.05 },
    rules: ['noSPOF'],
    hints: [
      'The limiter must handle all traffic, bots included: ~65,000 req/s during the attack.',
      'Even 4% of a 60,000 req/s botnet is 2,400 extra requests/s on your app. Leave headroom.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Users + bots' },
      { id: 'rl', type: 'limiter', x: 300, y: 230, cfg: { n: 2 } },
      { id: 'lb', type: 'lb', x: 520, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 230, cfg: { n: 10 } },
      { id: 'kv', type: 'kv', x: 960, y: 230, cfg: { n: 3 } },
    ],
    wires: [['users', 'rl'], ['rl', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Users + bots' },
      { id: 'lb', type: 'lb', x: 420, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 660, y: 230, cfg: { n: 16 } },
      { id: 'kv', type: 'kv', x: 900, y: 230, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },

  debrief: {
    summary: 'Reject excess traffic at the edge, before it costs anything. A token bucket allows short bursts and a steady rate per client. Return 429 with Retry-After, and remember that local counters multiply limits across instances.',
    tradeoffs: [
      { title: 'Token bucket vs fixed window', a: 'Token bucket: smooth rate with controlled bursts.', b: 'Fixed window: simplest, but allows 2× bursts at window edges.' },
      { title: 'Sliding window log vs counter', a: 'Log: exact, stores a timestamp per request (memory heavy).', b: 'Sliding counter: approximate, two counters per client.' },
      { title: 'Local vs shared counters', a: 'Local: no extra hop, but the limit multiplies by the instance count.', b: 'Shared (cache): exact limits, one extra ~1ms call.' },
      { title: 'Limit by what?', a: 'API key / user id: fair per customer.', b: 'IP: works for anonymous traffic, but punishes shared IPs (offices, mobile carriers).' },
    ],
    interview: [
      'Clarify: per user, per IP or per API key? Which limits and bursts?',
      'Pick an algorithm (token bucket) and say why.',
      'Place it at the edge (gateway / limiter tier) and return 429 + Retry-After.',
      'Distributed counting: shared store vs local approximations.',
      'Failure mode: fail open (let traffic through) or closed (reject) if the limiter breaks.',
    ],
  },

  card: {
    id: 'rate-limit',
    front: 'How does a token bucket rate limiter work?',
    back: 'Each client has a bucket of B tokens refilled at R/s; a request spends one token or is rejected with 429 + Retry-After. Allows bursts up to B and a steady rate R. Put it at the edge; local counters multiply the limit by the instance count.',
  },
});
