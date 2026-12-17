/* System Lab — core: DOM helpers, storage, sheets, toasts, app frame, auto-fit, case registry. */
(function (global) {
  'use strict';

  const Lab = global.Lab || (global.Lab = {});
  const hasDOM = typeof document !== 'undefined';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(SVGNS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, v);
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  /* ---------- Number formatting ---------- */
  function num(v) {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e12) return +(v / 1e12).toFixed(1) + 'T';
    if (a >= 1e9) return +(v / 1e9).toFixed(1) + 'B';
    if (a >= 1e6) return +(v / 1e6).toFixed(1) + 'M';
    if (a >= 1e4) return Math.round(v / 1e3) + 'k';
    if (a >= 1e3) return +(v / 1e3).toFixed(1) + 'k';
    if (a >= 10) return String(Math.round(v));
    return String(+v.toFixed(2));
  }
  const ms = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + 's' : Math.round(v) + 'ms');
  const pct = (v, d = 2) => {
    if (v === 0) return '0%';
    const p = v * 100;
    return (p < 0.01 ? '<0.01' : +p.toFixed(d)) + '%';
  };
  const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const nines = (a) => (a >= 0.999995 ? '99.999%+' : +(a * 100).toFixed(a >= 0.9999 ? 3 : 2) + '%');
  Object.assign(Lab, { num, ms, pct, money, nines });

  /* ---------- Storage ---------- */
  const KEY = 'systemLab.v1';
  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || { xp: 0, cases: {}, cards: [] }; } catch (e) { return { xp: 0, cases: {}, cards: [] }; }
  };
  const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ } };
  const store = {
    data: read,
    get(id) { return read().cases[id] || { done: {}, stars: {} }; },
    edit(id, fn) {
      const d = read();
      const c = d.cases[id] || (d.cases[id] = { done: {}, stars: {} });
      c.stars = c.stars || {};
      fn(c, d);
      write(d);
      return d;
    },
    done(id, stage) { this.edit(id, (c) => { c.done[stage] = true; }); },
    star(id, k) { this.edit(id, (c) => { c.stars[k] = true; }); },
    xp(n) { const d = read(); d.xp = (d.xp || 0) + n; write(d); hud(); return d.xp; },
    card(cardId) { const d = read(); if (!d.cards.includes(cardId)) { d.cards.push(cardId); write(d); } },
    saveDesign(id, design) { this.edit(id, (c) => { c.design = design; }); },
    starCount(id) { const st = this.get(id).stars || {}; return ['pass', 'budget', 'chaos'].filter((k) => st[k]).length; },
    reset() { write({ xp: 0, cases: {}, cards: [] }); },
  };
  Lab.store = store;

  function hud() {
    if (!hasDOM) return;
    const el = document.getElementById('xpPill');
    if (el) el.textContent = '⭐ ' + (read().xp || 0) + ' XP';
  }

  /* ---------- Toasts ---------- */
  function toast(msg, kind) {
    let box = $('#toasts');
    if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = h('div', { class: 'toast' + (kind ? ' ' + kind : ''), html: msg });
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3000);
  }

  function floatXp(n, anchor) {
    const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
    const f = h('div', { class: 'float-xp' }, '+' + n + ' XP');
    f.style.left = r.left + r.width / 2 + 'px';
    f.style.top = r.top + 'px';
    document.body.append(f);
    setTimeout(() => f.remove(), 1100);
  }
  function award(n, anchor) { store.xp(n); floatXp(n, anchor); }

  /* ---------- Sheets (bottom sheet on phones, dialog on desktop). Only the sheet body scrolls. ---------- */
  function sheet(title, content, opts = {}) {
    const body = h('div', { class: 'sheet-body' });
    if (typeof content === 'string') body.innerHTML = content; else body.append(content);
    const x = h('button', { class: 'icon-btn', type: 'button', title: 'Close', 'aria-label': 'Close' }, '✕');
    const panel = h('div', { class: 'sheet' + (opts.cls ? ' ' + opts.cls : '') },
      h('div', { class: 'sheet-head' }, h('b', { html: title }), x), body);
    const m = h('div', { class: 'sheet-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': title.replace(/<[^>]*>/g, '') }, panel);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    function close() {
      if (!m.isConnected) return;
      m.remove();
      removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    x.addEventListener('click', close);
    m.addEventListener('click', (e) => { if (e.target === m) close(); });
    addEventListener('keydown', onKey);
    document.body.append(m);
    x.focus({ preventScroll: true });
    return { close, body, el: m, panel };
  }
  const closeSheets = () => $$('.sheet-wrap').forEach((m) => m.remove());

  /* ---------- Auto-fit: zoom a box's children down until nothing overflows (no page scroll). ---------- */
  function autoFit(el, floor = 0.5) {
    if (!el || el._fit) return;
    el._fit = true;
    let raf = 0;
    const run = () => {
      raf = 0;
      if (!el.isConnected) return;
      el.style.setProperty('--z', '1');
      if (!el.clientHeight) return;
      let z = 1;
      for (let k = 0; k < 6; k++) {
        const r = Math.min(el.clientHeight / el.scrollHeight, el.clientWidth / el.scrollWidth);
        if (r >= 0.995) break;
        z = Math.max(floor, z * r * 0.985);
        el.style.setProperty('--z', z.toFixed(3));
        if (z <= floor) break;
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(run); };
    const ro = new ResizeObserver(ask);
    ro.observe(el);
    const mo = new MutationObserver(ask);
    mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    ask();
    el._refit = ask;
    el._unfit = () => { ro.disconnect(); mo.disconnect(); };
  }

  /* ---------- App frame: real visible height (phone keyboards, browser bars). ---------- */
  function appFrame() {
    const root = document.documentElement;
    const vv = global.visualViewport;
    const setH = () => {
      root.style.setProperty('--app-h', (vv ? vv.height : innerHeight) + 'px');
      if (scrollY || scrollX) scrollTo(0, 0);
    };
    setH();
    (vv || global).addEventListener('resize', setH);
    if (vv) vv.addEventListener('scroll', setH);
  }

  /* ---------- Case registry (case files are plain scripts, injected on demand: works over file://) ---------- */
  Lab._cases = Lab._cases || {};
  Lab.registerCase = (c) => { Lab._cases[c.id] = c; };
  Lab.caseMeta = (id) => (Lab.CASES || []).find((c) => c.id === id);
  Lab.loadCase = (id) => new Promise((resolve, reject) => {
    if (Lab._cases[id]) return resolve(Lab._cases[id]);
    const meta = Lab.caseMeta(id);
    if (!meta || !meta.file) return reject(new Error('Unknown case: ' + id));
    const tag = document.createElement('script');
    tag.src = meta.file;
    tag.onload = () => (Lab._cases[id] ? resolve(Lab._cases[id]) : reject(new Error('Case did not register: ' + id)));
    tag.onerror = () => reject(new Error('Could not load ' + meta.file));
    document.head.append(tag);
  });

  Object.assign(Lab, { h, s, $, $$, esc, clamp, shuffle, store, hud, toast, award, floatXp, sheet, closeSheets, autoFit, appFrame });
})(typeof window !== 'undefined' ? window : globalThis);
