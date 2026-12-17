/* Correctness · Ticket booking — never oversell; queue the flash-sale crowd. */
Lab.registerCase({
  id: 'booking',
  world: 'correct',
  title: 'Ticket booking',
  icon: '🎟️',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Concert tickets go on sale at 10:00. Fans browse the seat map, then try to book seats. Every seat can be sold <b>exactly once</b>, and at 10:00 the booking rate jumps 4×.',
    functional: ['Browse the seat map', 'Book a seat (hold, then confirm)', 'Know within a minute if you got it'],
    nonFunctional: ['p99 ≤ 150ms', 'Errors ≤ 0.1%', 'Zero oversold seats', 'Booking result within 60s'],
    numbers: [['Traffic', '5,000 req/s (10% bookings)'], ['At the sale start', '4× bookings'], ['SQL primary', '~800 writes/s'], ['One booking worker', '~100 bookings/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Booking attempts per second during the rush (500/s × 4)?',
      unit: 'bookings/s', min: 100, max: 10000, log: true, answer: 2000, tol: 0.2,
      work: '500 × 4 = <b>2,000/s</b>, 2.5× what one primary can write. And they all hit the same event’s rows.',
    },
    {
      type: 'choice',
      q: 'Why can’t you just add shards for one concert?',
      options: [
        { t: 'All bookings for one event touch the same seats: it is one hot key, and splitting it breaks “sell each seat once”', ok: true, why: 'Shards help many events; one hot event needs a queue (and short holds), not more shards.' },
        { t: 'Shards are too expensive', why: 'Cost is not the blocker. Contention on the same rows is.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Two fans click the same seat at the same millisecond. How does only one win?',
      options: [
        { t: 'A transaction: <code>UPDATE seats SET holder = ? WHERE id = ? AND holder IS NULL</code>; whoever updates 1 row wins', ok: true, why: 'The database serializes the conditional write. The loser updates 0 rows.' },
        { t: 'Read the seat, see it is free, then write', why: 'Both read “free” and both write: oversold.' },
        { t: 'Last write wins', why: 'That is exactly how seats get sold twice.' },
      ],
    },
    {
      type: 'choice',
      q: 'A fan holds a seat but never pays. What happens?',
      options: [
        { t: 'Holds expire after a few minutes and the seat returns to the pool', ok: true, why: 'Short holds keep inventory moving; payment confirms the hold.' },
        { t: 'The seat stays held forever', why: 'Abandoned carts would lock up the whole venue.' },
      ],
    },
    {
      type: 'choice',
      q: 'What is a virtual waiting room?',
      options: [
        { t: 'Bookings join a queue and are processed at the rate the database can safely handle; fans get their result in seconds', ok: true, why: 'The queue turns a 4× stampede into a steady stream instead of timeouts.' },
        { t: 'A page that says “try again later”', why: 'That just makes everyone retry, harder.' },
      ],
    },
  ],

  design: {
    intro: 'Serve the seat map and accept <b>500 bookings/s</b> (2,000/s at the rush). Never sell a seat twice.',
    palette: ['lb', 'app', 'cache', 'sql', 'kv', 'queue', 'worker'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Fans', locked: true }],
      wires: [],
    },
    scenario: { rps: 5000, read: 0.9, ticks: 60, job: true, workerStore: true, capScale: { app: 2 } },
    slo: { p99: 150, err: 0.001, availability: 0.999, lag: 60 },
    rules: ['strongWrites', 'durableWrites'],
    budget: 2000,
    hints: [
      'Seat map: App → Cache → SQL. Bookings: App → Queue → Workers → SQL (the waiting room).',
      'Seats live in SQL: conditional updates in transactions mean a seat is sold once.',
      'Workers drain at a rate SQL can take: ~7 workers × 100/s stays under ~800 writes/s.',
    ],
  },

  chaos: {
    intro: 'Sale opens at <b>15s</b>: bookings jump <b>4×</b> for 15s. At <b>40s</b> a booking worker crashes mid-booking.',
    events: [
      { at: 15, kind: 'burst', x: 4, dur: 15, ramp: 2, label: 'Sale opens: 4× bookings' },
      { at: 40, kind: 'kill', target: 'worker', count: 1, label: 'Booking worker crashed mid-booking' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999, lag: 60, dupes: 0 },
    rules: ['strongWrites', 'durableWrites', 'idempotent', 'noSPOF'],
    hints: [
      'Inline bookings would push 2,000 writes/s at a database that takes ~800. Queue them.',
      'A redelivered booking must not book a second seat: make jobs idempotent.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Fans' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 5 } },
      { id: 'map', type: 'cache', x: 760, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'seats', type: 'sql', x: 1000, y: 200, cfg: { replicas: 1, shards: 1 } },
      { id: 'q', type: 'queue', x: 760, y: 380, cfg: { n: 2 } },
      { id: 'book', type: 'worker', x: 1000, y: 400, cfg: { n: 7, dedupe: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'map'], ['map', 'seats'], ['app', 'q'], ['q', 'book'], ['book', 'seats']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Fans' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 5 } },
      { id: 'map', type: 'cache', x: 760, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'seats', type: 'kv', x: 1000, y: 240, cfg: { n: 3, cons: 'one' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'map'], ['map', 'seats'], ['app', 'seats']],
  },

  debrief: {
    summary: 'Inventory needs strong consistency: conditional updates in a transactional store so each seat is sold once, short holds that expire, and a queue (virtual waiting room) that meters a stampede down to what the database can safely write.',
    tradeoffs: [
      { title: 'Pessimistic vs optimistic locking', a: 'SELECT … FOR UPDATE: simple, but locks pile up under contention.', b: 'Conditional UPDATE / version check: no long locks, losers retry or pick another seat.' },
      { title: 'Waiting room vs first-come free-for-all', a: 'Queue: fair, predictable load, a short wait.', b: 'Free-for-all: timeouts, retries, angry fans, oversell risk if anything is eventually consistent.' },
      { title: 'Seat-level vs count-level inventory', a: 'Assigned seats: one row per seat.', b: 'General admission: one counter per section, decremented atomically.' },
    ],
    interview: [
      'Clarify: assigned seats or GA, hold time, expected peak, fairness rules.',
      'Data: seats table in SQL; conditional UPDATE in a transaction; holds with expiry.',
      'Peak: waiting room queue → workers at a safe rate; seat map from a cache.',
      'Idempotency: one booking per request id; payment confirms the hold.',
      'Extras: bots (rate limits, CAPTCHAs), per-user caps, releasing expired holds.',
    ],
  },

  card: {
    id: 'booking',
    front: 'How do you never oversell?',
    back: 'Seats in a transactional store; book with a conditional write (UPDATE … WHERE holder IS NULL): exactly one wins. Holds expire; payment confirms. Meter flash-sale stampedes through a queue (waiting room) at a rate the DB can take; jobs idempotent.',
  },
});
