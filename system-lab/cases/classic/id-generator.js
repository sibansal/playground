/* Classic · Unique ID generator — Snowflake-style IDs at scale, safe from clock drift. */
Lab.registerCase({
  id: 'id-generator',
  world: 'classic',
  title: 'Unique ID generator',
  icon: '🔢',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Every service in the company needs unique 64-bit IDs (orders, messages, events): <b>50,000 IDs per second</b>. IDs should be roughly sortable by time, and must <b>never repeat</b>.',
    functional: ['Hand out a new unique 64-bit ID per call', 'IDs roughly ordered by creation time'],
    nonFunctional: ['p99 ≤ 20ms', 'Errors ≤ 0.1%', 'Zero duplicates, even if a clock jumps', 'Availability ≥ 99.95%'],
    numbers: [['Peak', '50,000 IDs/s'], ['SQL auto-increment', '~800 inserts/s per primary'], ['One ID generator', '~50,000 IDs/s']],
  },

  estimate: [
    {
      type: 'choice',
      q: 'Snowflake layout: 41 bits of milliseconds + 10 bits of machine id + 12 bits of sequence. How many IDs per millisecond can one machine make?',
      options: [
        { t: '4,096', ok: true, why: '2¹² = 4,096 per millisecond per machine, about 4M per second. Far more than you need.' },
        { t: '1,024', why: 'That is 2¹⁰, the number of machines.' },
        { t: '41', why: '41 is a bit count, not a rate.' },
      ],
    },
    {
      type: 'estimate',
      q: '41 bits of milliseconds lasts how many years from your chosen epoch?',
      unit: 'years', min: 1, max: 1000, log: true, answer: 69, tol: 0.15,
      work: '2⁴¹ ms ≈ 2.2 × 10¹² ms ≈ <b>69 years</b>. Pick a recent custom epoch to use all of it.',
    },
    {
      type: 'estimate',
      q: 'Using one SQL primary’s auto-increment (~800 inserts/s), how many times short of 50,000/s are you?',
      unit: '×', min: 1, max: 1000, log: true, answer: 62, tol: 0.2,
      work: '50,000 ÷ 800 ≈ <b>62×</b> short, and it is a single point of failure. That is why IDs are made without a database round trip.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How do two generator instances avoid handing out the same ID?',
      options: [
        { t: 'Each has its own machine-id bits (assigned at startup), so their IDs can never match', ok: true, why: 'Different machine bits mean different IDs even in the same millisecond.' },
        { t: 'They check a shared table before every ID', why: 'Back to a database round trip per ID.' },
        { t: 'Random 64-bit numbers', why: 'Collisions are rare but possible (birthday paradox), and they are not time-sortable.' },
      ],
    },
    {
      type: 'choice',
      q: 'NTP moves a server’s clock <b>back</b> by 5ms. What must the generator do?',
      options: [
        { t: 'Refuse or wait until the clock passes the last timestamp it used', ok: true, why: 'Otherwise it reuses (timestamp, sequence) pairs it already handed out: duplicates.' },
        { t: 'Nothing: sequence numbers prevent duplicates', why: 'The sequence resets every millisecond, so a repeated millisecond repeats IDs.' },
      ],
    },
    {
      type: 'choice',
      q: 'Why not use UUIDv4 everywhere?',
      options: [
        { t: '128 bits and random order: bigger indexes and scattered B-tree inserts', ok: true, why: 'Time-ordered 64-bit IDs keep indexes small and inserts sequential. (UUIDv7 fixes the ordering part.)' },
        { t: 'UUIDs often collide', why: 'Collisions are astronomically unlikely. The issues are size and ordering.' },
      ],
    },
  ],

  design: {
    intro: 'Serve <b>50,000 IDs/s</b> with p99 ≤ 20ms and zero duplicates. A database counter will not keep up.',
    palette: ['idgen', 'app', 'lb', 'sql'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, label: 'Services', locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 8 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app']],
    },
    scenario: { rps: 50000, read: 0, ticks: 60, idOnly: true, clock: true, capScale: { app: 10, lb: 2 } },
    slo: { p99: 20, err: 0.001, availability: 0.9995, dupes: 0 },
    rules: ['uniqueIds'],
    budget: 800,
    hints: [
      'Add an <b>ID generator</b> and wire App → ID generator. No database round trip per ID.',
      'Run 2–3 instances: each owns its own machine bits, and one can die.',
      'Turn on <b>Wait out clock drift</b> so a clock jump never repeats IDs.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> NTP moves one server’s clock backwards for 5s. At <b>35s</b> a generator instance dies. At <b>45s</b> traffic rises 50%.',
    events: [
      { at: 20, kind: 'clock', target: 'idgen', dur: 5, label: 'Clock jumped backwards' },
      { at: 35, kind: 'kill', target: 'idgen', count: 1, label: 'ID generator instance crashed' },
      { at: 45, kind: 'spike', x: 1.5, dur: 10, ramp: 2, label: 'Traffic +50%' },
    ],
    slo: { p99: 30, err: 0.002, availability: 0.9995, dupes: 0 },
    rules: ['uniqueIds', 'noSPOF'],
    hints: [
      'Without the clock guard, the repeated milliseconds repeat IDs.',
      'After losing one instance, the rest must carry 75,000 IDs/s at the spike.',
      'The app tier needs headroom for +50% too: turn on <b>Autoscale</b>.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Services' },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 8, auto: true } },
      { id: 'ids', type: 'idgen', x: 800, y: 230, cfg: { n: 3, guard: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'ids']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Services' },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 8 } },
      { id: 'db', type: 'sql', x: 800, y: 230, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Generate IDs locally from time + machine id + sequence (Snowflake): no coordination per ID, roughly time-sorted, 64 bits. Assign machine ids safely, guard against clocks moving backwards, and run several generators.',
    tradeoffs: [
      { title: 'Snowflake vs DB ranges', a: 'Snowflake: no DB per ID, time-sortable; depends on clocks.', b: 'Range leasing (take 10,000 IDs at a time from a DB): no clocks, but gaps and less ordering.' },
      { title: 'Snowflake vs UUID', a: '64-bit, sortable, needs machine-id assignment.', b: 'UUIDv4: zero coordination, 128-bit, random order. UUIDv7: time-ordered 128-bit.' },
      { title: 'Clock goes back', a: 'Wait it out (small jumps) or refuse and alert (large jumps).', b: 'Logical clock: keep using last timestamp + sequence until real time catches up.' },
      { title: 'Machine-id assignment', a: 'Static config: simple, error-prone at scale.', b: 'Lease from ZooKeeper/etcd at startup: safe, one more dependency.' },
    ],
    interview: [
      'Clarify: size (64-bit?), ordering needs, rate, multi-region.',
      'Show the bit layout and do the math: 4,096/ms/machine, ~69 years.',
      'Explain machine-id assignment and clock-backwards handling.',
      'Deploy: generators as a library or a small service; several instances.',
      'Compare with UUIDv4/v7 and DB ranges.',
    ],
  },

  card: {
    id: 'id-generator',
    front: 'How does a Snowflake ID work?',
    back: '64 bits = 41 bits ms since a custom epoch + 10 bits machine id + 12 bits sequence: 4,096 IDs/ms per machine for ~69 years, roughly time-ordered, no coordination per ID. Lease machine ids; never reuse a timestamp when the clock moves back.',
  },
});
