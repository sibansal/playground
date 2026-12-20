/* System Lab — sandbox: every component, your own traffic, optional chaos. No grading, just numbers. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;
  Lab.views = Lab.views || {};

  const KEY = 'systemLab.sandbox.v1';
  const START = { nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }], wires: [] };
  const PALETTE = ['limiter', 'cdn', 'lb', 'ws', 'app', 'idgen', 'queue', 'worker', 'cache', 'sql', 'kv', 'search', 'tsdb', 'geo', 'zset', 'obj'];
  // traffic settings an AI Lab challenge needs beyond the sandbox's own sliders
  const EXTRA = ['edgeHit', 'readStore', 'job', 'jobMs', 'workerStore', 'capScale', 'conns', 'poll', 'push', 'abuse'];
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
        const extra = traffic.extra && traffic.extra.scenario;
        const more = {};
        if (extra) EXTRA.forEach((k) => { if (extra[k] != null) more[k] = extra[k]; });
        return Object.assign(more, { rps: traffic.rps, read: traffic.read, skew: traffic.skew, profile: traffic.profile, ticks: 60, events });
      };
      const spec = { scenario: scenario(), slo: null, rules: [] };
      const trafficBtn = h('button', { class: 'btn small', type: 'button', title: 'Traffic & chaos' }, '⚙️', h('span', { class: 'lbl' }, ' Traffic'));
      const aiBtn = h('button', { class: 'btn small ai-btn', type: 'button', title: 'Ask a free AI to review this design (beta)' }, '✨', h('span', { class: 'lbl' }, ' AI hint'), h('span', { class: 'beta' }, 'beta'));
      let design = st.design && st.design.nodes ? st.design : START;
      let lastRun = null;
      const studio = Lab.studio(main, {
        mode: 'sandbox',
        spec,
        palette: PALETTE,
        design: st.design && st.design.nodes ? st.design : START,
        resetTo: START,
        intro: 'Free build. Every component is unlocked. Set your own traffic and chaos under <b>⚙️ Traffic</b>.'
          + (traffic.extra ? ` Traffic also includes the extra load from <b>${Lab.esc(traffic.extra.from || 'an AI Lab challenge')}</b>.` : ''),
        hints: ['Try the same traffic with and without a cache, and compare the cost.', 'Push app instances to ~90% busy and watch p99 hockey-stick.', 'Turn on chaos and remove redundancy one piece at a time.'],
        extraActions: [trafficBtn, aiBtn],
        scenario,
        onChange: (d) => { st.design = d; design = d; lastRun = null; save(st); },
        onResult: (ev, result, design) => {
          const sum = result.summary;
          (sum.err > 0.001 ? Lab.sfx.lose : Lab.sfx.win)();
          const adv = Lab.evaluate(design, result, { slo: {}, rules: [] }).advice;
          lastRun = { sum, adv };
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

      aiBtn.addEventListener('click', async () => {
        const AI = global.PlaygroundAI;
        if (!AI) { Lab.toast('AI hints could not load. Try a hard refresh.', 'bad'); return; }
        const comp = (t) => (Lab.COMP[t] ? Lab.COMP[t].name : t);
        const names = {};
        design.nodes.forEach((n) => { names[n.id] = `${comp(n.type)} (${n.id})`; });
        const nodes = design.nodes.map((n) => `- ${names[n.id]}${n.cfg && Object.keys(n.cfg).length ? ' ' + JSON.stringify(n.cfg) : ''}`).join('\n');
        const wires = (design.wires || []).map(([a, b]) => `- ${names[a] || a} → ${names[b] || b}`).join('\n') || '- (none)';
        const chaos = Object.keys(traffic.chaos).filter((k) => traffic.chaos[k]);
        let run = 'Not run yet.';
        if (lastRun) {
          const s = lastRun.sum;
          run = `p50 ${Lab.ms(s.p50)}, p99 ${Lab.ms(s.p99)}, errors ${Lab.pct(s.err)}, availability ${Lab.nines(s.availability)}, cost ${Lab.money(s.cost)}/month, `
            + `single points of failure: ${s.spof.length ? s.spof.join(', ') : 'none'}.`
            + (lastRun.adv.length ? '\nSimulator notes: ' + lastRun.adv.slice(0, 4).map((a) => a.replace(/<[^>]+>/g, '')).join(' | ') : '');
        }
        const prompt = `My system design (components with their settings):\n${nodes}\n\nConnections:\n${wires}\n\n`
          + `Traffic: ${Lab.num(traffic.rps)} requests/s, ${Math.round(traffic.read * 100)}% reads, hot-key skew ${traffic.skew}×, ${traffic.profile} profile. `
          + `Chaos: ${chaos.length ? chaos.join(', ') : 'off'}.\n\nLast simulation: ${run}\n\nWhat should I change next?`;
        const system = 'You are a senior system design coach reviewing a design built in a simulator. The available components are: '
          + Object.keys(Lab.COMP).map(comp).join(', ') + '. Give at most 3 short, concrete suggestions as a bullet list (under 110 words total). '
          + 'Name the exact component and setting to change and say why (latency, errors, availability or cost). Only describe components that are in the design; '
          + 'if the design is nearly empty, say what to add first and how to wire it. Never mention technologies or components that are not in the list above.';
        aiBtn.disabled = true;
        const label = aiBtn.querySelector('.lbl');
        label.textContent = ' Asking…';
        try {
          const r = await AI.ask({ system, prompt, maxTokens: 700, onTry: (who) => { label.textContent = ' ' + who + '…'; } });
          Lab.sheet('✨ AI hint <span class="beta">beta</span>', h('div', { class: 'ai-answer' },
            h('div', { class: 'ai-body', html: AI.render(r.text) }),
            h('p', { class: 'ai-meta', html: `Answered by <b>${AI.esc(r.provider)}</b> · ${AI.esc(r.model)} · ${(r.ms / 1000).toFixed(1)}s · ${lastRun ? 'Based on your last run.' : 'Run the design first for a sharper review.'} AI can be wrong. <a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">API health ↗</a>` })));
        } catch (err) {
          const rows = (err.tried || []).map((t) => `<li><b>${AI.esc(t.provider)}</b> ${AI.esc(t.skipped ? (t.skipped === 'limit' ? 'at its request limit' : 'cooling down after a failure') : 'failed')}${t.why ? `: <small>${AI.esc(t.why)}</small>` : ''}</li>`).join('');
          Lab.sheet('✨ AI hint <span class="beta">beta</span>', h('div', { class: 'ai-answer', html: `<p>No free AI API could answer right now. Try again in a few minutes.</p>${rows ? `<ul class="ai-ul">${rows}</ul>` : ''}<p class="ai-meta"><a href="${AI.HEALTH_URL}" target="_blank" rel="noopener">See API health ↗</a></p>` }));
        } finally {
          aiBtn.disabled = false;
          label.textContent = ' AI hint';
        }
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
        if (traffic.extra) {
          const drop = h('button', { class: 'btn small', type: 'button' }, 'Remove challenge load');
          drop.onclick = () => { delete traffic.extra; sync(); drop.parentNode.remove(); };
          box.append(h('div', { class: 'knob' }, h('span', { class: 'knob-l' }, 'Extra load from ' + (traffic.extra.from || 'AI Lab')), drop));
        }
        sync();
        Lab.sheet('⚙️ Traffic & chaos', box, { onClose: () => studio.canvas.render() });
      });
      return () => studio.destroy();
    },
  };

  /* Used by the AI Lab: read the sandbox design, or load a design and its traffic into the sandbox. */
  Lab.sandbox = {
    PALETTE,
    design() { const d = load().design; return d && d.nodes && d.nodes.length > 1 ? d : null; },
    open(design, scenario, from) {
      const st = load();
      st.design = design;
      st.traffic = {
        rps: scenario.rps, read: scenario.read, skew: scenario.skew || 1, profile: 'steady', chaos: { kill: false, flush: false, spike: false },
        extra: { from, scenario: EXTRA.reduce((o, k) => { if (scenario[k] != null) o[k] = scenario[k]; return o; }, {}) },
      };
      save(st);
      location.hash = '#/sandbox';
    },
  };
})(window);
