/* Correctness · Job scheduler — durable jobs, at-least-once execution, no single scheduler. */
Lab.registerCase({
  id: 'scheduler',
  world: 'correct',
  title: 'Job scheduler',
  icon: '⏰',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Teams submit jobs (“send this report at 09:00”, “retry this export”) and check their status. Every job must run <b>at least once</b>, as close to its due time as possible, and its effects must not happen twice.',
    functional: ['Submit a job with a due time', 'Run due jobs on a worker fleet', 'Check job status'],
    nonFunctional: ['API p99 ≤ 100ms', 'Errors ≤ 0.5%', 'Jobs start within 30s of due', 'No job lost; no double effects'],
    numbers: [['Traffic', '2,000 req/s (20% submissions)'], ['Job runtime', '~2s'], ['One worker', '~50 jobs/s (concurrent)'], ['SQL primary', '~1,200 writes/s (small rows)']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Jobs submitted per second (2,000 req/s × 20%)?',
      unit: 'jobs/s', min: 10, max: 10000, log: true, answer: 400, tol: 0.2,
      work: '2,000 × 0.2 = <b>400 jobs/s</b>.',
    },
    {
      type: 'estimate',
      q: 'Workers for 400 jobs/s at ~50 each, ~70% busy?',
      unit: 'workers', min: 1, max: 50, step: 1, answer: 12, accept: [11, 13],
      work: '400 ÷ (50 × 0.7) ≈ <b>12 workers</b>.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Who decides that a job is due and hands it to a worker?',
      options: [
        { t: 'A scheduler that holds a lease (leader election); if it dies, another takes over', ok: true, why: 'One active scheduler at a time avoids double dispatch; the lease makes failover automatic.' },
        { t: 'Every app server scans the table and runs what it finds', why: 'Several servers pick the same job at once unless they coordinate.' },
        { t: 'A cron job on one machine', why: 'That machine is a single point of failure.' },
      ],
    },
    {
      type: 'choice',
      q: 'Workers claim jobs from the table. How do two workers avoid claiming the same one?',
      options: [
        { t: '<code>SELECT … FOR UPDATE SKIP LOCKED</code> (or a conditional update to “claimed by me, until T”)', ok: true, why: 'Each worker grabs different rows; an expired claim makes the job claimable again.' },
        { t: 'Workers pick random jobs', why: 'Random still collides, and some jobs starve.' },
      ],
    },
    {
      type: 'choice',
      q: 'A worker dies halfway through a job. What happens?',
      options: [
        { t: 'Its lease (visibility timeout) expires; the job runs again elsewhere, so the job must be idempotent', ok: true, why: 'At-least-once execution + idempotent jobs = no lost jobs and no double effects.' },
        { t: 'The job is marked failed forever', why: 'A crash is not the job’s fault. Retry it.' },
      ],
    },
  ],

  design: {
    intro: 'Accept <b>400 jobs/s</b>, store them durably, and run them on time on a worker fleet. Status reads hit the job table.',
    palette: ['lb', 'app', 'sql', 'kv', 'queue', 'worker', 'cache'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Teams', locked: true }],
      wires: [],
    },
    scenario: { rps: 2000, read: 0.8, ticks: 60, job: true, jobMs: 2000, workerStore: true, capScale: { worker: 0.5, sql: 1.5 } },
    slo: { p99: 100, err: 0.005, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 2000,
    hints: [
      'LB → App → <b>SQL</b> (the job table: durable, transactional claims).',
      'App → Queue → Workers → SQL (workers mark jobs done).',
      '400 jobs/s ÷ ~50 per worker at ~70% ≈ 12 workers.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> four workers die mid-job. At <b>35s</b> the database primary fails over (3s).',
    events: [
      { at: 20, kind: 'kill', target: 'worker', count: 4, label: 'Four workers crashed mid-job' },
      { at: 35, kind: 'killPrimary', target: 'sql', failover: 3, label: 'DB primary died: failing over' },
    ],
    slo: { p99: 150, err: 0.015, availability: 0.999, lag: 30, dupes: 0 },
    rules: ['asyncWork', 'durableWrites', 'idempotent', 'noSPOF'],
    hints: [
      'Jobs on dead workers run again: make them idempotent.',
      'A database replica turns the primary failure into a 3-second blip.',
      'Autoscale workers so the backlog from the failover drains quickly.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Teams' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 4 } },
      { id: 'jobs', type: 'sql', x: 980, y: 140, cfg: { replicas: 1, shards: 1 } },
      { id: 'q', type: 'queue', x: 760, y: 380, cfg: { n: 2 } },
      { id: 'run', type: 'worker', x: 980, y: 380, cfg: { n: 12, auto: true, dedupe: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'jobs'], ['app', 'q'], ['q', 'run'], ['run', 'jobs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Teams' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 4 } },
      { id: 'jobs', type: 'sql', x: 980, y: 140, cfg: { replicas: 0, shards: 1 } },
      { id: 'run', type: 'worker', x: 760, y: 380, cfg: { n: 16 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'jobs'], ['app', 'run'], ['run', 'jobs']],
  },

  debrief: {
    summary: 'Durable job table as the source of truth, a leader-elected scheduler (lease) that enqueues due jobs, a worker fleet that claims jobs with leases/visibility timeouts, and idempotent jobs so at-least-once execution never doubles effects.',
    tradeoffs: [
      { title: 'DB polling vs timer service', a: 'Poll the table for due jobs (indexed by due time): simple, a little latency.', b: 'Timing wheel / delay queue: precise, more moving parts.' },
      { title: 'Leader election', a: 'Lease in a coordination service (etcd/ZooKeeper) or a DB row with expiry.', b: 'Shard the schedule so several schedulers each own a range: no single leader bottleneck.' },
      { title: 'Retries', a: 'Fixed retries: simple.', b: 'Exponential backoff + max attempts + dead-letter for poison jobs.' },
      { title: 'Exactly once?', a: 'Not achievable in general.', b: 'At-least-once + idempotency keys (or transactional outbox) = effectively once.' },
    ],
    interview: [
      'Clarify: job volume, timing precision, recurring jobs, priorities, max runtime.',
      'Store: jobs table (id, due_at, status, attempts, lease_until) indexed by due_at.',
      'Scheduler: leader-elected (lease) or sharded; enqueues due jobs.',
      'Workers: claim with leases/visibility timeouts; heartbeat long jobs; idempotent effects.',
      'Failure: lease expiry → re-run; DLQ; metrics on lag and failure rate.',
    ],
  },

  card: {
    id: 'scheduler',
    front: 'Distributed job scheduler essentials?',
    back: 'Durable jobs table (indexed by due time) → leader-elected (lease) scheduler enqueues due jobs → workers claim with leases/visibility timeouts → retries with backoff + DLQ. At-least-once by design, so every job must be idempotent.',
  },
});
