/* AI Lab — runs Python (Pyodide) or JavaScript in a Web Worker, one function call per test.
   The code may be AI-written, so the worker has no DOM or localStorage, network access is removed
   before it runs, and a time limit kills it.
   AILabRunner.run({ lang: 'py'|'js', code, fname, inputs: [args], onStatus })
     → Promise<{ results: [{ value, error, out, ms } | undefined], loadError? }> */
(function (global) {
  'use strict';

  const PY_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  const TEST_MS = 6000;
  const LOAD_MS = 120000;

  function workerMain(cfg) {
    const post = self.postMessage.bind(self);
    const lockDown = () => {
      ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker', 'BroadcastChannel', 'WebTransport', 'postMessage']
        .forEach((k) => { try { Object.defineProperty(self, k, { value: undefined, configurable: false, writable: false }); } catch (e) { /* not present */ } });
    };
    const clip = (s) => (s.length > 2000 ? s.slice(0, 2000) + '\n… (output cut)' : s);
    const message = (e) => String((e && e.name ? e.name + ': ' + e.message : e) || 'Error');

    // Plain JSON copy of a return value; Sets and Maps become arrays and objects.
    const plain = (v) => {
      if (v === undefined) return null;
      const text = JSON.stringify(v, (k, x) => {
        if (typeof x === 'number' && !Number.isFinite(x)) return String(x);
        if (typeof x === 'bigint') return Number(x);
        if (x instanceof Set) return Array.from(x);
        if (x instanceof Map) return Object.fromEntries(x);
        return x;
      });
      return text === undefined ? null : JSON.parse(text);
    };

    function runJs({ code, fname, inputs }) {
      let out = [];
      const log = (...a) => { if (out.length < 200) out.push(a.map((x) => { try { return typeof x === 'string' ? x : JSON.stringify(plain(x)); } catch (e) { return String(x); } }).join(' ')); };
      self.console = { log, info: log, warn: log, error: log, debug: log, table: log };
      lockDown();
      let fn;
      try {
        fn = new Function(`${code}\n;return typeof ${fname} === 'function' ? ${fname} : null;`)();
        if (!fn) throw new Error(`Define a function named ${fname}`);
      } catch (e) { post({ type: 'fail', error: message(e) }); return; }
      inputs.forEach((args, i) => {
        out = [];
        const t0 = performance.now();
        let r;
        try { r = { value: plain(fn(...JSON.parse(JSON.stringify(args)))) }; }
        catch (e) { r = { error: message(e) }; }
        post({ type: 'result', i, r: Object.assign(r, { out: clip(out.join('\n')), ms: performance.now() - t0 }) });
      });
      post({ type: 'done' });
    }

    const PY_HARNESS = `
import json, sys, io, math, traceback, contextlib

def _plain(v):
    if isinstance(v, float) and not math.isfinite(v): return str(v)
    if isinstance(v, dict): return {str(k): _plain(x) for k, x in v.items()}
    if isinstance(v, (set, frozenset)): return sorted((_plain(x) for x in v), key=repr)
    if isinstance(v, (str, int, float, bool)) or v is None: return v
    if hasattr(v, "__iter__"): return [_plain(x) for x in v]
    raise TypeError("returned a " + type(v).__name__ + "; return plain values like numbers, strings and lists")

def _err(e):
    line = None
    for f in traceback.extract_tb(e.__traceback__):
        if f.filename == "solution.py": line = f.lineno
    if isinstance(e, SyntaxError) and e.filename == "solution.py": line = e.lineno
    msg = type(e).__name__ + ": " + str(getattr(e, "msg", e))
    return msg + (" (line %d)" % line if line else "")

PRELUDE = """
from typing import *
import math, heapq, bisect, itertools, functools, collections, string, re
from collections import deque, Counter, defaultdict, OrderedDict
from functools import lru_cache, cache
from heapq import heappush, heappop, heapify
from bisect import bisect_left, bisect_right
"""

def __load(src, fname):
    global _fn
    ns = {"__name__": "solution"}
    exec(PRELUDE, ns)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            exec(compile(src, "solution.py", "exec"), ns)
        if not callable(ns.get(fname)): raise NameError("define a function named " + fname)
    except BaseException as e:
        return _err(e)
    _fn = ns[fname]
    return ""

def __call(args_json):
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            value = _plain(_fn(*json.loads(args_json)))
        res = {"value": value}
    except BaseException as e:
        res = {"error": _err(e)}
    res["out"] = buf.getvalue()[:2000]
    return json.dumps(res)

sys.setrecursionlimit(3000)
`;

    let boot = null;
    async function runPy({ code, fname, inputs }) {
      if (!boot) {
        boot = (async () => {
          post({ type: 'status', text: 'Loading Python… (first time takes a few seconds)' });
          importScripts(cfg.pyUrl + 'pyodide.js');
          const py = await self.loadPyodide({ indexURL: cfg.pyUrl });
          py.runPython(PY_HARNESS);
          const api = { load: py.globals.get('__load'), call: py.globals.get('__call') };
          lockDown();
          return api;
        })();
      }
      let api;
      try { api = await boot; } catch (e) { post({ type: 'load-error', error: 'Could not load Python (are you offline?).' }); return; }
      post({ type: 'ready' });
      const error = api.load(code, fname);
      if (error) { post({ type: 'fail', error }); return; }
      inputs.forEach((args, i) => {
        const t0 = performance.now();
        let r;
        try { r = JSON.parse(api.call(JSON.stringify(args))); }
        catch (e) { r = { error: message(e), out: '' }; }
        post({ type: 'result', i, r: Object.assign(r, { ms: performance.now() - t0 }) });
      });
      post({ type: 'done' });
    }

    self.onmessage = (e) => { if (cfg.lang === 'py') runPy(e.data); else runJs(e.data); };
  }

  function makeWorker(lang) {
    const src = `(${workerMain.toString()})(${JSON.stringify({ lang, pyUrl: PY_URL })})`;
    return new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  }

  // Python is slow to start, so its worker is kept; JavaScript gets a fresh one every run.
  let pyWorker = null;
  let pyReady = false;
  let chain = Promise.resolve();

  function exec({ lang, code, fname, inputs, onStatus = () => {} }) {
    return new Promise((resolve) => {
      const results = new Array(inputs.length);
      let worker;
      try {
        if (lang === 'py') worker = pyWorker || (pyWorker = makeWorker('py'));
        else worker = makeWorker('js');
      } catch (e) { resolve({ results, loadError: 'This browser blocked the code runner. Open the page from a web server.' }); return; }
      let timer, done = 0;
      const finish = (extra, kill) => {
        clearTimeout(timer);
        if (lang === 'js') worker.terminate();
        else if (kill) { worker.terminate(); pyWorker = null; pyReady = false; }
        resolve(Object.assign({ results }, extra));
      };
      const fill = (error) => { for (let i = 0; i < inputs.length; i++) if (!results[i]) results[i] = { error, out: '', ms: 0 }; };
      const arm = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (lang === 'py' && !pyReady) { finish({ loadError: 'Python took too long to load. Check your connection and try again.' }, true); return; }
          // the test that was running timed out; the ones after it never ran
          results[done] = { error: `Time limit exceeded (${TEST_MS / 1000}s). Look for an infinite loop or a slow approach.`, out: '', ms: TEST_MS };
          fill('Not run: an earlier test timed out');
          finish({}, true);
        }, ms);
      };
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'status') onStatus(m.text);
        else if (m.type === 'ready') { pyReady = true; arm(TEST_MS); }
        else if (m.type === 'result') { results[m.i] = m.r; done = m.i + 1; arm(TEST_MS); }
        else if (m.type === 'done') finish({});
        else if (m.type === 'fail') { fill(m.error); finish({ compileError: m.error }); }
        else if (m.type === 'load-error') finish({ loadError: m.error }, true);
      };
      worker.onerror = (e) => {
        e.preventDefault();
        fill((e && e.message) || 'The code runner crashed (too much recursion or memory?).');
        finish({}, true);
      };
      arm(lang === 'py' && !pyReady ? LOAD_MS : TEST_MS);
      worker.postMessage({ code, fname, inputs });
    });
  }

  function run(job) {
    const p = chain.then(() => exec(job));
    chain = p.catch(() => {});
    return p;
  }

  global.AILabRunner = { run, TEST_MS };
})(window);
