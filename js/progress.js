/* Playground progress: back up and restore every game's progress as one JSON file.
   All games keep their progress in this site's localStorage (same origin), so one file covers
   DSA Adventure, Memory Garden, System Lab, both AI Labs and the labs' layout prefs.
   Any element with [data-progress] opens the dialog; window.PlaygroundProgress exposes the API. */
(function () {
  'use strict';

  var APP = 'sibansal-playground';
  var FORMAT = 1;
  var PREFIXES = ['dsaGames.', 'systemLab.', 'dsa_', 'revision.'];
  var MAX_BYTES = 4 * 1024 * 1024;

  var owned = function (k) { return typeof k === 'string' && PREFIXES.some(function (p) { return k.indexOf(p) === 0; }); };
  var storage = function () { try { return window.localStorage; } catch (e) { return null; } };
  var parse = function (s) { try { return JSON.parse(s); } catch (e) { return null; } };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* ---------- data ---------- */
  function collect() {
    var ls = storage(), data = {};
    if (!ls) return data;
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i);
      if (owned(k)) data[k] = ls.getItem(k);
    }
    return data;
  }

  function snapshot() {
    return { app: APP, kind: 'progress', format: FORMAT, exportedAt: new Date().toISOString(), data: collect() };
  }

  // Returns { data } on success or { error } with a reason a person can act on.
  function validate(text) {
    if (typeof text !== 'string' || !text.trim()) return { error: 'The file is empty.' };
    if (text.length > MAX_BYTES) return { error: 'The file is too large to be a progress backup.' };
    var f = parse(text);
    if (!f || typeof f !== 'object' || Array.isArray(f)) return { error: 'This is not a valid JSON file.' };
    if (f.app !== APP || f.kind !== 'progress') return { error: 'This file is not a Playground progress backup.' };
    if (typeof f.format !== 'number' || f.format > FORMAT) return { error: 'This backup was made by a newer version of the site. Hard refresh and try again.' };
    if (!f.data || typeof f.data !== 'object' || Array.isArray(f.data)) return { error: 'The backup has no progress data.' };
    var data = {}, skipped = 0;
    Object.keys(f.data).forEach(function (k) {
      var v = f.data[k];
      if (!owned(k) || typeof v !== 'string') { skipped++; return; }
      if (/\.v\d+$/.test(k) && (function (o) { return !o || typeof o !== 'object'; })(parse(v))) { skipped++; return; }
      data[k] = v;
    });
    if (!Object.keys(data).length) return { error: 'The backup does not contain any progress.' };
    return { data: data, skipped: skipped, exportedAt: f.exportedAt };
  }

  // Replaces all Playground progress with the backup's. Keys the backup lacks are cleared,
  // so the result matches the device the backup came from. Rolls back if storage fills up.
  function restore(data) {
    var ls = storage();
    if (!ls) throw new Error('Storage is not available in this browser.');
    var before = collect();
    try {
      Object.keys(before).forEach(function (k) { if (!(k in data)) ls.removeItem(k); });
      Object.keys(data).forEach(function (k) { ls.setItem(k, data[k]); });
    } catch (e) {
      Object.keys(collect()).forEach(function (k) { ls.removeItem(k); });
      Object.keys(before).forEach(function (k) { try { ls.setItem(k, before[k]); } catch (x) { /* best effort */ } });
      throw new Error('Not enough storage space to restore this backup. Nothing was changed.');
    }
  }

  function summarize(data) {
    var rv = parse(data['revision.v1']) || {};
    var g = parse(data['dsaGames.v2']) || {}, m = parse(data['dsaGames.memory.v1']) || {}, s = parse(data['systemLab.v1']) || {};
    var count = function (o) { return o && typeof o === 'object' ? Object.keys(o).length : 0; };
    var ai = parse(data['dsa_aiLab.v1']) || {}, asked = Array.isArray(ai.history) ? ai.history : [];
    var solved = asked.filter(function (h) { return h && h.solved; }).length;
    var des = parse(data['systemLab.ai.v1']) || {}, tried = Array.isArray(des.history) ? des.history : [];
    var passed = tried.filter(function (h) { return h && h.done && h.done.design; }).length;
    var levels = g.levels && typeof g.levels === 'object' ? Object.keys(g.levels).filter(function (id) { return count((g.levels[id] || {}).done); }).length : 0;
    var cases = s.cases && typeof s.cases === 'object' ? Object.keys(s.cases).filter(function (id) { return count((s.cases[id] || {}).done); }).length : 0;
    return [
      { icon: '🗺️', name: 'DSA Adventure', stat: levels + ' level' + (levels === 1 ? '' : 's') + ' started · ' + (+g.xp || 0) + ' XP' },
      { icon: '🌱', name: 'Memory Garden', stat: count(m.cards) + ' plant' + (count(m.cards) === 1 ? '' : 's') + ' · ' + count(m.rules) + ' rule cards' },
      { icon: '🤖', name: 'DSA AI Lab', stat: asked.length + ' question' + (asked.length === 1 ? '' : 's') + ' · ' + solved + ' solved' },
      { icon: '🧪', name: 'Design AI Lab', stat: tried.length + ' challenge' + (tried.length === 1 ? '' : 's') + ' · ' + passed + ' passed' },
      { icon: '🏗️', name: 'System Lab', stat: cases + ' case' + (cases === 1 ? '' : 's') + ' started · ' + (+s.xp || 0) + ' XP · ' + (Array.isArray(s.cards) ? s.cards.length : 0) + ' cards' },
      { icon: '🏃', name: 'Revision Track', stat: Object.keys(rv.stars || {}).length + ' simulations solved · ' + Object.keys(rv.days || {}).filter(function (k) { return rv.days[k]; }).length + ' days done' },
    ];
  }

  function exportFile() {
    var snap = snapshot();
    var blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'playground-progress-' + snap.exportedAt.slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return snap;
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('No file chosen.'));
      if (file.size > MAX_BYTES) return reject(new Error('The file is too large to be a progress backup.'));
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(new Error('Could not read the file.')); };
      r.readAsText(file);
    });
  }

  /* ---------- dialog ---------- */
  var CSS = [
    '.pg-prog{margin:auto;border:1px solid rgba(132,190,194,.5);border-radius:18px;padding:0;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);background:rgba(8,14,26,.98);color:#e2e8f0;font:14px/1.5 Inter,system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.55)}',
    '.pg-prog::backdrop{background:rgba(2,6,10,.7);backdrop-filter:blur(3px)}',
    '.pg-prog .in{display:flex;flex-direction:column;gap:14px;padding:18px}',
    '.pg-prog header{display:flex;align-items:center;gap:10px}',
    '.pg-prog h2{flex:1;margin:0;font-size:18px;font-weight:800;letter-spacing:-.02em;color:#fff}',
    '.pg-prog p{margin:0;color:#94a3b8;font-size:13px}',
    '.pg-prog .x{border:1px solid rgba(83,142,151,.28);background:transparent;color:#cbd5e1;border-radius:10px;width:32px;height:32px;cursor:pointer;font-size:16px}',
    '.pg-prog ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}',
    '.pg-prog li{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:11px;border:1px solid rgba(83,142,151,.18);background:rgba(12,24,34,.6)}',
    '.pg-prog li i{font-style:normal;font-size:16px;width:20px;text-align:center}',
    '.pg-prog li small{margin-left:auto;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;color:#94a3b8;text-align:right}',
    '.pg-prog .lbl{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;color:#84bec2;letter-spacing:.08em;text-transform:uppercase}',
    '.pg-prog .row{display:flex;gap:8px;flex-wrap:wrap}',
    '.pg-prog .b{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 14px;border-radius:11px;border:1px solid rgba(83,142,151,.4);background:rgba(41,76,82,.35);color:#e2e8f0;font:inherit;font-weight:700;cursor:pointer}',
    '.pg-prog .b:hover{border-color:#538e97}',
    '.pg-prog .b.main{background:#DCEBED;color:#061316;border-color:transparent}',
    '.pg-prog .b.warn{background:#f59e0b;color:#1a1204;border-color:transparent}',
    '.pg-prog .msg{padding:10px 12px;border-radius:11px;font-size:13px}',
    '.pg-prog .msg.err{border:1px solid rgba(248,113,113,.5);background:rgba(127,29,29,.25);color:#fecaca}',
    '.pg-prog .msg.ok{border:1px solid rgba(52,211,153,.5);background:rgba(6,78,59,.25);color:#a7f3d0}',
    '.pg-prog .msg.warn{border:1px solid rgba(245,158,11,.5);background:rgba(120,53,15,.25);color:#fde68a}',
    '.pg-prog :focus-visible{outline:2px solid #84bec2;outline-offset:2px}',
  ].join('');

  var dlg, body, picker;

  function ensure() {
    if (dlg) return;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    dlg = document.createElement('dialog');
    dlg.className = 'pg-prog';
    dlg.setAttribute('aria-labelledby', 'pg-prog-title');
    dlg.innerHTML = '<div class="in"><header><h2 id="pg-prog-title">💾 Your progress</h2>'
      + '<button class="x" type="button" aria-label="Close" data-act="close">✕</button></header><div class="in" style="padding:0" data-body></div></div>';
    body = dlg.querySelector('[data-body]');
    picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'application/json,.json';
    picker.hidden = true;
    dlg.appendChild(picker);
    document.body.appendChild(dlg);

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) return dlg.close();
      var act = e.target.closest('[data-act]');
      if (!act) return;
      var a = act.getAttribute('data-act');
      if (a === 'close') dlg.close();
      else if (a === 'export') { exportFile(); home('<div class="msg ok">Backup downloaded. Keep the file somewhere safe, or open this dialog on another device to import it.</div>'); }
      else if (a === 'import') { picker.value = ''; picker.click(); }
      else if (a === 'back') home();
      else if (a === 'confirm' && pending) apply();
    });
    // Keep Escape from also closing a game's own sheet underneath.
    dlg.addEventListener('keydown', function (e) { if (e.key === 'Escape') e.stopPropagation(); });
    picker.addEventListener('change', function () {
      readFile(picker.files[0]).then(function (text) {
        var res = validate(text);
        if (res.error) return home('<div class="msg err">' + esc(res.error) + '</div>');
        pending = res;
        review(res);
      }, function (err) { home('<div class="msg err">' + esc(err.message) + '</div>'); });
    });
  }

  var pending = null;

  function list(data) {
    return '<ul>' + summarize(data).map(function (r) {
      return '<li><i aria-hidden="true">' + r.icon + '</i>' + esc(r.name) + '<small>' + esc(r.stat) + '</small></li>';
    }).join('') + '</ul>';
  }

  function home(note) {
    pending = null;
    body.innerHTML = (note || '')
      + '<p>Progress is saved in this browser only. Export a backup file to keep it safe or to move it to another device or browser, then import it there.</p>'
      + '<span class="lbl">On this device</span>' + list(collect())
      + '<div class="row"><button class="b main" type="button" data-act="export">⬇️ Export backup</button>'
      + '<button class="b" type="button" data-act="import">⬆️ Import backup</button></div>';
  }

  function review(res) {
    var when = res.exportedAt && !isNaN(Date.parse(res.exportedAt)) ? new Date(res.exportedAt).toLocaleString() : 'an unknown date';
    body.innerHTML = '<div class="msg warn">Importing <b>replaces</b> all progress on this device with the backup from <b>' + esc(when) + '</b>. This cannot be undone, so export first if you might want your current progress back.</div>'
      + '<span class="lbl">In the backup</span>' + list(res.data)
      + '<span class="lbl">On this device now</span>' + list(collect())
      + (res.skipped ? '<p>' + res.skipped + ' unrecognised entr' + (res.skipped === 1 ? 'y' : 'ies') + ' in the file will be ignored.</p>' : '')
      + '<div class="row"><button class="b" type="button" data-act="export">⬇️ Export current first</button></div>'
      + '<div class="row"><button class="b" type="button" data-act="back">Cancel</button>'
      + '<button class="b warn" type="button" data-act="confirm">Replace my progress</button></div>';
  }

  function apply() {
    try {
      restore(pending.data);
    } catch (e) {
      return home('<div class="msg err">' + esc(e.message) + '</div>');
    }
    pending = null;
    body.innerHTML = '<div class="msg ok">Progress imported. Reloading…</div>';
    setTimeout(function () { location.reload(); }, 700);
  }

  function open() {
    ensure();
    home();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-progress]');
    if (!t) return;
    e.preventDefault();
    open();
  });

  window.PlaygroundProgress = { collect: collect, snapshot: snapshot, validate: validate, restore: restore, exportFile: exportFile, open: open };
})();
