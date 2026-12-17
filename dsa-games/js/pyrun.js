/* DSA Adventure — runs Python in a Web Worker with Pyodide.
   PyRun.run(jobs, onStatus) → Promise<{type:'done', results} | {type:'error'|'timeout', error}>
   job = { src, fname, args, conv, trace } ; result = { ok, value, error, line, steps } */
(function (global) {
  'use strict';
  const PY_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

  function workerMain() {
    let boot = null;
    self.onmessage = async (e) => {
      const { jobs, prelude, pyUrl } = e.data;
      try {
        if (!boot) {
          self.postMessage({ type: 'status', stage: 'fetch', text: 'Waking up Python… (first time takes a few seconds)' });
          boot = (async () => {
            importScripts(pyUrl + 'pyodide.js');
            self.postMessage({ type: 'status', stage: 'boot', text: 'Starting Python…' });
            const py = await self.loadPyodide({ indexURL: pyUrl });
            py.runPython(prelude);
            self.postMessage({ type: 'status', stage: 'ready', text: '' });
            return py.globals.get('__robot');
          })();
        }
        const robot = await boot;
        self.postMessage({ type: 'ready' });
        const results = jobs.map((j) => JSON.parse(robot(j.src, j.fname, JSON.stringify(j.args), j.conv || '', !!j.trace)));
        self.postMessage({ type: 'done', results });
      } catch (err) {
        self.postMessage({ type: 'error', error: String((err && err.message) || err) });
      }
    };
  }

  const PyRun = {
    w: null,
    loaded: false,
    make() {
      try {
        const url = URL.createObjectURL(new Blob([`(${workerMain.toString()})()`], { type: 'text/javascript' }));
        return new Worker(url);
      } catch (e) { return null; }
    },
    chain: Promise.resolve(),
    run(jobs, onStatus = () => {}) {
      const p = this.chain.then(() => this._run(jobs, onStatus));
      this.chain = p.catch(() => {});
      return p;
    },
    _run(jobs, onStatus) {
      return new Promise((resolve) => {
        if (!this.w) this.w = this.make();
        if (!this.w) { resolve({ type: 'error', error: 'This browser blocked the Python runner. Try opening the page from a web server.' }); return; }
        let timer;
        const arm = (ms) => {
          clearTimeout(timer);
          timer = setTimeout(() => {
            if (this.w) this.w.terminate();
            this.w = null;
            this.loaded = false;
            if (global.Kit) Kit.pyLoad.end(false);
            resolve({ type: 'timeout' });
          }, ms);
        };
        arm(this.loaded ? 10000 : 120000);
        this.w.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'status') { if (m.text) onStatus(m.text); if (global.Kit && m.stage === 'ready') Kit.pyLoad.end(true); else if (global.Kit && m.stage) Kit.pyLoad.stage(m.stage); }
          else if (m.type === 'ready') { this.loaded = true; arm(10000); if (global.Kit) Kit.pyLoad.end(true); }
          else { clearTimeout(timer); if (global.Kit) Kit.pyLoad.end(m.type !== 'error'); resolve(m); }
        };
        this.w.onerror = (e) => {
          clearTimeout(timer);
          if (this.w) this.w.terminate();
          this.w = null;
          if (global.Kit) Kit.pyLoad.end(false);
          resolve({ type: 'error', error: (e && e.message) || 'Could not load Python (are you offline?).' });
        };
        this.w.postMessage({ jobs, prelude: global.PY_PRELUDE, pyUrl: PY_URL });
      });
    },
    /* warm up in the background so the robot answers fast later */
    warm() { if (!this.loaded && !this.w) this.run([]); },
  };
  global.PyRun = PyRun;
})(window);
