/* Node.js and NestJS labs: event loop order, backpressure, request pipeline. */
(function (global) {
  'use strict';
  const lab = (l) => global.Sprint.lab(l);
  const line = (text, cls) => ({ text, cls });
  const ok = (t) => line(t, 'ok');
  const bad = (t) => line(t, 'no');

  /* order in which callbacks scheduled from inside an I/O callback run */
  const APIS = { 'process.nextTick': 1, 'Promise.then': 2, setImmediate: 3, 'setTimeout 0': 4 };
  const CALLS = ['A', 'B', 'C', 'D'];
  lab({ id: 'loop-conductor', icon: '🎼', name: 'Loop Conductor', topic: 'Event loop order',
    goal: 'All four lines are scheduled inside fs.readFile’s callback, in the order D, C, B, A. Pick each scheduler so the output is A B C D.',
    controls: CALLS.slice().reverse().map((c) => ({ key: c, label: `log("${c}") is scheduled with`, options: Object.keys(APIS) })),
    answer: { A: 'process.nextTick', B: 'Promise.then', C: 'setImmediate', D: 'setTimeout 0' },
    lesson: 'After the current callback: the nextTick queue, then promise microtasks, then the check phase (setImmediate), and timers on the next turn.',
    run(p) {
      /* stable sort keeps scheduling order (D, C, B, A) within one queue */
      const out = CALLS.slice().reverse().sort((a, b) => APIS[p[a]] - APIS[p[b]]).join(' ');
      const good = out === 'A B C D';
      return { ok: good, output: out, log: [line('Call stack empties'), (good ? ok : bad)('Output: ' + out)] };
    } });

  lab({ id: 'pipe-dream', icon: '🚰', name: 'Pipe Dream', topic: 'Streams and backpressure',
    goal: 'Copy a 2 GB file to a disk five times slower than the source, staying under 128 MB of memory and closing files on errors.',
    controls: [
      { key: 'how', label: 'Copy with', options: ['readFile, then writeFile', "on('data') → write()", "write() and wait for 'drain'", 'stream.pipeline()'] },
    ],
    answer: { how: 'stream.pipeline()' },
    lesson: 'write() returning false means stop until drain. pipeline() does that and also destroys every stream on failure.',
    run(p) {
      const m = {
        'readFile, then writeFile': [2048, false, 'The whole file is held in memory'],
        "on('data') → write()": [1600, false, 'write() returned false and was ignored, so chunks pile up'],
        "write() and wait for 'drain'": [16, false, 'Memory is flat, but a write error leaves the source open'],
        'stream.pipeline()': [16, true, 'Backpressure and cleanup are handled'],
      }[p.how];
      const good = m[0] <= 128 && m[1];
      return { ok: good, log: [(m[0] <= 128 ? ok : bad)(`Peak buffered: about ${m[0]} MB (illustrative)`), (m[1] ? ok : bad)(m[2])] };
    } });

  const STAGES = ['Guard', 'Pipe', 'Interceptor', 'Exception filter'];
  lab({ id: 'request-relay', icon: '🏃', name: 'Request Relay', topic: 'NestJS request pipeline',
    goal: 'Give each job to the NestJS building block made for it.',
    controls: [['auth', 'Reject a request with no valid token'], ['validate', 'Validate and convert the request body'], ['time', 'Measure how long the handler took'], ['errors', 'Turn thrown errors into one response shape']]
      .map(([key, label]) => ({ key, label, options: STAGES })),
    answer: { auth: 'Guard', validate: 'Pipe', time: 'Interceptor', errors: 'Exception filter' },
    lesson: 'Order: middleware, guards, interceptors (before), pipes, handler, interceptors (after). Exception filters catch what is thrown.',
    run(p) {
      const want = { auth: 'Guard', validate: 'Pipe', time: 'Interceptor', errors: 'Exception filter' };
      const why = {
        auth: ['Anonymous request stopped before any work', 'Anonymous request gets further than it should'],
        validate: ['Bad body rejected, "5" becomes 5', 'Bad body reaches the handler'],
        time: ['Timer wraps the handler', 'Nothing sees both the start and the end'],
        errors: ['Every error has the same shape', 'Errors leak out in different shapes'],
      };
      const log = Object.keys(want).map((k) => (p[k] === want[k] ? ok(`${p[k]}: ${why[k][0]}`) : bad(`${p[k]}: ${why[k][1]}`)));
      return { ok: Object.keys(want).every((k) => p[k] === want[k]), log };
    } });
})(typeof window !== 'undefined' ? window : globalThis);
