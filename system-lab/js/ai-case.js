/* System Lab AI Lab — turns a level and a domain into a solvable challenge (pure: shared with the build checker).
   The AI only writes the story. Traffic, targets and the reference design are built here: the reference is sized
   in the simulator until it passes both runs, and the targets and budget are taken from what it achieves. */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  const LEVELS = {
    Easy: { extras: 1, rps: [2000, 6000], spike: 2, slack: 1.6, floor: 150, minutes: 30 },
    Medium: { extras: 2, rps: [8000, 20000], spike: 2.5, slack: 1.35, floor: 100, minutes: 40 },
    Hard: { extras: 3, rps: [20000, 45000], spike: 3, slack: 1.2, floor: 80, minutes: 45 },
  };

  /* Requirements a challenge can add on top of "stateless service + data store". `ask` is what the AI is told. */
  const TRAITS = {
    files: { name: 'Large files', ask: 'users upload and view large files (images, video or documents)' },
    jobs: { name: 'Background work', ask: 'every write triggers slow work that must not delay the user' },
    search: { name: 'Search', ask: 'users search text across all items, and the index is updated in the background' },
    geo: { name: 'Nearby lookups', ask: 'users find things near a location, and positions change often' },
    ranking: { name: 'Live ranking', ask: 'users see a live ranking (top N and their own position)' },
    metrics: { name: 'Time series', ask: 'a very high volume of timestamped measurements is written and rarely read' },
    realtime: { name: 'Realtime push', ask: 'connected users must receive new events instantly, without polling' },
    strong: { name: 'Strong consistency', ask: 'two users must never both get the same scarce thing (no double spend or double booking)' },
    bots: { name: 'Abuse', ask: 'bots hammer the public API and must be turned away' },
    ids: { name: 'Unique IDs', ask: 'every new item needs a short unique ID that never collides' },
    hot: { name: 'Hot keys', ask: 'a few items suddenly become far more popular than the rest' },
  };
  const INDEX = ['search', 'geo', 'ranking', 'metrics'];

  const DOMAINS = [
    { id: 'social', name: 'Social & feeds', traits: ['files', 'jobs', 'hot', 'ids', 'search'] },
    { id: 'chat', name: 'Chat & messaging', traits: ['realtime', 'jobs', 'ids', 'hot', 'search'] },
    { id: 'media', name: 'Video & media', traits: ['files', 'jobs', 'hot', 'ids', 'search'] },
    { id: 'commerce', name: 'E-commerce', traits: ['search', 'strong', 'jobs', 'bots', 'hot', 'files'] },
    { id: 'fintech', name: 'Payments & banking', traits: ['strong', 'jobs', 'ids', 'bots'] },
    { id: 'booking', name: 'Booking & ticketing', traits: ['strong', 'hot', 'bots', 'jobs'] },
    { id: 'mobility', name: 'Rides & delivery', traits: ['geo', 'realtime', 'jobs', 'ids', 'hot'] },
    { id: 'gaming', name: 'Gaming', traits: ['ranking', 'realtime', 'bots', 'hot'] },
    { id: 'iot', name: 'IoT & monitoring', traits: ['metrics', 'bots', 'realtime'], core: 'metrics' },
    { id: 'devtools', name: 'Developer tools', traits: ['ids', 'bots', 'search', 'jobs', 'files'] },
  ];

  // Some requirements contradict each other in this simulator's model.
  function clashes(a, b) {
    if (INDEX.includes(a) && INDEX.includes(b)) return true;
    const pair = (x, ys) => (a === x && ys.includes(b)) || (b === x && ys.includes(a));
    return pair('files', INDEX.concat('realtime', 'strong')) || pair('strong', INDEX.concat('realtime'))
      || pair('metrics', ['jobs', 'files']) || pair('realtime', ['search']);
  }

  /* Random choices for one challenge. Everything after this is deterministic. */
  function recipe(domainId, level, rand = Math.random) {
    const d = DOMAINS.find((x) => x.id === domainId) || DOMAINS[Math.floor(rand() * DOMAINS.length)];
    const L = LEVELS[level] ? level : 'Medium';
    const traits = d.core ? [d.core] : [];
    const pool = Lab.shuffle ? Lab.shuffle(d.traits) : d.traits.slice().sort(() => rand() - 0.5);
    for (const t of pool) {
      if (traits.length >= LEVELS[L].extras) break;
      if (!traits.includes(t) && !traits.some((u) => clashes(t, u))) traits.push(t);
    }
    const [lo, hi] = LEVELS[L].rps;
    // these write far more than one SQL primary or a hot partition can take, so they get less traffic
    const scale = traits.includes('strong') || traits.includes('geo') ? 0.4 : 1;
    return { domain: d.id, level: L, traits, rps: Math.round(((lo + rand() * (hi - lo)) * scale) / 500) * 500 };
  }

  const has = (r, t) => r.traits.includes(t);

  function scenarioFor(r, rps) {
    const s = { rps, read: has(r, 'strong') ? 0.95 : 0.9, ticks: 60, capScale: { app: rps > 15000 ? 4 : 2, lb: rps > 20000 ? 2 : 1 } };
    if (has(r, 'files')) Object.assign(s, { read: 0.98, edgeHit: 0.9, readStore: ['obj'] });
    if (has(r, 'jobs')) Object.assign(s, { job: true, jobMs: 500, workerStore: true });
    if (has(r, 'search')) Object.assign(s, { job: true, jobMs: 300, workerStore: true, readStore: ['search'] }, { capScale: Object.assign(s.capScale, { search: 4 }) });
    if (has(r, 'geo')) Object.assign(s, { read: 0.4, readStore: ['geo'] });
    if (has(r, 'ranking')) Object.assign(s, { read: 0.7, readStore: ['zset'] });
    if (has(r, 'metrics')) { Object.assign(s, { read: 0.05, readStore: ['tsdb'], job: true, jobMs: 200, workerStore: true }); s.capScale.worker = 40; }
    if (has(r, 'realtime')) Object.assign(s, { conns: rps * 15, poll: rps * 3, push: 3 });
    if (has(r, 'bots')) s.abuse = rps * 3;
    return s;
  }

  const rulesFor = (r) => ['durableWrites'].concat(
    has(r, 'jobs') || has(r, 'search') || has(r, 'metrics') ? ['asyncWork'] : [],
    has(r, 'strong') ? ['strongWrites'] : [],
    has(r, 'ids') ? ['uniqueIds'] : []);

  function chaosFor(r) {
    const L = LEVELS[r.level];
    const events = [{ at: 15, kind: 'spike', x: L.spike, dur: 15, ramp: 4, label: `Traffic surge: ${L.spike}×` }];
    const kill = (at, target, label, count = 1) => events.push({ at, kind: 'kill', target, count, label });
    kill(32, 'app', 'An app instance crashed');
    const hard = r.level === 'Hard';
    if (r.level !== 'Easy') {
      if (has(r, 'geo')) kill(42, 'geo', 'A geo index node crashed');
      else if (has(r, 'ranking')) kill(42, 'zset', 'A sorted-set node crashed');
      else if (has(r, 'metrics')) kill(42, 'tsdb', 'A time-series node crashed');
      else if (has(r, 'realtime')) kill(42, 'ws', 'A gateway crashed');
      else if (!has(r, 'files')) kill(42, 'cache', 'A cache node crashed');
    }
    if (hard && (has(r, 'jobs') || has(r, 'search'))) kill(48, 'worker', 'Two workers crashed mid-job', 2);
    if (hard && has(r, 'strong')) events.push({ at: 50, kind: 'killPrimary', target: 'sql', failover: 3, label: 'Database primary died: failing over' });
    if (has(r, 'bots')) events.push({ at: 24, kind: 'attack', x: 2, dur: 15, ramp: 3, label: 'Bot attack doubles' });
    return events;
  }

  /* The reference design: the standard shape for these requirements, at its smallest redundant size. */
  function shape(r) {
    const nodes = [];
    const wires = [];
    const add = (id, type, x, y, cfg) => { nodes.push({ id, type, x, y, cfg: cfg || {} }); return id; };
    const wire = (a, b) => wires.push([a, b]);
    add('users', 'client', 80, 260);
    let front = 'users';
    let x = 80;
    const col = () => (x += 210);
    if (has(r, 'bots')) { add('limiter', 'limiter', col(), 260, { n: 2 }); wire(front, 'limiter'); add('counters', 'cache', x, 440, { n: 2, size: 'S' }); wire('limiter', 'counters'); front = 'limiter'; }
    if (has(r, 'files')) { add('cdn', 'cdn', col(), 260, { edge: true }); wire(front, 'cdn'); front = 'cdn'; }
    add('lb', 'lb', col(), 260, { n: 2 });
    wire(front, 'lb');
    let into = 'lb';
    if (has(r, 'realtime')) { add('ws', 'ws', col(), 260, { n: 2 }); wire('lb', 'ws'); into = 'ws'; }
    add('app', 'app', col(), 260, { n: 2 });
    wire(into, 'app');
    const dataX = col();
    const primary = has(r, 'metrics') ? null : has(r, 'strong') ? add('db', 'sql', dataX + 210, 260, { replicas: 1, shards: 1 }) : add('db', 'kv', dataX + 210, 260, { n: 3 });
    const index = has(r, 'search') ? add('search', 'search', dataX + 210, 100, { replicas: 1 }) : has(r, 'geo') ? add('geo', 'geo', dataX + 210, 100, { n: 3 })
      : has(r, 'ranking') ? add('ranking', 'zset', dataX + 210, 100, { n: 3 }) : has(r, 'metrics') ? add('tsdb', 'tsdb', dataX + 210, 100, { n: 3 }) : null;
    if (has(r, 'files')) { add('files', 'obj', dataX + 210, 100); wire('cdn', 'files'); wire('app', 'files'); wire('app', 'db'); }
    else {
      add('cache', 'cache', dataX, 100, { n: 2, size: 'M' });
      wire('app', 'cache');
      wire('cache', index || primary);
      if (primary) wire('app', primary);
      if (index && !has(r, 'search') && !has(r, 'metrics')) wire('app', index);
    }
    if (has(r, 'ids')) { add('ids', 'idgen', dataX - 210, 440, { n: 2 }); wire('app', 'ids'); }
    if (has(r, 'jobs') || has(r, 'search') || has(r, 'metrics')) {
      add('queue', 'queue', dataX, 440, { n: 2 });
      add('workers', 'worker', dataX + 210, 440, { n: 2, dedupe: true });
      wire('app', 'queue');
      wire('queue', 'workers');
      wire('workers', has(r, 'search') ? 'search' : has(r, 'metrics') ? 'tsdb' : has(r, 'files') ? 'files' : 'db');
    }
    return { nodes, wires };
  }

  /* Give one component more capacity or redundancy. Returns false when it is already at its limit. */
  function grow(node) {
    const c = node.cfg = Lab.withDefaults(node.type, node.cfg);
    const up = (k, max, step = 1) => { if (c[k] >= max) return false; c[k] = Math.min(max, c[k] + step); return true; };
    const quarter = () => Math.max(1, Math.ceil(c.n / 4));
    switch (node.type) {
      case 'app': return up('n', 40, quarter()) || (!c.auto && (c.auto = true));
      case 'worker': return up('n', 60, quarter()) || (!c.auto && (c.auto = true));
      case 'cache': return up('n', 8) || (c.size !== 'L' && !!(c.size = 'L'));
      case 'kv': case 'tsdb': case 'geo': return up('n', 12);
      case 'zset': case 'queue': case 'limiter': return up('n', 8);
      case 'sql': case 'search': return up('replicas', 5) || up('shards', 8);
      case 'lb': case 'idgen': return up('n', 4);
      case 'ws': return up('n', 24, quarter());
      default: return false;
    }
  }

  // The loosest targets a challenge may set.
  const MAX = { err: 0.03, p99: 600, lag: 120, leak: 0.06 };

  function size(design, specs) {
    for (let i = 0; i < 70; i++) {
      const runs = specs.map((spec) => ({ spec, sum: Lab.simulate(design, spec.scenario).summary }));
      const bad = runs.filter(({ spec, sum }) => !Lab.evaluate(design, { summary: sum }, spec).pass);
      if (!bad.length) return true;
      const want = new Set();
      for (const { spec, sum } of bad) {
        Object.entries(sum.peakRho).filter(([, rho]) => rho >= 0.75).forEach(([id]) => want.add(id));
        sum.spof.forEach((id) => want.add(id));
        if (spec.slo.lag != null && sum.lag > spec.slo.lag) design.nodes.filter((n) => n.type === 'worker').forEach((n) => want.add(n.id));
      }
      if (!want.size) {
        const top = Object.entries(bad[0].sum.peakRho).sort((a, b) => b[1] - a[1])[0];
        if (top) want.add(top[0]);
      }
      let grew = false;
      design.nodes.forEach((n) => { if (want.has(n.id) && grow(n)) grew = true; });
      if (!grew) return false;
    }
    return false;
  }

  const roundUp = (v, step) => Math.ceil(v / step - 1e-9) * step;

  function attempt(r, rps) {
    const L = LEVELS[r.level];
    const scenario = scenarioFor(r, rps);
    const events = chaosFor(r);
    const rules = rulesFor(r);
    const jobs = !!scenario.job;
    const slo = (err, p99, lag) => Object.assign({ p99, err, availability: 0.999 },
      jobs ? { lag } : null, has(r, 'bots') ? { leak: 0.05 } : null, has(r, 'strong') && jobs ? { dupes: 0 } : null);
    const chaosRules = rules.concat('noSPOF', jobs && r.level !== 'Easy' ? ['idempotent'] : []);
    const chaosScenario = Object.assign({}, scenario, has(r, 'hot') ? { skew: r.level === 'Hard' ? 3 : 2 } : null, { events });
    const specs = [
      { scenario, rules, slo: slo(0.001, 250, 30) },
      { scenario: chaosScenario, rules: chaosRules, slo: slo(0.008, 400, 60) },
    ];
    const reference = shape(r);
    // Size without the failover: it drops some writes whatever the design, and allowing for that
    // here would also excuse a database that is simply too small.
    const steady = Object.assign({}, chaosScenario, { events: events.filter((e) => e.kind !== 'killPrimary') });
    if (!size(reference, [specs[0], Object.assign({}, specs[1], { scenario: steady })])) return null;

    // Targets follow what the reference achieves, with headroom.
    const got = specs.map((s) => Lab.simulate(reference, s.scenario).summary);
    const target = (i, errFloor) => {
      const s = got[i];
      const p99 = Math.min(MAX.p99, roundUp(Math.max(L.floor * (i ? 1.5 : 1), s.p99 * L.slack), 10));
      const err = Math.min(MAX.err, Math.max(errFloor, roundUp(s.err * L.slack, 0.001)));
      const lag = Math.min(MAX.lag, roundUp(Math.max(10, s.lag * L.slack), 5));
      return slo(err, p99, lag);
    };
    const budget = roundUp(Math.max(got[0].cost, got[1].cost) * L.slack, 100);
    specs[0] = Object.assign(specs[0], { slo: target(0, 0.001), budget });
    specs[1].slo = target(1, 0.005);
    if (!specs.every((s) => Lab.evaluate(reference, Lab.simulate(reference, s.scenario), s).pass)) return null;

    const start = { nodes: [{ id: 'users', type: 'client', x: 80, y: 260, locked: true }], wires: [] };
    return {
      rps, reference, start, design: specs[0],
      chaos: specs[1], events,
      minutes: L.minutes,
    };
  }

  /* recipe → challenge. Lowers the traffic if the reference cannot be sized for it. */
  function build(r) {
    if (!r || !LEVELS[r.level] || !Array.isArray(r.traits) || !r.traits.every((t) => TRAITS[t]) || !(r.rps > 0)) return null;
    for (let rps = r.rps, i = 0; i < 6; i++, rps = roundUp(rps * 0.7, 500)) {
      const c = attempt(r, rps);
      if (c) return c;
    }
    return null;
  }

  Lab.aiCase = { LEVELS, TRAITS, DOMAINS, recipe, build, clashes };
})(typeof window !== 'undefined' ? window : globalThis);
