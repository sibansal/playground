/* System Lab — component catalog: capacity, latency, availability, cost and knobs per component. */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  /*
   * Numbers are per instance and deliberately round: they are teaching numbers, not vendor benchmarks.
   *   cap    requests/s one instance serves before it saturates (wcap: writes)
   *   lat    base latency in ms at low load (wlat: writes)
   *   avail  availability of one instance
   *   cost   $/month per instance
   * A knob with `when` only shows up when the scenario sets that flag (keeps the inspector short).
   */
  const COMP = {
    client: {
      short: 'Users', name: 'Users', icon: '👥', group: 'Edge', fixed: true,
      blurb: 'Where traffic comes from. Every request starts here.',
      knobs: [],
    },
    limiter: {
      short: 'Limiter', name: 'Rate limiter', icon: '🚦', group: 'Edge', cap: 50000, lat: 1, avail: 0.9995, cost: 40,
      blurb: 'Counts requests per client and rejects the ones over the limit (HTTP 429) before they reach your servers.',
      knobs: [{ k: 'n', label: 'Instances', type: 'count', min: 1, max: 8, hint: 'Each instance checks ~50,000 req/s. Without a shared counter store, every instance counts on its own, so a client gets the limit once per instance.' }],
      defaults: { n: 1 },
    },
    cdn: {
      short: 'CDN', name: 'CDN', icon: '🌍', group: 'Edge', cap: 1e9, lat: 4, avail: 0.9999, cost: 150,
      blurb: 'Edge servers near users. Can answer cacheable reads without touching your servers.',
      knobs: [{ k: 'edge', label: 'Cache reads at the edge', type: 'bool', hint: 'Serves cacheable reads from the edge (how many depends on the content). Responses stay stale until they expire.' }],
      defaults: { edge: true },
    },
    lb: {
      short: 'LB', name: 'Load balancer', icon: '🔀', group: 'Traffic', cap: 25000, lat: 1, avail: 0.9995, cost: 25,
      blurb: 'Spreads requests across healthy app instances and stops sending to dead ones (health checks).',
      knobs: [{ k: 'n', label: 'Instances', type: 'count', min: 1, max: 4, hint: 'Two or more means the LB itself is not a single point of failure.' }],
      defaults: { n: 1 },
    },
    ws: {
      short: 'Realtime', name: 'Realtime gateway', icon: '📡', group: 'Traffic', cap: 20000, conns: 50000, lat: 2, avail: 0.99, cost: 80,
      blurb: 'Holds open WebSocket connections and pushes new events to users the moment they happen, so nobody has to poll.',
      knobs: [{ k: 'n', label: 'Instances', type: 'count', min: 1, max: 24, hint: 'Each instance holds ~50,000 open connections and pushes ~20,000 messages/s. Put a load balancer in front of 2+.' }],
      defaults: { n: 1 },
    },
    app: {
      short: 'App', name: 'App service', icon: '🖥️', group: 'Compute', cap: 1000, lat: 12, avail: 0.99, cost: 60,
      blurb: 'Your stateless API servers. Stateless means you can add copies freely.',
      knobs: [
        { k: 'n', label: 'Instances', type: 'count', min: 1, max: 40, hint: 'Each instance serves ~1,000 req/s (some cases are lighter or heavier).' },
        { k: 'auto', label: 'Autoscale', type: 'bool', hint: 'Adds instances when busy (they take ~2s to boot), up to 3× your instance count.' },
      ],
      defaults: { n: 1, auto: false },
    },
    idgen: {
      short: 'ID gen', name: 'ID generator', icon: '🔢', group: 'Compute', cap: 50000, lat: 1, avail: 0.999, cost: 20,
      blurb: 'Hands out unique IDs (e.g. a counter per range, or time + machine + sequence). No collisions, no retries.',
      knobs: [
        { k: 'n', label: 'Instances', type: 'count', min: 1, max: 4, hint: 'Each instance owns its own machine id or ID range, so two never clash.' },
        { k: 'guard', label: 'Wait out clock drift', type: 'bool', when: 'clock', hint: 'If the clock jumps backwards, pause for a few ms instead of reusing timestamps that were already handed out.' },
      ],
      defaults: { n: 1, guard: false },
    },
    worker: {
      short: 'Workers', name: 'Workers', icon: '⚙️', group: 'Async', cap: 100, lat: 200, avail: 0.99, cost: 40,
      blurb: 'Background processes that take jobs off a queue and do the slow work (emails, resizing, fan-out) outside the user’s request.',
      knobs: [
        { k: 'n', label: 'Workers', type: 'count', min: 1, max: 60, hint: 'Each worker finishes a fixed number of jobs per second (see Capacity).' },
        { k: 'auto', label: 'Autoscale on backlog', type: 'bool', hint: 'Adds workers when jobs pile up (2s to boot), up to 3× your worker count.' },
        { k: 'dedupe', label: 'Idempotent jobs', type: 'bool', hint: 'Each job carries an idempotency key. A retried job that already ran is skipped instead of running twice.' },
      ],
      defaults: { n: 1, auto: false, dedupe: false },
    },
    queue: {
      short: 'Queue', name: 'Queue / stream', icon: '📬', group: 'Async', cap: 30000, lat: 3, avail: 0.999, cost: 80,
      blurb: 'A durable to-do list. Producers add jobs in ~3ms and move on; workers take them off at their own pace. It soaks up bursts.',
      knobs: [{ k: 'n', label: 'Brokers', type: 'count', min: 1, max: 8, hint: 'Each broker takes ~30,000 messages/s. Messages are copied across brokers, so 2+ survive losing one.' }],
      defaults: { n: 1 },
    },
    cache: {
      short: 'Cache', name: 'Cache', icon: '⚡', group: 'Speed', cap: 50000, lat: 1, avail: 0.99, cost: 0,
      blurb: 'In-memory key-value store. Answers repeat reads in ~1ms so the database does not have to.',
      knobs: [
        { k: 'n', label: 'Nodes', type: 'count', min: 1, max: 8, hint: 'Keys are spread over nodes. Losing one node loses only its share of keys.' },
        { k: 'size', label: 'Memory per node', type: 'select', options: [
          { v: 'S', label: 'Small · 80% hits · $60' },
          { v: 'M', label: 'Medium · 92% hits · $120' },
          { v: 'L', label: 'Large · 97% hits · $240' },
        ] },
      ],
      defaults: { n: 1, size: 'M' },
    },
    sql: {
      short: 'SQL DB', name: 'SQL database', icon: '🗄️', group: 'Data', cap: 4000, wcap: 800, lat: 4, wlat: 8, avail: 0.995, cost: 300,
      blurb: 'Relational DB with transactions. One primary takes writes; read replicas copy it and take reads. Shards split the data.',
      knobs: [
        { k: 'replicas', label: 'Read replicas', type: 'count', min: 0, max: 5, hint: 'Replicas add read capacity and allow failover if the primary dies.' },
        { k: 'shards', label: 'Shards', type: 'count', min: 1, max: 8, hint: 'Each shard has its own primary, so shards add write capacity.' },
        { k: 'ryw', label: 'Reads of your own fresh writes go to', type: 'select', when: 'ryw', options: [
          { v: 'any', label: 'Any copy (may be stale)' },
          { v: 'primary', label: 'The primary (always fresh)' },
        ], hint: 'Replicas copy the primary a little later (replication lag). A read right after your own write can miss it.' },
      ],
      defaults: { replicas: 0, shards: 1, ryw: 'any' },
    },
    kv: {
      short: 'KV store', name: 'Key-value store', icon: '🗃️', group: 'Data', cap: 6000, wcap: 3000, lat: 5, wlat: 7, avail: 0.99, cost: 200,
      blurb: 'Distributed NoSQL store for lookups by key. Every key is copied to 3 nodes.',
      knobs: [
        { k: 'n', label: 'Nodes', type: 'count', min: 1, max: 12, hint: 'Capacity grows with nodes. Use at least 3 so every key has 3 copies.' },
        { k: 'cons', label: 'Each read and write waits for', type: 'select', options: [
          { v: 'one', label: 'One copy · fastest, may be stale' },
          { v: 'quorum', label: 'Quorum · 2 of 3' },
          { v: 'all', label: 'All 3 copies' },
        ], hint: 'Quorum reads + quorum writes always overlap on one copy (R + W > N), so reads see the latest write.' },
      ],
      defaults: { n: 3, cons: 'quorum' },
    },
    tsdb: {
      short: 'TSDB', name: 'Time-series DB', icon: '📈', group: 'Data', cap: 3000, wcap: 40000, lat: 8, wlat: 3, avail: 0.99, cost: 220,
      blurb: 'Stores (time, value) points in append-only, compressed blocks: huge write rates, fast range scans, cheap retention.',
      knobs: [{ k: 'n', label: 'Nodes', type: 'count', min: 1, max: 12, hint: 'Each node ingests ~40,000 points/s. 3+ nodes keep 3 copies.' }],
      defaults: { n: 3 },
    },
    geo: {
      short: 'Geo index', name: 'Geo index', icon: '🗺️', group: 'Data', cap: 20000, wcap: 20000, lat: 2, wlat: 2, avail: 0.99, cost: 150,
      blurb: 'In-memory index keyed by map cell (geohash): “who is near this point?” becomes a lookup of a few nearby cells.',
      knobs: [{ k: 'n', label: 'Nodes', type: 'count', min: 1, max: 12, hint: 'Cells are spread over nodes. A busy downtown cell is a hot key.' }],
      defaults: { n: 3 },
    },
    zset: {
      short: 'Sorted set', name: 'Sorted-set store', icon: '🏆', group: 'Data', cap: 40000, wcap: 40000, lat: 1, wlat: 1, avail: 0.99, cost: 180,
      blurb: 'In-memory store that keeps members ordered by score: top-N and “what is my rank?” in O(log n). Memory only, so pair it with a durable store.',
      knobs: [{ k: 'n', label: 'Nodes', type: 'count', min: 1, max: 8, hint: 'Each node does ~40,000 ops/s. 3+ nodes keep copies.' }],
      defaults: { n: 3 },
    },
    search: {
      short: 'Search', name: 'Search index', icon: '🔎', group: 'Data', cap: 1500, wcap: 600, lat: 12, wlat: 25, avail: 0.995, cost: 250,
      blurb: 'Inverted index: maps each word (or prefix) to the documents that contain it, so text queries skip full scans.',
      knobs: [
        { k: 'replicas', label: 'Replicas', type: 'count', min: 0, max: 5, hint: 'Each replica is a full copy that can answer queries.' },
        { k: 'shards', label: 'Shards', type: 'count', min: 1, max: 8, hint: 'Shards split the documents, so indexing (writes) scales.' },
      ],
      defaults: { replicas: 0, shards: 1 },
    },
    obj: {
      short: 'Object store', name: 'Object storage', icon: '🪣', group: 'Data', cap: 1e6, lat: 40, wlat: 60, avail: 0.9999, cost: 30,
      blurb: 'Stores files and big blobs (images, video, pages) cheaply and durably. Slow per request (~40ms) but practically unlimited.',
      knobs: [],
    },
  };
  const CACHE_SIZE = { S: { hit: 0.8, cost: 60 }, M: { hit: 0.92, cost: 120 }, L: { hit: 0.97, cost: 240 } };

  const SQLISH = ['sql', 'search'];
  const KVISH = ['kv', 'tsdb', 'geo', 'zset'];
  const STORES = SQLISH.concat(KVISH, ['obj']);

  /* Which wires make sense: from → allowed targets. */
  const WIRES = {
    client: ['limiter', 'cdn', 'lb', 'app', 'ws', 'queue'],
    limiter: ['cdn', 'lb', 'app', 'ws', 'cache', 'zset'],
    cdn: ['lb', 'app', 'obj'],
    lb: ['app', 'ws'],
    ws: ['app'],
    app: ['cache', 'idgen', 'queue', 'worker'].concat(STORES),
    cache: STORES.slice(),
    queue: ['worker'],
    worker: ['cache'].concat(STORES),
    idgen: [],
  };
  STORES.forEach((t) => { WIRES[t] = []; });
  const WIRE_WHY = {
    client: 'Users talk to your front door: a rate limiter, CDN, load balancer, realtime gateway or app server.',
    limiter: 'A rate limiter passes allowed traffic on to a CDN, LB, gateway or app, and can keep its counters in a cache.',
    cdn: 'A CDN forwards misses to your load balancer, app servers or straight to object storage.',
    lb: 'A load balancer sends traffic to app servers or realtime gateways.',
    ws: 'A realtime gateway hands requests to app servers.',
    app: 'App servers call caches, databases, queues, workers and helper services.',
    cache: 'A cache sits in front of a data store, so misses can fall through to it.',
    queue: 'Workers take jobs off a queue: wire Queue → Workers.',
    worker: 'Workers write their results into caches and data stores.',
    idgen: 'The ID generator only answers calls from app servers.',
  };
  STORES.forEach((t) => { WIRE_WHY[t] = 'Data stores only answer; they do not call other components here.'; });
  function canWire(a, b) {
    if (a === b) return { ok: false, why: 'A component cannot call itself.' };
    if ((WIRES[a] || []).includes(b)) return { ok: true };
    return { ok: false, why: WIRE_WHY[a] || 'That connection is not supported.' };
  }

  /* Monthly cost and instance counts per node. */
  function instances(node) {
    const c = withDefaults(node.type, node.cfg);
    switch (node.type) {
      case 'sql': case 'search': return (c.shards || 1) * (1 + (c.replicas || 0));
      case 'cdn': case 'obj': return 1;
      case 'client': return 0;
      default: return c.n || 1;
    }
  }
  function unitCost(node) {
    if (node.type === 'cache') return CACHE_SIZE[(node.cfg && node.cfg.size) || 'M'].cost;
    return (COMP[node.type] && COMP[node.type].cost) || 0;
  }
  function nodeCost(node, avgInstances) {
    return unitCost(node) * (avgInstances != null ? avgInstances : instances(node));
  }
  function withDefaults(type, cfg) { return Object.assign({}, (COMP[type] && COMP[type].defaults) || {}, cfg || {}); }

  /* Short config summary shown under a node's name (long and compact forms). */
  function configText(n, compact) {
    const c = withDefaults(n.type, n.cfg);
    const nodes = (k) => (compact ? k + ' nodes' : k + ' node' + (k > 1 ? 's' : ''));
    switch (n.type) {
      case 'app': return '×' + c.n + (c.auto ? (compact ? ' auto' : ' · autoscale') : '');
      case 'worker': return '×' + c.n + (c.auto ? (compact ? ' auto' : ' · autoscale') : '') + (c.dedupe ? (compact ? ' ✓id' : ' · idempotent') : '');
      case 'lb': case 'idgen': case 'limiter': case 'ws': return '×' + c.n;
      case 'queue': return compact ? '×' + c.n : c.n + ' broker' + (c.n > 1 ? 's' : '');
      case 'cache': return compact ? c.n + ' · ' + c.size : nodes(c.n) + ' · ' + c.size;
      case 'sql': case 'search': return compact ? (c.shards > 1 ? c.shards + 'sh ' : '') + '1P+' + c.replicas + 'R' : (c.shards > 1 ? c.shards + ' shards · ' : '') + '1P + ' + c.replicas + 'R';
      case 'kv': return nodes(c.n) + (c.cons !== 'quorum' ? ' · ' + c.cons : '');
      case 'tsdb': case 'geo': case 'zset': return nodes(c.n);
      case 'cdn': return compact ? (c.edge ? 'edge' : 'pass') : c.edge ? 'edge cache on' : 'pass-through';
      case 'obj': return compact ? 'files' : 'files & blobs';
      case 'client': return compact ? '' : 'source';
      default: return '';
    }
  }
  /* Types whose run overlay shows "N up". */
  const COUNTED = ['app', 'lb', 'kv', 'idgen', 'worker', 'ws', 'limiter', 'queue', 'tsdb', 'geo', 'zset'];

  Object.assign(Lab, { COMP, CACHE_SIZE, WIRES, SQLISH, KVISH, STORES, COUNTED, canWire, instances, unitCost, nodeCost, withDefaults, configText });
})(typeof window !== 'undefined' ? window : globalThis);
