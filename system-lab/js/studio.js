/* System Lab — the design studio: palette + canvas + inspector + metrics + run controls.
 * Used by the Design and Chaos stages and by the Sandbox. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h, s } = Lab;

  const wide = () => matchMedia('(min-width: 1000px) and (min-height: 560px)').matches;

  /* Small SVG sparkline with an optional limit line. */
  function spark(values, { limit, w = 220, hgt = 44, cls = '' } = {}) {
    const max = Math.max(limit || 0, ...values, 1e-9) * 1.08;
    const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * w, hgt - (Math.min(v, max) / max) * hgt]);
    const svg = s('svg', { class: 'spark ' + cls, viewBox: `0 0 ${w} ${hgt}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    if (limit != null) svg.append(s('line', { class: 'limit', x1: 0, x2: w, y1: hgt - (limit / max) * hgt, y2: hgt - (limit / max) * hgt }));
    svg.append(s('polyline', { points: pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ') }));
    return svg;
  }

  function sloChips(spec) {
    const c = [];
    const slo = spec.slo || {};
    if (slo.p99 != null) c.push('p99 ≤ ' + Lab.ms(slo.p99));
    if (slo.err != null) c.push('errors ≤ ' + Lab.pct(slo.err));
    if (slo.availability != null) c.push('≥ ' + Lab.nines(slo.availability) + ' up');
    if (slo.lag != null) c.push('job lag ≤ ' + Lab.secs(slo.lag));
    if (slo.stale != null) c.push(slo.stale ? 'stale reads ≤ ' + Lab.pct(slo.stale) : 'no stale reads');
    if (slo.dupes != null) c.push(slo.dupes ? 'duplicates ≤ ' + slo.dupes : 'no duplicates');
    if (slo.leak != null) c.push('bots through ≤ ' + Lab.pct(slo.leak));
    for (const r of spec.rules || []) if (Lab.RULES[r]) c.push(Lab.RULES[r].label);
    return c;
  }

  function studio(host, opts) {
    const spec = opts.spec;
    let running = null;
    let lastRun = null;
    let hintIdx = 0;

    const root = h('div', { class: 'studio mode-' + (opts.mode || 'design') });
    const mission = h('div', { class: 'mission' },
      h('p', { class: 'mission-text', html: opts.intro || '' }),
      h('div', { class: 'chips' }, ...sloChips(spec).map((t) => h('span', { class: 'chip slo' }, t)),
        ...(opts.events || []).map((e) => h('span', { class: 'chip ev' }, '⚡ ' + e.at + 's · ' + (e.label || e.kind)))));
    if (opts.extraMission) mission.append(opts.extraMission);

    // palette
    const pal = h('div', { class: 'palette', role: 'toolbar', 'aria-label': 'Components' });
    for (const type of opts.palette) {
      const C = Lab.COMP[type];
      const b = h('button', { class: 'pal-item', type: 'button', title: C.blurb, 'data-type': type }, h('span', { class: 'pi' }, C.icon), h('span', { class: 'pn' }, C.name));
      pal.append(b);
      paletteDrag(b, type);
    }
    const palBox = h('aside', { class: 'pal-box' }, h('div', { class: 'pal-title' }, 'Components'), pal,
      h('p', { class: 'pal-tip' }, 'Drag onto the canvas (or tap). Drag from a box’s ● to wire it.'));

    // canvas
    const cvHost = h('div', { class: 'cv-host' });
    const wireBtn = h('button', { class: 'fab', type: 'button', title: 'Wire mode: tap two components to connect them', 'aria-pressed': 'false' }, '🔗');
    const fitBtn = h('button', { class: 'fab', type: 'button', title: 'Fit to screen' }, '⤢');
    const delBtn = h('button', { class: 'fab danger', type: 'button', title: 'Delete selected', hidden: true }, '🗑');
    cvHost.append(h('div', { class: 'fabs' }, wireBtn, fitBtn, delBtn));
    const empty = h('div', { class: 'cv-empty' }, 'Drag components here, then wire them up.');
    cvHost.append(empty);

    // inspector
    const insp = h('aside', { class: 'inspector', 'aria-label': 'Inspector' });
    let inspSheet = null;

    const main = h('div', { class: 'studio-main' }, palBox, cvHost, insp);

    // metrics + actions
    const metrics = h('div', { class: 'metrics', 'aria-live': 'off' });
    const hintBtn = h('button', { class: 'btn small', type: 'button', title: 'Hint' }, '💡', h('span', { class: 'lbl' }, ' Hint'));
    const resetBtn = h('button', { class: 'btn small', type: 'button', title: 'Reset the design' }, '↺', h('span', { class: 'lbl' }, ' Reset'));
    const runBtn = h('button', { class: 'btn primary run', type: 'button' }, opts.runLabel || '▶ Run');
    const actions = h('div', { class: 'actions' }, hintBtn, resetBtn, ...(opts.extraActions || []), h('span', { class: 'grow' }), runBtn);

    root.append(mission, main, metrics, actions);
    host.append(root);

    const canvas = new Lab.Canvas(cvHost, {
      design: opts.design,
      onChange: (d) => {
        if (running) stop(false);
        canvas.run && canvas.setRun(null);
        lastRun = null;
        idleMetrics();
        empty.hidden = d.nodes.length > 1;
        if (opts.onChange) opts.onChange(d);
        refreshInspector();
      },
      onSelect: (n, sel) => { delBtn.hidden = !sel || (n && n.locked); refreshInspector(true); },
    });
    empty.hidden = canvas.design.nodes.length > 1;

    /* ---------- palette drag (pointer events; tap adds at a free spot) ---------- */
    function paletteDrag(btn, type) {
      btn.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        const sx = e.clientX;
        const sy = e.clientY;
        let ghost = null;
        const move = (ev) => {
          if (!ghost && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 8) {
            ghost = h('div', { class: 'ghost' }, Lab.COMP[type].icon + ' ' + Lab.COMP[type].name);
            document.body.append(ghost);
          }
          if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; ev.preventDefault(); }
        };
        const up = (ev) => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          if (!ghost) return;
          ghost.remove();
          const r = canvas.svg.getBoundingClientRect();
          if (ev.type === 'pointerup' && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) canvas.addNode(type, ev.clientX, ev.clientY);
          btn._dragged = true;
          setTimeout(() => { btn._dragged = false; }, 0);
        };
        addEventListener('pointermove', move, { passive: false });
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      });
      btn.addEventListener('click', () => { if (!btn._dragged) canvas.addNode(type); });
    }

    /* ---------- inspector ---------- */
    function inspectorBody() {
      const sel = canvas.sel;
      if (!sel) {
        return h('div', { class: 'insp-empty' },
          h('b', null, 'Inspector'),
          h('p', null, 'Select a component to tune it. Select a wire to delete it.'),
          h('p', { class: 'muted small' }, 'Drag empty space to pan · scroll or pinch to zoom · Delete removes.'));
      }
      if (sel.kind === 'wire') {
        const [a, b] = sel.id.split('>');
        const na = canvas.node(a);
        const nb = canvas.node(b);
        return h('div', { class: 'insp' },
          h('div', { class: 'insp-head' }, h('span', { class: 'ii' }, '🔗'), h('b', null, Lab.COMP[na.type].name + ' → ' + Lab.COMP[nb.type].name)),
          h('p', { class: 'muted' }, 'Calls flow along this wire.'),
          h('button', { class: 'btn small danger', type: 'button', onclick: () => canvas.removeWire(sel.id) }, '🗑 Delete wire'));
      }
      const n = canvas.node(sel.id);
      if (!n) return h('div');
      const C = Lab.COMP[n.type];
      const box = h('div', { class: 'insp' },
        h('div', { class: 'insp-head' }, h('span', { class: 'ii' }, C.icon), h('b', null, C.name), n.locked ? h('span', { class: 'chip' }, '🔒 brief') : null),
        h('p', { class: 'muted' }, C.blurb));
      const scen = spec.scenario || {};
      if (n.type !== 'client') {
        const scale = (spec.scenario && spec.scenario.capScale && spec.scenario.capScale[n.type]) || 1;
        const facts = [];
        const unit = n.type === 'worker' ? ' jobs/s each' : n.type === 'queue' ? ' msgs/s each' : ' req/s each';
        if (C.cap && C.cap < 1e6) facts.push(['Capacity', Lab.num(C.cap * scale) + unit + (C.wcap ? ' (writes ' + Lab.num(C.wcap * scale) + ')' : '')]);
        if (C.conns) facts.push(['Connections', Lab.num(C.conns) + ' each']);
        const jl = n.type === 'worker' ? (scen.jobMs || C.lat) : C.lat;
        if (jl) facts.push([n.type === 'worker' ? 'Job time' : 'Latency', '~' + Lab.ms(jl) + (C.wlat ? ' (writes ' + C.wlat + 'ms)' : '')]);
        facts.push(['Cost', Lab.money(Lab.unitCost(n)) + ' × ' + Lab.instances(n) + ' = ' + Lab.money(Lab.nodeCost(n)) + '/mo']);
        box.append(h('dl', { class: 'facts' }, ...facts.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])));
      }
      for (const k of C.knobs) {
        if (k.when && !scen[k.when] && !(scen.events || []).some((e) => e.kind === k.when) && !(opts.events || []).some((e) => e.kind === k.when)) continue;
        const v = n.cfg[k.k];
        const row = h('div', { class: 'knob' });
        if (k.type === 'count') {
          const minus = h('button', { class: 'step-btn', type: 'button', 'aria-label': 'Fewer ' + k.label, disabled: v <= k.min }, '−');
          const plus = h('button', { class: 'step-btn', type: 'button', 'aria-label': 'More ' + k.label, disabled: v >= k.max }, '+');
          minus.onclick = () => canvas.setCfg(n.id, { [k.k]: Math.max(k.min, v - 1) });
          plus.onclick = () => canvas.setCfg(n.id, { [k.k]: Math.min(k.max, v + 1) });
          row.append(h('span', { class: 'knob-l' }, k.label), h('span', { class: 'stepper' }, minus, h('output', null, String(v)), plus));
        } else if (k.type === 'bool') {
          const t = h('button', { class: 'toggle', type: 'button', role: 'switch', 'aria-checked': String(!!v), 'aria-label': k.label }, h('span'));
          t.onclick = () => canvas.setCfg(n.id, { [k.k]: !v });
          row.append(h('span', { class: 'knob-l' }, k.label), t);
        } else if (k.type === 'select') {
          const seg = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': k.label });
          for (const o of k.options) {
            const b = h('button', { class: 'seg-b' + (o.v === v ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(o.v === v) }, o.label);
            b.onclick = () => canvas.setCfg(n.id, { [k.k]: o.v });
            seg.append(b);
          }
          row.classList.add('col');
          row.append(h('span', { class: 'knob-l' }, k.label), seg);
        }
        if (k.hint) row.append(h('p', { class: 'knob-hint' }, k.hint));
        box.append(row);
      }
      if (lastRun && lastRun.summary.peakRho[n.id] != null) {
        const r = lastRun.summary.peakRho[n.id];
        box.append(h('div', { class: 'insp-run' }, 'Last run: peaked at ', h('b', null, Math.round(Math.min(r, 9.99) * 100) + '% busy')));
      }
      if (!n.locked) box.append(h('button', { class: 'btn small danger', type: 'button', onclick: () => canvas.remove(n.id) }, '🗑 Remove'));
      return box;
    }
    function refreshInspector(fromSelect) {
      if (wide()) {
        if (inspSheet) { inspSheet.close(); inspSheet = null; }
        insp.replaceChildren(inspectorBody());
        return;
      }
      const sel = canvas.sel;
      if (!sel) { if (inspSheet) { const s2 = inspSheet; inspSheet = null; s2.close(); } return; }
      if (inspSheet && inspSheet.el.isConnected) { inspSheet.body.replaceChildren(inspectorBody()); return; }
      if (!fromSelect) return;
      inspSheet = Lab.sheet('Inspector', inspectorBody(), { cls: 'insp-sheet', onClose: () => { inspSheet = null; if (canvas.sel) canvas.select(null); } });
    }
    const onResize = () => refreshInspector(false);
    addEventListener('resize', onResize);
    refreshInspector(false);

    /* ---------- metrics ---------- */
    const designCost = () => canvas.design.nodes.reduce((a, n) => a + Lab.nodeCost(n), 0);
    function idleMetrics() {
      metrics.replaceChildren(
        h('span', { class: 'm' }, h('i', null, 'Traffic'), h('b', null, Lab.num(spec.scenario.rps) + '/s')),
        h('span', { class: 'm' }, h('i', null, 'Reads'), h('b', null, Math.round((spec.scenario.read != null ? spec.scenario.read : 0.9) * 100) + '%')),
        h('span', { class: 'm' }, h('i', null, 'Cost'), h('b', null, Lab.money(designCost()) + '/mo'), spec.budget ? h('small', null, ' / ' + Lab.money(spec.budget)) : null),
        h('span', { class: 'm hint-m' }, 'Press ', h('b', null, 'Run'), ' to send traffic.'));
    }
    function tickMetrics(t, slo) {
      const bad = (ok) => (ok ? '' : ' bad');
      metrics.replaceChildren(...[
        h('span', { class: 'm quiet m-time' }, h('i', null, 'Time'), h('b', null, t.t + 's')),
        h('span', { class: 'm quiet' }, h('i', null, 'Traffic'), h('b', null, Lab.num(t.rps) + '/s')),
        h('span', { class: 'm' + bad(!slo || slo.p99 == null || t.p99 <= slo.p99) }, h('i', null, 'p99'), h('b', null, Lab.ms(t.p99))),
        h('span', { class: 'm' + bad(!slo || slo.err == null || t.err <= slo.err) }, h('i', null, 'Errors'), h('b', null, Lab.pct(t.err, 1))),
        slo && slo.lag != null ? h('span', { class: 'm m-lag' + bad(t.lag <= slo.lag) }, h('i', null, 'Job lag'), h('b', null, Lab.secs(t.lag))) : null,
        h('span', { class: 'm quiet' }, h('i', null, 'Cost'), h('b', null, Lab.money(designCost()) + '/mo'))].filter(Boolean));
    }
    idleMetrics();

    /* ---------- run ---------- */
    function run() {
      if (running) { stop(true); return; }
      const design = canvas.getDesign();
      const scen = typeof opts.scenario === 'function' ? opts.scenario() : spec.scenario;
      const result = Lab.simulate(design, scen);
      const ev = spec.slo ? Lab.evaluate(design, result, Object.assign({}, spec, { scenario: scen })) : null;
      const evs = scen.events || [];
      canvas.select(null);
      let i = 0;
      runBtn.textContent = '⏭ Skip';
      Lab.sfx.run();
      root.classList.add('running');
      const step = () => {
        const t = result.ticks[i];
        canvas.setRun(t);
        tickMetrics(t, spec.slo);
        for (const e of evs) if (e.at === t.t) { Lab.sfx.alarm(); Lab.toast('⚡ ' + (e.label || e.kind), 'warn'); if (e.target) { const id = design.nodes.find((n) => n.id === e.target || n.type === e.target); if (id) canvas.flash(id.id, 'zap'); } }
        i++;
        if (i >= result.ticks.length) stop(true);
      };
      running = { timer: setInterval(step, 105), result, ev, design };
      step();
    }
    function stop(finish) {
      if (!running) return;
      const r = running;
      clearInterval(r.timer);
      running = null;
      runBtn.textContent = opts.runLabel || '▶ Run';
      root.classList.remove('running');
      if (!finish) return;
      // show the busiest moment of the run
      const worst = r.result.ticks.reduce((a, t) => (t.p99 + t.err * 5000 > a.p99 + a.err * 5000 ? t : a), r.result.ticks[0]);
      canvas.setRun(worst);
      tickMetrics(worst, spec.slo);
      lastRun = r.result;
      refreshInspector(false);
      if (opts.onResult) opts.onResult(r.ev, r.result, r.design);
    }
    runBtn.addEventListener('click', run);

    /* ---------- misc controls ---------- */
    wireBtn.addEventListener('click', () => {
      const on = !canvas.wireMode;
      canvas.setWireMode(on);
      wireBtn.setAttribute('aria-pressed', String(on));
      if (on) Lab.toast('Wire mode: tap the caller, then the component it calls.');
    });
    fitBtn.addEventListener('click', () => canvas.fit());
    delBtn.addEventListener('click', () => {
      const sel = canvas.sel;
      if (!sel) return;
      if (sel.kind === 'node') canvas.remove(sel.id); else canvas.removeWire(sel.id);
    });
    hintBtn.addEventListener('click', () => {
      const list = (lastRun && opts.advice ? opts.advice() : []).concat(opts.hints || []);
      if (!list.length) { Lab.toast('Build something, then press Run: the simulator tells you what broke.'); return; }
      Lab.toast('💡 ' + list[hintIdx % list.length]);
      hintIdx++;
    });
    resetBtn.addEventListener('click', () => {
      const box = h('div', { class: 'confirm' }, h('p', null, 'Start this design over? Your current canvas will be replaced.'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => { sh.close(); canvas.setDesign(opts.resetTo || opts.design); if (opts.onChange) opts.onChange(canvas.getDesign()); idleMetrics(); } }, 'Reset design')));
      const sh = Lab.sheet('Reset?', box);
    });

    const api = {
      canvas, root, run, spark,
      lastRun: () => lastRun,
      destroy() {
        if (running) clearInterval(running.timer);
        removeEventListener('resize', onResize);
        if (inspSheet) inspSheet.close();
        canvas.destroy();
        root.remove();
      },
    };
    Lab.activeStudio = api; // handy for debugging from the console
    return api;
  }

  Lab.studio = studio;
  Lab.spark = spark;
  Lab.sloChips = sloChips;
})(window);
