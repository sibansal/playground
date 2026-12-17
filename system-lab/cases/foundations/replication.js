/* Foundations · DB replication — read replicas, replication lag, failover. */
Lab.registerCase({
  id: 'replication',
  world: 'foundations',
  title: 'DB replication',
  icon: '🪞',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A profile service gets <b>8,000 requests/s</b>, almost all reads. One database copy handles ~4,000 reads/s. And when people edit their own profile, they must <b>see their change right away</b>.',
    functional: ['View profiles (95% reads)', 'Edit your own profile (5% writes)', 'After an edit, your next view shows it'],
    nonFunctional: ['p99 latency ≤ 100ms', 'Errors ≤ 0.1%', 'Stale reads ≤ 0.1%', 'Survive the primary dying'],
    numbers: [['Peak traffic', '8,000 req/s'], ['One DB copy', '~4,000 reads/s, ~800 writes/s'], ['Reads that follow your own edit', '20%']],
  },

  predict: [
    {
      type: 'estimate',
      q: '7,600 reads/s, ~4,000 per copy, aiming for ~50% busy so one copy can die. How many copies in total (primary + replicas)?',
      unit: 'copies', min: 1, max: 10, step: 1, answer: 4, accept: [4, 5],
      work: '7,600 ÷ (4,000 × 0.5) = 3.8 → <b>4 copies</b>: 1 primary + 3 replicas. If one fails, 3 copies run at ~63%.',
    },
    {
      type: 'choice',
      q: 'Do read replicas add <b>write</b> capacity?',
      options: [
        { t: 'Yes, every copy can take writes', why: 'In single-leader replication only the primary takes writes; replicas replay them.' },
        { t: 'No: every write still goes through the one primary', ok: true, why: 'Replicas add read capacity and failover. For more writes you shard.' },
      ],
    },
    {
      type: 'choice',
      q: 'You save your new bio and reload. A replica answers and shows the <b>old</b> bio. Why?',
      options: [
        { t: 'Replication lag: the replica has not replayed your write yet', ok: true, why: 'Asynchronous replicas trail the primary by milliseconds to seconds.' },
        { t: 'The write failed', why: 'It succeeded on the primary. The replica is just behind.' },
        { t: 'The browser cached the page', why: 'Possible in real life, but here the replica itself is behind.' },
      ],
    },
    {
      type: 'choice',
      q: 'Cheapest fix for “see your own edit”?',
      options: [
        { t: 'Make every replica synchronous', why: 'Every write then waits for every replica: slower writes, and one slow replica blocks all writes.' },
        { t: 'Send reads that follow your own recent write to the primary', ok: true, why: 'Read-your-writes: only a small share of reads needs the primary; the rest stay on replicas.' },
        { t: 'Remove the replicas', why: 'Then the primary takes every read and melts.' },
      ],
    },
  ],

  design: {
    intro: 'One database copy is not enough. Add <b>read replicas</b>, and make sure users always see their own edits (check the database’s settings).',
    palette: ['sql', 'app', 'lb'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
        { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 0, shards: 1 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
    },
    scenario: { rps: 8000, read: 0.95, ticks: 60, ryw: 0.2, capScale: { app: 2 } },
    slo: { p99: 100, err: 0.001, availability: 0.999, stale: 0.001 },
    rules: [],
    budget: 1800,
    hints: [
      'Select the SQL database and add <b>read replicas</b>. 7,600 reads ÷ 4,000 per copy at ~50% busy ≈ 4 copies.',
      'Replicas lag behind the primary. Set “Reads of your own fresh writes go to” → <b>The primary</b>.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> the primary dies: a replica is promoted (writes pause ~4s). At <b>35s</b> a heavy batch job makes replication lag jump for 15s.',
    events: [
      { at: 20, kind: 'killPrimary', target: 'db', failover: 4, label: 'Primary died: promoting a replica' },
      { at: 35, kind: 'lag', target: 'db', dur: 15, label: 'Replication lag spike (batch job)' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999, stale: 0.001 },
    rules: ['noSPOF'],
    hints: [
      'During failover the remaining replicas take all the reads. Keep enough copies that losing two still fits.',
      'Lag spikes do not matter for reads routed to the primary.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
      { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 3, shards: 1, ryw: 'primary' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
      { id: 'db', type: 'sql', x: 820, y: 230, cfg: { replicas: 3, shards: 1, ryw: 'any' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Replicas scale reads and give you failover, not writes. They lag, so route read-your-writes traffic to the primary (or to a replica that has caught up) and size so that losing a copy still fits.',
    tradeoffs: [
      { title: 'Async vs sync replication', a: 'Async: fast writes; a failover can lose the last few writes and replicas can be stale.', b: 'Sync (or semi-sync): no lost writes, but every write waits for a replica.' },
      { title: 'Read-your-writes options', a: 'Route the user’s reads to the primary for a few seconds after they write.', b: 'Track the write’s log position and read from a replica that has reached it.' },
      { title: 'Replicas vs cache', a: 'Replicas: full SQL queries, consistent-ish, $300 each.', b: 'Cache: cheaper per read, but only for keyed lookups and needs invalidation.' },
    ],
    interview: [
      'Clarify: read/write ratio, tolerance for stale reads, RPO/RTO for failover.',
      'Estimate copies: 7,600 reads ÷ ~4,000 per copy at ~50% → 1 primary + 3 replicas.',
      'Draw: app → primary for writes and read-your-writes; replicas for other reads.',
      'Failure: automatic failover promotes a replica; writes pause seconds; async can lose a little data.',
      'Mention monitoring replica lag and taking lagging replicas out of rotation.',
    ],
  },

  card: {
    id: 'replication',
    front: 'What do read replicas give you, and what is the catch?',
    back: 'More read capacity and failover, but not more writes (the primary takes them all). Replicas lag, so a read right after your own write may be stale: route read-your-writes to the primary.',
  },
});
