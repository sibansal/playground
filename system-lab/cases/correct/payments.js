/* Correctness · Payments — a strongly consistent ledger, async charges, idempotency keys everywhere. */
Lab.registerCase({
  id: 'payments',
  world: 'correct',
  title: 'Payments',
  icon: '💳',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Checkout for an online store. When a customer pays, you record the payment in a ledger and charge their card through a bank gateway that takes <b>~800ms</b> and sometimes times out. A customer must <b>never be charged twice</b>.',
    functional: ['Create a payment (returns “pending” fast)', 'Charge the card via the bank gateway', 'Check payment status'],
    nonFunctional: ['API p99 ≤ 150ms', 'Errors ≤ 0.1%', 'Zero double charges', 'Ledger never loses or conflicts on a write'],
    numbers: [['Traffic', '1,500 req/s (30% new payments)'], ['Bank call', '~800ms'], ['One charge worker', '~100 charges/s'], ['SQL primary', '~1,200 ledger writes/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'New payments per second (1,500 req/s × 30%)?',
      unit: 'payments/s', min: 10, max: 10000, log: true, answer: 450, tol: 0.2,
      work: '1,500 × 0.3 = <b>450 payments/s</b>. Each makes two ledger writes (created, then charged): 900 writes/s, most of one primary.',
    },
    {
      type: 'estimate',
      q: 'Charge workers for 450 charges/s at ~100 each, ~70% busy?',
      unit: 'workers', min: 1, max: 50, step: 1, answer: 7, accept: [6, 8],
      work: '450 ÷ (100 × 0.7) ≈ <b>7 workers</b>.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'The customer’s app retries <code>POST /payments</code> after a timeout. How do you avoid a second payment?',
      options: [
        { t: 'The client sends an <code>Idempotency-Key</code>; the server stores it with the result and returns the same result on a repeat', ok: true, why: 'Same key → same payment, however many times it is retried.' },
        { t: 'Ask users not to press the button twice', why: 'Networks retry on their own, and users will press it.' },
        { t: 'Reject any payment of the same amount within a minute', why: 'Blocks legitimate repeat purchases and misses retries after a minute.' },
      ],
    },
    {
      type: 'choice',
      q: 'Why a double-entry ledger (every movement as a debit and a matching credit)?',
      options: [
        { t: 'Balances are derived from immutable entries that must always sum to zero, so mistakes are detectable and auditable', ok: true, why: 'You never update a balance in place; you append entries and reconcile.' },
        { t: 'It is faster than a single balance column', why: 'It is about correctness and auditability, not speed.' },
      ],
    },
    {
      type: 'choice',
      q: 'A charge worker calls the bank, the bank charges the card, and the worker crashes before recording success. What happens next?',
      options: [
        { t: 'The job is redelivered; the worker must pass the same idempotency key to the bank so the bank returns the earlier result', ok: true, why: 'Idempotency has to hold across the boundary with the bank too.' },
        { t: 'The job is lost', why: 'A durable queue redelivers it.' },
        { t: 'The bank refunds automatically', why: 'It will not: you would have charged twice.' },
      ],
    },
  ],

  design: {
    intro: 'Accept <b>450 payments/s</b> with API p99 ≤ 150ms. Record each in a strongly consistent ledger; charge cards in the background. No double charges, ever.',
    palette: ['lb', 'app', 'sql', 'kv', 'queue', 'worker', 'cache'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Shoppers', locked: true }],
      wires: [],
    },
    scenario: { rps: 1500, read: 0.7, ticks: 60, job: true, jobMs: 800, workerStore: true, capScale: { sql: 1.5 } },
    slo: { p99: 150, err: 0.001, availability: 0.999, lag: 10, dupes: 0 },
    rules: ['strongWrites', 'asyncWork', 'idempotent', 'durableWrites'],
    budget: 2200,
    hints: [
      'LB → App → <b>SQL database</b> (the ledger; transactions, no conflicting writes).',
      'App → Queue → Workers (charge the card) → SQL (record the result). The API returns “pending” right away.',
      'Turn on <b>Idempotent jobs</b> on the workers.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> three charge workers crash mid-charge. At <b>30s</b> a flash sale doubles traffic for 15s.',
    events: [
      { at: 20, kind: 'kill', target: 'worker', count: 3, label: 'Three workers crashed mid-charge' },
      { at: 30, kind: 'spike', x: 2, dur: 15, ramp: 3, label: 'Flash sale: 2× payments' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999, lag: 15, dupes: 0 },
    rules: ['strongWrites', 'asyncWork', 'idempotent', 'durableWrites', 'noSPOF'],
    hints: [
      'Redelivered charges are only safe with idempotent jobs.',
      'The flash sale doubles ledger writes to ~1,800/s: more than one primary takes, so use 2 shards.',
      'Autoscale the app and the workers.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Shoppers' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 3, auto: true } },
      { id: 'ledger', type: 'sql', x: 980, y: 140, cfg: { replicas: 1, shards: 2 } },
      { id: 'q', type: 'queue', x: 760, y: 380, cfg: { n: 2 } },
      { id: 'charge', type: 'worker', x: 980, y: 380, cfg: { n: 7, auto: true, dedupe: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'ledger'], ['app', 'q'], ['q', 'charge'], ['charge', 'ledger']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Shoppers' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 3 } },
      { id: 'kv', type: 'kv', x: 760, y: 140, cfg: { n: 3, cons: 'one' } },
      { id: 'charge', type: 'worker', x: 760, y: 380, cfg: { n: 12 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv'], ['app', 'charge'], ['charge', 'kv']],
  },

  debrief: {
    summary: 'Correctness first: an append-only, double-entry ledger in a transactional store; idempotency keys on the API, on every job and on calls to the bank; charge asynchronously and report status. Exactly-once is an illusion built from at-least-once delivery plus idempotency.',
    tradeoffs: [
      { title: 'Sync vs async charge', a: 'Sync: the customer sees the final result, but waits on the bank and fails with it.', b: 'Async: fast “pending” response, status via polling/webhook, resilient to bank slowness.' },
      { title: 'SQL vs eventually consistent store', a: 'SQL: transactions, constraints, strong consistency. The default for money.', b: 'Eventually consistent stores need careful conflict handling: not worth it for a ledger.' },
      { title: 'Reconciliation', a: 'Trust your records.', b: 'Daily reconciliation against bank reports catches what retries and bugs miss.' },
      { title: 'Outbox pattern', a: 'Write the ledger row and enqueue in two steps: a crash between them loses the job.', b: 'Write an outbox row in the same transaction; a relay publishes it. No lost jobs.' },
    ],
    interview: [
      'Clarify: payment methods, sync vs async UX, currencies, refunds.',
      'API: POST /payments with Idempotency-Key → pending; GET status; webhooks.',
      'Ledger: double-entry, append-only, in SQL with transactions.',
      'Charging: outbox → queue → workers → bank with the same idempotency key; retries with backoff.',
      'Safety: reconciliation, audit logs, no double charges by construction.',
    ],
  },

  card: {
    id: 'payments',
    front: 'How do you avoid charging twice?',
    back: 'Idempotency keys end to end: the client sends one per payment; the API stores key → result; jobs carry it; the bank call reuses it. Ledger in SQL (double-entry, append-only); charge async from an outbox/queue; reconcile daily.',
  },
});
