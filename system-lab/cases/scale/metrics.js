/* Heavy scale · Metrics & logging — stream ingestion into a time-series DB, buffered for incidents. */
Lab.registerCase({
  id: 'metrics',
  world: 'scale',
  title: 'Metrics & logging',
  icon: '📈',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Every server runs an agent that ships metrics (CPU, latency, error counts) to your platform. Engineers query dashboards. During an incident, volume doubles exactly when people need the dashboards most.',
    functional: ['Ingest metric points from agents', 'Query recent metrics for dashboards'],
    nonFunctional: ['Ingest p99 ≤ 100ms', 'Errors ≤ 0.1%', 'Points visible within 60s', 'Never drop data during an incident'],
    numbers: [['Points', '~60,000/s'], ['Dashboard queries', '~1%'], ['One TSDB node', '~40,000 points/s'], ['One SQL primary', '~800 writes/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Raw storage per day at 60,000 points/s × 16 bytes per point, in GB?',
      unit: 'GB/day', min: 1, max: 10000, log: true, answer: 83, tol: 0.3,
      work: '60,000 × 86,400 ≈ 5.2B points × 16 B ≈ <b>83 GB/day</b>, much less after compression (TSDBs get ~1–2 bytes/point).',
    },
    {
      type: 'choice',
      q: 'Why not insert each point into a SQL table?',
      options: [
        { t: '60,000 indexed row inserts/s is ~75 SQL primaries’ worth, and range scans over billions of rows are slow', ok: true, why: 'Time-series DBs append in compressed blocks per series and scan time ranges fast.' },
        { t: 'SQL cannot store numbers', why: 'It can. The problem is write rate and scan cost.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Why put a stream between ingestion and storage?',
      options: [
        { t: 'It buffers spikes, lets storage fall behind briefly without losing data, and lets several consumers read the same points', ok: true, why: 'Storage, alerting and archiving each consume the stream at their own pace.' },
        { t: 'Streams make queries faster', why: 'Queries hit the TSDB; the stream protects ingestion.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do you keep years of metrics affordable?',
      options: [
        { t: 'Downsample: keep raw points for days, 1-minute rollups for months, 1-hour rollups for years', ok: true, why: 'Old dashboards do not need per-second detail.' },
        { t: 'Keep every raw point forever', why: 'Storage grows without bound for data nobody zooms into.' },
      ],
    },
    {
      type: 'choice',
      q: 'What usually kills a metrics system?',
      options: [
        { t: 'High cardinality: a label like user_id creates millions of separate series', ok: true, why: 'Each unique label set is its own series with its own index entry.' },
        { t: 'Too few dashboards', why: 'Not a scaling problem.' },
      ],
    },
  ],

  design: {
    intro: 'Ingest <b>~60,000 points/s</b> with p99 ≤ 100ms; make them queryable within 60s. Incidents double the volume.',
    palette: ['lb', 'app', 'queue', 'worker', 'tsdb', 'sql', 'kv', 'cache'],
    start: {
      nodes: [{ id: 'agents', type: 'client', x: 80, y: 240, label: 'Agents + dashboards', locked: true }],
      wires: [],
    },
    scenario: { rps: 60000, read: 0.01, ticks: 60, readStore: ['tsdb'], job: true, workerStore: true, capScale: { app: 10, worker: 50, lb: 2 } },
    slo: { p99: 100, err: 0.001, availability: 0.999, lag: 60 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 3000,
    hints: [
      'Agents → LB → App (ingest) → <b>Queue</b> (stream) → Workers → <b>Time-series DB</b>.',
      'Dashboards read through App → Cache → Time-series DB.',
      'The stream must take the incident volume: ~120,000 points/s needs 4–5 brokers, and the front door 3 load balancers.',
    ],
  },

  chaos: {
    intro: 'An incident at <b>15s</b>: every service logs and emits more, <b>2×</b> volume for 20s. At <b>40s</b> a TSDB node dies.',
    events: [
      { at: 15, kind: 'spike', x: 2, dur: 20, ramp: 3, label: 'Incident: 2× metric volume' },
      { at: 40, kind: 'kill', target: 'tsdb', count: 1, label: 'TSDB node crashed' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999, lag: 60 },
    rules: ['asyncWork', 'durableWrites', 'noSPOF'],
    hints: [
      'Ingestion must never reject points in an incident: size the stream for 2×.',
      'Workers can fall behind briefly; autoscale them to catch up within 60s.',
    ],
  },

  reference: {
    nodes: [
      { id: 'agents', type: 'client', x: 80, y: 240, label: 'Agents + dashboards' },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 3 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 9, auto: true } },
      { id: 'cache', type: 'cache', x: 720, y: 100, cfg: { n: 2, size: 'S' } },
      { id: 'q', type: 'queue', x: 720, y: 380, cfg: { n: 5 } },
      { id: 'writer', type: 'worker', x: 940, y: 380, cfg: { n: 16, auto: true } },
      { id: 'tsdb', type: 'tsdb', x: 1160, y: 240, cfg: { n: 3 } },
    ],
    wires: [['agents', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'tsdb'], ['app', 'q'], ['q', 'writer'], ['writer', 'tsdb']],
  },
  naive: {
    nodes: [
      { id: 'agents', type: 'client', x: 80, y: 240, label: 'Agents + dashboards' },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 9 } },
      { id: 'db', type: 'sql', x: 740, y: 240, cfg: { replicas: 1, shards: 8 } },
    ],
    wires: [['agents', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Ingest through a stateless tier into a durable stream, write to a time-series database in batches, and serve dashboards from the TSDB (with a cache). Size the stream for incident volume, downsample for retention, and police label cardinality.',
    tradeoffs: [
      { title: 'Push vs pull collection', a: 'Push (agents send): works behind NAT, easy for short-lived jobs.', b: 'Pull (scraper polls targets): central control, knows when a target is down.' },
      { title: 'Retention tiers', a: 'Raw for days, rollups for months/years: cheap.', b: 'Raw forever: maximum detail, huge cost.' },
      { title: 'Metrics vs logs', a: 'Metrics: numbers per series, cheap to aggregate.', b: 'Logs: full events, expensive to index; sample and tier them.' },
      { title: 'Backpressure', a: 'Buffer in the stream; drop low-priority data first if it fills.', b: 'Reject at ingest: protects storage, loses data when you need it most.' },
    ],
    interview: [
      'Clarify: points/s, series cardinality, query patterns, retention, alerting latency.',
      'Pipeline: agents → ingest tier → stream (partitioned by series) → writers → TSDB.',
      'Storage: per-series compressed blocks, downsampling, tiering to object storage.',
      'Queries: recent from TSDB (+ cache); alerting as a separate stream consumer.',
      'Protect it: cardinality limits, per-tenant quotas, incident headroom.',
    ],
  },

  card: {
    id: 'metrics',
    front: 'Metrics pipeline shape?',
    back: 'Agents → stateless ingest → durable stream (sized for incident spikes) → batch writers → time-series DB (compressed per-series blocks); dashboards query the TSDB through a cache; downsample for long retention; cap label cardinality.',
  },
});
