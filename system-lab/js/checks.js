/* System Lab — checks: turn a simulation into pass/fail SLO checks, structural rules and plain-English advice. */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  const label = (design, id) => {
    const n = design.nodes.find((x) => x.id === id);
    if (!n) return id;
    return n.label || Lab.COMP[n.type].name;
  };

  const RULES = {
    noSPOF: {
      label: 'No single point of failure',
      test: (design, sum) => ({ ok: sum.spof.length === 0, value: sum.spof.length ? sum.spof.map((id) => label(design, id)).join(', ') : 'none' }),
    },
    uniqueIds: {
      label: 'Unique IDs without collisions',
      test: (design) => {
        const apps = design.nodes.filter((n) => n.type === 'app').map((n) => n.id);
        const ids = design.nodes.filter((n) => n.type === 'idgen').map((n) => n.id);
        const ok = design.wires.some(([a, b]) => apps.includes(a) && ids.includes(b));
        return { ok, value: ok ? 'ID generator wired' : 'no ID generator' };
      },
    },
    durableWrites: {
      label: 'Writes stored durably',
      test: (design, sum) => {
        const lost = sum.issues.some((i) => i.code === 'no-store' && i.kind === 'write');
        const ok = !lost && sum.writes && sum.writes.durable;
        return { ok, value: lost ? 'writes have nowhere to go' : ok ? 'durable store on the write path' : 'only in memory' };
      },
    },
    asyncWork: {
      label: 'Slow work runs in the background',
      test: (design, sum) => {
        const inline = sum.issues.some((i) => i.code === 'sync-job');
        const none = sum.issues.some((i) => i.code === 'no-worker' || i.code === 'queue-idle');
        return { ok: !inline && !none, value: inline ? 'users wait for the job' : none ? 'jobs never run' : 'queue → workers' };
      },
    },
    idempotent: {
      label: 'Retries never double-apply',
      test: (design) => {
        const ws = design.nodes.filter((n) => n.type === 'worker');
        const ok = ws.length > 0 && ws.every((n) => Lab.withDefaults('worker', n.cfg).dedupe);
        return { ok, value: !ws.length ? 'no workers' : ok ? 'idempotent jobs' : 'jobs can run twice' };
      },
    },
    strongWrites: {
      label: 'Writes go to a strongly consistent store',
      test: (design, sum) => {
        const ok = !!(sum.writes && sum.writes.stores && sum.writes.strong);
        return { ok, value: ok ? 'SQL / quorum writes' : 'last-writer-wins or memory-only' };
      },
    },
  };

  const secs = (v) => (v >= 90 ? Math.round(v / 60) + ' min' : v >= 10 ? Math.round(v) + 's' : (+v.toFixed(1)) + 's');
  Lab.secs = secs;

  /*
   * spec: { slo: { p99, err, availability }, budget, rules: [...] }
   * returns { pass, underBudget, checks: [{ key, label, ok, value, target, hard }], advice: [html] }
   */
  function evaluate(design, result, spec) {
    const sum = result.summary;
    const slo = spec.slo || {};
    const checks = [];
    if (slo.p99 != null) checks.push({ key: 'p99', label: 'p99 latency', ok: sum.p99 <= slo.p99 && sum.err < 1, value: Lab.ms(sum.p99), target: '≤ ' + Lab.ms(slo.p99), hard: true });
    if (slo.err != null) checks.push({ key: 'err', label: 'Error rate', ok: sum.err <= slo.err, value: Lab.pct(sum.err), target: '≤ ' + Lab.pct(slo.err), hard: true });
    if (slo.lag != null) checks.push({ key: 'lag', label: 'Job lag (worst)', ok: sum.lag <= slo.lag && sum.err < 1, value: secs(sum.lag), target: '≤ ' + secs(slo.lag), hard: true });
    if (slo.stale != null) checks.push({ key: 'stale', label: 'Stale reads', ok: sum.stale <= slo.stale + 1e-12, value: Lab.pct(sum.stale), target: '≤ ' + Lab.pct(slo.stale), hard: true });
    if (slo.dupes != null) checks.push({ key: 'dupes', label: 'Duplicate side effects', ok: sum.dupes <= slo.dupes, value: Lab.num(sum.dupes), target: '≤ ' + slo.dupes, hard: true });
    if (slo.leak != null) checks.push({ key: 'leak', label: 'Bot traffic let through', ok: sum.leak <= slo.leak, value: Lab.pct(sum.leak), target: '≤ ' + Lab.pct(slo.leak), hard: true });
    if (slo.availability != null) checks.push({ key: 'avail', label: 'Availability', ok: sum.availability >= slo.availability, value: Lab.nines(sum.availability), target: '≥ ' + Lab.nines(slo.availability), hard: true });
    for (const r of spec.rules || []) {
      const R = RULES[r];
      if (!R) continue;
      const v = R.test(design, sum);
      checks.push({ key: r, label: R.label, ok: v.ok, value: v.value, target: '', hard: true });
    }
    const underBudget = spec.budget == null || sum.cost <= spec.budget;
    if (spec.budget != null) checks.push({ key: 'budget', label: 'Monthly cost', ok: underBudget, value: Lab.money(sum.cost), target: '≤ ' + Lab.money(spec.budget) + ' for ★★', hard: false });
    const pass = checks.filter((c) => c.hard).every((c) => c.ok);
    return { pass, underBudget, checks, advice: advise(design, result, spec, checks) };
  }

  const TIP = {
    lb: 'add a load balancer instance',
    app: 'add instances or turn on autoscale',
    cache: 'add cache nodes',
    sql: 'add read replicas (reads) or shards (writes), or put a cache in front',
    kv: 'add nodes, or put a cache in front',
    idgen: 'add an instance',
    cdn: '',
    limiter: 'add limiter instances',
    ws: 'add gateway instances (each holds ~50,000 connections)',
    queue: 'add brokers',
    worker: 'add workers or turn on autoscale',
    search: 'add replicas (queries) or shards (indexing), or cache popular queries',
    tsdb: 'add nodes',
    geo: 'add nodes',
    zset: 'add nodes',
    obj: '',
  };

  function advise(design, result, spec, checks) {
    const sum = result.summary;
    const out = [];
    const L = (id) => '<b>' + Lab.esc(label(design, id)) + '</b>';
    for (const i of sum.issues) {
      if (i.code === 'no-client') out.push('Add <b>Users</b> so there is traffic to serve.');
      if (i.code === 'dead-end') out.push(L(i.id) + ' is not connected to anything. Wire it to a load balancer or app service.');
      if (i.code === 'lb-empty') out.push(L(i.id) + ' has no app servers behind it.');
      if (i.code === 'no-store') out.push((i.kind === 'write' ? 'Writes' : 'Reads') + ' have nowhere to go: wire ' + L(i.id) + ' to a database.');
      if (i.code === 'no-lb') out.push(L(i.id) + ' has several instances but no load balancer, so users only reach one of them. Put a <b>Load balancer</b> in front.');
      if (i.code === 'unused') out.push(L(i.id) + ' is not on any request path, so it costs money without helping.');
      if (i.code === 'no-worker') out.push('Every write needs a slow background job, but nothing runs it. Wire ' + L(i.id) + ' → <b>Queue</b> → <b>Workers</b>.');
      if (i.code === 'sync-job') out.push('Users wait while ' + L(i.id) + ' finish the job. Put a <b>Queue</b> between the app and the workers so the request returns right away.');
      if (i.code === 'queue-idle') out.push(L(i.id) + ' has no workers taking jobs off it, so jobs pile up forever. Wire it to <b>Workers</b>.');
      if (i.code === 'worker-no-store') out.push(L(i.id) + ' do the work but save the result nowhere. Wire them to a data store.');
    }
    const over = Object.entries(sum.peakRho).filter(([, r]) => r >= 1).sort((a, b) => b[1] - a[1]);
    for (const [id, r] of over.slice(0, 2)) {
      const type = design.nodes.find((n) => n.id === id).type;
      out.push(L(id) + ' hit <b>' + Math.round(Math.min(r, 9.99) * 100) + '%</b> of its capacity, so requests queued and timed out' + (TIP[type] ? ': ' + TIP[type] + '.' : '.'));
    }
    const hot = Object.entries(sum.peakRho).filter(([, r]) => r >= 0.8 && r < 1);
    for (const [id, r] of hot.slice(0, 1)) out.push(L(id) + ' peaked at ' + Math.round(r * 100) + '% busy. Past ~80%, queues (and latency) grow fast.');
    const p99c = checks.find((c) => c.key === 'p99');
    if (p99c && !p99c.ok && sum.err < 1) {
      const top = Object.entries(sum.latShare).sort((a, b) => b[1] - a[1])[0];
      if (top) out.push('Most request time is spent in ' + L(top[0]) + ' (' + Math.round(top[1] * 100) + '%).');
    }
    const lagc = checks.find((c) => c.key === 'lag');
    if (lagc && !lagc.ok) out.push('Jobs waited up to <b>' + secs(sum.lag) + '</b> in the queue: workers could not keep up. Add workers or turn on autoscale; the queue only buys time.');
    const stc = checks.find((c) => c.key === 'stale');
    if (stc && !stc.ok) out.push('Some reads returned old data. Read from copies that are guaranteed fresh: quorum reads in a key-value store, or the primary for read-your-own-writes.');
    const dpc = checks.find((c) => c.key === 'dupes');
    if (dpc && !dpc.ok) out.push('A retried job ran twice (' + Lab.num(sum.dupes) + ' duplicates). Turn on <b>Idempotent jobs</b> so a retry with the same key is skipped.');
    const lkc = checks.find((c) => c.key === 'leak');
    if (lkc && !lkc.ok) out.push(Lab.pct(sum.leak) + ' of bot traffic reached your servers. Put a <b>Rate limiter</b> at the front door' + (design.nodes.filter((n) => n.type === 'limiter').length ? ', and give it a shared counter store (a cache) so instances agree on counts.' : '.'));
    const av = checks.find((c) => c.key === 'avail');
    if (av && !av.ok) out.push('Availability multiplies along the path. Give every required hop a spare: 2+ app instances behind a load balancer, a DB replica for failover.');
    if (checks.some((c) => c.key === 'noSPOF' && !c.ok)) out.push('Single points of failure: ' + sum.spof.map(L).join(', ') + '. One crash there takes everything down.');
    if (checks.some((c) => c.key === 'asyncWork' && !c.ok)) out.push('Slow work (emails, resizing, fan-out) belongs behind a queue: the app enqueues a job in ~3ms and workers do the rest.');
    if (checks.some((c) => c.key === 'idempotent' && !c.ok)) out.push('Queues deliver at least once, so a job can run twice after a crash. Make every worker <b>idempotent</b>.');
    if (checks.some((c) => c.key === 'strongWrites' && !c.ok)) out.push('These writes must never conflict. Use a SQL database (transactions, row locks) or a key-value store with quorum writes.');
    if (checks.some((c) => c.key === 'durableWrites' && !c.ok)) out.push('Writes must survive a restart: memory-only stores (cache, sorted sets, geo index) need a durable store behind them.');
    if (checks.some((c) => c.key === 'uniqueIds' && !c.ok)) out.push('Short codes must never collide. Wire an <b>ID generator</b> to your app service.');
    const b = checks.find((c) => c.key === 'budget');
    if (b && !b.ok) {
      const top = Object.entries(sum.costs).sort((a, c) => c[1] - a[1])[0];
      if (top) out.push('Over budget. The biggest bill is ' + L(top[0]) + ' (' + Lab.money(top[1]) + '/month). A cache is often cheaper than more database.');
    }
    return [...new Set(out)];
  }

  Object.assign(Lab, { evaluate, RULES });
})(typeof window !== 'undefined' ? window : globalThis);
