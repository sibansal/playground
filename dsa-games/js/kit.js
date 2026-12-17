/* DSA Adventure — core kit: storage, XP, sound, speech, questions, particles, drag & drop. */
(function (global) {
  'use strict';

  const KEY = 'dsaGames.v2';
  const PREFS = 'dsaGames.prefs.v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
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
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  };

  const prefs = Object.assign({ muted: false, readAloud: false, lang: 'py' }, read(PREFS, {}));
  const savePrefs = () => write(PREFS, prefs);

  /* ---------- Progress: stages done per level + XP ---------- */
  const store = {
    data: () => read(KEY, { levels: {}, xp: 0 }),
    level(id) { return this.data().levels[id] || { done: {}, xp: 0 }; },
    _edit(id, fn) {
      const d = this.data();
      const L = d.levels[id] || (d.levels[id] = { done: {}, xp: 0 });
      fn(L, d);
      write(KEY, d);
      return d;
    },
    markDone(id, stage) { this._edit(id, (L) => { L.done[stage] = true; }); },
    addXp(id, n) { return this._edit(id, (L, d) => { L.xp += n; d.xp = (d.xp || 0) + n; }).xp; },
    stars(id) { const done = this.level(id).done; return ['play', 'robot', 'boss'].filter((s) => done[s]).length; },
    crown(id) { return !!this.level(id).done.code; },
    totalXp() { return this.data().xp || 0; },
    reset() { write(KEY, { levels: {}, xp: 0 }); },
  };

  /* ---------- Sound ---------- */
  let actx;
  function tone(notes, dur = 0.12, type = 'sine', vol = 0.16) {
    if (prefs.muted) return;
    try {
      actx = actx || new (global.AudioContext || global.webkitAudioContext)();
      const t0 = actx.currentTime;
      notes.forEach((freq, i) => {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        const t = t0 + i * dur;
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    } catch (e) { /* audio unavailable */ }
  }
  const sfx = {
    good: () => tone([660, 990], 0.1),
    bad: () => tone([260, 200], 0.15, 'triangle', 0.12),
    step: () => tone([520], 0.06, 'sine', 0.1),
    pop: () => tone([880], 0.05, 'sine', 0.1),
    tick: () => tone([1200], 0.03, 'square', 0.04),
    place: () => tone([440, 660], 0.05, 'sine', 0.1),
    cheer: () => tone([660, 880, 1100], 0.09),
    combo: (n) => tone([600 + n * 60, 800 + n * 60], 0.07),
    hurt: () => tone([300, 150], 0.2, 'sawtooth', 0.08),
    win: () => tone([523, 659, 784, 1047], 0.13),
    lose: () => tone([400, 300, 200], 0.18, 'triangle', 0.12),
  };

  /* ---------- Read aloud ---------- */
  function plain(html) {
    const d = document.createElement('div');
    d.innerHTML = html;
    return d.textContent
      .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
      .replace(/−/g, 'minus ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  let speakTimer;
  function speakNow() {
    if (!('speechSynthesis' in global)) return;
    const text = ['#say', '#question', '#hint'].map((s) => $(s)).filter(Boolean)
      .map((el) => plain(el.innerHTML)).filter(Boolean).join('. ');
    speechSynthesis.cancel();
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 1.15;
    speechSynthesis.speak(u);
  }
  function speakSoon() {
    if (!prefs.readAloud) return;
    clearTimeout(speakTimer);
    speakTimer = setTimeout(speakNow, 60);
  }

  /* ---------- Session state ---------- */
  const state = { opts: null, combo: 0, boss: null, mistakes: 0 };

  class GameOver extends Error {}

  function hud() {
    const xp = $('#xpPill');
    if (xp) { xp.innerHTML = `✨ <b>${store.totalXp()}</b><span class="xp-l"> XP</span>`; xp.title = store.totalXp() + ' XP'; }
    const c = $('#combo');
    if (c) { c.hidden = state.combo < 2; c.innerHTML = `🔥 x${state.combo}`; }
    const hearts = $('#hearts');
    if (hearts) {
      hearts.hidden = !state.boss;
      if (state.boss) hearts.innerHTML = Array.from({ length: state.boss.max }, (_, i) => (i < state.boss.hearts ? '❤️' : '🤍')).join('');
    }
  }

  /* Gen Z reactions — light seasoning on feedback, never in the instructions */
  const VIBES = ['W 🔥', 'ate that 💅', 'no cap ✅', 'big brain 🧠', 'slay ✨', 'valid 💯', 'goated 🐐', 'clean 🫧'];
  const OOFS = ['not the vibe 😭', 'plot twist 🌀', 'almost, bestie 👀', 'oop— 🫣', 'L, but we learn 📚'];
  const vibe = () => pick(VIBES);
  let moodTimer;
  function mood(m) {
    const el = $('.owl');
    if (!el) return;
    el.classList.remove('happy', 'sad');
    void el.offsetWidth;
    if (m) el.classList.add(m);
    clearTimeout(moodTimer);
    moodTimer = setTimeout(() => el.classList.remove('happy', 'sad'), 1600);
  }
  function reactAt(el, text, cls = '') {
    if (!el) return;
    const r = el.getBoundingClientRect();
    floatText(text, r.left + r.width / 2, r.top, cls);
  }

  function xp(n, anchor, label) {
    if (!state.opts || n <= 0) return;
    store.addXp(state.opts.id, n);
    hud();
    if (anchor) reactAt(anchor, label ? `${label} +${n}` : `+${n} XP`);
  }

  /* ---------- Particles (canvas overlay) ---------- */
  let cvs, cctx, parts = [], raf = 0;
  const reduced = () => global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ensureCanvas() {
    if (cvs) return;
    cvs = h('canvas', { class: 'fx', 'aria-hidden': 'true' });
    document.body.append(cvs);
    cctx = cvs.getContext('2d');
    const size = () => { cvs.width = innerWidth * devicePixelRatio; cvs.height = innerHeight * devicePixelRatio; };
    size();
    addEventListener('resize', size);
  }
  function loop() {
    cctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    cctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.life > 0);
    for (const p of parts) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.life -= 1; p.rot += p.vr;
      cctx.save();
      cctx.globalAlpha = Math.min(1, p.life / 30);
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.fillStyle = p.color;
      if (p.shape === 'star') {
        cctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 ? p.size / 2.4 : p.size;
          cctx.lineTo(Math.cos((i * Math.PI) / 5) * rad, Math.sin((i * Math.PI) / 5) * rad);
        }
        cctx.fill();
      } else {
        cctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
      }
      cctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(loop) : 0;
  }
  const COLORS = ['#9CC2C8', '#b9a6ff', '#ff9ecf', '#7ee0c3', '#fbbf24', '#DCEBED'];
  function burst(x, y, count = 18, spread = 5) {
    if (reduced()) return;
    ensureCanvas();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * spread + 2;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, g: 0.18, life: 50 + Math.random() * 30,
        size: 5 + Math.random() * 5, color: pick(COLORS), shape: Math.random() < 0.5 ? 'star' : 'rect', rot: 0, vr: (Math.random() - 0.5) * 0.3 });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function confetti(count = 120) {
    if (reduced()) return;
    ensureCanvas();
    for (let i = 0; i < count; i++) {
      parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3,
        g: 0.04, life: 160 + Math.random() * 80, size: 7 + Math.random() * 6, color: pick(COLORS), shape: Math.random() < 0.3 ? 'star' : 'rect',
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2 });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function floatText(text, x, y, cls = '') {
    const el = h('div', { class: 'float-text ' + cls }, text);
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.append(el);
    setTimeout(() => el.remove(), 1100);
  }
  function burstAt(el, n) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, n);
  }
  function cheer(el) { sfx.cheer(); if (el) burstAt(el, 26); else confetti(50); }

  /* ---------- Guide bubble ---------- */
  function say(html) { const el = $('#say'); if (el) el.innerHTML = html; speakSoon(); }
  function setQuestion(html) { const el = $('#question'); if (el) el.innerHTML = html || ''; speakSoon(); }
  function showHint(html) { const el = $('#hint'); if (el) el.innerHTML = html ? '💡 ' + html : ''; speakSoon(); }
  function wobble() {
    const stage = $('#stage');
    if (!stage) return;
    stage.classList.remove('wobble');
    void stage.offsetWidth;
    stage.classList.add('wobble');
  }
  function oops(hint) {
    state.mistakes++;
    state.combo = 0;
    hud();
    sfx.bad();
    mood('sad');
    showHint(hint || 'Not quite. Try again!');
    wobble();
  }

  /* A mistake made outside ask() (e.g. a drag/tap mini-game). Returns true when the boss is out of hearts. */
  function miss(hint) {
    if (!state.boss) { oops(hint); return false; }
    state.boss.hearts--;
    state.combo = 0;
    state.mistakes++;
    sfx.hurt();
    mood('sad');
    wobble();
    hud();
    showHint(hint || 'Oops!');
    return state.boss.hearts <= 0;
  }

  /* ---------- Boss mode ---------- */
  function bossStart(hearts = 3) { state.boss = { hearts, max: hearts }; state.combo = 0; hud(); }
  function bossEnd() { state.boss = null; hud(); }

  /* ---------- Questions ----------
     ask(question, [{label, ok, hint, value, keys}])
     - stage elements with data-choice="<value>" act as extra tap targets
     - keys: e.g. ['ArrowLeft','a']; number keys 1..9 work by default            */
  function ask(question, options) {
    setQuestion(question);
    showHint('');
    const box = $('#choices');
    box.innerHTML = '';
    const stage = $('#stage');
    let firstTry = true;
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        removeEventListener('keydown', onKey);
        if (stage) {
          stage.removeEventListener('click', onSpot);
          $$('[data-choice]', stage).forEach((el) => el.classList.remove('pickable'));
        }
      };
      // spot-only options have no button: the player taps the thing on the board
      const spotOf = (opt) => (stage && opt.value !== undefined ? stage.querySelector(`[data-choice="${String(opt.value)}"]`) : null);
      const buttons = options.map((opt, i) => {
        const keyLabel = opt.keys ? opt.keys[0].replace('Arrow', '').replace('Left', '←').replace('Right', '→') : String(i + 1);
        const b = h('button', { class: 'btn', type: 'button', hidden: !!opt.spot, html: `${opt.label}<kbd>${keyLabel}</kbd>` });
        b.addEventListener('click', () => {
          if (b.disabled) return;
          const spot = spotOf(opt);
          if (spot) {
            spot.classList.remove('spot-right', 'spot-wrong');
            void spot.getBoundingClientRect();
            spot.classList.add(opt.ok ? 'spot-right' : 'spot-wrong');
            if (!opt.ok) setTimeout(() => spot.classList.remove('spot-wrong'), 700);
          }
          const anchor = spot && opt.spot ? spot : b;
          if (opt.ok) {
            sfx.good();
            b.classList.add('right');
            burstAt(anchor, 14);
            mood('happy');
            if (firstTry) {
              state.combo++;
              if (state.combo >= 2) sfx.combo(Math.min(state.combo, 8));
              xp(4 + Math.min(state.combo, 6), anchor, state.combo >= 3 ? `on a streak 🔥x${state.combo}` : vibe());
            }
            hud();
            box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
            cleanup();
            setTimeout(() => {
              box.innerHTML = '';
              setQuestion('');
              showHint('');
              resolve(opt.value !== undefined ? opt.value : opt.label);
            }, 380);
          } else {
            firstTry = false;
            b.classList.add('wrong');
            b.disabled = true;
            reactAt(anchor, pick(OOFS), 'vibe-bad');
            if (state.boss) {
              state.boss.hearts--;
              state.combo = 0;
              state.mistakes++;
              sfx.hurt();
              mood('sad');
              wobble();
              hud();
              showHint(opt.hint || 'Oops!');
              if (state.boss.hearts <= 0) {
                cleanup();
                box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
                setTimeout(() => reject(new GameOver('out of hearts')), 900);
              }
            } else {
              oops(opt.hint);
            }
          }
        });
        return b;
      });
      // long answer sentences stack as a compact list so they never eat the screen
      const plain = (l) => String(l).replace(/<[^>]*>/g, '').trim().length;
      box.classList.toggle('long', options.some((o) => !o.spot && plain(o.label) > 26));
      box.append(...buttons);

      const onKey = (e) => {
        if (e.target.closest && e.target.closest('textarea, input')) return;
        let i = options.findIndex((o) => o.keys && o.keys.includes(e.key));
        if (i < 0 && /^[1-9]$/.test(e.key) && !options.some((o) => o.keys)) i = Number(e.key) - 1;
        if (i >= 0 && buttons[i]) { e.preventDefault(); buttons[i].click(); }
      };
      const onSpot = (e) => {
        const t = e.target.closest('[data-choice]');
        if (!t) return;
        const i = options.findIndex((o) => String(o.value) === t.dataset.choice);
        if (i >= 0) buttons[i].click();
      };
      addEventListener('keydown', onKey);
      if (stage) {
        stage.addEventListener('click', onSpot);
        $$('.spot-glow, .spot-right', stage).forEach((el) => el.classList.remove('spot-glow', 'spot-right'));
        $$('[data-choice]', stage).forEach((el) => {
          if (options.some((o) => String(o.value) === el.dataset.choice)) el.classList.add('pickable');
        });
      }

      if (!state.boss && options.some((o) => !o.ok)) {
        const help = h('button', { class: 'btn small alt help', type: 'button', title: 'Show me (no XP for this one)', 'aria-label': 'Help' }, '💡', h('span', { class: 'lbl' }, ' Help'));
        help.addEventListener('click', () => {
          help.disabled = true;
          firstTry = false;
          state.combo = 0;
          hud();
          buttons.forEach((b, i) => {
            if (!options[i].ok) return;
            b.classList.add('glow');
            const spot = spotOf(options[i]);
            if (spot) spot.classList.add('spot-glow');
          });
          showHint('The glowing button is the right one.');
        });
        box.append(help);
      }
    });
  }

  function next(label = 'Next ➡️') {
    setQuestion('');
    showHint('');
    const box = $('#choices');
    box.innerHTML = '';
    box.classList.remove('long');
    return new Promise((resolve) => {
      const b = h('button', { class: 'btn go', type: 'button', html: `${label}<kbd>⏎</kbd>` });
      const done = () => { removeEventListener('keydown', onKey); sfx.pop(); box.innerHTML = ''; resolve(); };
      const onKey = (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target.closest && e.target.closest('textarea, input, button, a, summary')) return;
        e.preventDefault();
        done();
      };
      b.addEventListener('click', done);
      addEventListener('keydown', onKey);
      box.append(b);
    });
  }

  function buttons(list) {
    const box = $('#choices');
    box.innerHTML = '';
    box.classList.remove('long');
    const els = list.map((b) => {
      const el = h('button', { class: 'btn ' + (b.cls || ''), type: 'button', html: b.label });
      el.addEventListener('click', b.onClick);
      return el;
    });
    box.append(...els);
    return els;
  }

  function round(i, total, tag) {
    const el = $('#round');
    if (!el) return;
    el.hidden = false;
    const dots = Array.from({ length: total }, (_, k) =>
      `<span class="${k + 1 < i ? 'done' : k + 1 === i ? 'now' : ''}"></span>`).join('');
    el.innerHTML = `<span>${tag || `Round ${i} of ${total}`}</span><span class="dots" aria-hidden="true">${dots}</span>`;
  }

  /* Big centred banner. Resolves when the button is pressed. */
  function banner(title, text, label = 'Continue ➡️', emoji = '') {
    return new Promise((resolve) => {
      const m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': plain(title) },
        h('div', { class: 'card banner' },
          emoji ? h('div', { class: 'banner-emoji' }, emoji) : null,
          h('h2', { html: title }),
          h('p', { html: text }),
          h('div', { class: 'win-actions' })));
      const b = h('button', { class: 'btn big', type: 'button', html: label });
      b.addEventListener('click', () => { sfx.pop(); m.remove(); resolve(); });
      m.querySelector('.win-actions').append(b);
      document.body.append(m);
      b.focus();
    });
  }

  /* ---------- Drag & drop (pointer events, works with touch + mouse + keyboard tap) ---------- */
  function draggable(el, { onDrop, onTap, target = '.slot' }) {
    let suppress = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const start = { x: e.clientX, y: e.clientY };
      let ghost = null;
      let over = null;
      const move = (ev) => {
        if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6) {
          ghost = el.cloneNode(true);
          ghost.classList.add('ghost');
          document.body.append(ghost);
        }
        if (!ghost) return;
        ev.preventDefault();
        ghost.style.left = ev.clientX + 'px';
        ghost.style.top = ev.clientY + 'px';
        const t = document.elementFromPoint(ev.clientX, ev.clientY);
        const slot = t && t.closest(target);
        if (over && over !== slot) over.classList.remove('over');
        over = slot;
        if (over) over.classList.add('over');
      };
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        if (ghost) {
          ghost.remove();
          suppress = true;
          setTimeout(() => { suppress = false; }, 0);
          if (over) { over.classList.remove('over'); onDrop(over); }
        }
      };
      addEventListener('pointermove', move, { passive: false });
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    });
    el.addEventListener('click', () => { if (!suppress) onTap(); });
  }

  /* ---------- Sheets: a panel over the game (bottom sheet on phones). Only the sheet scrolls. ---------- */
  function sheet(title, content, opts = {}) {
    const body = h('div', { class: 'sheet-body' });
    if (typeof content === 'string') body.innerHTML = content; else body.append(content);
    const x = h('button', { class: 'icon-btn sheet-x', type: 'button', title: 'Close', 'aria-label': 'Close' }, '✕');
    const m = h('div', { class: 'modal sheet-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': plain(title) },
      h('div', { class: 'card sheet' + (opts.cls ? ' ' + opts.cls : '') }, h('div', { class: 'sheet-head' }, h('b', { html: title }), x), body));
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
    x.focus();
    return { close, body, el: m };
  }

  /* ---------- Auto-fit: zoom an area's children down until nothing overflows (no page scroll, ever) ---------- */
  const FIT_ROWS = '.gm-row, .sim-board, .ts-row, .pal-row, .mini-row, .rules, .palette, .choices-row';
  function autoFit(el) {
    if (!el || el._fit) return;
    el._fit = true;
    let raf = 0;
    const run = () => {
      raf = 0;
      el.style.setProperty('--z', '1');
      if (el.hidden || el.classList.contains('nofit') || !el.clientHeight) return;
      let z = 1;
      for (let k = 0; k < 6; k++) {
        let r = el.clientHeight / el.scrollHeight;
        r = Math.min(r, el.clientWidth / el.scrollWidth);
        el.querySelectorAll(FIT_ROWS).forEach((row) => {
          if (row.scrollWidth > row.clientWidth + 1) r = Math.min(r, row.clientWidth / row.scrollWidth);
        });
        if (r >= 0.995) break;
        z = Math.max(0.42, z * r * 0.985);
        el.style.setProperty('--z', z.toFixed(3));
        if (z <= 0.42) break;
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(run); };
    new ResizeObserver(ask).observe(el);
    new MutationObserver(ask).observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    addEventListener('resize', ask);
    ask();
    el._refit = ask;
  }

  /* ---------- App frame: real visible height (phone keyboards!) + keyboard mode ---------- */
  function appFrame() {
    const root = document.documentElement;
    const vv = global.visualViewport;
    const setH = () => {
      root.style.setProperty('--app-h', (vv ? vv.height : innerHeight) + 'px');
      if (document.body.classList.contains('app') && (scrollY || scrollX)) scrollTo(0, 0);
    };
    setH();
    (vv || global).addEventListener('resize', setH);
    if (vv) vv.addEventListener('scroll', setH);
    const coarse = global.matchMedia && matchMedia('(pointer: coarse)').matches;
    const kb = () => {
      const a = document.activeElement;
      document.body.classList.toggle('kb', !!(coarse && a && /^(TEXTAREA|INPUT)$/.test(a.tagName)));
    };
    document.addEventListener('focusin', kb);
    document.addEventListener('focusout', () => setTimeout(kb, 50));
  }

  /* ---------- Phones: show what is cut off ----------
     Scrollable boxes get .more-b (a fade) while there is more below. The coach bubble, when its text
     does not fit, shows "more" and expands in place on tap; a new message closes it again. */
  function phoneFit() {
    const SCROLLERS = '.bubble, .stage-robot .palette, .stage-robot .code-panel, .stage-robot .robot-side';
    const mark = (el) => {
      const more = el.scrollHeight - el.scrollTop - el.clientHeight > 4;
      el.classList.toggle('more-b', more && !el.classList.contains('open'));
      if (el.classList.contains('bubble')) el.classList.toggle('can-open', el.classList.contains('open') || el.scrollHeight > el.clientHeight + 4);
    };
    let raf = 0;
    const scan = () => { raf = 0; document.querySelectorAll(SCROLLERS).forEach(mark); };
    const ask = () => { if (!raf) raf = requestAnimationFrame(scan); };
    document.addEventListener('scroll', (e) => { if (e.target.matches && e.target.matches(SCROLLERS)) mark(e.target); }, true);
    addEventListener('resize', ask);
    new MutationObserver((list) => {
      list.forEach((m) => { const b = m.target.closest && m.target.closest('.bubble'); if (b && b.classList.contains('open') && m.type !== 'attributes') b.classList.remove('open'); });
      ask();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.bubble.can-open');
      if (b && !e.target.closest('a, button')) { b.classList.toggle('open'); b.scrollTop = 0; ask(); return; }
      const sub = e.target.closest('.stage-code .stage-sub');
      if (sub) { sub.classList.toggle('open'); ask(); }
    });
    ask();
  }

  /* ---------- Page chrome ---------- */
  function init(opts) {
    state.opts = opts;
    const mapHref = opts.mapHref || '../index.html';
    const top = h('header', { class: 'topbar' },
      h('a', { class: 'back', href: mapHref, 'aria-label': 'Map' }, '🗺️', h('span', { class: 'lbl' }, ' Map')),
      h('h1', null, opts.title),
      h('span', { class: 'pill hud-pill', id: 'hearts', hidden: true }),
      h('span', { class: 'pill hud-pill combo', id: 'combo', hidden: true }),
      h('span', { class: 'pill hud-pill gold', id: 'xpPill' }),
      h('button', { class: 'icon-btn', id: 'grownBtn', type: 'button', title: 'For grown-ups: what is this teaching?', hidden: true }, '👩‍🏫'),
      h('button', { class: 'icon-btn', id: 'readBtn', type: 'button', title: 'Read to me', 'aria-pressed': String(prefs.readAloud) }, '🗣️'),
      h('button', { class: 'icon-btn', id: 'muteBtn', type: 'button', title: 'Sound on/off', 'aria-pressed': String(!prefs.muted) }, prefs.muted ? '🔇' : '🔊'));
    document.body.prepend(top);
    phoneFit();
    // shared lab background: teal glows + faint grid
    ['bg-glow-tl', 'bg-glow-br', 'bg-grid-faint'].forEach((c) => document.body.prepend(h('div', { class: c, 'aria-hidden': 'true' })));
    // Byte, the guide
    const owl = $('.owl');
    if (owl && global.Art) owl.innerHTML = Art.guide();
    // level sticker on the story card
    const big = $('#intro .big');
    if (big && opts.art && global.Art) big.innerHTML = Art.level(opts.art);

    $('#readBtn').addEventListener('click', (e) => {
      prefs.readAloud = !prefs.readAloud;
      savePrefs();
      e.currentTarget.setAttribute('aria-pressed', String(prefs.readAloud));
      if (prefs.readAloud) speakNow(); else if ('speechSynthesis' in global) speechSynthesis.cancel();
    });
    $('#muteBtn').addEventListener('click', (e) => {
      prefs.muted = !prefs.muted;
      savePrefs();
      e.currentTarget.textContent = prefs.muted ? '🔇' : '🔊';
      e.currentTarget.setAttribute('aria-pressed', String(!prefs.muted));
    });
    const speakBtn = $('#speak');
    if (speakBtn) speakBtn.addEventListener('click', speakNow);
    // grown-ups notes live in a sheet behind 👩‍🏫
    const g = $('#grownups');
    if (g && g.innerHTML.trim()) {
      const btn = $('#grownBtn');
      btn.hidden = false;
      btn.addEventListener('click', () => {
        const box = h('div', { class: 'grownups', html: g.innerHTML });
        const sum = box.querySelector(':scope > summary');
        if (sum) sum.remove();
        sheet('👩‍🏫 For grown-ups', box, { cls: 'wide' });
      });
    }
    appFrame();
    autoFit($('#stage'));
    autoFit($('#intro'));
    hud();
  }

  /* ---------- Python download bar: Pyodide is several MB, so show real progress stages on slow connections ----------
     stage('fetch')  loading pyodide.js              → bar eases toward 35%
     stage('boot')   downloading + starting Python   → bar eases toward 95%
     end(ok)         ready (100%, then hides) or failed (shows a retry hint) */
  const pyLoad = (() => {
    let el = null, fill = null, label = null, timer = 0, t0 = 0, from = 0, to = 0, tau = 1, stageAt = 0, pct = 0, active = false;
    const STAGES = {
      fetch: { from: 4, to: 35, tau: 4000, text: 'Downloading Python…' },
      boot: { from: 35, to: 95, tau: 9000, text: 'Starting Python…' },
    };
    function ensure() {
      if (el) return;
      el = document.createElement('div');
      el.className = 'py-load';
      el.setAttribute('role', 'status');
      el.innerHTML = '<span class="py-load-txt">🐍 <b></b> <small></small></span><span class="py-load-bar"><i></i></span>';
      fill = el.querySelector('i');
      label = el.querySelector('b');
      document.body.append(el);
    }
    function tick() {
      const now = performance.now();
      pct = from + (to - from) * (1 - Math.exp(-(now - stageAt) / tau));
      fill.style.width = pct.toFixed(1) + '%';
      const secs = Math.round((now - t0) / 1000);
      el.querySelector('small').textContent = secs >= 3 ? (secs >= 12 ? 'slow network · ' : '') + secs + 's' : '';
    }
    return {
      stage(name) {
        const S = STAGES[name];
        if (!S) return;
        ensure();
        if (!active) { active = true; t0 = performance.now(); el.classList.remove('done', 'fail'); el.classList.add('on'); }
        from = Math.max(S.from, pct); to = S.to; tau = S.tau; stageAt = performance.now();
        label.textContent = S.text;
        clearInterval(timer); timer = setInterval(tick, 200); tick();
      },
      end(ok) {
        if (!active) return;
        active = false;
        clearInterval(timer);
        pct = 0;
        if (ok) { fill.style.width = '100%'; label.textContent = 'Python ready'; el.querySelector('small').textContent = ''; el.classList.add('done'); }
        else { label.textContent = 'Could not load Python. Check your connection, then press Run again.'; el.querySelector('small').textContent = ''; el.classList.add('fail'); }
        setTimeout(() => { if (!active) el.classList.remove('on'); }, ok ? 900 : 6000);
      },
    };
  })();

  global.Kit = {
    h, $, $$, esc, shuffle, pick, sleep, plain,
    init, say, ask, next, buttons, oops, miss, round, banner, setQuestion, showHint, wobble,
    cheer, confetti, burst, burstAt, floatText, xp, sfx, hud, sheet, autoFit,
    bossStart, bossEnd, GameOver, draggable,
    store, prefs, savePrefs, state, mood, vibe, reactAt, pyLoad,
  };
})(window);
