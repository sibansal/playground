/* Foundations · Queues & async work — get slow work out of the request path. */
Lab.registerCase({
  id: 'queues',
  world: 'foundations',
  title: 'Queues & async work',
  icon: '📬',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A design-sharing app gets <b>2,000 requests/s</b>. Every upload (20% of traffic) must be resized into three sizes, which takes <b>400ms</b>. Right now the app does the resizing while the user waits.',
    functional: ['Browse designs (80% reads)', 'Upload a design (20% writes)', 'Resize each upload to 3 sizes'],
    nonFunctional: ['p99 latency ≤ 150ms', 'Errors ≤ 0.1%', 'Resized images ready within 10s', 'Never resize the same upload twice'],
    numbers: [['Uploads', '400/s'], ['Resize job', '~400ms'], ['One worker', '~50 jobs/s']],
  },

  predict: [
    {
      type: 'choice',
      q: 'Uploads take 400ms because the app resizes inline. What does a queue change for the user?',
      options: [
        { t: 'The upload returns in a few ms; resizing happens in the background', ok: true, why: 'The app only records the upload and enqueues a job. Workers do the slow part.' },
        { t: 'Resizing gets faster', why: 'Each resize still takes 400ms. The user just stops waiting for it.' },
        { t: 'Nothing: queues only help writes', why: 'This is a write. The queue takes the slow work out of the request.' },
      ],
    },
    {
      type: 'estimate',
      q: '400 jobs/s, ~50 jobs/s per worker, aiming for ~70% busy. How many workers?',
      unit: 'workers', min: 1, max: 40, step: 1, answer: 12, accept: [11, 13],
      work: '400 ÷ (50 × 0.7) ≈ 11.4 → <b>12 workers</b>. Autoscale adds more when a burst fills the queue.',
    },
    {
      type: 'choice',
      q: 'A worker crashes mid-job. The queue hands the job to another worker. What could go wrong?',
      options: [
        { t: 'The job runs twice (e.g. two thumbnails, two emails)', ok: true, why: 'Queues deliver at least once. Make jobs idempotent: a retry with the same key is skipped.' },
        { t: 'The job is lost forever', why: 'A durable queue keeps the job until a worker acknowledges it.' },
        { t: 'The queue deletes all jobs', why: 'Unacknowledged jobs simply become visible again.' },
      ],
    },
    {
      type: 'choice',
      q: 'Uploads triple for 15 seconds. Workers can only do 600 jobs/s. What happens?',
      options: [
        { t: 'Uploads start failing', why: 'The queue accepts them. That is the point of a buffer.' },
        { t: 'The backlog grows, then drains once the burst ends', ok: true, why: 'Backpressure lands in the queue as lag. Autoscaling workers shortens it.' },
      ],
    },
  ],

  design: {
    intro: 'Take resizing out of the request. Build <b>App → Queue → Workers → Object storage</b>, then press <b>Run</b>.',
    palette: ['queue', 'worker', 'obj', 'app', 'lb', 'kv'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 200, locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 200, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 520, y: 200, cfg: { n: 6 } },
        { id: 'meta', type: 'kv', x: 760, y: 80, cfg: { n: 3 } },
        { id: 'resize', type: 'worker', x: 760, y: 320, cfg: { n: 12 } },
        { id: 'files', type: 'obj', x: 1000, y: 320 },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'meta'], ['app', 'resize'], ['resize', 'files']],
    },
    scenario: { rps: 2000, read: 0.8, ticks: 60, job: true, jobMs: 400, capScale: { worker: 0.5 } },
    slo: { p99: 150, err: 0.001, availability: 0.999, lag: 10 },
    rules: ['asyncWork'],
    budget: 1800,
    hints: [
      'Delete the App → Workers wire: right now users wait 400ms for every resize.',
      'Add a <b>Queue</b>. Wire App → Queue and Queue → Workers.',
      '400 jobs/s ÷ 50 per worker at ~70% busy ≈ 12 workers.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> a campaign triples traffic for 15s. At <b>40s</b> two workers crash mid-job and their jobs are redelivered.',
    events: [
      { at: 15, kind: 'spike', x: 3, dur: 15, ramp: 4, label: 'Upload burst: 3× traffic' },
      { at: 40, kind: 'kill', target: 'worker', count: 2, label: 'Two workers crashed mid-job' },
    ],
    slo: { p99: 250, err: 0.005, availability: 0.999, lag: 10 },
    rules: ['asyncWork', 'idempotent', 'noSPOF'],
    hints: [
      'Turn on <b>Autoscale</b> for the app and the workers so both grow during the burst.',
      'Turn on <b>Idempotent jobs</b> so a redelivered job is not resized twice.',
      'A single broker is a single point of failure: give the queue 2.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 200 },
      { id: 'lb', type: 'lb', x: 300, y: 200, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 200, cfg: { n: 6, auto: true } },
      { id: 'meta', type: 'kv', x: 760, y: 80, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 760, y: 320, cfg: { n: 2 } },
      { id: 'resize', type: 'worker', x: 990, y: 320, cfg: { n: 12, auto: true, dedupe: true } },
      { id: 'files', type: 'obj', x: 1220, y: 320 },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'meta'], ['app', 'q'], ['q', 'resize'], ['resize', 'files']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 200 },
      { id: 'lb', type: 'lb', x: 300, y: 200, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 200, cfg: { n: 6 } },
      { id: 'meta', type: 'kv', x: 760, y: 80, cfg: { n: 3 } },
      { id: 'resize', type: 'worker', x: 760, y: 320, cfg: { n: 16 } },
      { id: 'files', type: 'obj', x: 1000, y: 320 },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'meta'], ['app', 'resize'], ['resize', 'files']],
  },

  debrief: {
    summary: 'If the user does not need the result to get a response, do it later: enqueue a job in milliseconds and let workers drain it. Size workers for the average, autoscale for bursts, make every job idempotent, and watch queue lag.',
    tradeoffs: [
      { title: 'Sync vs async', a: 'Sync: simple, the user gets the final result, but waits and fails with the slow part.', b: 'Async: fast responses and bursts absorbed, but results arrive later and need status/notifications.' },
      { title: 'At-least-once vs at-most-once', a: 'At-least-once: nothing is lost, but jobs can repeat, so make them idempotent.', b: 'At-most-once: no repeats, but a crash can drop jobs.' },
      { title: 'Queue vs log (stream)', a: 'Queue: each job to one worker, deleted when done.', b: 'Log (stream): many consumers replay the same events; ordering per partition.' },
      { title: 'Retries', a: 'Immediate retries: fast recovery, risk of a retry storm.', b: 'Exponential backoff + a dead-letter queue for poison jobs.' },
    ],
    interview: [
      'Spot work the response does not need: emails, resizing, fan-out, reports.',
      'Draw: app → queue → worker pool → store; the API returns a job id or status.',
      'Size: jobs/s ÷ jobs per worker at ~70%; autoscale on queue depth.',
      'Correctness: at-least-once delivery, idempotency keys, dead-letter queue, backoff.',
      'Watch: queue depth and age of the oldest message (lag).',
    ],
  },

  card: {
    id: 'queues',
    front: 'When do you put a queue in front of work?',
    back: 'When the user does not need the result in the response (email, resize, fan-out). The app enqueues in ms; workers drain at their own pace; the queue absorbs bursts as lag. Delivery is at-least-once, so jobs must be idempotent.',
  },
});
