/* System Lab — sandbox: every component, your own traffic, optional chaos. No grading, just numbers. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  const KEY = 'systemLab.sandbox.v1';
  const START = { nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }], wires: [] };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };

  Lab.views.sandbox = {
    mount(main) {
      document.title = 'Sandbox — System Lab';
      Lab.$('#title').textContent = 'Sandbox';
      Lab.$('#steps').replaceChildren();
      const st = load();
      const traffic = Object.assign({ rps: 5000, read: 0.9, skew: 1, profile: 'steady', chaos: { kill: false, flush: false, spike: false } }, st.traffic);
      const scenario = () => {
        const events = [];
        if (traffic.chaos.spike) events.push({ at: 15, kind: 'spike', x: 3, dur: 15, ramp: 5, label: 'Traffic spike ×3' });
        if (traffic.chaos.kill) events.push({ at: 25, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' });
        if (traffic.chaos.flush) events.push({ at: 40, kind: 'flush', target: 'cache', label: 'Cache flushed' });
        return { rps: traffic.rps, read: traffic.read, skew: traffic.skew, profile: traffic.profile, ticks: 60, events };
      };
      const spec = { scenario: scenario(), slo: null, rules: [] };
      const trafficBtn = h('button', { class: 'btn small', type: 'button', title: 'Traffic & chaos' }, '⚙️', h('span', { class: 'lbl' }, ' Traffic'));
      const studio = Lab.studio(main, {
        mode: 'sandbox',
        spec,
        palette: ['limiter', 'cdn', 'lb', 'ws', 'app', 'idgen', 'queue', 'worker', 'cache', 'sql', 'kv', 'search', 'tsdb', 'geo', 'zset', 'obj'],
        design: st.design && st.design.nodes ? st.design : START,
        resetTo: START,
        intro: 'Free build. Every component is unlocked. Set your own traffic and chaos under <b>⚙️ Traffic</b>.',
        hints: ['Try the same traffic with and without a cache, and compare the cost.', 'Push app instances to ~90% busy and watch p99 hockey-stick.', 'Turn on chaos and remove redundancy one piece at a time.'],
        extraActions: [trafficBtn],
        scenario,
        onChange: (d) => { st.design = d; save(st); },
        onResult: (ev, result, design) => {
          const sum = result.summary;
          (sum.err > 0.001 ? Lab.sfx.lose : Lab.sfx.win)();
          const adv = Lab.evaluate(design, result, { slo: {}, rules: [] }).advice;
          const row = (k, v) => h('li', { class: 'ok' }, h('span', { class: 'cl' }, k), h('b', null, v));
          Lab.sheet('📊 Sandbox run', h('div', { class: 'result' },
            h('ul', { class: 'checks' }, row('p50 latency', Lab.ms(sum.p50)), row('p99 latency', Lab.ms(sum.p99)), row('Error rate', Lab.pct(sum.err)),
              row('Availability', Lab.nines(sum.availability)), sum.lag > 0 ? row('Job lag (worst)', Lab.secs(sum.lag)) : null, row('Cost', Lab.money(sum.cost) + '/mo'),
              row('Single points of failure', sum.spof.length ? sum.spof.length + '' : 'none')),
            h('div', { class: 'charts' },
              h('figure', null, h('figcaption', null, 'p99 per second'), Lab.spark(result.ticks.map((t) => t.p99), { cls: 'lat' })),
              h('figure', null, h('figcaption', null, 'errors per second'), Lab.spark(result.ticks.map((t) => t.err), { cls: 'err' }))),
            adv.length ? h('div', { class: 'advice' }, h('b', null, 'Observations'), h('ul', null, ...adv.slice(0, 5).map((a) => h('li', { html: a })))) : h('p', { class: 'muted' }, 'Nothing overloaded. Try more traffic or some chaos.')), { cls: 'result-sheet' });
        },
      });

      trafficBtn.addEventListener('click', () => {
        const box = h('div', { class: 'traffic' });
        const rpsOut = h('output');
        const readOut = h('output');
        const skewOut = h('output');
        const lg = (v) => Math.round(Math.log10(v) * 100);
        const ex = (p) => { const v = Math.pow(10, p / 100); const m = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / m) * m; };
        const rps = h('input', { type: 'range', min: 200, max: 530, value: lg(traffic.rps), 'aria-label': 'Requests per second' });
        const read = h('input', { type: 'range', min: 0, max: 100, value: Math.round(traffic.read * 100), 'aria-label': 'Read percentage' });
        const skew = h('input', { type: 'range', min: 10, max: 50, value: Math.round(traffic.skew * 10), 'aria-label': 'Hot key skew' });
        const sync = () => {
          traffic.rps = ex(+rps.value);
          traffic.read = +read.value / 100;
          traffic.skew = +skew.value / 10;
          rpsOut.textContent = Lab.num(traffic.rps) + ' req/s';
          readOut.textContent = Math.round(traffic.read * 100) + '% reads';
          skewOut.textContent = traffic.skew === 1 ? 'even' : traffic.skew + '× on the hottest partition';
          spec.scenario = scenario();
          st.traffic = traffic;
          save(st);
        };
        [rps, read, skew].forEach((el) => el.addEventListener('input', sync));
        const tog = (k, label) => {
          const b = h('button', { class: 'toggle', type: 'button', role: 'switch', 'aria-checked': String(traffic.chaos[k]), 'aria-label': label }, h('span'));
          b.onclick = () => { traffic.chaos[k] = !traffic.chaos[k]; b.setAttribute('aria-checked', String(traffic.chaos[k])); sync(); };
          return h('div', { class: 'knob' }, h('span', { class: 'knob-l' }, label), b);
        };
        const prof = h('div', { class: 'seg', role: 'radiogroup' }, ...[['steady', 'Steady'], ['wave', 'Daily wave']].map(([v, l]) => {
          const b = h('button', { class: 'seg-b' + (traffic.profile === v ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(traffic.profile === v) }, l);
          b.onclick = () => { traffic.profile = v; prof.querySelectorAll('.seg-b').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); sync(); };
          return b;
        }));
        box.append(
          h('label', { class: 'slider' }, h('span', null, 'Traffic ', rpsOut), rps),
          h('label', { class: 'slider' }, h('span', null, 'Mix ', readOut), read),
          h('label', { class: 'slider' }, h('span', null, 'Hot keys ', skewOut), skew),
          h('div', { class: 'knob col' }, h('span', { class: 'knob-l' }, 'Shape'), prof),
          h('b', { class: 'sub-h' }, 'Chaos'),
          tog('spike', '⚡ Spike ×3 at 15s'), tog('kill', '💥 Kill an app instance at 25s'), tog('flush', '🧊 Flush the cache at 40s'));
        sync();
        Lab.sheet('⚙️ Traffic & chaos', box, { onClose: () => studio.canvas.render() });
      });
      return () => studio.destroy();
    },
  };
})(window);
