/* DSA Adventure — reusable boards for the hand-built signature games.
   Every pickable piece carries data-choice, so Kit.ask({spot:true}) can turn taps into answers. */
(function (global) {
  'use strict';
  const { h, $$ } = Kit;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
    kids.forEach((k) => el.append(k.nodeType ? k : document.createTextNode(String(k))));
    return el;
  };

  /* A horizontal row of items with sprites that hop between them. */
  function row(list, opts = {}) {
    const wrap = h('div', { class: 'gm-wrap' });
    const el = h('div', { class: 'gm-row' + (opts.wrap ? ' wrap' : '') });
    if (opts.gap) el.style.setProperty('--gm-gap', opts.gap + 'px');
    if (opts.w) el.style.setProperty('--gm-w', opts.w + 'px');
    const items = list.map((it, i) => {
      const b = h('button', { type: 'button', class: 'gm-item ' + (it.cls || ''), 'data-choice': String(it.choice !== undefined ? it.choice : i), 'aria-label': it.aria || `Item ${i}` });
      if (it.ico) b.append(h('span', { class: 'gm-ico' }, it.ico));
      if (it.val !== undefined) b.append(h('span', { class: 'gm-val' }, String(it.val)));
      if (it.sub !== undefined) b.append(h('span', { class: 'gm-sub' }, String(it.sub)));
      el.append(b);
      return b;
    });
    wrap.append(el);
    const sprites = {};
    function place() {
      const groups = {};
      Object.values(sprites).forEach((s) => {
        if (s.i == null || !items[s.i]) { s.el.hidden = true; return; }
        (groups[s.i] = groups[s.i] || []).push(s);
      });
      Object.entries(groups).forEach(([i, list]) => {
        const it = items[i];
        list.forEach((s, k) => {
          s.el.hidden = false;
          s.el.style.left = it.offsetLeft + it.offsetWidth / 2 + (k - (list.length - 1) / 2) * 30 + 'px';
        });
      });
    }
    const api = {
      el: wrap, row: el, items,
      sprite(key, emoji, i = 0) {
        const s = { el: h('span', { class: 'gm-sprite', 'aria-hidden': 'true' }, emoji), i };
        sprites[key] = s;
        el.classList.add('sprites');
        el.append(s.el);
        requestAnimationFrame(place);
        return {
          get i() { return s.i; },
          to(j) { s.i = j; s.el.classList.remove('hop'); void s.el.offsetWidth; s.el.classList.add('hop'); place(); },
          hide() { s.i = null; place(); },
          set(emojiText) { s.el.textContent = emojiText; },
          el: s.el,
        };
      },
      mark(i, cls, on = true) { if (items[i]) items[i].classList.toggle(cls, on); },
      clear(...cls) { items.forEach((b) => b.classList.remove(...cls)); },
      set(i, val, sub) {
        const v = items[i].querySelector('.gm-val');
        if (v) v.textContent = String(val);
        if (sub !== undefined) { const s = items[i].querySelector('.gm-sub'); if (s) s.textContent = String(sub); }
        items[i].classList.remove('pop'); void items[i].offsetWidth; items[i].classList.add('pop');
      },
      place,
    };
    addEventListener('resize', place);
    return api;
  }

  /* A grid of cells: render(r, c) → { text, cls, sub } */
  function grid(R, C, render, opts = {}) {
    const el = h('div', { class: 'gm-grid' });
    el.style.gridTemplateColumns = `repeat(${C}, var(--gm-cell, 54px))`;
    if (opts.cell) el.style.setProperty('--gm-cell', opts.cell + 'px');
    const cells = [];
    for (let r = 0; r < R; r++) {
      cells.push([]);
      for (let c = 0; c < C; c++) {
        const d = render(r, c) || {};
        const b = h('button', { type: 'button', class: 'gm-cell ' + (d.cls || ''), 'data-choice': `${r}-${c}`, 'aria-label': d.aria || `Row ${r} column ${c}` }, d.text || '');
        if (d.sub !== undefined) b.append(h('small', null, d.sub));
        el.append(b);
        cells[r].push(b);
      }
    }
    return {
      el, cells,
      cell: (r, c) => cells[r][c],
      set(r, c, text, cls) {
        const b = cells[r][c];
        b.firstChild && b.firstChild.nodeType === 3 ? (b.firstChild.textContent = text) : b.prepend(document.createTextNode(text));
        if (cls) b.className = 'gm-cell ' + cls;
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      },
      clear(...cls) { cells.flat().forEach((b) => b.classList.remove(...cls)); },
    };
  }

  /* A binary tree from a LeetCode level-order list (null = no child). */
  function tree(arr, opts = {}) {
    const nodes = [];
    if (arr.length && arr[0] !== null) {
      nodes.push({ i: 0, val: arr[0], depth: 0, left: null, right: null });
      let k = 1;
      for (let q = 0; q < nodes.length && k < arr.length; q++) {
        const n = nodes[q];
        for (const side of ['left', 'right']) {
          if (k >= arr.length) break;
          const v = arr[k++];
          if (v !== null) { const ch = { i: nodes.length, val: v, depth: n.depth + 1, left: null, right: null, parent: n }; n[side] = ch; nodes.push(ch); }
        }
      }
    }
    let x = 0;
    const order = (n) => { if (!n) return; order(n.left); n.x = x++; order(n.right); };
    order(nodes[0]);
    const depth = Math.max(0, ...nodes.map((n) => n.depth));
    const sx = opts.dx || 64;
    const sy = opts.dy || 78;
    const W = Math.max(1, x) * sx;
    const H = (depth + 1) * sy;
    const el = svg('svg', { class: 'gm-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'tree' });
    el.style.maxWidth = Math.min(680, W * 1.25) + 'px';
    const pos = (n) => [n.x * sx + sx / 2, n.depth * sy + sy / 2];
    const edges = svg('g');
    const layer = svg('g');
    el.append(edges, layer);
    nodes.forEach((n) => {
      const [cx, cy] = pos(n);
      if (n.parent) {
        const [px, py] = pos(n.parent);
        n.edge = svg('line', { class: 'edge', x1: px, y1: py, x2: cx, y2: cy });
        edges.append(n.edge);
      }
      n.g = svg('g', { class: 'node', 'data-choice': String(n.i), tabindex: '0', role: 'button', 'aria-label': `node ${n.val}` },
        svg('circle', { cx, cy, r: 22 }), svg('text', { x: cx, y: cy }, n.val));
      n.tag = svg('text', { class: 'tag-text', x: cx, y: cy + 34 });
      n.g.append(n.tag);
      layer.append(n.g);
    });
    return {
      el, nodes, root: nodes[0],
      node: (i) => nodes[i],
      mark(i, cls, on = true) { nodes[i].g.classList.toggle(cls, on); },
      tag(i, text) { nodes[i].tag.textContent = text; },
      clear(...cls) { nodes.forEach((n) => n.g.classList.remove(...cls)); },
    };
  }

  /* A graph: nodes [{id, x, y, label}] in a 0..W/0..H box, edges [[a, b, w]] */
  function graph(nodeList, edgeList, opts = {}) {
    const W = opts.W || 600;
    const H = opts.H || 360;
    const el = svg('svg', { class: 'gm-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'graph' });
    if (opts.directed) {
      el.append(svg('defs', {}, svg('marker', { id: 'arrow', viewBox: '0 0 10 10', refX: '10', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
        svg('path', { d: 'M0 0L10 5L0 10z', fill: '#4f8c96' }))));
    }
    const byId = {};
    nodeList.forEach((n) => { byId[n.id] = n; });
    const eg = svg('g');
    const ng = svg('g');
    el.append(eg, ng);
    const r = opts.r || 24;
    const edges = edgeList.map(([a, b, w]) => {
      const A = byId[a];
      const B = byId[b];
      const dx = B.x - A.x;
      const dy = B.y - A.y;
      const L = Math.hypot(dx, dy) || 1;
      const line = svg('line', { class: 'edge', x1: A.x + (dx / L) * r, y1: A.y + (dy / L) * r, x2: B.x - (dx / L) * (r + (opts.directed ? 4 : 0)), y2: B.y - (dy / L) * (r + (opts.directed ? 4 : 0)), 'marker-end': opts.directed ? 'url(#arrow)' : null });
      eg.append(line);
      let label = null;
      if (w !== undefined) {
        label = svg('text', { class: 'edge-label', x: (A.x + B.x) / 2 + (dy / L) * 12, y: (A.y + B.y) / 2 - (dx / L) * 12 + 4 }, w);
        eg.append(label);
      }
      return { a, b, w, line, label };
    });
    nodeList.forEach((n) => {
      n.g = svg('g', { class: 'node', 'data-choice': String(n.id), tabindex: '0', role: 'button', 'aria-label': `node ${n.label || n.id}` },
        opts.square ? svg('rect', { x: n.x - r, y: n.y - r, width: r * 2, height: r * 2, rx: 10 }) : svg('circle', { cx: n.x, cy: n.y, r }),
        svg('text', { x: n.x, y: n.y }, n.label !== undefined ? n.label : n.id));
      n.tag = svg('text', { class: 'tag-text', x: n.x, y: n.y + r + 16 });
      n.g.append(n.tag);
      ng.append(n.g);
    });
    return {
      el, nodes: nodeList, edges,
      node: (id) => byId[id],
      mark(id, cls, on = true) { byId[id].g.classList.toggle(cls, on); },
      tag(id, text) { byId[id].tag.textContent = text; },
      edge(a, b) { return edges.find((e) => (e.a === a && e.b === b) || (!opts.directed && e.a === b && e.b === a)); },
      clear(...cls) { nodeList.forEach((n) => n.g.classList.remove(...cls)); edges.forEach((e) => e.line.classList.remove(...cls)); },
    };
  }

  /* Labeled value boxes: panel([['sum', 'Window sum', 0], ...]) */
  function panel(list) {
    const el = h('div', { class: 'gm-panel' });
    const vals = {};
    list.forEach(([key, label, v]) => {
      vals[key] = h('span', { class: 'gm-big' }, String(v));
      el.append(h('div', { class: 'gm-box' }, h('span', { class: 'gm-label' }, label), vals[key]));
    });
    return {
      el,
      set(key, v) { vals[key].textContent = String(v); vals[key].parentNode.classList.remove('pop'); void vals[key].offsetWidth; vals[key].parentNode.classList.add('pop'); },
    };
  }

  /* Ask the player to tap something on the board. choices: [{value, ok, hint}] */
  function pick(question, choices, hint) {
    return Kit.ask(question, choices.map((c) => ({ label: String(c.label || c.value), value: c.value, ok: !!c.ok, spot: true, hint: c.hint || hint })));
  }
  /* Plain multiple choice with on-screen buttons */
  function choose(question, list, hint) {
    return Kit.ask(question, Kit.shuffle(list.map((c) => ({ label: String(c.label), value: c.value !== undefined ? c.value : c.label, ok: !!c.ok, hint: c.hint || hint }))));
  }
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  /* Number question: the answer plus near misses (or the given wrongs) as buttons */
  function num(question, ans, hint, wrongs = []) {
    const seen = new Set([String(ans)]);
    const opts = [{ label: ans, value: String(ans), ok: true }];
    const near = typeof ans === 'number' ? [ans + 1, ans - 1, ans + 2, ans * 2, ans - 2, ans + 3] : [];
    for (const w of wrongs.concat(near)) {
      if (opts.length >= 3) break;
      if (w == null || seen.has(String(w)) || (typeof w === 'number' && typeof ans === 'number' && ans >= 0 && w < 0)) continue;
      seen.add(String(w));
      opts.push({ label: w, value: String(w) });
    }
    return choose(question, opts, hint);
  }
  const yesno = (question, yes, hint, labels = ['Yes ✅', 'No ❌']) =>
    Kit.ask(question, [{ label: labels[0], value: 'yes', ok: !!yes, hint }, { label: labels[1], value: 'no', ok: !yes, hint }]);
  /* Clear the stage and fill it */
  function scene(title, ...els) {
    const st = Kit.$('#stage');
    st.innerHTML = '';
    st.append(h('div', { class: 'stage-title', html: title }), ...els.filter(Boolean));
    return st;
  }

  global.Boards = { row, grid, tree, graph, panel, pick, choose, num, yesno, scene, rand, svg, $$ };
})(window);
