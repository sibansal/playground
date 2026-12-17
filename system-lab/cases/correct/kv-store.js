/* Correctness · Distributed KV store — replication factor, quorums, node failures and partitions. */
Lab.registerCase({
  id: 'kv-store',
  world: 'correct',
  title: 'Distributed KV store',
  icon: '🗝️',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Build the key-value store other teams run their services on: <b>30,000 ops/s</b>, every key on 3 nodes, and reads that always return the latest write, even while nodes fail or the network splits.',
    functional: ['put(key, value)', 'get(key)', 'Each key replicated to 3 nodes'],
    nonFunctional: ['No stale reads', 'p99 ≤ 50ms', 'Errors ≤ 0.1%', 'Survive a node loss and a partition'],
    numbers: [['Traffic', '30,000 ops/s (80% reads)'], ['One node', '~6,000 reads/s, ~3,000 writes/s'], ['Replication factor', 'N = 3']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Nodes for 24,000 reads/s at ~6,000 per node, ~65% busy, with one node down?',
      unit: 'nodes', min: 3, max: 12, step: 1, answer: 7, accept: [7, 8],
      work: '24,000 ÷ (6,000 × 0.65) ≈ 6.2 → 7 to survive losing one at full load: <b>7 nodes</b>.',
    },
    {
      type: 'choice',
      q: 'With N = 3, R = 2, W = 2, how many copies of a key can be unreachable before its reads fail?',
      options: [
        { t: '1', ok: true, why: 'Reads need 2 of 3. Losing one copy is fine; losing two blocks that key.' },
        { t: '0', why: 'That is R = 3 (“all”).' },
        { t: '2', why: 'That is R = 1 (“one”), which allows stale reads.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How are keys placed on nodes so adding a node moves little data?',
      options: [
        { t: 'Consistent hashing with virtual nodes; each key goes to the next 3 distinct nodes on the ring', ok: true, why: 'A new node takes over small slices from many nodes, ~1/N of keys move.' },
        { t: 'hash(key) mod number_of_nodes', why: 'Changing the node count moves almost every key.' },
      ],
    },
    {
      type: 'choice',
      q: 'Two writes to the same key reach different replicas during a partition. How do you resolve it?',
      options: [
        { t: 'Quorum writes prevent most conflicts; for the rest use versions (vector clocks) or last-writer-wins by timestamp', ok: true, why: 'Pick a rule explicitly; last-writer-wins is simple but can drop a write.' },
        { t: 'Keep whichever replica answers first', why: 'Non-deterministic: different readers see different values.' },
      ],
    },
    {
      type: 'multi',
      q: 'Which mechanisms bring a recovered replica back up to date?',
      options: [
        { t: 'Hinted handoff (others hold its writes and replay them)', ok: true },
        { t: 'Read repair (a read that sees an old copy fixes it)', ok: true },
        { t: 'Anti-entropy with Merkle trees (background diff)', ok: true },
        { t: 'Deleting the replica’s data', why: 'Then it has to stream everything again.' },
      ],
    },
  ],

  design: {
    intro: 'Run <b>30,000 ops/s</b> with no stale reads. Pick the node count and the consistency level (select the store).',
    palette: ['kv', 'app', 'lb'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 230, label: 'Services', locked: true },
        { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
        { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 3, cons: 'all' } },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
    },
    scenario: { rps: 30000, read: 0.8, ticks: 60, capScale: { app: 8, lb: 2 } },
    slo: { p99: 50, err: 0.001, availability: 0.999, stale: 0 },
    rules: [],
    budget: 2000,
    hints: [
      '3 nodes cannot carry 24,000 reads/s. Add nodes.',
      '“All 3 copies” makes every read slower and blocks keys when any copy is down. “One copy” can be stale.',
      'Quorum reads and writes (2 of 3): R + W > N, and one copy may be down.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> a partition cuts 1 node off for 20s. At <b>40s</b> a node crashes for good.',
    events: [
      { at: 15, kind: 'partition', target: 'kv', dur: 20, count: 1, label: 'Partition: 1 node unreachable' },
      { at: 40, kind: 'kill', target: 'kv', count: 1, label: 'Node crashed' },
    ],
    slo: { p99: 60, err: 0.002, availability: 0.999, stale: 0 },
    rules: ['noSPOF'],
    hints: [
      'With quorum, one unreachable copy per key is fine.',
      'After the crash, the other nodes carry its load: size for N−1.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Services' },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
      { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 7, cons: 'quorum' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 230, label: 'Services' },
      { id: 'lb', type: 'lb', x: 320, y: 230, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 230, cfg: { n: 6 } },
      { id: 'kv', type: 'kv', x: 820, y: 230, cfg: { n: 7, cons: 'one' } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'kv']],
  },

  debrief: {
    summary: 'A Dynamo-style store: consistent hashing with virtual nodes for placement, N = 3 replicas, tunable R/W quorums (R + W > N for fresh reads), and repair mechanisms (hinted handoff, read repair, anti-entropy) so replicas converge after failures.',
    tradeoffs: [
      { title: 'Leaderless vs leader per shard', a: 'Leaderless quorums: no failover pause, tunable consistency, conflicts to resolve.', b: 'Raft/Paxos leader per shard: linearizable and simpler reasoning, brief unavailability on leader loss.' },
      { title: 'R and W', a: 'R=1, W=3: fast reads, slow and fragile writes.', b: 'R=2, W=2: balanced; R=3, W=1: fast writes, fragile reads.' },
      { title: 'Conflict resolution', a: 'Last-writer-wins: simple, can lose concurrent writes.', b: 'Vector clocks / CRDTs: no silent loss, more complexity for clients.' },
      { title: 'Storage engine', a: 'LSM tree: great write throughput, compaction cost.', b: 'B-tree: great reads, more write amplification.' },
    ],
    interview: [
      'Clarify: consistency needs, value sizes, ops/s, multi-region.',
      'Partitioning: consistent hashing + virtual nodes; replication to next N distinct nodes.',
      'Consistency: R/W quorums; explain R + W > N; sloppy quorum + hinted handoff for availability.',
      'Failure detection (gossip), membership, repair (read repair, Merkle-tree anti-entropy).',
      'Storage: LSM tree with a commit log and memtables.',
    ],
  },

  card: {
    id: 'kv-store',
    front: 'Dynamo-style KV store in one breath?',
    back: 'Consistent hashing (virtual nodes) places each key on N=3 nodes. Writes wait for W acks, reads for R; R + W > N gives fresh reads (quorum 2/2 survives one lost copy). Gossip detects failures; hinted handoff, read repair and Merkle trees heal replicas.',
  },
});
