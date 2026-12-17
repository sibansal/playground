/* System Lab — flow simulator. Pure and deterministic: same design + scenario, same numbers.
 *
 * Model (per tick = 1 simulated second):
 *   - Traffic leaves the Users node as reads, writes and (optionally) abusive bot requests, and is routed by component type.
 *   - Every component has a capacity. Utilization ρ = load / capacity.
 *   - Latency stays near base until ~70% busy, then climbs steeply (queues). At ρ ≥ 1 the excess times out.
 *   - Queues take jobs instantly; workers drain them at their own rate. Backlog ÷ throughput = job lag.
 *   - Failures (killed instances, cache flushes, primary loss, partitions, slow jobs) and spikes come from scenario events.
 *
 * Scenario fields (all optional): rps, read, ticks, profile ('steady'|'wave'), skew, capScale, events,
 *   edgeHit (CDN hit ratio), readStore (preferred store types for reads), fanout (store writes per fan-out job), push (realtime pushes per message),
 *   fanin (store reads per cache miss), jobMs (worker time per job), jobs (jobs per write), job (true: writes need a background job),
 *   abuse (bot req/s; 'attack' events multiply it), 'burst' events multiply writes only, conns (open realtime connections), poll (extra reads/s when clients must poll), ryw (share of reads
 *   that must see the reader's own write), idOnly (a write is done once it has an ID), clock (scenario has clock drift).
 */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  const TIMEOUT = 1000; // ms counted for a request that times out in an overloaded queue
  const REFUSED = 30; // ms for a fast failure (nothing healthy to talk to)
  const { SQLISH, KVISH, STORES } = Lab;
  const DURABLE = ['sql', 'search', 'kv', 'tsdb', 'obj'];
  const SHARED = ['lb', 'app', 'idgen', 'cache', 'cdn', 'limiter', 'ws', 'queue', 'worker', 'obj'];
  const FRONT = ['limiter', 'cdn', 'lb', 'app', 'ws'];

  // Multi-core servers stay flat until busy, then hockey-stick: ~1.4× at 70%, 2× at 80%, 4× at 90%.
  const slow = (rho) => (rho >= 0.99 ? 20 : Math.min(20, 1 + (0.5 * Math.pow(rho, 4)) / (1 - rho)));

  // Key-value consistency levels: copies a request waits for, latency factor, read capacity factor.
  const CONS = {
    one: { need: () => 1, lat: 0.8, rcap: 1.5 },
    quorum: { need: (r) => Math.floor(r / 2) + 1, lat: 1, rcap: 1 },
    all: { need: (r) => r, lat: 1.4, rcap: 0.7 },
  };
  const consOf = (n) => (n.type === 'kv' ? n.cfg.cons || 'quorum' : 'quorum');
  const needOf = (n) => CONS[consOf(n)].need(Math.min(3, n.cfg.n));

  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return r;
  }
  /* Share of keys (3 copies on random nodes of n) with fewer than `need` reachable copies when d nodes are unreachable. */
  function keyFail(n, d, need) {
    if (d <= 0) return 0;
    if (d >= n) return 1;
    const r = Math.min(3, n);
    let f = 0;
    for (let a = 0; a < need; a++) f += comb(n - d, a) * comb(d, r - a);
    return Math.min(1, f / comb(n, r));
  }

  function prepare(design, scenario) {
    const nodes = {};
    for (const n of design.nodes) nodes[n.id] = { id: n.id, type: n.type, cfg: Lab.withDefaults(n.type, n.cfg), label: n.label };
    const out = {};
    const inn = {};
    for (const id in nodes) { out[id] = []; inn[id] = []; }
    for (const [a, b] of design.wires) {
      if (!nodes[a] || !nodes[b] || !Lab.canWire(nodes[a].type, nodes[b].type).ok) continue;
      if (!out[a].includes(b)) { out[a].push(b); inn[b].push(a); }
    }
    const client = Object.values(nodes).find((n) => n.type === 'client');
    const behindLB = {};
    // a load balancer (or, for app servers, a realtime gateway) spreads requests over every instance
    for (const id in nodes) behindLB[id] = inn[id].some((p) => nodes[p].type === 'lb' || (nodes[p].type === 'ws' && nodes[id].type === 'app'));
    // can users reach a realtime gateway? (otherwise they poll)
    const reach = new Set();
    if (client) {
      const stack = [client.id];
      while (stack.length) {
        const id = stack.pop();
        if (reach.has(id)) continue;
        reach.add(id);
        for (const c of out[id]) if (FRONT.includes(nodes[c].type)) stack.push(c);
      }
    }
    const hasWS = [...reach].some((id) => nodes[id].type === 'ws');
    const capScale = (scenario && scenario.capScale) || {};
    return { nodes, out, inn, client, behindLB, capScale, hasWS };
  }

  const kids = (g, id, types) => g.out[id].filter((c) => types.includes(g.nodes[c].type));
  function pickStore(g, id, scen) {
    const ss = kids(g, id, STORES);
    if (!ss.length) return null;
    for (const t of scen.readStore || []) { const f = ss.find((c) => g.nodes[c].type === t); if (f) return f; }
    return ss[0];
  }
  /* Stores an app writes to directly. With no direct store and no queue/workers, writes go through to the cache's store. */
  function writeStores(g, appId) {
    let ss = kids(g, appId, STORES);
    const cache = kids(g, appId, ['cache'])[0];
    if (!ss.length && cache && !kids(g, appId, ['queue', 'worker']).length) ss = kids(g, cache, STORES);
    return ss;
  }

  function groupAvail(g, n, kind) {
    const a = Lab.COMP[n.type].avail;
    const c = n.cfg;
    switch (n.type) {
      case 'lb': case 'idgen': case 'limiter': case 'queue': case 'worker': return 1 - Math.pow(1 - a, c.n);
      case 'app': case 'ws': return g.behindLB[n.id] ? 1 - Math.pow(1 - a, c.n) : a;
      case 'sql': case 'search':
        if (kind === 'read') return 1 - Math.pow(1 - a, 1 + c.replicas);
        return c.replicas > 0 ? (1 - Math.pow(1 - a, 2)) * 0.9999 : a;
      case 'kv': case 'tsdb': case 'geo': case 'zset': {
        const r = Math.min(3, c.n);
        const need = needOf(n);
        let p = 0;
        for (let k = need; k <= r; k++) p += comb(r, k) * Math.pow(a, k) * Math.pow(1 - a, r - k);
        return p;
      }
      case 'cdn': case 'obj': return a;
      default: return 1;
    }
  }
  function isSpof(g, n) {
    const c = n.cfg;
    switch (n.type) {
      case 'lb': case 'idgen': case 'limiter': case 'queue': case 'worker': return c.n < 2;
      case 'app': case 'ws': return c.n < 2 || !g.behindLB[n.id];
      case 'sql': case 'search': return c.replicas < 1;
      case 'kv': case 'tsdb': case 'geo': case 'zset': return keyFail(c.n, 1, needOf(n)) > 0;
      default: return false;
    }
  }

  /* ---------- Static checks: availability, single points of failure, wiring issues ---------- */
  function structure(design, scenario) {
    scenario = scenario || {};
    const g = prepare(design, scenario);
    const issues = [];
    const spof = new Set();
    const used = new Set();
    const readMix = scenario.read != null ? scenario.read : 0.9;
    const W = { durable: false, strong: true, stores: 0 };
    const mark = (id) => { used.add(id); if (isSpof(g, g.nodes[id])) spof.add(id); };
    const A = (id, kind) => groupAvail(g, g.nodes[id], kind);
    const noteWrite = (s) => {
      const n = g.nodes[s];
      W.stores++;
      if (DURABLE.includes(n.type)) W.durable = true;
      if (!(n.type === 'sql' || (n.type === 'kv' && consOf(n) !== 'one'))) W.strong = false;
    };
    function workerOut(w) {
      mark(w);
      const ss = kids(g, w, STORES.concat(['cache']));
      ss.forEach((s) => { if (g.nodes[s].type === 'cache') used.add(s); else { mark(s); noteWrite(s); } });
      if (!ss.length && scenario.workerStore) issues.push({ code: 'worker-no-store', id: w });
    }
    function viaQueue(q) {
      mark(q);
      const ws = kids(g, q, ['worker']);
      if (!ws.length) issues.push({ code: 'queue-idle', id: q });
      ws.forEach(workerOut);
      return A(q, 'write');
    }

    function walk(id, kind, seen) {
      if (seen.has(id)) return 0;
      seen = new Set(seen).add(id);
      const n = g.nodes[id];
      if (n.type !== 'client') mark(id);
      used.add(id);
      const self = n.type === 'client' ? 1 : A(id, kind);
      const across = (ks) => avg(ks.map((k) => walk(k, kind, seen)));
      const deadEnd = () => { issues.push({ code: 'dead-end', id, kind }); return 0; };
      switch (n.type) {
        case 'client': {
          const q = kids(g, id, ['queue']);
          if (kind === 'write' && q.length) return avg(q.map(viaQueue));
          const ks = kids(g, id, FRONT);
          return ks.length ? across(ks) : deadEnd();
        }
        case 'limiter': {
          kids(g, id, ['cache', 'zset']).forEach((c) => used.add(c));
          const ks = kids(g, id, ['cdn', 'lb', 'app', 'ws']);
          return ks.length ? self * across(ks) : deadEnd();
        }
        case 'cdn': {
          let ks = kids(g, id, ['lb', 'app']);
          const o = kids(g, id, ['obj']);
          if (kind === 'read' && o.length && (!ks.length || (scenario.readStore || [])[0] === 'obj')) ks = o;
          else o.forEach((c) => used.add(c));
          return ks.length ? self * across(ks) : deadEnd();
        }
        case 'lb': {
          const ks = kids(g, id, ['app', 'ws']);
          if (!ks.length) { issues.push({ code: 'lb-empty', id }); return 0; }
          return self * across(ks);
        }
        case 'ws': {
          if (n.cfg.n > 1 && !g.behindLB[id]) issues.push({ code: 'no-lb', id });
          const ks = kids(g, id, ['app']);
          return ks.length ? self * across(ks) : deadEnd();
        }
        case 'app': {
          if (n.cfg.n > 1 && !g.behindLB[id]) issues.push({ code: 'no-lb', id });
          let a = self;
          const cache = kids(g, id, ['cache'])[0];
          if (kind !== 'write') {
            if (cache) used.add(cache);
            const st = (cache && pickStore(g, cache, scenario)) || pickStore(g, id, scenario);
            if (!st) { issues.push({ code: 'no-store', id, kind }); return 0; }
            mark(st);
            return a * A(st, 'read');
          }
          const idg = kids(g, id, ['idgen'])[0];
          if (idg) { mark(idg); a *= A(idg, 'write'); }
          const ss = writeStores(g, id);
          ss.forEach((s) => { mark(s); noteWrite(s); a *= A(s, 'write'); });
          const q = kids(g, id, ['queue'])[0];
          const wk = kids(g, id, ['worker'])[0];
          if (q) a *= viaQueue(q);
          else if (wk) { workerOut(wk); a *= A(wk, 'write'); if (scenario.job) issues.push({ code: 'sync-job', id: wk }); }
          if (!ss.length && !q && !wk) {
            if (idg && scenario.idOnly) return a;
            issues.push({ code: 'no-store', id, kind });
            return 0;
          }
          if (scenario.job && !q && !wk) issues.push({ code: 'no-worker', id });
          return a;
        }
        default: return self;
      }
    }

    let availability = 0;
    if (!g.client) issues.push({ code: 'no-client' });
    else {
      const r = readMix > 0 ? walk(g.client.id, 'read', new Set()) : 0;
      const w = readMix < 1 ? walk(g.client.id, 'write', new Set()) : 0;
      availability = readMix * r + (1 - readMix) * w;
    }
    const unused = Object.keys(g.nodes).filter((id) => !used.has(id) && g.nodes[id].type !== 'client');
    unused.forEach((id) => issues.push({ code: 'unused', id }));
    return { availability, spof: [...spof], issues: dedupe(issues), unused, writes: W };
  }
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  function dedupe(list) {
    const seen = new Set();
    return list.filter((i) => { const k = i.code + '|' + (i.id || '') + '|' + (i.kind || ''); if (seen.has(k)) return false; seen.add(k); return true; });
  }

  /* ---------- Time-stepped traffic run ---------- */
  function simulate(design, scenario) {
    scenario = Object.assign({ rps: 1000, read: 0.9, ticks: 60, profile: 'steady', skew: 1, events: [] }, scenario);
    const g = prepare(design, scenario);
    const st = structure(design, scenario);
    const T = scenario.ticks;
    const ids = Object.keys(g.nodes);
    const jobSec = (scenario.jobMs || Lab.COMP.worker.lat) / 1000;

    // Mutable per-node state across ticks.
    const S = {};
    for (const id of ids) {
      S[id] = { inst: Lab.instances(g.nodes[id]), dead: 0, boots: [], calm: 0, instSum: 0, warm: null, primaryDownUntil: -1, backlog: 0, lag: 0, rate: 0, demand: 0 };
    }
    const findTarget = (t) => (g.nodes[t] ? t : ids.find((id) => g.nodes[id].type === t));
    const matches = (e, id) => !e.target || e.target === id || e.target === g.nodes[id].type;
    const during = (kind, t) => scenario.events.filter((e) => e.kind === kind && t >= e.at && t < e.at + (e.dur || 10));
    const mult = (kind, t) => during(kind, t).reduce((m, e) => m * (1 + ((e.x || 2) - 1) * Math.min(1, (t - e.at + 1) / (e.ramp || 1))), 1);

    const ticks = [];
    const pool = []; // [latency, weight] of successful requests across the run
    let totalW = 0;
    let errW = 0;
    let readOkW = 0;
    let staleW = 0;
    let botW = 0;
    let botReachW = 0;
    let dupes = 0;
    let maxLag = 0;
    const share = {}; // node → latency-weighted contribution, for "where does the time go"
    const peakRho = {};
    const errAt = {}; // node → dropped requests

    for (let t = 0; t < T; t++) {
      // 1. events that start now
      for (const ev of scenario.events) {
        if (ev.at !== t) continue;
        const id = ev.target && findTarget(ev.target);
        if (!id) continue;
        const n = g.nodes[id];
        if (ev.kind === 'kill') {
          const k = ev.count || 1;
          if (n.type === 'worker') {
            // jobs that were mid-flight on the dead workers get redelivered
            const inflight = S[id].rate * Math.min(1, k / Math.max(1, S[id].inst - S[id].dead)) * Math.max(1, jobSec);
            if (!n.cfg.dedupe && inflight > 0) dupes += Math.max(1, inflight * 0.5);
          }
          S[id].dead += k;
          if (n.type === 'cache') S[id].warm = { t0: t, lost: Math.min(1, k / Math.max(1, n.cfg.n)) };
        }
        if (ev.kind === 'flush') S[id].warm = { t0: t, lost: 1 };
        if (ev.kind === 'killPrimary') {
          S[id].primaryDownUntil = n.cfg.replicas > 0 ? t + (ev.failover || 4) : Infinity;
          if (n.cfg.replicas > 0) S[id].dead += 1; // the old primary is gone; a replica is promoted, so one fewer copy
        }
      }

      // 2. traffic this tick
      const spike = mult('spike', t);
      const base = scenario.rps * (scenario.profile === 'wave' ? 0.75 - 0.25 * Math.cos((t / T) * Math.PI * 2) : 1) * spike;
      const rate = { read: base * scenario.read, write: base * (1 - scenario.read) * mult('burst', t), bot: (scenario.abuse || 0) * mult('attack', t) };
      if (scenario.poll && !g.hasWS) rate.read += scenario.poll * spike;
      const conns = (scenario.conns || 0) * spike;
      const fanX = mult('fanout', t); // a celebrity post: each fan-out job has many more followers to write to
      const fan = (scenario.fanout || 1) * fanX;
      const jobsPerWrite = scenario.jobs || 1;

      // 3. capacity per node this tick
      for (const id of ids) {
        const s = S[id];
        while (s.boots.length && s.boots[0].ready <= t) s.inst += s.boots.shift().count;
        s.instSum += s.inst;
      }
      const healthy = (id) => Math.max(0, S[id].inst - S[id].dead);
      const part = {};
      for (const e of during('partition', t)) {
        const id = findTarget(e.target || 'kv');
        if (id) part[id] = Math.max(part[id] || 0, e.count || Math.max(1, Math.floor(g.nodes[id].cfg.n / 3)));
      }
      const lagging = (id) => during('lag', t).some((e) => matches(e, id));
      const slowX = (id) => during('slow', t).filter((e) => matches(e, id)).reduce((m, e) => m * (e.x || 3), 1);
      const clockBad = (id) => during('clock', t).some((e) => matches(e, id));
      const wsNodes = ids.filter((id) => g.nodes[id].type === 'ws');

      const cap = (id, kind) => {
        const n = g.nodes[id];
        const C = Lab.COMP[n.type];
        const sc = g.capScale[n.type] || 1;
        const skew = scenario.skew || 1;
        const c = n.cfg;
        switch (n.type) {
          case 'lb': case 'idgen': case 'cache': case 'limiter': case 'queue': return C.cap * sc * healthy(id);
          case 'app': case 'ws': return C.cap * sc * (g.behindLB[id] ? healthy(id) : Math.min(1, healthy(id)));
          case 'worker': return (C.cap * sc * healthy(id)) / slowX(id) / fanX;
          case 'cdn': case 'obj': return C.cap * sc;
          case 'sql': case 'search': {
            const sh = c.shards;
            const hot = sh > 1 ? skew : 1;
            const down = t < S[id].primaryDownUntil;
            if (kind === 'write') return down ? 0 : (C.wcap * sc * sh) / hot;
            // the dead primary is already counted in `dead`; replicas keep serving reads while one is promoted
            const copies = Math.max(0, sh * (1 + c.replicas) - S[id].dead - (down && c.replicas === 0 ? sh : 0));
            return (C.cap * sc * copies) / hot;
          }
          case 'kv': case 'tsdb': case 'geo': case 'zset': {
            const hn = Math.max(0, healthy(id) - (part[id] || 0));
            if (hn <= 0) return 0;
            const hot = hn > 1 ? skew : 1;
            const rc = kind === 'write' ? 1 : CONS[consOf(n)].rcap;
            return ((kind === 'write' ? C.wcap : C.cap) * sc * hn * rc) / hot;
          }
          default: return Infinity;
        }
      };
      // share of requests that fail fast because too few copies of their key are reachable
      const unavail = (id) => {
        const n = g.nodes[id];
        if (!KVISH.includes(n.type)) return 0;
        return keyFail(n.cfg.n, Math.min(n.cfg.n, S[id].dead + (part[id] || 0)), needOf(n));
      };
      // share of successful reads at this store that may return stale data
      const staleAt = (id) => {
        const n = g.nodes[id];
        if (KVISH.includes(n.type)) {
          if (consOf(n) !== 'one') return 0;
          return S[id].dead + (part[id] || 0) > 0 ? 0.3 : 0.01;
        }
        if (n.type === 'sql' && scenario.ryw && n.cfg.replicas > 0 && n.cfg.ryw !== 'primary') {
          return scenario.ryw * (n.cfg.replicas / (1 + n.cfg.replicas)) * (lagging(id) ? 0.8 : 0.05);
        }
        return 0;
      };
      // after a flush or a lost node, a cache refills over ~12s of misses
      const warmth = (id) => {
        const w = S[id].warm;
        return w ? 1 - w.lost * (1 - Math.min(1, (t - w.t0) / 12)) : 1;
      };
      const hitRate = (id) => {
        const n = g.nodes[id];
        if (healthy(id) <= 0) return 0;
        return Lab.CACHE_SIZE[n.cfg.size || 'M'].hit * warmth(id);
      };

      // 4. route traffic; iterate so drops upstream lower the load downstream
      let serve = {};
      let lat = {};
      let un = {};
      for (const id of ids) { serve[id] = { read: 1, write: 1 }; lat[id] = { read: 0, write: 0 }; un[id] = { read: 0, write: 0 }; }
      let load;
      let outcomes;
      let wireRate;
      let asyncRes;
      const tot = (id) => load[id].read + load[id].write + load[id].push;
      const rhoOf = (id, kind) => {
        const n = g.nodes[id];
        const c = cap(id, kind);
        if (SHARED.includes(n.type)) {
          const l = tot(id);
          let rho = c > 0 ? l / c : l > 0 ? Infinity : 0;
          if (n.type === 'ws' && conns > 0) {
            const cc = Lab.COMP.ws.conns * (g.behindLB[id] ? healthy(id) : Math.min(1, healthy(id)));
            rho = Math.max(rho, cc > 0 ? conns / wsNodes.length / cc : Infinity);
          }
          return rho;
        }
        const l = load[id][kind];
        let rho = c > 0 ? l / c : l > 0 ? Infinity : 0;
        if (kind === 'read' && n.type === 'sql' && scenario.ryw && n.cfg.ryw === 'primary' && n.cfg.replicas > 0 && l > 0) {
          const pc = t < S[id].primaryDownUntil ? 0 : (Lab.COMP.sql.cap * (g.capScale.sql || 1) * n.cfg.shards) / (n.cfg.shards > 1 ? scenario.skew || 1 : 1);
          if (pc > 0) rho = Math.max(rho, (scenario.ryw * l) / pc); // during failover these reads fall back to replicas
        }
        return rho;
      };

      for (let iter = 0; iter < 5; iter++) {
        load = {};
        wireRate = {};
        outcomes = [];
        for (const id of ids) load[id] = { read: 0, write: 0, push: 0 };
        if (g.client) for (const kind of ['read', 'write', 'bot']) if (rate[kind] > 0) visit(g.client.id, kind, rate[kind], 0, [], null);
        // realtime gateways push every message they carry to its recipients
        for (const id of wsNodes) load[id].push += load[id].write * (scenario.push || 1);
        // workers drain queues; the jobs' writes land on their stores
        asyncRes = {};
        for (const q of ids) {
          if (g.nodes[q].type !== 'queue') continue;
          const inRate = load[q].write * serve[q].write;
          const wks = kids(g, q, ['worker']);
          const wcap = wks.reduce((a, w) => a + cap(w, 'write'), 0);
          const demand = S[q].backlog + inRate;
          const done = Math.min(demand, wcap);
          let okFrac = 1;
          for (const w of wks) {
            const sh = wcap > 0 ? cap(w, 'write') / wcap : 1 / wks.length;
            load[w].write += (inRate + S[q].backlog / 5) * sh;
            if (done > 0) wireRate[q + '>' + w] = (wireRate[q + '>' + w] || 0) + done * sh;
            for (const s of kids(g, w, STORES.concat(['cache']))) {
              load[s].write += done * sh * fan;
              if (done > 0) wireRate[w + '>' + s] = (wireRate[w + '>' + s] || 0) + done * sh * fan;
              okFrac = Math.min(okFrac, serve[s].write * (1 - un[s].write));
            }
          }
          asyncRes[q] = { inRate, demand, done, eff: done * okFrac, wks, wcap };
        }
        // capacities → served fraction and latency
        const nServe = {};
        const nLat = {};
        const nUn = {};
        for (const id of ids) {
          const n = g.nodes[id];
          nServe[id] = { read: 1, write: 1 };
          nLat[id] = { read: 0, write: 0 };
          nUn[id] = { read: 0, write: 0 };
          if (n.type === 'client') continue;
          const C = Lab.COMP[n.type];
          for (const kind of ['read', 'write']) {
            const c = cap(id, kind);
            const rho = rhoOf(id, kind);
            nServe[id][kind] = c <= 0 ? 0 : rho <= 1 ? 1 : 1 / rho;
            nUn[id][kind] = unavail(id);
            let base = kind === 'write' && C.wlat ? C.wlat : C.lat;
            if (n.type === 'worker') base = jobSec * 1000 * slowX(id);
            if (KVISH.includes(n.type)) base *= CONS[consOf(n)].lat;
            nLat[id][kind] = base * slow(Math.min(rho, 0.999));
          }
        }
        serve = nServe;
        lat = nLat;
        un = nUn;
      }

      function visit(id, kind, r, acc, path, ctx) {
        const n = g.nodes[id];
        const bk = kind === 'write' ? 'write' : 'read';
        // cache-aside: with every cache node down, the app reads straight from the store
        if (n.type === 'cache' && healthy(id) <= 0 && ctx && ctx.store) {
          wireRate[id + '>' + ctx.store] = (wireRate[id + '>' + ctx.store] || 0) + r;
          return visit(ctx.store, kind, r, acc, path, { fanin: true });
        }
        if (kind === 'bot' && (n.type === 'app' || n.type === 'ws')) outcomes.push({ w: r, reach: true, kind });
        if (n.type !== 'client') {
          load[id][bk] += r;
          if (ctx && ctx.fanin && scenario.fanin > 1) load[id][bk] += r * (scenario.fanin - 1);
          const u = un[id][bk];
          if (u > 0) { outcomes.push({ w: r * u, lat: acc + REFUSED, err: true, at: id, kind }); r *= 1 - u; }
          const sv = serve[id][bk];
          if (sv < 1) {
            outcomes.push({ w: r * (1 - sv), lat: acc + (cap(id, bk) <= 0 ? REFUSED : TIMEOUT), err: true, at: id, kind });
            r *= sv;
          }
          if (r <= 1e-12) return;
          acc += lat[id][bk] * (ctx && ctx.fanin && scenario.fanin > 1 ? 1 + Math.log2(scenario.fanin) / 4 : 1);
        }
        const here = path.concat(id);
        const wire = (c, q) => { wireRate[id + '>' + c] = (wireRate[id + '>' + c] || 0) + q; };
        const go = (c, q, a, ctx2) => { wire(c, q); visit(c, kind, q, a, here, ctx2); };
        const fail = (w) => outcomes.push({ w, lat: acc + REFUSED, err: true, at: id, kind });
        const spread = (ks, q) => ks.forEach((c) => go(c, q / ks.length, acc, null));
        // call a dependency inline (not a hop on the path): apply its failures, return its latency
        const call = (c, q, kk) => {
          load[c][kk] += q;
          wire(c, q);
          const okFrac = (1 - un[c][kk]) * serve[c][kk];
          if (okFrac < 1) outcomes.push({ w: r * (1 - okFrac), lat: acc + (un[c][kk] >= 1 || cap(c, kk) <= 0 ? REFUSED : TIMEOUT), err: true, at: c, kind });
          r *= okFrac;
          return lat[c][kk];
        };
        switch (n.type) {
          case 'client': {
            const q = kids(g, id, ['queue']);
            if (kind === 'write' && q.length) return spread(q, r);
            const ks = kids(g, id, FRONT);
            if (!ks.length) return fail(r);
            return spread(ks, r);
          }
          case 'limiter': {
            const cnt = kids(g, id, ['cache', 'zset'])[0];
            if (cnt) { acc += call(cnt, r, 'read'); if (r <= 1e-12) return; }
            if (kind === 'bot') {
              const pass = cnt ? 0.02 : Math.min(1, 0.02 * Math.max(1, healthy(id)));
              r *= pass;
            }
            const ks = kids(g, id, ['cdn', 'lb', 'app', 'ws']);
            if (!ks.length) return fail(r);
            return spread(ks, r);
          }
          case 'cdn': {
            let q = r;
            if (kind === 'read' && n.cfg.edge) {
              const hit = (scenario.edgeHit != null ? scenario.edgeHit : 0.6) * warmth(id);
              outcomes.push({ w: r * hit, lat: acc, err: false, path: here, kind });
              q = r * (1 - hit);
            }
            if (q <= 1e-12) return;
            let ks = kids(g, id, ['lb', 'app']);
            const o = kids(g, id, ['obj']);
            if (kind === 'read' && o.length && (!ks.length || (scenario.readStore || [])[0] === 'obj')) ks = o;
            if (!ks.length) return fail(q);
            return spread(ks, q);
          }
          case 'lb': {
            const ks = kids(g, id, ['app', 'ws']).filter((c) => healthy(c) > 0);
            if (!ks.length) return fail(r);
            const w = ks.map((c) => healthy(c));
            const sum = w.reduce((a, b) => a + b, 0);
            ks.forEach((c, i) => go(c, (r * w[i]) / sum, acc, null));
            return;
          }
          case 'ws': case 'app': {
            // without a load balancer, users only know one address; a dead instance there means errors
            if (!g.behindLB[id] && S[id].dead > 0 && S[id].inst > 0) {
              const deadShare = Math.min(1, S[id].dead / S[id].inst);
              outcomes.push({ w: r * deadShare, lat: acc + REFUSED, err: true, at: id, kind });
              r *= 1 - deadShare;
              if (r <= 1e-12) return;
            }
            if (n.type === 'ws') {
              const ks = kids(g, id, ['app']).filter((c) => healthy(c) > 0);
              if (!ks.length) return fail(r);
              return spread(ks, r);
            }
            const cache = kids(g, id, ['cache'])[0];
            if (kind !== 'write') {
              const store = (cache && pickStore(g, cache, scenario)) || pickStore(g, id, scenario);
              if (cache) return go(cache, r, acc, { store });
              if (!store) return fail(r);
              return go(store, r, acc, { fanin: true });
            }
            // writes: ID → stores (in parallel) → enqueue the background job (or run it inline)
            const extra = [];
            const idg = kids(g, id, ['idgen'])[0];
            let dup = 0;
            if (idg) {
              acc += call(idg, r, 'write');
              extra.push(idg);
              if (clockBad(idg)) { if (g.nodes[idg].cfg.guard) acc += 5; else dup = 0.002; }
            }
            const ss = writeStores(g, id);
            const q = kids(g, id, ['queue'])[0];
            const wk = q ? null : kids(g, id, ['worker'])[0];
            if (!ss.length && !q && !wk) {
              if (idg && scenario.idOnly) return outcomes.push({ w: r, lat: acc, err: false, path: here.concat(extra), kind, dup: r * dup });
              return fail(r);
            }
            const F = q || wk ? 1 : fan; // with no workers, the app does the fan-out inside the request
            let worst = 0;
            for (const s of ss) {
              load[s].write += r * (F - 1);
              worst = Math.max(worst, call(s, r, 'write') * (F > 1 ? 1 + Math.log2(F) / 4 : 1));
              extra.push(s);
              if (r <= 1e-12) return;
            }
            acc += worst;
            if (q) { acc += call(q, r * jobsPerWrite, 'write'); extra.push(q); } else if (wk) { acc += call(wk, r * jobsPerWrite, 'write'); extra.push(wk); }
            if (r <= 1e-12) return;
            return outcomes.push({ w: r, lat: acc, err: false, path: here.concat(extra), kind, dup: r * dup });
          }
          case 'cache': {
            const store = ctx && ctx.store;
            const hit = kind === 'read' ? hitRate(id) : 0;
            if (hit > 0) outcomes.push({ w: r * hit, lat: acc, err: false, path: here, kind });
            const miss = r * (1 - hit);
            if (miss <= 1e-12) return;
            if (!store) return fail(miss);
            return go(store, miss, acc, { fanin: true });
          }
          case 'queue': // producers writing straight into a stream: acked once stored
            return outcomes.push({ w: r, lat: acc, err: false, path: here, kind });
          default:
            outcomes.push({ w: r, lat: acc, err: false, path: here, kind, stale: kind === 'read' ? r * staleAt(id) : 0 });
        }
      }

      // 5. background work: commit backlogs, lag, retries
      let tickLag = 0;
      for (const q in asyncRes) {
        const a = asyncRes[q];
        const retry = a.done - a.eff;
        if (retry > 1e-9 && a.wks.some((w) => !g.nodes[w].cfg.dedupe)) dupes += retry * 0.5;
        S[q].backlog = Math.max(0, a.demand - a.eff);
        const busy = a.inRate > 0 || S[q].backlog > 0;
        S[q].lag = busy ? (S[q].backlog > 0.5 ? Math.min(3600, S[q].backlog / Math.max(a.eff, 1e-6)) : 0) + jobSec : 0;
        tickLag = Math.max(tickLag, S[q].lag);
        for (const w of a.wks) {
          const sh = a.wcap > 0 ? cap(w, 'write') / a.wcap : 0;
          S[w].rate = a.done * sh;
          S[w].demand = (a.inRate + S[q].backlog / 5) * sh;
        }
      }
      maxLag = Math.max(maxLag, tickLag);

      // 6. tick metrics
      let tickErr = 0;
      let tickW = 0;
      const okList = [];
      botW += rate.bot;
      for (const o of outcomes) {
        if (o.kind === 'bot') { if (o.reach) botReachW += o.w; continue; }
        const w = o.w;
        tickW += w;
        totalW += w;
        if (o.err) { tickErr += w; errW += w; if (o.at) errAt[o.at] = (errAt[o.at] || 0) + w; continue; }
        okList.push([o.lat, w]);
        pool.push([o.lat, w]);
        if (o.kind === 'read') { readOkW += w; staleW += o.stale || 0; }
        dupes += o.dup || 0;
        for (const id of o.path || []) if (g.nodes[id].type !== 'client') share[id] = (share[id] || 0) + lat[id][o.kind === 'write' ? 'write' : 'read'] * w;
      }
      const nodeStats = {};
      for (const id of ids) {
        const n = g.nodes[id];
        if (n.type === 'client') continue;
        let rho = 0;
        for (const kind of ['read', 'write']) {
          const l = SHARED.includes(n.type) ? tot(id) : load[id][kind];
          if (l > 0 || (n.type === 'ws' && conns > 0)) rho = Math.max(rho, Math.min(rhoOf(id, kind), 9.99));
        }
        peakRho[id] = Math.max(peakRho[id] || 0, rho);
        const down = healthy(id) <= 0 || (n.type === 'sql' && t < S[id].primaryDownUntil && n.cfg.replicas === 0) || unavail(id) >= 1;
        nodeStats[id] = {
          rho, inst: S[id].inst, healthy: healthy(id), load: tot(id), down,
          failover: SQLISH.includes(n.type) && t < S[id].primaryDownUntil,
          hit: n.type === 'cache' ? hitRate(id) : undefined,
          backlog: n.type === 'queue' ? S[id].backlog : undefined,
          lag: n.type === 'queue' ? S[id].lag : undefined,
          part: part[id] || 0,
        };
        // autoscale: target ~55% busy (workers: drain the backlog); new instances boot in 2s; shrink after 10 calm seconds
        if ((n.type === 'app' || n.type === 'worker') && n.cfg.auto) {
          const s = S[id];
          const per = (Lab.COMP[n.type].cap * (g.capScale[n.type] || 1)) / (n.type === 'worker' ? slowX(id) * fanX : 1);
          const demand = n.type === 'worker' ? s.demand : nodeStats[id].load;
          const want = Lab.clamp(Math.ceil(demand / (per * (n.type === 'worker' ? 0.7 : 0.55))) + s.dead, n.cfg.n, n.cfg.n * 3);
          const pending = s.boots.reduce((a, b) => a + b.count, 0);
          if (want > s.inst + pending) s.boots.push({ ready: t + 2, count: want - s.inst - pending });
          if (want < s.inst && !pending) { s.calm++; if (s.calm >= 10) { s.inst = Math.max(want, n.cfg.n); s.calm = 0; } } else s.calm = 0;
        }
        if (S[id].warm && t - S[id].warm.t0 >= 12) S[id].warm = null;
      }
      ticks.push({
        t, rps: base, err: tickW ? tickErr / tickW : 0,
        p50: quantile(okList, 0.5), p99: quantile(okList, 0.99) * 1.15, lag: tickLag,
        nodes: nodeStats, wires: wireRate,
      });
    }

    // run summary
    const p99 = quantile(pool, 0.99) * 1.15;
    const p50 = quantile(pool, 0.5);
    let cost = 0;
    const costs = {};
    for (const id of ids) {
      const n = g.nodes[id];
      const avgInst = (n.type === 'app' || n.type === 'worker') && n.cfg.auto ? S[id].instSum / T : undefined;
      costs[id] = Lab.nodeCost(n, avgInst);
      cost += costs[id];
    }
    let bottleneck = null;
    for (const id in peakRho) if (!bottleneck || peakRho[id] > bottleneck.rho) bottleneck = { id, rho: peakRho[id] };
    const sTotal = Object.values(share).reduce((a, b) => a + b, 0) || 1;
    const latShare = {};
    for (const id in share) latShare[id] = share[id] / sTotal;
    let worstErr = null;
    for (const id in errAt) if (!worstErr || errAt[id] > errAt[worstErr]) worstErr = id;
    return {
      ticks,
      summary: {
        p50, p99, err: totalW ? errW / totalW : 1, availability: st.availability, cost, costs,
        spof: st.spof, issues: st.issues, unused: st.unused, writes: st.writes, bottleneck, peakRho, latShare, worstErr,
        requests: totalW, lag: maxLag, stale: readOkW ? staleW / readOkW : 0, dupes: Math.ceil(dupes - 1e-9),
        leak: botW ? Math.min(1, botReachW / botW) : 0, bots: botW,
      },
    };
  }

  function quantile(list, q) {
    if (!list.length) return 0;
    const xs = list.slice().sort((a, b) => a[0] - b[0]);
    const total = xs.reduce((a, b) => a + b[1], 0);
    let acc = 0;
    for (const [v, w] of xs) { acc += w; if (acc >= total * q - 1e-12) return v; }
    return xs[xs.length - 1][0];
  }

  Object.assign(Lab, { simulate, structure, keyFail });
})(typeof window !== 'undefined' ? window : globalThis);
