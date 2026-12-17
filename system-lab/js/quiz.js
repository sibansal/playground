/* System Lab — quiz stages: choice, multi-select, put-in-order, and estimate (slider) items, one at a time. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { h } = Lab;

  const XP_FIRST = 10;
  const XP_LATER = 3;

  /* Slider mapping (log scale for estimates that span orders of magnitude). */
  function scale(it) {
    if (!it.log) return { to: (v) => v, from: (p) => p, min: it.min, max: it.max, step: it.step || 1 };
    const a = Math.log10(it.min);
    const b = Math.log10(it.max);
    return { to: (v) => ((Math.log10(v) - a) / (b - a)) * 1000, from: (p) => Math.pow(10, a + (p / 1000) * (b - a)), min: 0, max: 1000, step: 1 };
  }
  const nice = (v) => {
    if (v >= 100) { const m = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / m) * m; }
    if (v >= 10) return Math.round(v);
    if (v >= 1) return Math.round(v * 10) / 10;
    return Math.round(v * 100) / 100;
  };
  const within = (it, v) => (it.accept ? v >= it.accept[0] && v <= it.accept[1] : Math.abs(v - it.answer) <= it.answer * it.tol);

  /*
   * Lab.quiz(host, items, { title, onDone }) — renders items one by one.
   * Each item: first-try correct → +10 XP, later → +3 XP.
   */
  function quiz(host, items, opts = {}) {
    let i = 0;
    const card = h('div', { class: 'card quiz' });
    host.append(card);
    show();

    function show() {
      const it = items[i];
      let tries = 0;
      card.replaceChildren();
      const head = h('div', { class: 'quiz-head' },
        h('span', { class: 'quiz-kicker' }, opts.title || 'Quiz'),
        h('span', { class: 'quiz-count' }, (i + 1) + ' / ' + items.length));
      const q = h('h2', { class: 'quiz-q', html: it.q });
      const body = h('div', { class: 'quiz-body' });
      const fb = h('div', { class: 'quiz-fb', 'aria-live': 'polite' });
      const next = h('button', { class: 'btn primary', type: 'button', hidden: true }, i + 1 < items.length ? 'Next →' : 'Continue →');
      const actions = h('div', { class: 'quiz-actions' }, next);
      card.append(head, q, body, fb, actions);
      next.addEventListener('click', () => {
        i++;
        if (i < items.length) show(); else if (opts.onDone) opts.onDone();
      });

      const solved = (anchor, msg) => {
        Lab.sfx.good();
        Lab.award(tries === 0 ? XP_FIRST : XP_LATER, anchor);
        fb.className = 'quiz-fb ok';
        fb.innerHTML = '✅ ' + (msg || 'Correct.');
        next.hidden = false;
        next.focus({ preventScroll: true });
      };
      const wrong = (msg) => {
        tries++;
        Lab.sfx.bad();
        fb.className = 'quiz-fb bad';
        fb.innerHTML = '❌ ' + (msg || 'Not quite. Try again.');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      };

      if (it.type === 'choice') {
        const opts2 = h('div', { class: 'opts' + (it.options.some((o) => o.t.replace(/<[^>]+>/g, '').length > 38) ? ' long' : '') });
        it.options.forEach((o, k) => {
          const b = h('button', { class: 'opt', type: 'button', html: '<kbd>' + (k + 1) + '</kbd><span>' + o.t + '</span>' });
          b.addEventListener('click', () => {
            if (!next.hidden) return;
            if (o.ok) {
              b.classList.add('ok');
              opts2.querySelectorAll('.opt').forEach((x) => { x.disabled = true; });
              solved(b, o.why);
            } else {
              b.classList.add('bad');
              b.disabled = true;
              wrong(o.why);
            }
          });
          opts2.append(b);
        });
        body.append(opts2);
      }

      if (it.type === 'multi') {
        const picked = new Set();
        const opts2 = h('div', { class: 'opts long' });
        it.options.forEach((o, k) => {
          const b = h('button', { class: 'opt check', type: 'button', 'aria-pressed': 'false', html: '<kbd>' + (k + 1) + '</kbd><span>' + o.t + '</span>' });
          b.addEventListener('click', () => {
            if (!next.hidden) return;
            if (picked.has(k)) picked.delete(k); else picked.add(k);
            b.setAttribute('aria-pressed', String(picked.has(k)));
            opts2.querySelectorAll('.opt').forEach((x) => x.classList.remove('ok', 'bad'));
          });
          opts2.append(b);
        });
        const check = h('button', { class: 'btn', type: 'button' }, 'Check');
        actions.prepend(check);
        check.addEventListener('click', () => {
          const btns = opts2.querySelectorAll('.opt');
          let right = true;
          const notes = [];
          it.options.forEach((o, k) => {
            const want = !!o.ok;
            const has = picked.has(k);
            if (want !== has) { right = false; btns[k].classList.add('bad'); if (o.why) notes.push(o.why); else notes.push('Missing one that v1 needs.'); } else if (want) btns[k].classList.add('ok');
          });
          if (right) { check.remove(); btns.forEach((b) => { b.disabled = true; }); solved(check, it.why); } else wrong(notes[0]);
        });
        body.append(opts2);
      }

      if (it.type === 'order') {
        const pool = h('div', { class: 'order-pool' });
        const line = h('ol', { class: 'order-line' });
        let seq = [];
        const shuffled = (() => {
          let s = Lab.shuffle(it.items);
          for (let k = 0; k < 5 && s.join() === it.items.join(); k++) s = Lab.shuffle(it.items);
          return s;
        })();
        const draw = () => {
          pool.replaceChildren(...shuffled.filter((x) => !seq.includes(x)).map((x) => h('button', { class: 'chip', type: 'button', onclick: () => { seq.push(x); draw(); if (seq.length === it.items.length) check(); } }, x)));
          line.replaceChildren(...it.items.map((_, k) => {
            const x = seq[k];
            return h('li', { class: 'slot' + (x ? ' full' : '') }, x ? h('button', { class: 'chip on', type: 'button', onclick: () => { if (next.hidden) { seq = seq.slice(0, k); draw(); fb.textContent = ''; fb.className = 'quiz-fb'; } } }, x) : h('span', { class: 'slot-n' }, String(k + 1)));
          }));
        };
        const check = () => {
          const ok = seq.every((x, k) => x === it.items[k]);
          const slots = line.querySelectorAll('.slot');
          seq.forEach((x, k) => slots[k].classList.add(x === it.items[k] ? 'ok' : 'bad'));
          if (ok) solved(line, it.why || 'That is the path a request takes.');
          else {
            const firstBad = seq.findIndex((x, k) => x !== it.items[k]);
            wrong('Step ' + (firstBad + 1) + ' is off. Tap a placed step to take it back.');
          }
        };
        body.append(h('p', { class: 'muted small' }, 'Tap the steps in order.'), line, pool);
        draw();
      }

      if (it.type === 'estimate') {
        const sc = scale(it);
        const start = it.log ? Math.sqrt(it.min * it.max) : Math.round((it.min + it.max) / 2);
        let val = nice(start);
        const out = h('output', { class: 'est-val' });
        const range = h('input', { type: 'range', class: 'est-range', min: sc.min, max: sc.max, step: sc.step, value: sc.to(val), 'aria-label': 'Your estimate' });
        const box = h('input', { type: 'number', class: 'est-box', min: it.min, max: it.max, step: 'any', value: val, inputmode: 'decimal', 'aria-label': 'Your estimate (exact)' });
        const sync = (v, from) => {
          val = Lab.clamp(v, it.min, it.max);
          out.textContent = Lab.num(val) + ' ' + it.unit;
          if (from !== 'range') range.value = sc.to(val);
          if (from !== 'box') box.value = val;
        };
        range.addEventListener('input', () => sync(nice(sc.from(+range.value)), 'range'));
        box.addEventListener('change', () => sync(+box.value || it.min, 'box'));
        sync(val);
        const check = h('button', { class: 'btn', type: 'button' }, 'Check');
        actions.prepend(check);
        check.addEventListener('click', () => {
          if (within(it, val)) {
            check.remove();
            range.disabled = true;
            box.disabled = true;
            solved(out, 'Close enough: about <b>' + Lab.num(it.answer) + ' ' + it.unit + '</b>. ' + (it.work || ''));
          } else if (tries >= 2) {
            tries++;
            check.remove();
            sync(it.answer);
            range.disabled = true;
            box.disabled = true;
            fb.className = 'quiz-fb';
            fb.innerHTML = '👉 It is about <b>' + Lab.num(it.answer) + ' ' + it.unit + '</b>. ' + (it.work || '');
            Lab.award(XP_LATER, out);
            next.hidden = false;
          } else {
            wrong((val > it.answer ? 'Too high.' : 'Too low.') + ' Rough is fine (within ~' + (it.accept ? 'a little' : Math.round(it.tol * 100) + '%') + ').');
          }
        });
        body.append(h('div', { class: 'est' }, out, range, h('label', { class: 'est-exact' }, 'or type it ', box, ' ', it.unit)));
      }

      // number keys pick options
      card.onkeydown = (e) => {
        const n = parseInt(e.key, 10);
        const btns = body.querySelectorAll('.opt');
        if (n >= 1 && n <= btns.length && !btns[n - 1].disabled) btns[n - 1].click();
      };
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
    }
  }

  Lab.quiz = quiz;
})(window);
