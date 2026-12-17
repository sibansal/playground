/* Social · Chat app — persistent connections, push delivery, ordering and offline storage. */
Lab.registerCase({
  id: 'chat',
  world: 'social',
  title: 'Chat app',
  icon: '💬',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A messaging app with 1:1 and small group chats. <b>200,000 people</b> are online at peak. Messages must arrive instantly, in order, and wait safely for anyone who is offline.',
    functional: ['Send a message to a chat', 'Receive messages instantly', 'Load chat history', 'Get messages sent while offline'],
    nonFunctional: ['p99 ≤ 100ms', 'Errors ≤ 0.1%', 'Messages are never lost', 'In order within a chat'],
    numbers: [['Online users', '200,000'], ['Messages + history loads', '10,000 req/s (50% sends)'], ['Recipients per message', '~3'], ['Polling instead', 'every 5s per user']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'If 200,000 online users poll for new messages every 5 seconds, how many requests/s is that?',
      unit: 'req/s', min: 1000, max: 1000000, log: true, answer: 40000, tol: 0.2,
      work: '200,000 ÷ 5 = <b>40,000 req/s</b>, almost all returning “nothing new”. Four times the real traffic.',
    },
    {
      type: 'estimate',
      q: 'Realtime gateways hold ~50,000 connections each. How many for 200,000 users at ~60% full?',
      unit: 'gateways', min: 1, max: 40, step: 1, answer: 7, accept: [6, 8],
      work: '200,000 ÷ (50,000 × 0.6) ≈ 6.7 → <b>7</b>. Leave room: when one dies, its users reconnect to the rest.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How do clients receive new messages?',
      options: [
        { t: 'A WebSocket to a realtime gateway that pushes messages', ok: true, why: 'One open connection per user, and the server pushes the moment a message arrives.' },
        { t: 'Poll GET /messages every 5 seconds', why: 'Up to 5s delay and 40,000 mostly empty requests per second.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do you keep messages in order within a chat?',
      options: [
        { t: 'Assign a per-chat sequence number (or time-ordered id) when the message is stored; clients sort by it', ok: true, why: 'One authority orders each chat; clients can detect gaps and refetch.' },
        { t: 'Use the sender’s phone clock', why: 'Phone clocks disagree by seconds or more.' },
      ],
    },
    {
      type: 'choice',
      q: 'Which key fits the message store?',
      options: [
        { t: 'Partition by chat id, sort by sequence number', ok: true, why: 'History for a chat is one partition, read in order.' },
        { t: 'Partition by timestamp', why: 'All of “now” lands on one partition.' },
      ],
    },
  ],

  design: {
    intro: '<b>200,000 users</b> online. Deliver messages instantly without polling, store them durably, and keep p99 ≤ 100ms.',
    palette: ['ws', 'lb', 'app', 'kv', 'cache', 'queue', 'worker'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 240, locked: true },
        { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 7 } },
        { id: 'msgs', type: 'kv', x: 1000, y: 240, cfg: { n: 4 } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'msgs']],
    },
    scenario: { rps: 10000, read: 0.5, ticks: 60, conns: 200000, poll: 40000, push: 3, capScale: { app: 2 } },
    slo: { p99: 100, err: 0.001, availability: 0.999 },
    rules: ['durableWrites'],
    budget: 2400,
    hints: [
      'Add a <b>Realtime gateway</b> between the LB and the app: LB → Gateway → App. Users stop polling.',
      'Each gateway holds ~50,000 connections: 200,000 users need 4 at 100%, ~6–8 with headroom.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> two gateways crash and their users reconnect to the rest. At <b>35s</b> New Year’s Eve: <b>1.3×</b> users and messages for 15s.',
    events: [
      { at: 20, kind: 'kill', target: 'ws', count: 2, label: 'Two gateways crashed: users reconnect' },
      { at: 35, kind: 'spike', x: 1.3, dur: 15, ramp: 3, label: 'New Year’s Eve: 1.3× everything' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999 },
    rules: ['durableWrites', 'noSPOF'],
    hints: [
      'After losing two gateways, the rest must hold 260,000 connections at the peak.',
      'Autoscale the app tier for the spike.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'gw', type: 'ws', x: 530, y: 240, cfg: { n: 10 } },
      { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 7, auto: true } },
      { id: 'msgs', type: 'kv', x: 1000, y: 240, cfg: { n: 4 } },
    ],
    wires: [['users', 'lb'], ['lb', 'gw'], ['gw', 'app'], ['app', 'msgs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 760, y: 240, cfg: { n: 20 } },
      { id: 'msgs', type: 'kv', x: 1000, y: 240, cfg: { n: 4 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'msgs']],
  },

  debrief: {
    summary: 'Hold a WebSocket per online user on a realtime gateway tier, route each message to the gateways where its recipients are connected, and store every message durably (partitioned by chat, ordered by sequence) before acknowledging. Offline users catch up from the store.',
    tradeoffs: [
      { title: 'WebSocket vs long polling vs SSE', a: 'WebSocket: two-way, lowest overhead per message.', b: 'Long polling / SSE: simpler through proxies; one-way (SSE) or reconnect-heavy.' },
      { title: 'Finding the recipient’s gateway', a: 'A presence/session map (user → gateway) in a fast store.', b: 'Pub/sub channels per user or chat that gateways subscribe to.' },
      { title: 'Ack before or after storing', a: 'After storing: no message lost on a crash.', b: 'Before: faster, but a crash can drop messages.' },
      { title: 'Group size', a: 'Small groups: fan out to each member’s gateway.', b: 'Huge groups/channels: treat like a feed or broadcast (see Live comments).' },
    ],
    interview: [
      'Clarify: 1:1 vs groups, online users, delivery/read receipts, history retention.',
      'Connections: WebSocket gateways sized by connections, not QPS.',
      'Send path: gateway → chat service → store (seq per chat) → route to recipients’ gateways (presence map).',
      'Offline: store-and-forward + push notification; client syncs from last seq.',
      'Failure: reconnect storms, gateway capacity N+1, ordering and dedupe by message id.',
    ],
  },

  card: {
    id: 'chat',
    front: 'Chat app: the core pieces?',
    back: 'WebSocket gateways (sized by connections) + presence map (user → gateway) + message store partitioned by chat with a per-chat sequence. Store, then ack, then push to recipients’ gateways; offline users sync from their last sequence number.',
  },
});
