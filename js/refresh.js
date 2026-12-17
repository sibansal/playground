/* Hard refresh: re-downloads every file of the site past the browser cache, then reloads.
   Starts from the landing page, follows same-origin links, scripts, styles and images, and the two
   on-demand script registries (System Lab cases, DSA Adventure worlds). Over file:// it just reloads. */
(function () {
  'use strict';
  var script = document.currentScript;
  var ROOT = new URL('../', script ? script.src : location.href).href;
  var TEXT = /\.(html|js|css)$/i;
  var ASSET = /\.(html|js|css|json|svg|png|jpe?g|webp|gif|ico|woff2?)$/i;
  var LIMIT = 800;

  function local(u) {
    try {
      var url = new URL(u);
      url.hash = '';
      url.search = '';
      return url.href.indexOf(ROOT) === 0 ? url.href : null;
    } catch (e) { return null; }
  }

  function refs(url, text) {
    var out = [], m, re;
    var add = function (p, base) {
      if (!p || /^(data:|javascript:|mailto:|#)/i.test(p) || p.indexOf('${') >= 0) return;
      try { out.push(new URL(p, base || url).href); } catch (e) { /* ignore */ }
    };
    if (/\.html$|\/$/i.test(url)) {
      re = /\s(?:src|href)\s*=\s*["']([^"']+)["']/gi;
      while ((m = re.exec(text))) add(m[1]);
    } else if (/\.css$/i.test(url)) {
      re = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
      while ((m = re.exec(text))) add(m[1]);
    } else {
      // Page links built in scripts (DSA Adventure level pages): scripts sit in js/, one folder below their page
      re = /["'`]([\w.\/-]+\.html)/g;
      while ((m = re.exec(text))) add(m[1], new URL('../', url).href);
      // System Lab registry: case files under system-lab/cases/<world>/<id>.js
      re = /live\(\s*'([\w-]+)'\s*,\s*'([\w-]+)'/g;
      while ((m = re.exec(text))) add(m[1] + '/' + m[2] + '.js', new URL('./', url).href);
      // DSA Adventure worlds: dsa-games/js/levels/<slug>.js and js/games/<slug>.js
      re = /\bW\(\s*'([\w-]+)'/g;
      while ((m = re.exec(text))) {
        add('levels/' + m[1] + '.js', new URL('./', url).href);
        add('games/' + m[1] + '.js', new URL('./', url).href);
      }
    }
    return out;
  }

  function crawl(onProgress) {
    var seen = {}, queue = [], done = 0, active = 0;
    var push = function (u) {
      var l = local(u);
      if (!l || seen[l] || Object.keys(seen).length >= LIMIT) return;
      if (!ASSET.test(l) && !/\/$/.test(l)) return;
      seen[l] = 1;
      queue.push(l);
    };
    push(ROOT);
    push(ROOT + 'index.html');
    push(location.href);
    return new Promise(function (resolve) {
      function next() {
        while (active < 6 && queue.length) {
          var url = queue.shift();
          active++;
          fetch(url, { cache: 'reload', credentials: 'same-origin' })
            .then(function (res) {
              if (!res.ok) return null;
              var u = res.url;
              return TEXT.test(u) || /\/$/.test(u) || /html/.test(res.headers.get('content-type') || '')
                ? res.text().then(function (t) { refs(u, t).forEach(push); })
                : res.arrayBuffer();
            })
            .catch(function () { /* missing or offline: skip */ })
            .then(function () {
              active--; done++;
              onProgress(done, Object.keys(seen).length);
              if (!queue.length && !active) resolve(done); else next();
            });
        }
      }
      next();
    });
  }

  function clearCaches() {
    var jobs = [];
    if ('caches' in window) jobs.push(caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }));
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (x) { return x.unregister(); })); }));
    }
    return Promise.all(jobs).catch(function () {});
  }

  var pending = null;

  // Runs once at a time; shows progress on the page's button when there is one, else in the console.
  function run(btn) {
    if (pending) return pending;
    if (location.protocol === 'file:') { location.reload(); return Promise.resolve(0); }
    btn = btn || document.querySelector('[data-hard-refresh]');
    var label = btn && btn.querySelector('.hr-label');
    if (btn) { btn.disabled = true; btn.classList.add('busy'); }
    var set = function (t) { if (label) label.textContent = t; if (btn) btn.title = t; };
    set('Refreshing…');
    if (!btn) console.info('[play] Hard refresh: re-downloading site files…');
    pending = clearCaches()
      .then(function () { return crawl(function (d, n) { set('Refreshing ' + d + '/' + n); }); })
      .then(function (n) {
        set('Updated ' + n + ' files');
        if (btn) btn.classList.add('ok');
        console.info('[play] Hard refresh: updated ' + n + ' files, reloading.');
        setTimeout(function () { location.reload(); }, 350);
        return n;
      });
    return pending;
  }

  // Console: play.refresh()
  var play = window.play = window.play || {};
  play.refresh = function () { return run(); };

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-hard-refresh]');
    if (btn) { e.preventDefault(); run(btn); }
  });
})();
