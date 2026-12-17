/* Social · Live comments — broadcast over realtime gateways, buffer hot-topic writes through a stream. */
Lab.registerCase({
  id: 'live-comments',
  world: 'social',
  title: 'Live comments',
  icon: '🎙️',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A live sports stream with a comment feed beside it. <b>300,000 viewers</b> watch at once and every new comment should appear for everyone within a second or two. When a goal is scored, comments explode.',
    functional: ['Post a comment on a live stream', 'See new comments live', 'Load the latest comments on join'],
    nonFunctional: ['p99 ≤ 100ms', 'Errors ≤ 0.1%', 'Comments stored within 10s', 'Survive the goal moment'],
    numbers: [['Viewers online', '300,000'], ['Traffic', '5,000 req/s (40% new comments)'], ['Polling instead', 'every 3s per viewer']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'If 300,000 viewers poll every 3 seconds, how many requests/s?',
      unit: 'req/s', min: 1000, max: 10000000, log: true, answer: 100000, tol: 0.2,
      work: '300,000 ÷ 3 = <b>100,000 req/s</b>, 20× the real traffic.',
    },
    {
      type: 'estimate',
      q: 'Gateways needed for 300,000 connections at ~50,000 each, ~70% full?',
      unit: 'gateways', min: 1, max: 40, step: 1, answer: 9, accept: [8, 10],
      work: '300,000 ÷ (50,000 × 0.7) ≈ 8.6 → <b>9 gateways</b>.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'A comment arrives. How does it reach 300,000 viewers?',
      options: [
        { t: 'Publish it once to the stream’s topic; every gateway subscribed to that topic pushes it to its local viewers', ok: true, why: 'Fan-out happens per gateway (a few dozen), not per viewer in your app.' },
        { t: 'The app sends 300,000 individual messages', why: 'Your app would do 300,000 sends per comment.' },
      ],
    },
    {
      type: 'choice',
      q: 'At the goal, 5,000 comments/s arrive. Nobody can read that many. What do you do?',
      options: [
        { t: 'Sample or batch what is shown (e.g. a few per second per viewer) while storing everything asynchronously', ok: true, why: 'Viewers see a readable stream; storage catches up through the queue.' },
        { t: 'Push all 5,000/s to every viewer', why: 'Floods phones and gateways for no benefit.' },
      ],
    },
    {
      type: 'choice',
      q: 'Why store comments through a stream instead of writing them inline?',
      options: [
        { t: 'Writes for one hot stream all hit one partition; a stream buffers the burst and workers write in batches', ok: true, why: 'The post request returns in ms even when the store is momentarily behind.' },
        { t: 'Streams are cheaper than databases', why: 'Not the point: it is about absorbing bursts on a hot key.' },
      ],
    },
  ],

  design: {
    intro: '<b>300,000 viewers</b>, live comments, no polling. Store comments through a stream so the goal-moment burst never fails a post.',
    palette: ['ws', 'lb', 'app', 'cache', 'kv', 'queue', 'worker'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers', locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 6 } },
        { id: 'store', type: 'kv', x: 1220, y: 240, cfg: { n: 3 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'store']],
    },
    scenario: { rps: 5000, read: 0.6, ticks: 60, conns: 300000, poll: 100000, push: 10, capScale: { app: 2, worker: 10 } },
    slo: { p99: 100, err: 0.001, availability: 0.999, lag: 10 },
    rules: ['durableWrites'],
    budget: 2400,
    hints: [
      'LB → <b>Realtime gateway</b> → App: viewers keep one connection open instead of polling.',
      'New comments: App → Queue → Workers → KV store. Recent comments: App → Cache → KV store.',
      '300,000 connections ÷ 50,000 per gateway ≈ 6 at 100%; ~9 with headroom.',
    ],
  },

  chaos: {
    intro: 'GOAL at <b>20s</b>: comments jump <b>5×</b> for 15s. At <b>45s</b> a gateway crashes and its viewers reconnect.',
    events: [
      { at: 20, kind: 'burst', x: 5, dur: 15, ramp: 2, label: 'GOAL! 5× comments' },
      { at: 45, kind: 'kill', target: 'ws', count: 1, label: 'Gateway crashed: viewers reconnect' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999, lag: 15 },
    rules: ['durableWrites', 'noSPOF'],
    hints: [
      'Comments jump 5×: if they go straight to the store, it saturates. A queue absorbs the burst.',
      'After a gateway dies, the rest must hold all 300,000 viewers: keep one spare.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'gw', type: 'ws', x: 530, y: 240, cfg: { n: 9 } },
      { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 8, auto: true } },
      { id: 'recent', type: 'cache', x: 1000, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'q', type: 'queue', x: 1000, y: 380, cfg: { n: 2 } },
      { id: 'writer', type: 'worker', x: 1220, y: 380, cfg: { n: 3, auto: true } },
      { id: 'store', type: 'kv', x: 1220, y: 200, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'gw'], ['gw', 'app'], ['app', 'recent'], ['recent', 'store'], ['app', 'q'], ['q', 'writer'], ['writer', 'store']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 4 } },
      { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 40 } },
      { id: 'recent', type: 'cache', x: 1000, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'store', type: 'kv', x: 1220, y: 240, cfg: { n: 3 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'recent'], ['recent', 'store'], ['app', 'store']],
  },

  debrief: {
    summary: 'Broadcast, don’t poll: viewers hold WebSockets to gateways that subscribe to the stream’s topic, so one published comment fans out per gateway. Store comments through a stream so hot moments are buffered, and throttle what each viewer is shown.',
    tradeoffs: [
      { title: 'Pub/sub vs direct sends', a: 'Pub/sub per topic: gateways subscribe; app publishes once.', b: 'Direct: app must know every viewer’s gateway; does not scale to huge audiences.' },
      { title: 'Show everything vs sample', a: 'Everything: true firehose, unreadable at peaks.', b: 'Sample/rank per viewer: readable, highlights friends and top comments.' },
      { title: 'Sync vs async storage', a: 'Sync: simple; hot-topic bursts hit one partition.', b: 'Async via stream: smooth writes, comments stored a few seconds later.' },
    ],
    interview: [
      'Clarify audience size, comment rate, delivery delay, history needs.',
      'Connections: WebSocket gateways sized by viewers.',
      'Fan-out: publish once to a topic; gateways push to local viewers (two-level fan-out).',
      'Hot topics: buffer writes via a stream; sample/batch what is pushed.',
      'Failure: reconnect storms with jittered backoff; replay from the last seen comment id.',
    ],
  },

  card: {
    id: 'live-comments',
    front: 'Live comments for 300k viewers?',
    back: 'WebSocket gateways (sized by connections) subscribe to the stream’s topic; the app publishes each comment once and gateways push to local viewers. Store comments via a stream + batch writers; sample what each viewer sees during bursts.',
  },
});
