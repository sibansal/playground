/* System Lab — SVG design canvas: drag nodes, draw wires (drag from the ● port, or tap-tap in wire mode),
 * pan (drag empty space), zoom (wheel / pinch), select, delete, and live run overlays. */
(function (global) {
  'use strict';
  const Lab = global.Lab;
  const { s } = Lab;

  const W = 166;
  const H = 62;
  const MAX_NODES = 16;

  function clipToBox(cx, cy, dx, dy, pad) {
    const hw = W / 2 + pad;
    const hh = H / 2 + pad;
    const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return [cx + dx * t, cy + dy * t];
  }

  const subText = (n) => Lab.configText(n, false);

  function runText(n, st, compact) {
    if (st.down) return compact ? 'DOWN' : 'DOWN';
    if (st.failover) return compact ? 'failover' : 'failing over…';
    if (n.type === 'cache') return compact ? Math.round((st.hit || 0) * 100) + '% hits' : st.healthy + '/' + n.cfg.n + ' up · ' + Math.round((st.hit || 0) * 100) + '% hits';
    if (n.type === 'queue' && st.backlog > 1) return (compact ? '' : 'backlog ') + Lab.num(st.backlog) + (compact ? ' queued' : ' · ' + Lab.secs(st.lag));
    const pc = Math.round(Math.min(st.rho, 9.99) * 100) + (compact ? '%' : '% busy');
    if (st.part) return (compact ? '' : st.part + ' cut off · ') + pc;
    if (Lab.COMP[n.type].cap && Lab.COUNTED.includes(n.type)) return (compact ? '×' + st.healthy + ' · ' : st.healthy + ' up · ') + pc;
    return pc;
  }
  const shortSub = (n, st) => (st ? runText(n, st, true) : Lab.configText(n, true));

  class Canvas {
    constructor(host, opts = {}) {
      this.host = host;
      this.opts = opts;
      this.readOnly = !!opts.readOnly;
      this.design = { nodes: [], wires: [] };
      this.sel = null;
      this.view = { x: 0, y: 0, k: 1 };
      this.userMoved = false;
      this.wireMode = false;
      this.wireFrom = null;
      this.pick = null;
      this.run = null;
      this.tr = false;

      this.svg = s('svg', { class: 'cv' + (this.readOnly ? ' ro' : ''), role: 'application', 'aria-label': 'System design canvas' });
      const defs = s('defs');
      for (const k of ['idle', 'ok', 'warm', 'hot', 'down', 'temp']) {
        defs.append(s('marker', { id: 'arw-' + k + (this.readOnly ? '-ro' : ''), viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
          s('path', { d: 'M0,1 L9,5 L0,9 z', class: 'arw ' + k })));
      }
      this.svg.append(defs);
      this.vp = s('g', { class: 'vp' });
      this.gWires = s('g', { class: 'wires' });
      this.gNodes = s('g', { class: 'nodes' });
      this.temp = s('line', { class: 'temp-wire', 'marker-end': 'url(#arw-temp' + (this.readOnly ? '-ro' : '') + ')' });
      this.temp.style.display = 'none';
      this.vp.append(this.gWires, this.gNodes, this.temp);
      this.svg.append(this.vp);
      host.append(this.svg);

      if (!this.readOnly) this._bind();
      else this._bindView();
      this.ro = new ResizeObserver(() => { if (!this.userMoved) this.fit(); });
      this.ro.observe(host);
      if (opts.design) this.setDesign(opts.design);
    }

    /* ---------- data ---------- */
    setDesign(d) {
      this.design = JSON.parse(JSON.stringify(d));
      this.design.nodes.forEach((n) => { n.cfg = Lab.withDefaults(n.type, n.cfg); });
      this.sel = null;
      this.render();
      this.fit();
    }
    getDesign() { return JSON.parse(JSON.stringify(this.design)); }
    node(id) { return this.design.nodes.find((n) => n.id === id); }
    changed() {
      this.render();
      if (this.opts.onChange) this.opts.onChange(this.getDesign());
    }
    isLocked(id) { const n = this.node(id); return !!(n && n.locked); }

    addNode(type, clientX, clientY) {
      if (this.design.nodes.length >= MAX_NODES) { Lab.toast('That is plenty of boxes. Try tuning instead of adding.', 'warn'); return null; }
      let x;
      let y;
      if (clientX != null) [x, y] = this.fromDisp(...this.toWorld(clientX, clientY));
      else [x, y] = this.freeSpot();
      const base = type;
      let i = 1;
      while (this.node(base + i)) i++;
      const n = { id: base + i, type, x: Math.round(x), y: Math.round(y), cfg: Lab.withDefaults(type) };
      this.design.nodes.push(n);
      Lab.sfx.place();
      this.sel = { kind: 'node', id: n.id };
      this.changed();
      this.emitSelect();
      if (clientX == null) this.ensureVisible(n);
      return n;
    }
    freeSpot() {
      const r = this.svg.getBoundingClientRect();
      const [cx, cy] = this.toWorld(r.left + r.width / 2, r.top + r.height / 2);
      const free = (x, y) => this.design.nodes.every((n) => { const [px, py] = this.P(n); return Math.abs(px - x) > W + 16 || Math.abs(py - y) > H + 16; });
      for (let ring = 0; ring < 8; ring++) {
        for (let k = 0; k < Math.max(1, ring * 8); k++) {
          const a = (k / Math.max(1, ring * 8)) * Math.PI * 2;
          const x = cx + Math.cos(a) * ring * (W + 30) * 0.8;
          const y = cy + Math.sin(a) * ring * (H + 40);
          if (free(x, y)) return this.fromDisp(x, y);
        }
      }
      return this.fromDisp(cx + 30, cy + 30);
    }
    remove(id) {
      if (this.isLocked(id)) { Lab.toast('This one is part of the brief, so it stays.', 'warn'); return; }
      Lab.sfx.remove();
      this.design.nodes = this.design.nodes.filter((n) => n.id !== id);
      this.design.wires = this.design.wires.filter(([a, b]) => a !== id && b !== id);
      this.sel = null;
      this.changed();
      this.emitSelect();
    }
    removeWire(key) {
      const [a, b] = key.split('>');
      Lab.sfx.remove();
      this.design.wires = this.design.wires.filter(([x, y]) => !(x === a && y === b));
      this.sel = null;
      this.changed();
      this.emitSelect();
    }
    setCfg(id, patch) {
      const n = this.node(id);
      if (!n) return;
      n.cfg = Object.assign({}, n.cfg, patch);
      this.changed();
    }
    tryWire(a, b) {
      const na = this.node(a);
      const nb = this.node(b);
      if (!na || !nb || a === b) return false;
      if (this.design.wires.some(([x, y]) => (x === a && y === b))) { Lab.toast('Already connected.'); return false; }
      if (this.design.wires.some(([x, y]) => (x === b && y === a))) { Lab.toast('These are already connected the other way.'); return false; }
      const ok = Lab.canWire(na.type, nb.type);
      if (!ok.ok) {
        const rev = Lab.canWire(nb.type, na.type);
        if (rev.ok) { Lab.sfx.wire(); this.design.wires.push([b, a]); Lab.toast('Wired ' + Lab.COMP[nb.type].name + ' → ' + Lab.COMP[na.type].name + ' (calls flow that way).'); this.changed(); return true; }
        Lab.sfx.bad();
        Lab.toast(ok.why, 'warn');
        return false;
      }
      this.design.wires.push([a, b]);
      Lab.sfx.wire();
      this.changed();
      return true;
    }

    /* ---------- selection ---------- */
    select(sel) {
      this.sel = sel;
      this.render();
      this.emitSelect();
    }
    emitSelect() { if (this.opts.onSelect) this.opts.onSelect(this.sel && this.sel.kind === 'node' ? this.node(this.sel.id) : null, this.sel); }
    setWireMode(on) {
      this.wireMode = on;
      this.wireFrom = null;
      this.svg.classList.toggle('wiring', on);
      this.render();
    }
    pickNode(fn) { this.pick = fn; this.svg.classList.toggle('picking', !!fn); }

    /* ---------- view ---------- */
    /* Portrait canvases draw the same design top-to-bottom (x and y swapped) so phones get bigger boxes. */
    P(n) { return this.tr ? [n.y, n.x] : [n.x, n.y]; }
    fromDisp(x, y) { return this.tr ? [y, x] : [x, y]; }
    portXY() { return this.tr ? [0, H / 2] : [W / 2, 0]; }
    toWorld(cx, cy) {
      const r = this.svg.getBoundingClientRect();
      return [(cx - r.left - this.view.x) / this.view.k, (cy - r.top - this.view.y) / this.view.k];
    }
    applyView() {
      this.vp.setAttribute('transform', `translate(${this.view.x},${this.view.y}) scale(${this.view.k})`);
      this.svg.style.setProperty('--k', this.view.k.toFixed(3));
      // small zoom (phones): switch boxes to short names with larger text
      const compact = this.view.k < 0.62;
      if (compact !== this.compact) {
        this.compact = compact;
        this.svg.classList.toggle('compact', compact);
        if (!this._rr) this._rr = requestAnimationFrame(() => { this._rr = 0; this.render(); });
      }
    }
    fit() {
      const r = this.svg.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ns = this.design.nodes;
      if (!ns.length) { this.view = { x: r.width / 2, y: r.height / 2, k: 1 }; this.applyView(); return; }
      const pad = 24;
      const box = (tr) => {
        const xs = ns.map((n) => (tr ? n.y : n.x));
        const ys = ns.map((n) => (tr ? n.x : n.y));
        const b = { x0: Math.min(...xs) - W / 2 - pad, x1: Math.max(...xs) + W / 2 + pad, y0: Math.min(...ys) - H / 2 - pad, y1: Math.max(...ys) + H / 2 + pad + 14 };
        b.k = Math.min(r.width / (b.x1 - b.x0), r.height / (b.y1 - b.y0), 1.1);
        return b;
      };
      const flat = box(false);
      const turned = box(true);
      // portrait-ish canvases may draw the flow top-to-bottom when that gives bigger boxes
      const tr = !this.opts.flat && turned.k > flat.k * 1.12;
      const b = tr ? turned : flat;
      const k = b.k;
      this.view = { k, x: (r.width - (b.x1 - b.x0) * k) / 2 - b.x0 * k, y: (r.height - (b.y1 - b.y0) * k) / 2 - b.y0 * k };
      this.userMoved = false;
      if (tr !== this.tr) { this.tr = tr; this.render(); } else this.applyView();
    }
    ensureVisible(n) {
      const r = this.svg.getBoundingClientRect();
      const [px, py] = this.P(n);
      const sx = px * this.view.k + this.view.x;
      const sy = py * this.view.k + this.view.y;
      if (sx < W / 2 || sy < H / 2 || sx > r.width - W / 2 || sy > r.height - H / 2) this.fit();
    }
    zoomAt(cx, cy, f) {
      const r = this.svg.getBoundingClientRect();
      const k = Lab.clamp(this.view.k * f, 0.3, 2.2);
      const px = cx - r.left;
      const py = cy - r.top;
      this.view.x = px - ((px - this.view.x) * k) / this.view.k;
      this.view.y = py - ((py - this.view.y) * k) / this.view.k;
      this.view.k = k;
      this.userMoved = true;
      this.applyView();
    }

    /* ---------- run overlay ---------- */
    setRun(tick) { this.run = tick; this.render(); }
    flash(id, cls) {
      const g = this.gNodes.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (!g) return;
      g.classList.add(cls);
      setTimeout(() => g.classList.remove(cls), 1400);
    }

    /* ---------- render ---------- */
    render() {
      const run = this.run;
      const heat = (id) => {
        if (!run || !run.nodes[id]) return 'idle';
        const st = run.nodes[id];
        if (st.down) return 'down';
        if (st.rho >= 0.9) return 'hot';
        if (st.rho >= 0.7) return 'warm';
        return 'ok';
      };
      // wires
      this.gWires.replaceChildren();
      for (const [a, b] of this.design.wires) {
        const na = this.node(a);
        const nb = this.node(b);
        if (!na || !nb) continue;
        const [ax, ay] = this.P(na);
        const [bx, by] = this.P(nb);
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const [x1, y1] = clipToBox(ax, ay, dx / len, dy / len, 2);
        const [x2, y2] = clipToBox(bx, by, -dx / len, -dy / len, 6);
        const key = a + '>' + b;
        const rate = run && run.wires ? run.wires[key] || 0 : null;
        const hk = run ? (rate > 0 ? heat(b) : 'idle') : 'idle';
        const d = `M${x1},${y1} L${x2},${y2}`;
        const sel = this.sel && this.sel.kind === 'wire' && this.sel.id === key;
        const g = s('g', { class: 'wire ' + hk + (sel ? ' sel' : '') + (rate > 0 ? ' flow' : ''), 'data-key': key },
          s('path', { class: 'hit', d }),
          s('path', { class: 'line', d, 'marker-end': `url(#arw-${hk}${this.readOnly ? '-ro' : ''})` }));
        if (rate > 0) {
          const dur = Lab.clamp(2.6 - Math.log10(rate) * 0.45, 0.35, 2.4);
          g.querySelector('.line').style.animationDuration = dur.toFixed(2) + 's';
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          g.append(s('text', { class: 'wlabel', x: mx, y: my - 7, 'text-anchor': 'middle' }, Lab.num(rate) + '/s'));
        }
        this.gWires.append(g);
      }
      // nodes
      this.gNodes.replaceChildren();
      for (const n of this.design.nodes) {
        const C = Lab.COMP[n.type];
        const hk = heat(n.id);
        const st = run && run.nodes[n.id];
        const sel = this.sel && this.sel.kind === 'node' && this.sel.id === n.id;
        const from = this.wireFrom === n.id;
        let sub = subText(n);
        if (st) sub = runText(n, st, false);
        const g = s('g', { class: 'node ' + n.type + ' ' + hk + (sel ? ' sel' : '') + (from ? ' from' : '') + (n.locked ? ' locked' : ''), 'data-id': n.id, transform: `translate(${this.P(n).join(',')})`, tabindex: this.readOnly ? null : 0 },
          s('title', null, (n.label || C.name) + (n.locked ? ' (part of the brief)' : '')),
          s('rect', { class: 'body', x: -W / 2, y: -H / 2, width: W, height: H, rx: 14 }),
          s('text', { class: 'icon', x: -W / 2 + 22, y: 7, 'text-anchor': 'middle' }, C.icon),
          this.compact
            ? [s('text', { class: 'name', x: 0, y: -2, 'text-anchor': 'middle' }, C.icon + ' ' + (n.label || C.short || C.name)),
              s('text', { class: 'sub', x: 0, y: 19, 'text-anchor': 'middle' }, shortSub(n, st))]
            : [s('text', { class: 'name', x: -W / 2 + 42, y: -4 }, n.label || C.name),
              s('text', { class: 'sub', x: -W / 2 + 42, y: 14 }, sub)]);
        if (st && !st.down && n.type !== 'client') {
          const w = W - 28;
          g.append(s('rect', { class: 'meter-bg', x: -w / 2, y: H / 2 - 9, width: w, height: 4, rx: 2 }),
            s('rect', { class: 'meter', x: -w / 2, y: H / 2 - 9, width: Math.min(1, st.rho) * w, height: 4, rx: 2 }));
        }
        if (n.locked) g.append(s('text', { class: 'lock', x: W / 2 - 12, y: -H / 2 + 15, 'text-anchor': 'middle' }, '🔒'));
        if (!this.readOnly && Lab.WIRES[n.type] && Lab.WIRES[n.type].length) g.append(s('circle', { class: 'port', cx: this.portXY()[0], cy: this.portXY()[1], r: 8 }));
        this.gNodes.append(g);
      }
      this.fitNames();
      this.applyView();
    }

    // shrink any node name that is wider than its box (long custom labels)
    fitNames() {
      const room = this.compact ? W - 24 : W - 42 - 14;
      // width grows linearly with font size, so the ratio stays right at every zoom level
      for (const t of this.gNodes.querySelectorAll('.name')) {
        let len = 0;
        try { len = t.getComputedTextLength(); } catch (e) { continue; }
        if (len <= room) continue;
        const r = room / len, x = +t.getAttribute('x'), y = +t.getAttribute('y');
        t.setAttribute('transform', `matrix(${r},0,0,${r},${(x * (1 - r)).toFixed(2)},${(y * (1 - r)).toFixed(2)})`);
      }
    }

    /* ---------- input ---------- */
    _bindView() {
      // read-only canvases still pan and zoom
      this._bindPanZoom(true);
    }
    _bindPanZoom(onlyView) {
      const svg = this.svg;
      const pts = new Map();
      let pan = null;
      let pinch = null;
      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)));
      }, { passive: false });
      this._pz = {
        down: (e) => {
          pts.set(e.pointerId, [e.clientX, e.clientY]);
          if (pts.size === 2) {
            const [p, q] = [...pts.values()];
            pinch = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), k: this.view.k };
            pan = null;
            return true;
          }
          return false;
        },
        startPan: (e) => { pan = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, moved: false }; },
        move: (e) => {
          if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
          if (pinch && pts.size === 2) {
            const [p, q] = [...pts.values()];
            const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
            const f = (pinch.k * (d / pinch.d)) / this.view.k;
            this.zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, f);
            return true;
          }
          if (pan) {
            const dx = e.clientX - pan.x;
            const dy = e.clientY - pan.y;
            if (Math.abs(dx) + Math.abs(dy) > 4) pan.moved = true;
            if (pan.moved) {
              this.view.x = pan.vx + dx;
              this.view.y = pan.vy + dy;
              this.userMoved = true;
              this.applyView();
            }
            return true;
          }
          return false;
        },
        up: (e) => {
          pts.delete(e.pointerId);
          if (pts.size < 2) pinch = null;
          const p = pan;
          pan = null;
          return p;
        },
        pinching: () => !!pinch,
      };
      if (onlyView) {
        svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); if (!this._pz.down(e)) this._pz.startPan(e); });
        svg.addEventListener('pointermove', (e) => this._pz.move(e));
        const up = (e) => this._pz.up(e);
        svg.addEventListener('pointerup', up);
        svg.addEventListener('pointercancel', up);
      }
    }

    _bind() {
      this._bindPanZoom(false);
      const svg = this.svg;
      let drag = null; // { kind: 'node'|'wire', id, ox, oy, sx, sy, moved }
      svg.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        svg.setPointerCapture(e.pointerId);
        if (this._pz.down(e)) { drag = null; return; }
        const port = e.target.closest('.port');
        const nodeEl = e.target.closest('.node');
        const wireEl = e.target.closest('.wire');
        if (port && nodeEl && !this.pick) {
          drag = { kind: 'wire', id: nodeEl.dataset.id, sx: e.clientX, sy: e.clientY, moved: false };
          return;
        }
        if (nodeEl) {
          const n = this.node(nodeEl.dataset.id);
          const [wx, wy] = this.toWorld(e.clientX, e.clientY);
          const [px, py] = this.P(n);
          drag = { kind: 'node', id: n.id, ox: wx - px, oy: wy - py, sx: e.clientX, sy: e.clientY, moved: false };
          return;
        }
        if (wireEl) { drag = { kind: 'wsel', id: wireEl.dataset.key, sx: e.clientX, sy: e.clientY, moved: false }; return; }
        drag = { kind: 'pan', sx: e.clientX, sy: e.clientY };
        this._pz.startPan(e);
      });
      svg.addEventListener('pointermove', (e) => {
        if (this._pz.move(e) && (!drag || drag.kind === 'pan' || this._pz.pinching())) return;
        if (!drag) return;
        const far = Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 5;
        if (far) drag.moved = true;
        if (drag.kind === 'node' && drag.moved) {
          const n = this.node(drag.id);
          const [wx, wy] = this.toWorld(e.clientX, e.clientY);
          [n.x, n.y] = this.fromDisp(Math.round(wx - drag.ox), Math.round(wy - drag.oy));
          this.render();
        }
        if (drag.kind === 'wire' && drag.moved) {
          const n = this.node(drag.id);
          const [wx, wy] = this.toWorld(e.clientX, e.clientY);
          Object.assign(this.temp.style, { display: '' });
          const [px, py] = this.P(n);
          this.temp.setAttribute('x1', px + this.portXY()[0]);
          this.temp.setAttribute('y1', py + this.portXY()[1]);
          this.temp.setAttribute('x2', wx);
          this.temp.setAttribute('y2', wy);
          const over = this.nodeAt(e.clientX, e.clientY);
          this.gNodes.querySelectorAll('.node.target').forEach((el) => el.classList.remove('target'));
          if (over && over !== drag.id) { const el = this.gNodes.querySelector(`[data-id="${CSS.escape(over)}"]`); if (el) el.classList.add('target'); }
        }
      });
      const end = (e) => {
        const p = this._pz.up(e);
        const d = drag;
        drag = null;
        this.temp.style.display = 'none';
        if (!d) return;
        if (d.kind === 'wire') {
          const over = this.nodeAt(e.clientX, e.clientY);
          if (d.moved && over && over !== d.id) this.tryWire(d.id, over);
          else if (!d.moved) this.tapNode(d.id);
          else this.render();
          return;
        }
        if (d.kind === 'node') {
          if (d.moved) { this.changed(); return; }
          this.tapNode(d.id);
          return;
        }
        if (d.kind === 'wsel') { if (!d.moved) this.select({ kind: 'wire', id: d.id }); return; }
        if (d.kind === 'pan' && p && !p.moved) {
          if (this.wireFrom) { this.wireFrom = null; this.render(); }
          if (this.sel) this.select(null);
        }
      };
      svg.addEventListener('pointerup', end);
      svg.addEventListener('pointercancel', (e) => { this._pz.up(e); drag = null; this.temp.style.display = 'none'; });
      svg.addEventListener('keydown', (e) => {
        const nodeEl = e.target.closest && e.target.closest('.node');
        if (nodeEl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.tapNode(nodeEl.dataset.id); }
      });
      this._onKey = (e) => {
        if (!this.svg.isConnected || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
        if (document.querySelector('.sheet-wrap')) return;
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) {
          e.preventDefault();
          if (this.sel.kind === 'node') this.remove(this.sel.id); else this.removeWire(this.sel.id);
        }
        if (e.key === 'Escape') { this.setWireMode(false); this.select(null); }
      };
      addEventListener('keydown', this._onKey);
    }
    nodeAt(cx, cy) {
      const el = document.elementFromPoint(cx, cy);
      const g = el && el.closest && el.closest('.node');
      return g && this.svg.contains(g) ? g.dataset.id : null;
    }
    tapNode(id) {
      if (this.pick) { const fn = this.pick; this.pickNode(null); fn(id); return; }
      if (this.wireMode) {
        if (!this.wireFrom) { Lab.sfx.tap(); this.wireFrom = id; this.render(); Lab.toast('Now tap the component it calls.'); return; }
        if (this.wireFrom === id) { this.wireFrom = null; this.render(); return; }
        const a = this.wireFrom;
        this.wireFrom = null;
        if (!this.tryWire(a, id)) this.render();
        return;
      }
      this.select({ kind: 'node', id });
    }
    destroy() {
      this.ro.disconnect();
      if (this._onKey) removeEventListener('keydown', this._onKey);
      this.svg.remove();
    }
  }

  Lab.Canvas = Canvas;
  Lab.NODE_W = W;
})(window);
