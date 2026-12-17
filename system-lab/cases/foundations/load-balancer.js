/* Foundations · Load balancing — one server is never enough. */
Lab.registerCase({
  id: 'load-balancer',
  world: 'foundations',
  title: 'Load balancing',
  icon: '🔀',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Your study-notes app just got featured. Peak traffic jumped from 300 to <b>3,000 requests per second</b>, and your single server is melting.',
    functional: ['Serve notes pages (90% reads)', 'Save edits (10% writes)'],
    nonFunctional: ['p99 latency ≤ 150ms', 'Errors ≤ 0.1%', 'Availability ≥ 99.9%', 'Survive losing a server'],
    numbers: [['Peak traffic', '3,000 req/s'], ['One app instance', '~1,000 req/s'], ['Database', 'Primary + 1 replica (given)']],
  },

  predict: [
    {
      type: 'choice',
      q: 'One app server handles about 1,000 req/s. Peak is 3,000 req/s. What happens at peak?',
      options: [
        { t: 'Latency goes up a little, but every request is served', why: 'A server past 100% busy cannot catch up: the queue only grows.' },
        { t: 'Queues grow without limit and about 2 in 3 requests time out', ok: true, why: 'It can finish 1,000 of every 3,000 requests. The rest wait until they time out.' },
        { t: 'The database fails first', why: 'The database is fine at this load. The app server is the bottleneck.' },
      ],
    },
    {
      type: 'choice',
      q: 'You start 3 app servers, but users still connect to one server address. What changes?',
      options: [
        { t: 'Load spreads evenly across all 3', why: 'Nothing tells users about the other two servers.' },
        { t: 'Almost nothing: traffic still lands on one server', ok: true, why: 'You need something in front that spreads requests: a load balancer.' },
      ],
    },
    {
      type: 'order',
      q: 'Put a request’s path in order.',
      items: ['Users', 'Load balancer', 'App service', 'SQL database'],
    },
    {
      type: 'estimate',
      q: 'How many app instances keep each one about 70% busy at 3,000 req/s?',
      unit: 'instances', min: 1, max: 20, step: 1, answer: 5, accept: [4, 6],
      work: '3,000 ÷ (1,000 × 0.7) ≈ 4.3, so round up to <b>5</b>. Running at ~70% leaves headroom for spikes and for losing one server.',
    },
  ],

  design: {
    intro: 'Handle 3,000 req/s. Add a <b>load balancer</b> and enough <b>app instances</b>, then press <b>Run</b>.',
    palette: ['lb', 'app'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 90, y: 230, locked: true },
        { id: 'app1', type: 'app', x: 450, y: 230, cfg: { n: 1 } },
        { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 1, shards: 1 }, locked: true },
      ],
      wires: [['users', 'app1'], ['app1', 'db']],
    },
    scenario: { rps: 3000, read: 0.9, ticks: 60, profile: 'steady' },
    slo: { p99: 150, err: 0.001, availability: 0.999 },
    rules: [],
    budget: 1000,
    hints: [
      'Drag a <b>Load balancer</b> between Users and the App service: wire Users → LB → App.',
      'Select the App service and raise <b>Instances</b>. Each one serves ~1,000 req/s.',
      'Aim for ~70% busy: 3,000 ÷ 700 ≈ 5 instances.',
    ],
  },

  chaos: {
    intro: 'Real servers crash. At <b>20s</b> an app instance dies; at <b>35s</b> a load balancer instance dies. Keep serving.',
    events: [
      { at: 20, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' },
      { at: 35, kind: 'kill', target: 'lb', count: 1, label: 'Load balancer instance crashed' },
    ],
    slo: { p99: 250, err: 0.005, availability: 0.999 },
    rules: ['noSPOF'],
    hints: [
      'With one load balancer instance, the LB itself is a single point of failure: give it 2.',
      'After losing one app instance, can the rest still carry 3,000 req/s? Plan for N+1.',
      'Autoscale also works: it boots replacements, but they take a few seconds.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 90, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app1', type: 'app', x: 560, y: 230, cfg: { n: 5 } },
      { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app1'], ['app1', 'db']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 90, y: 230 },
      { id: 'app1', type: 'app', x: 450, y: 230, cfg: { n: 3 } },
      { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'app1'], ['app1', 'db']],
  },

  debrief: {
    summary: 'Scale out, not up: put stateless app instances behind a load balancer, size for N+1 at ~60–70% busy, and give the LB a spare too.',
    tradeoffs: [
      { title: 'Round robin vs least connections', a: 'Round robin: simple, fine when requests cost about the same.', b: 'Least connections: better when some requests are slow (uploads, reports).' },
      { title: 'L4 vs L7 load balancing', a: 'L4 (TCP): very fast, cannot see URLs or headers.', b: 'L7 (HTTP): routes by path or header, terminates TLS, costs more CPU.' },
      { title: 'Sticky sessions vs stateless', a: 'Sticky: easy for old apps that keep sessions in memory, but a crash logs users out and load gets uneven.', b: 'Stateless + shared session store: any instance serves anyone, so scaling and failover just work.' },
      { title: 'Headroom vs cost', a: 'Run hot (90%): cheaper, but latency spikes and one crash causes an outage.', b: 'Run at ~65% with N+1: costs a bit more, survives a crash and a spike.' },
    ],
    interview: [
      'Clarify: peak QPS, read/write mix, latency and availability targets.',
      'Estimate: 3,000 req/s ÷ ~1,000 per instance → 3 at 100%, 5 at ~65%.',
      'Draw: Users → LB (×2) → stateless app tier (×5) → DB primary + replica.',
      'Failure: health checks pull dead instances; N+1 absorbs one loss; LB pair removes the SPOF.',
      'Grow: autoscale on CPU or QPS; mention L7 routing and connection draining for deploys.',
    ],
  },

  card: {
    id: 'lb',
    front: 'Why put a load balancer in front of app servers?',
    back: 'It spreads requests across many stateless instances and skips dead ones (health checks). Size for N+1 at ~60–70% busy, and run 2+ LBs so the LB is not a single point of failure.',
  },
});
