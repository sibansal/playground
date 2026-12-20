/* AI Lab — asks a free AI API for an interview question, parses the reply and verifies it in the browser.
   A test is kept only when the AI's own reference solution, run here, returns the AI's stated answer.
   AILabGen.generate({ pattern, difficulty, lang, avoid, onStatus }) → Promise<question> */
(function (global) {
  'use strict';

  const MIN_TESTS = 5;
  const EXAMPLES = 3;
  const ATTEMPTS = 3;
  const COMPARE = ['exact', 'any-order', 'any-order-nested', 'float'];
  const THEMES = ['a warehouse', 'a music streaming app', 'city transit', 'a hospital', 'online gaming', 'satellite imagery', 'a library', 'a food delivery service',
    'a chat application', 'an airport', 'a power grid', 'e-commerce', 'a video platform', 'a bank', 'a farm', 'a code repository', 'a sports league', 'a data centre'];

  const SYSTEM = 'You write coding interview questions for software engineers. Each question is original, unambiguous and has exactly one correct output per input. '
    + 'Reply with exactly three fenced code blocks and nothing else: ```json, then ```python, then ```javascript.';

  function buildPrompt({ pattern, difficulty, avoid }) {
    const theme = THEMES[Math.floor(Math.random() * THEMES.length)];
    return `Write one ${difficulty} difficulty interview question solved with the "${pattern}" pattern. Set it in the context of ${theme}.
${avoid && avoid.length ? `Do not repeat these titles: ${avoid.join('; ')}.\n` : ''}
The json block:
{
  "title": "short title",
  "statement": "the problem in markdown, naming every parameter and the return value; do not name the pattern or the technique",
  "constraints": ["1 <= nums.length <= 10^4"],
  "functionName": "camelCaseName",
  "params": [{ "name": "nums", "type": "int[]" }],
  "returns": "int",
  "compare": "exact",
  "tests": [{ "args": [[1, 2, 3]], "expected": 6 }],
  "hints": ["nudge", "bigger nudge", "almost the approach"],
  "approach": "2 to 4 sentences explaining the optimal solution",
  "complexity": { "time": "O(n)", "space": "O(1)" }
}

Rules:
- Inputs and outputs are plain JSON values only (numbers, strings, booleans, arrays, objects). Describe trees as level-order arrays and graphs or linked lists as arrays. No classes.
- "args" lists one value per parameter, in order. Give 10 tests with small inputs; the first ${EXAMPLES} are the examples shown to the candidate, the rest cover edge cases. Work out every "expected" carefully.
- "compare" is "exact", "any-order" (order of the returned array does not matter), "any-order-nested" (order also does not matter inside each inner array) or "float".
- The python and javascript blocks each define one optimal solution as a plain top-level function named exactly like "functionName", taking the parameters in order. No class, no I/O, standard library only.`;
  }

  /* ---------- parsing ---------- */
  function blocks(text) {
    const out = {};
    const re = /```[ \t]*([A-Za-z0-9+#]*)[^\n]*\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(text))) {
      const tag = m[1].toLowerCase();
      const lang = tag === 'json' ? 'json' : /^(python|py|python3)$/.test(tag) ? 'py' : /^(javascript|js|node)$/.test(tag) ? 'js' : '';
      if (lang && !out[lang]) out[lang] = m[2].replace(/\s+$/, '');
    }
    return out;
  }

  const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
  const strings = (v) => (Array.isArray(v) ? v.filter(isStr) : []);

  // Returns a clean question, or throws with the reason the reply can't be used.
  function parse(text) {
    const b = blocks(String(text || ''));
    if (!b.json || !b.py || !b.js) throw new Error('the reply was incomplete');
    let d;
    try { d = JSON.parse(b.json.replace(/,(\s*[}\]])/g, '$1')); } catch (e) { throw new Error('the question data was not valid JSON'); }
    if (!d || !isStr(d.title) || !isStr(d.statement)) throw new Error('the question had no title or statement');
    if (!/^[A-Za-z_]\w*$/.test(d.functionName || '')) throw new Error('the function name was not usable');
    const params = (Array.isArray(d.params) ? d.params : []).filter((p) => p && /^[A-Za-z_]\w*$/.test(p.name || ''));
    if (!params.length || params.length !== d.params.length) throw new Error('the parameters were not usable');
    const tests = (Array.isArray(d.tests) ? d.tests : [])
      .filter((t) => t && Array.isArray(t.args) && t.args.length === params.length && t.expected !== undefined)
      .map((t) => ({ args: t.args, expected: t.expected }));
    if (tests.length < MIN_TESTS) throw new Error('there were too few test cases');
    const cx = d.complexity || {};
    return {
      title: d.title.trim().slice(0, 120),
      statement: d.statement.trim(),
      constraints: strings(d.constraints),
      fname: d.functionName,
      params: params.map((p) => ({ name: p.name, type: String(p.type || '') })),
      returns: String(d.returns || ''),
      compare: COMPARE.includes(d.compare) ? d.compare : 'exact',
      tests,
      hints: strings(d.hints).slice(0, 3),
      approach: String(d.approach || ''),
      complexity: { time: String(cx.time || ''), space: String(cx.space || '') },
      solution: { py: b.py, js: b.js },
    };
  }

  /* ---------- comparing answers ---------- */
  const key = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.keys(x).sort().reduce((o, n) => { o[n] = x[n]; return o; }, {}) : x));
  const sortBy = (a) => a.slice().sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0));

  function close(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b));
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => close(v, b[i]));
    return key(a) === key(b);
  }

  function same(mode, got, expected) {
    if (mode === 'float') return close(got, expected);
    if ((mode === 'any-order' || mode === 'any-order-nested') && Array.isArray(got) && Array.isArray(expected)) {
      const norm = (a) => sortBy(mode === 'any-order-nested' ? a.map((x) => (Array.isArray(x) ? sortBy(x) : x)) : a);
      return key(norm(got)) === key(norm(expected));
    }
    return key(got) === key(expected);
  }

  /* ---------- verifying ---------- */
  async function verify(q, lang, onStatus) {
    const res = await global.AILabRunner.run({ lang, code: q.solution[lang], fname: q.fname, inputs: q.tests.map((t) => t.args), onStatus });
    if (res.loadError) { const e = new Error(res.loadError); e.fatal = true; throw e; }
    const kept = q.tests.filter((t, i) => {
      const r = res.results[i];
      return r && !r.error && same(q.compare, r.value, t.expected);
    });
    if (kept.length < MIN_TESTS) throw new Error(`only ${kept.length} of ${q.tests.length} tests matched its own solution`);
    return Object.assign({}, q, { tests: kept, examples: Math.min(EXAMPLES, kept.length), written: q.tests.length });
  }

  async function generate(opts) {
    const AI = global.PlaygroundAI;
    const onStatus = opts.onStatus || (() => {});
    const exclude = [];
    let lastWhy = '';
    for (let i = 1; i <= ATTEMPTS; i++) {
      const ask = (skip) => AI.ask({
        system: SYSTEM, prompt: buildPrompt(opts), maxTokens: 4000, temperature: 0.8, timeout: 90000, exclude: skip,
        onTry: (who) => onStatus(`Asking ${who}…${i > 1 ? ` (attempt ${i} of ${ATTEMPTS})` : ''}`),
      });
      let r;
      try { r = await ask(exclude); }
      catch (e) {
        if (!exclude.length) throw e;
        r = await ask([]); // nothing else is available: give the same models another try
      }
      try {
        const q = parse(r.text);
        onStatus('Checking the question by running its solution in your browser…');
        const good = await verify(q, opts.lang, onStatus);
        return Object.assign(good, { provider: r.provider, model: r.model });
      } catch (e) {
        if (e.fatal) throw e;
        lastWhy = `${r.provider}: ${e.message}`;
        exclude.push(r.key);
        onStatus(`Discarded a faulty question (${e.message}). Trying again…`);
      }
    }
    throw new Error(`The AI could not produce a question that passes its own checks (last problem: ${lastWhy}). Try again.`);
  }

  global.AILabGen = { generate, parse, verify, same, blocks, buildPrompt, MIN_TESTS };
})(window);
