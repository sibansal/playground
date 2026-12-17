/* Foundations · Availability math — nines multiply, redundancy adds them back. */
Lab.registerCase({
  id: 'nines',
  world: 'foundations',
  title: 'Availability math',
  icon: '🛟',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A clinic booking site promises <b>99.95% availability</b> (about 22 minutes of downtime a month). Today it runs one of everything, and the math says that cannot work.',
    functional: ['Browse open slots (90% reads)', 'Book an appointment (10% writes)'],
    nonFunctional: ['Availability ≥ 99.95%', 'p99 latency ≤ 150ms', 'Errors ≤ 0.1%', 'Survive any single crash'],
    numbers: [['Load balancer', '99.95% each'], ['App instance', '99% each'], ['Database copy', '99.5% each']],
  },

  predict: [
    {
      type: 'estimate',
      q: 'A request needs the LB (99.95%), one app server (99%) and the DB (99.5%). Overall availability, in %?',
      unit: '%', min: 90, max: 100, step: 0.01, answer: 98.45, tol: 0.003,
      work: '0.9995 × 0.99 × 0.995 ≈ 0.9845 → <b>98.45%</b>. Serial parts multiply, so the whole is worse than its weakest part.',
    },
    {
      type: 'estimate',
      q: 'Two app instances behind a load balancer, each 99% available. Chance at least one is up, in %?',
      unit: '%', min: 90, max: 100, step: 0.001, answer: 99.99, tol: 0.0005,
      work: '1 − (1 − 0.99)² = 1 − 0.0001 = <b>99.99%</b>. Parallel copies add nines.',
    },
    {
      type: 'choice',
      q: 'How much downtime per month is 99.9%?',
      options: [
        { t: '~43 minutes', ok: true, why: '0.1% of ~43,200 minutes. 99.99% is ~4.3 minutes; 99.999% is ~26 seconds.' },
        { t: '~4 hours', why: 'That is closer to 99.5%.' },
        { t: '~4 minutes', why: 'That is 99.99%.' },
      ],
    },
    {
      type: 'choice',
      q: 'Which change helps availability the most here?',
      options: [
        { t: 'Buying a faster single database server', why: 'Faster does not mean more available: it can still crash.' },
        { t: 'Adding a spare to every hop on the path (LB, app, DB)', ok: true, why: 'Every serial hop without a spare caps the whole system.' },
        { t: 'Adding a cache only', why: 'Helps reads and latency, but writes still need every hop.' },
      ],
    },
  ],

  design: {
    intro: 'Every hop is a single copy. Add spares until availability reaches <b>99.95%</b>, then press <b>Run</b>.',
    palette: ['lb', 'app', 'sql'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 1 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 1 } },
        { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 0, shards: 1 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
    },
    scenario: { rps: 1200, read: 0.9, ticks: 60, capScale: { app: 2 } },
    slo: { p99: 150, err: 0.001, availability: 0.9995 },
    rules: [],
    budget: 1000,
    hints: [
      'Give the load balancer 2 instances.',
      'Run 2+ app instances. The LB in front lets either one serve.',
      'Add a database replica: reads survive and writes can fail over.',
    ],
  },

  chaos: {
    intro: 'Bad day: an app instance dies at <b>15s</b>, a load balancer instance at <b>25s</b>, and the database primary at <b>40s</b>.',
    events: [
      { at: 15, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' },
      { at: 25, kind: 'kill', target: 'lb', count: 1, label: 'Load balancer instance crashed' },
      { at: 40, kind: 'killPrimary', target: 'db', failover: 3, label: 'DB primary died: failing over' },
    ],
    slo: { p99: 250, err: 0.005, availability: 0.9995 },
    rules: ['noSPOF'],
    hints: [
      'After a crash, the survivors carry all the load: plan for N+1.',
      'Writes pause during DB failover (~3s). With a replica, that is a blip instead of an outage.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 3 } },
      { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 1 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 4 } },
      { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 0, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Availability multiplies along a request’s path, so every serial hop needs a spare. Redundancy turns 99% parts into 99.99% groups. Then plan capacity so the survivors can carry the load after a crash.',
    tradeoffs: [
      { title: 'Active-active vs active-passive', a: 'Active-active: all copies serve; no idle cost, failover is instant.', b: 'Active-passive: a standby waits; simpler state, but failover takes time and the spare idles.' },
      { title: 'More nines vs cost', a: 'Each extra nine roughly needs another layer of redundancy (zones, regions).', b: 'Match the target to the business: 99.9% is fine for many internal tools.' },
      { title: 'Multi-AZ vs multi-region', a: 'Multi-AZ: survives a data-center failure with low latency between copies.', b: 'Multi-region: survives a region outage, but cross-region latency and consistency get hard.' },
    ],
    interview: [
      'Convert the target into downtime: 99.95% ≈ 22 min/month.',
      'Multiply serial hops; use 1 − (1 − a)ⁿ for redundant groups.',
      'Remove single points of failure hop by hop: LB pair, N+1 app, DB replica with failover.',
      'Mention health checks, zones, and that deploys and config changes cause most outages.',
    ],
  },

  card: {
    id: 'nines',
    front: 'How do you compute a system’s availability?',
    back: 'Serial hops multiply: 0.9995 × 0.99 × 0.995 ≈ 98.45%. Redundant copies combine as 1 − (1 − a)ⁿ: two 99% servers → 99.99%. Give every hop a spare and size for N+1.',
  },
});
