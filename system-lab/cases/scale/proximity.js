/* Heavy scale · Ride matching — huge location write rates in an in-memory geo index, hot downtown cells. */
Lab.registerCase({
  id: 'proximity',
  world: 'scale',
  title: 'Ride matching',
  icon: '🚕',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Drivers send their location every few seconds; riders ask “which drivers are near me?”. Most traffic is <b>location writes</b>, and downtown cells are far busier than the suburbs.',
    functional: ['Drivers report location', 'Riders find nearby available drivers'],
    nonFunctional: ['p99 ≤ 80ms', 'Errors ≤ 0.1%', 'Survive rush hour'],
    numbers: [['Active drivers', '180,000'], ['Location update', 'every 4s'], ['Rider searches', '15,000/s'], ['Downtown cells', '~2× average load']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Location writes per second: 180,000 drivers every 4 seconds?',
      unit: 'writes/s', min: 1000, max: 1000000, log: true, answer: 45000, tol: 0.2,
      work: '180,000 ÷ 4 = <b>45,000 writes/s</b>, 3× the searches. This is a write-heavy system.',
    },
    {
      type: 'choice',
      q: 'Do you need to store every location ping durably?',
      options: [
        { t: 'No: only the latest position matters for matching; trips are logged separately', ok: true, why: 'Locations are ephemeral. An in-memory index overwritten every 4s is perfect.' },
        { t: 'Yes, every ping in a SQL table', why: '45,000 durable writes/s for data that is stale in 4 seconds.' },
      ],
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How do you find drivers within 2 km without scanning everyone?',
      options: [
        { t: 'Geohash the map into cells; look up the rider’s cell and its 8 neighbours', ok: true, why: 'A handful of key lookups instead of distance math against 180,000 drivers.' },
        { t: '<code>SELECT … ORDER BY distance(lat, lng) LIMIT 10</code>', why: 'Computes the distance to every driver on every search.' },
        { t: 'Ask every driver’s phone', why: 'Fun idea, terrible latency.' },
      ],
    },
    {
      type: 'choice',
      q: 'Downtown cells are much busier. What helps most?',
      options: [
        { t: 'Smaller cells where density is high (quadtree) and more index nodes', ok: true, why: 'Adaptive cells split hot areas so no single key carries a whole downtown.' },
        { t: 'Bigger cells everywhere', why: 'Makes hot cells hotter and searches return more drivers to filter.' },
      ],
    },
    {
      type: 'choice',
      q: 'Which geohash precision fits a ~1 km search radius?',
      options: [
        { t: '6 characters (~1.2 km × 0.6 km cells)', ok: true, why: 'Cells near the search radius keep the neighbour lookup to 9 cells.' },
        { t: '2 characters (~1,250 km cells)', why: 'One cell would hold a whole country’s drivers.' },
        { t: '10 characters (~1 m cells)', why: 'Thousands of cells to cover 1 km.' },
      ],
    },
  ],

  design: {
    intro: 'Absorb <b>45,000 location writes/s</b> and answer <b>15,000 searches/s</b> within 80ms. Downtown makes some keys ~2× hotter.',
    palette: ['lb', 'app', 'geo', 'sql', 'kv', 'cache'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Drivers + riders', locked: true }],
      wires: [],
    },
    scenario: { rps: 60000, read: 0.25, ticks: 60, skew: 2, readStore: ['geo'], capScale: { app: 5, lb: 2, sql: 0.1 } },
    slo: { p99: 80, err: 0.001, availability: 0.999 },
    rules: [],
    budget: 2600,
    hints: [
      'Users → LB → App → <b>Geo index</b>. In memory, keyed by cell.',
      'Hot cells halve the effective capacity of a node: 45,000 writes ÷ (20,000 per node ÷ 2) at ~65% busy ≈ 7 nodes.',
      'SQL with distance queries will not keep up with 45,000 writes/s.',
    ],
  },

  chaos: {
    intro: 'Rush hour at <b>15s</b>: <b>1.5×</b> traffic for 20s. At <b>40s</b> a geo index node dies.',
    events: [
      { at: 15, kind: 'spike', x: 1.5, dur: 20, ramp: 4, label: 'Rush hour: 1.5× traffic' },
      { at: 40, kind: 'kill', target: 'geo', count: 1, label: 'Geo index node crashed' },
    ],
    slo: { p99: 100, err: 0.005, availability: 0.999 },
    rules: ['noSPOF'],
    hints: [
      'Autoscale the app tier.',
      'Size the geo index for rush hour on the hottest cells.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Drivers + riders' },
      { id: 'lb', type: 'lb', x: 320, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 240, cfg: { n: 16, auto: true } },
      { id: 'geo', type: 'geo', x: 800, y: 240, cfg: { n: 8 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'geo']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Drivers + riders' },
      { id: 'lb', type: 'lb', x: 320, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 560, y: 240, cfg: { n: 16 } },
      { id: 'db', type: 'sql', x: 800, y: 240, cfg: { replicas: 2, shards: 2 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'db']],
  },

  debrief: {
    summary: 'Treat locations as ephemeral, write-heavy data: keep the latest position per driver in an in-memory index keyed by geohash cell, search the rider’s cell plus neighbours, and split hot downtown cells. Persist trips, not pings.',
    tradeoffs: [
      { title: 'Geohash vs quadtree', a: 'Geohash: fixed grid, simple string prefixes, easy to shard.', b: 'Quadtree: adapts cell size to density, more complex to rebalance.' },
      { title: 'Update rate vs accuracy', a: 'Every 2s: accurate ETAs, double the writes.', b: 'Every 5–10s: cheaper, slightly stale positions; adapt by speed.' },
      { title: 'Shard by region vs by cell hash', a: 'By city/region: locality, but big cities become hot shards.', b: 'By cell hash: even spread, neighbour lookups hit several shards.' },
    ],
    interview: [
      'Clarify: drivers, update interval, search radius, matching vs just showing.',
      'Estimate writes: drivers ÷ interval → 45k/s; reads 15k/s.',
      'Index: geohash/quadtree in memory; latest location only; TTL drivers who go silent.',
      'Search: rider cell + 8 neighbours → filter by distance and availability → rank.',
      'Hot spots: adaptive cells, more shards downtown; trips/billing in durable stores.',
    ],
  },

  card: {
    id: 'proximity',
    front: 'Nearby drivers: how?',
    back: 'Keep each driver’s latest location in an in-memory geo index keyed by geohash (or quadtree) cell; search the rider’s cell + 8 neighbours, then filter by distance. Locations are ephemeral (overwrite, TTL); split hot downtown cells; persist trips, not pings.',
  },
});
