/* Classic · Notification system — fan-out through queues, slow providers, retries without double sends. */
Lab.registerCase({
  id: 'notifications',
  world: 'classic',
  title: 'Notification system',
  icon: '🔔',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Other teams call your service to notify users by push, email or SMS. Sending goes through outside providers that take <b>~300ms</b> and sometimes slow down badly. Users must never get the same notification twice.',
    functional: ['Accept “notify user X about Y” requests', 'Send via push / email / SMS using user preferences', 'Users read their notification inbox'],
    nonFunctional: ['API p99 ≤ 100ms', 'Errors ≤ 0.1%', 'Delivered within 30s (15s on a bad day)', 'No duplicate sends'],
    numbers: [['API traffic', '3,000 req/s'], ['Notify requests', '1,500/s (50%)'], ['Provider call', '~300ms'], ['One worker', '~100 sends/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'If the API called the provider inline, how long would each notify request take at minimum?',
      unit: 'ms', min: 1, max: 5000, log: true, answer: 300, tol: 0.2,
      work: 'At least the provider’s <b>~300ms</b>, plus more when it slows down. That alone breaks a 100ms p99.',
    },
    {
      type: 'estimate',
      q: 'Workers needed for 1,500 sends/s at ~100 sends/s each, ~70% busy?',
      unit: 'workers', min: 1, max: 100, step: 1, answer: 22, accept: [20, 24],
      work: '1,500 ÷ (100 × 0.7) ≈ <b>22 workers</b>. Autoscale for provider slowdowns.',
    },
    {
      type: 'choice',
      q: 'The provider slows to 3× its usual time. Same number of workers. What happens to throughput?',
      options: [
        { t: 'It drops to about a third', ok: true, why: 'Each worker spends 3× as long per send. The queue absorbs the gap as lag; autoscaling claws it back.' },
        { t: 'Unchanged', why: 'Workers are busy waiting on the provider, so each finishes fewer sends.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'What should <code>POST /notify</code> return?',
      options: [
        { t: '<code>202 Accepted</code> with a notification id, after enqueueing', ok: true, why: 'The caller learns it was accepted durably, not that it was delivered.' },
        { t: '<code>200 OK</code> after the provider confirms delivery', why: 'Ties the caller to the provider’s latency and outages.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do you avoid sending twice when a worker crashes after calling the provider but before acking the job?',
      options: [
        { t: 'Idempotency key per notification: record “sent” and skip repeats; pass the key to the provider too', ok: true, why: 'At-least-once delivery + idempotent processing = effectively once.' },
        { t: 'Ack the job before sending', why: 'Then a crash loses the notification entirely (at-most-once).' },
      ],
    },
    {
      type: 'multi',
      q: 'What belongs in the notification record?',
      options: [
        { t: 'notification id (idempotency key)', ok: true },
        { t: 'user id, channel, template + params', ok: true },
        { t: 'status (queued / sent / failed) and attempts', ok: true },
        { t: 'The user’s password', why: 'Never needed, never stored here.' },
      ],
    },
  ],

  design: {
    intro: 'Accept <b>1,500 notify requests/s</b> with API p99 ≤ 100ms, deliver within 30s, and never double-send.',
    palette: ['queue', 'worker', 'kv', 'app', 'lb', 'cache'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 220, label: 'Services + users', locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 220, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 520, y: 220, cfg: { n: 5 } },
        { id: 'prefs', type: 'kv', x: 760, y: 100, cfg: { n: 3 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'prefs']],
    },
    scenario: { rps: 3000, read: 0.5, ticks: 60, job: true, jobMs: 300, workerStore: true },
    slo: { p99: 100, err: 0.001, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 2100,
    hints: [
      'App → Queue → Workers. The API returns as soon as the job is queued.',
      'Workers record each send in the key-value store (wire Workers → KV store).',
      '1,500 sends/s ÷ ~100 per worker ≈ 15 at 100%; ~22 for headroom, or fewer with autoscale.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> the email provider slows to <b>3×</b> for 15s. At <b>40s</b> three workers crash mid-send.',
    events: [
      { at: 15, kind: 'slow', target: 'worker', x: 3, dur: 15, label: 'Provider slowdown: sends take 3×' },
      { at: 40, kind: 'kill', target: 'worker', count: 3, label: 'Three workers crashed mid-send' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999, lag: 15, dupes: 0 },
    rules: ['asyncWork', 'durableWrites', 'idempotent', 'noSPOF'],
    hints: [
      'Turn on <b>Autoscale on backlog</b>: the pool grows while the provider is slow.',
      'Turn on <b>Idempotent jobs</b>: crashed sends are redelivered and must not go out twice.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 220, label: 'Services + users' },
      { id: 'lb', type: 'lb', x: 300, y: 220, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 220, cfg: { n: 5 } },
      { id: 'prefs', type: 'kv', x: 760, y: 100, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 760, y: 340, cfg: { n: 2 } },
      { id: 'send', type: 'worker', x: 990, y: 340, cfg: { n: 20, auto: true, dedupe: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'prefs'], ['app', 'q'], ['q', 'send'], ['send', 'prefs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 220, label: 'Services + users' },
      { id: 'lb', type: 'lb', x: 300, y: 220, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 220, cfg: { n: 5 } },
      { id: 'prefs', type: 'kv', x: 760, y: 100, cfg: { n: 3 } },
      { id: 'send', type: 'worker', x: 760, y: 340, cfg: { n: 25 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'prefs'], ['app', 'send'], ['send', 'prefs']],
  },

  debrief: {
    summary: 'Accept fast, deliver async: validate, store the notification, enqueue, return 202. Workers per channel call providers with timeouts, retries with backoff and idempotency keys. Autoscale on queue lag and keep a dead-letter queue for failures.',
    tradeoffs: [
      { title: 'One queue vs a queue per channel', a: 'One queue: simple, but a slow SMS provider delays emails behind it.', b: 'Per channel (and per priority): isolation; OTP codes never wait behind newsletters.' },
      { title: 'Retry policy', a: 'Immediate retries: fast recovery, risk hammering a struggling provider.', b: 'Exponential backoff + jitter + dead-letter queue.' },
      { title: 'Exactly once?', a: 'True exactly-once delivery is not possible across a provider boundary.', b: 'At-least-once + idempotency keys (yours and the provider’s) gives effectively-once.' },
      { title: 'Respect the user', a: 'Send everything immediately.', b: 'Preferences, quiet hours, rate caps and batching (digest) per user.' },
    ],
    interview: [
      'Clarify channels, volume, latency to deliver, priorities, preferences.',
      'API: POST /notify → 202 + id. Store record, enqueue.',
      'Workers per channel with provider timeouts, retries, backoff, DLQ.',
      'Idempotency key per notification to avoid duplicates on retries.',
      'Scale on queue lag; isolate channels/priorities; track status for the inbox.',
    ],
  },

  card: {
    id: 'notifications',
    front: 'Notification system: the shape?',
    back: 'API stores the notification and enqueues it (202). Per-channel queues → worker pools → providers, with timeouts, backoff retries, a DLQ, and idempotency keys so redeliveries never double-send. Autoscale on lag; respect user preferences.',
  },
});
