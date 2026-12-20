/* Playground AI client: free public chat APIs that need no account and no key.
   - Tries providers in order, and each provider's models in order, until one answers.
   - A provider (or a model) that fails is skipped for 30 minutes.
   - Never sends more requests than a provider allows: limits are tracked in this browser,
     per provider or per model, over rolling windows.
   - Records stats for the API health page (ai-health.html).
   window.PlaygroundAI.ask({ system, prompt, maxTokens, only, temperature, timeout, exclude }) → Promise<{ text, provider, model, key, ms }> */
(function (global) {
  'use strict';

  var KEY = 'playgroundAi.v1';
  var COOLDOWN = 30 * 60 * 1000;
  var TIMEOUT = 45000;
  var MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;
  var script = document.currentScript;
  var HEALTH_URL = new URL('../ai-health.html', script ? script.src : location.href).href;

  // Order = preference. scope 'provider': one shared limit; 'model': a limit per model.
  var PROVIDERS = [
    { id: 'flm', name: 'flm', site: 'https://flm.stonech.at/', base: 'https://flm.stonech.at/v1',
      models: ['auto'], scope: 'provider', limits: [{ per: MIN, max: 60 }, { per: DAY, max: 20000 }] },
    { id: 'llm7', name: 'LLM7.io', site: 'https://llm7.io/', base: 'https://api.llm7.io/v1',
      models: ['gpt-oss:120b', 'gemma4:31b'], scope: 'provider', limits: [{ per: MIN, max: 30 }] },
    { id: 'freeapillm', name: 'FreeAPILLM', site: 'https://freeapillm.com/', base: 'https://api.freeapillm.com/v1',
      models: ['free-ai'], scope: 'provider', limits: [{ per: MIN, max: 30 }] },
    { id: 'kilo', name: 'Kilo Gateway', site: 'https://kilo.ai/docs/gateway/authentication', base: 'https://api.kilo.ai/api/gateway',
      models: ['kilo-auto/free', 'z-ai/glm-5.3:free'], scope: 'provider', limits: [{ per: HOUR, max: 200 }] },
    { id: 'ovh', name: 'OVHcloud AI Endpoints', site: 'https://endpoints.ai.cloud.ovh.net/', base: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1',
      models: ['gpt-oss-120b', 'Qwen3.5-397B-A17B', 'DeepSeek-V4.1-Flash-1017'], scope: 'model', limits: [{ per: MIN, max: 2 }] },
    { id: 'airforce', name: 'api.airforce', site: 'https://api.airforce/', base: 'https://api.airforce/v1',
      models: ['gpt-oss-120b'], scope: 'provider', limits: [{ per: MIN, max: 1 }, { per: DAY, max: 1000 }] },
  ];

  /* ---------- state ---------- */
  var blank = function () { return { calls: {}, down: {}, stats: {}, probes: {} }; };
  function read() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (!d || typeof d !== 'object') return blank();
      ['calls', 'down', 'stats', 'probes'].forEach(function (k) { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
      return d;
    } catch (e) { return blank(); }
  }
  function write(d) {
    var now = Date.now();
    Object.keys(d.calls).forEach(function (k) {
      d.calls[k] = d.calls[k].filter(function (t) { return now - t < DAY; });
      if (!d.calls[k].length) delete d.calls[k];
    });
    Object.keys(d.down).forEach(function (k) { if (d.down[k].until <= now) delete d.down[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ }
  }

  var bucket = function (p, model) { return p.scope === 'model' ? p.id + '|' + model : p.id; };
  var byId = function (id) { return PROVIDERS.filter(function (p) { return p.id === id; })[0]; };

  function usage(d, p, model) {
    var calls = d.calls[bucket(p, model)] || [], now = Date.now();
    return p.limits.map(function (l) {
      var inWin = calls.filter(function (t) { return now - t < l.per; });
      var oldest = inWin.length ? Math.min.apply(null, inWin) : now;
      return { per: l.per, max: l.max, used: inWin.length, resetIn: inWin.length >= l.max ? oldest + l.per - now : 0 };
    });
  }
  function downFor(d, p, model) {
    var now = Date.now();
    var a = d.down[p.id], b = model != null ? d.down[p.id + '|' + model] : null;
    var hit = [a, b].filter(function (x) { return x && x.until > now; });
    return hit.sort(function (x, y) { return y.until - x.until; })[0] || null;
  }

  // Why a provider/model can't be called right now, or null if it can.
  function blocked(d, p, model) {
    var dn = downFor(d, p, model);
    if (dn) return { kind: 'cooldown', until: dn.until, reason: dn.reason };
    var full = usage(d, p, model).filter(function (u) { return u.used >= u.max; })[0];
    if (full) return { kind: 'limit', until: Date.now() + full.resetIn, reason: full.max + ' per ' + fmtPer(full.per) + ' used' };
    return null;
  }

  function stat(d, id) {
    return d.stats[id] || (d.stats[id] = { ok: 0, fail: 0, ms: 0, hist: [] });
  }
  function record(id, model, ok, ms, error) {
    var d = read(), s = stat(d, id), now = Date.now();
    if (ok) { s.ok++; s.ms += ms; s.lastOk = now; s.lastMs = ms; s.lastModel = model; }
    else { s.fail++; s.lastFail = now; s.lastError = String(error || 'failed').slice(0, 160); }
    s.hist.push({ t: now, ok: ok ? 1 : 0, ms: Math.round(ms), m: model });
    if (s.hist.length > 40) s.hist = s.hist.slice(-40);
    write(d);
  }

  /* ---------- calls ---------- */
  function clean(text) {
    return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  }

  function fetchJson(url, opts) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, opts.timeout || TIMEOUT) : 0;
    return fetch(url, Object.assign({}, opts, { signal: ctl && ctl.signal })).then(function (res) {
      return res.text().then(function (body) {
        clearTimeout(timer);
        var json = null;
        try { json = JSON.parse(body); } catch (e) { /* not JSON */ }
        return { status: res.status, ok: res.ok, json: json, body: body };
      });
    }, function (err) {
      clearTimeout(timer);
      return { status: 0, ok: false, json: null, body: err && err.name === 'AbortError' ? 'Timed out' : 'Network or CORS error' };
    });
  }

  function errText(r) {
    var m = r.json && (r.json.error && (r.json.error.message || r.json.error) || r.json.message);
    return (r.status ? 'HTTP ' + r.status + ': ' : '') + String(m || r.body || 'no response').replace(/\s+/g, ' ').slice(0, 140);
  }

  function attempt(p, model, messages, opts) {
    var d = read();
    var b = bucket(p, model);
    (d.calls[b] = d.calls[b] || []).push(Date.now());
    write(d);
    var t0 = performance.now();
    return fetchJson(p.base + '/chat/completions', {
      method: 'POST',
      timeout: opts.timeout,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: model, messages: messages, max_tokens: opts.maxTokens || 700, temperature: opts.temperature == null ? 0.3 : opts.temperature, stream: false }),
    }).then(function (r) {
      var ms = performance.now() - t0;
      var msg = r.json && r.json.choices && r.json.choices[0] && r.json.choices[0].message;
      var text = clean(msg && msg.content);
      if (r.ok && text) {
        record(p.id, model, true, ms);
        return { ok: true, text: text, provider: p.name, providerId: p.id, model: (r.json && r.json.model) || model, key: p.id + '|' + model, ms: ms };
      }
      var why = r.ok ? 'Empty reply' : errText(r);
      // A bad model id only takes that model out; anything else takes the whole provider out.
      var modelOnly = r.status === 400 || r.status === 404 || r.status === 422 || (r.ok && !text);
      var dd = read();
      dd.down[modelOnly && p.models.length > 1 ? p.id + '|' + model : p.id] = { until: Date.now() + COOLDOWN, reason: why };
      write(dd);
      record(p.id, model, false, ms, why);
      return { ok: false, why: why };
    });
  }

  /* opts: { system, prompt, messages, maxTokens, temperature, timeout, only: providerId,
     exclude: ['providerId|model'] (answered badly, try others), onTry(name, model) } */
  function ask(opts) {
    opts = opts || {};
    var messages = opts.messages || [].concat(opts.system ? [{ role: 'system', content: opts.system }] : [], [{ role: 'user', content: opts.prompt || '' }]);
    var exclude = opts.exclude || [];
    var list = opts.only ? PROVIDERS.filter(function (p) { return p.id === opts.only; }) : PROVIDERS;
    var tried = [];
    var queue = [];
    list.forEach(function (p) { p.models.forEach(function (m) { if (exclude.indexOf(p.id + '|' + m) < 0) queue.push([p, m]); }); });

    function next(i) {
      if (i >= queue.length) {
        var failed = tried.some(function (t) { return !t.skipped; });
        var e = new Error(failed ? 'Every AI API that was tried failed; the rest are cooling down or at their limit.' : 'Every AI API is cooling down or at its request limit.');
        e.tried = tried;
        return Promise.reject(e);
      }
      var p = queue[i][0], m = queue[i][1];
      var blk = blocked(read(), p, m);
      if (blk) { tried.push({ provider: p.name, model: m, skipped: blk.kind, why: blk.reason }); return next(i + 1); }
      if (opts.onTry) opts.onTry(p.name, m);
      return attempt(p, m, messages, opts).then(function (r) {
        if (r.ok) { r.tried = tried; return r; }
        tried.push({ provider: p.name, model: m, why: r.why });
        return next(i + 1);
      });
    }
    return next(0);
  }

  // Health probe: lists the provider's models. Does not use the chat endpoint or its quota.
  function probe(id) {
    var p = byId(id);
    var t0 = performance.now();
    return fetchJson(p.base + '/models', { method: 'GET', timeout: 15000 }).then(function (r) {
      var ms = performance.now() - t0;
      var ids = r.json && Array.isArray(r.json.data) ? r.json.data.map(function (m) { return m.id; }) : [];
      var res = { t: Date.now(), ok: r.ok && ids.length > 0, ms: Math.round(ms), models: ids.length,
        has: p.models.filter(function (m) { return ids.indexOf(m) >= 0; }), error: r.ok ? (ids.length ? '' : 'No models listed') : errText(r) };
      var d = read();
      d.probes[id] = res;
      write(d);
      return res;
    });
  }

  function status() {
    var d = read(), now = Date.now();
    return PROVIDERS.map(function (p, i) {
      var models = p.models.map(function (m) {
        return { id: m, blocked: blocked(d, p, m), usage: usage(d, p, m) };
      });
      var ready = models.filter(function (m) { return !m.blocked; });
      var s = d.stats[p.id] || { ok: 0, fail: 0, ms: 0, hist: [] };
      var pDown = downFor(d, p, null);
      return {
        rank: i + 1, id: p.id, name: p.name, site: p.site, base: p.base, scope: p.scope, limits: p.limits,
        state: ready.length ? 'ready' : pDown || models.every(function (m) { return m.blocked.kind === 'cooldown'; }) ? 'cooldown' : 'limit',
        until: ready.length ? 0 : Math.min.apply(null, models.map(function (m) { return m.blocked.until; })),
        reason: ready.length ? '' : (pDown ? pDown.reason : models[0].blocked.reason),
        models: models, stats: s, probe: d.probes[p.id] || null,
        avgMs: s.ok ? Math.round(s.ms / s.ok) : null,
        calls24h: Object.keys(d.calls).filter(function (k) { return k === p.id || k.indexOf(p.id + '|') === 0; })
          .reduce(function (n, k) { return n + d.calls[k].filter(function (t) { return now - t < DAY; }).length; }, 0),
      };
    });
  }

  function clearCooldown(id) {
    var d = read();
    Object.keys(d.down).forEach(function (k) { if (k === id || k.indexOf(id + '|') === 0) delete d.down[k]; });
    write(d);
  }

  /* ---------- helpers for callers ---------- */
  function fmtPer(ms) { return ms >= DAY ? 'day' : ms >= HOUR ? 'hour' : 'minute'; }
  function fmtWait(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + 's';
    var m = Math.round(s / 60);
    return m < 60 ? m + ' min' : Math.round(m / 60) + ' h';
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // Safe minimal markdown → HTML: code fences, inline code, bold, bullet lists, paragraphs.
  function render(md) {
    var parts = String(md || '').split(/```[\w+-]*\n?([\s\S]*?)```/g);
    return parts.map(function (chunk, i) {
      if (i % 2) return '<pre class="ai-pre"><code>' + esc(chunk.replace(/\n$/, '')) + '</code></pre>';
      return chunk.split(/\n{2,}/).map(function (para) {
        var lines = para.split('\n').filter(function (l) { return l.trim(); });
        if (!lines.length) return '';
        var inline = function (t) {
          return esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
        };
        if (lines.every(function (l) { return /^\s*([-*]|\d+[.)])\s+/.test(l); })) {
          return '<ul class="ai-ul">' + lines.map(function (l) { return '<li>' + inline(l.replace(/^\s*([-*]|\d+[.)])\s+/, '')) + '</li>'; }).join('') + '</ul>';
        }
        return '<p>' + lines.map(inline).join('<br>') + '</p>';
      }).join('');
    }).join('');
  }

  global.PlaygroundAI = {
    PROVIDERS: PROVIDERS, COOLDOWN: COOLDOWN, HEALTH_URL: HEALTH_URL, KEY: KEY,
    ask: ask, probe: probe, status: status, clearCooldown: clearCooldown,
    render: render, esc: esc, fmtWait: fmtWait, fmtPer: fmtPer,
  };
})(window);
