/* Foundations · Consistency & CAP — choose what happens when the network splits. */
Lab.registerCase({
  id: 'cap',
  world: 'foundations',
  title: 'Consistency & CAP',
  icon: '⚖️',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A game studio stores every player’s <b>coin wallet</b> in a 5-node key-value store. Players spend coins constantly, and a wallet must <b>never show an old balance</b>: that is how coins get spent twice.',
    functional: ['Read wallet balance (70%)', 'Spend or earn coins (30%)'],
    nonFunctional: ['No stale reads', 'p99 latency ≤ 60ms', 'Errors ≤ 0.1% (≤ 1% while the network is broken)'],
    numbers: [['Traffic', '6,000 req/s'], ['Copies per key', '3 (N = 3)'], ['Nodes', '5']],
  },

  predict: [
    {
      type: 'choice',
      q: 'Every key has 3 copies. Writes wait for W copies, reads for R. Which setting guarantees a read sees the latest write?',
      options: [
        { t: 'R = 1, W = 1', why: 'The read can hit a copy the write never reached.' },
        { t: 'R = 2, W = 2 (quorum)', ok: true, why: 'R + W = 4 > N = 3, so every read set overlaps every write set on at least one copy.' },
        { t: 'R = 1, W = 2', why: 'R + W = 3 = N: a read can still miss both written copies.' },
      ],
    },
    {
      type: 'choice',
      q: 'A network partition cuts one node off. With “wait for all 3 copies”, what happens to keys with a copy on that node?',
      options: [
        { t: 'They keep working', why: 'Waiting for all 3 means any unreachable copy blocks the request.' },
        { t: 'Their reads and writes fail until the partition heals', ok: true, why: '“All” is consistent but the least available: one lost node blocks many keys.' },
      ],
    },
    {
      type: 'choice',
      q: 'CAP says that during a partition you must choose between…',
      options: [
        { t: 'Consistency and availability', ok: true, why: 'Either refuse some requests (CP) or answer with possibly stale data (AP). Without a partition you can have both.' },
        { t: 'Latency and throughput', why: 'That is a different trade-off (PACELC covers latency vs consistency when there is no partition).' },
        { t: 'Cost and durability', why: 'Not what CAP is about.' },
      ],
    },
    {
      type: 'multi',
      q: 'Which of these can usually tolerate slightly stale reads (AP is fine)?',
      options: [
        { t: 'Like counts on a post', ok: true },
        { t: 'A coin wallet balance', why: 'Stale balances let players spend twice.' },
        { t: 'A “who is online” list', ok: true },
        { t: 'Seat inventory for a concert', why: 'Stale inventory oversells seats.' },
      ],
      why: 'Counters and presence can lag a little. Money and inventory cannot.',
    },
  ],

  design: {
    intro: 'The store is set to wait for <b>one copy</b>: fast, but reads can be stale. Pick a consistency level that never returns an old balance.',
    palette: ['kv', 'app', 'lb'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 5 } },
        { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 5, cons: 'one' } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
    },
    scenario: { rps: 6000, read: 0.7, ticks: 60, capScale: { app: 2 } },
    slo: { p99: 60, err: 0.001, stale: 0 },
    rules: [],
    budget: 1500,
    hints: [
      'Select the key-value store and change “Each read and write waits for”.',
      'Quorum (2 of 3) for both reads and writes: R + W > N, so reads always overlap the latest write.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> a network partition cuts one node off for 20s. At <b>45s</b> a node crashes for good. Stay correct, and mostly available.',
    events: [
      { at: 15, kind: 'partition', target: 'kv', dur: 20, count: 1, label: 'Network partition: 1 node unreachable' },
      { at: 45, kind: 'kill', target: 'kv', count: 1, label: 'A node crashed' },
    ],
    slo: { p99: 80, err: 0.01, stale: 0 },
    rules: [],
    hints: [
      '“All 3 copies” is consistent, but any unreachable node blocks the keys it holds.',
      '“One copy” stays up, but answers with stale data during the partition.',
      'Quorum tolerates one lost copy per key and stays consistent.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 5 } },
      { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 5, cons: 'quorum' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230 },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 5 } },
      { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 5, cons: 'one' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },

  debrief: {
    summary: 'With N copies, R + W > N gives you reads that see the latest write. Quorum (2 of 3) keeps that guarantee while tolerating one lost copy. During a partition you still choose: refuse requests (CP) or serve possibly stale data (AP), per feature.',
    tradeoffs: [
      { title: 'CP vs AP', a: 'CP: during a partition some requests fail, but nobody sees wrong data. Wallets, inventory, locks.', b: 'AP: always answers, may be stale; reconcile later. Likes, presence, carts.' },
      { title: 'One vs quorum vs all', a: 'One: fastest and most available, may be stale.', b: 'Quorum: consistent and survives one lost copy. All: consistent but any lost copy blocks.' },
      { title: 'PACELC', a: 'Even without partitions, stronger consistency costs latency (waiting for more copies).', b: 'Many systems let you pick per request: quorum for money, one for feeds.' },
    ],
    interview: [
      'Ask which data must never be stale and which can lag.',
      'State N, R, W: with N=3, quorum reads and writes (2/2) overlap.',
      'Explain the partition behaviour you choose, per feature.',
      'Mention hinted handoff / read repair to heal copies afterwards.',
    ],
  },

  card: {
    id: 'cap',
    front: 'How do quorums give consistent reads?',
    back: 'N copies; writes wait for W, reads for R. If R + W > N, every read overlaps the latest write. N=3, R=W=2 survives one lost copy. During a partition you still choose CP (refuse) or AP (maybe stale), per feature.',
  },
});
