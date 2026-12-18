/* DSA Adventure — code lab linter and autocomplete for Python and JavaScript. No AI: plain rules.
   Lint.check(lang, code) → Promise<[{ line, sev: 'error'|'warn', msg }]>   (line is 1-based)
   Lint.complete(lang, code, caret) → { from, words } */
(function (global) {
  'use strict';

  const ACORN_URL = 'https://cdn.jsdelivr.net/npm/acorn@8.14.0/dist/acorn.js';

  /* ---------- masking: blank out strings and comments so rules only see code ---------- */
  // Returns { text, problems }. Keeps every newline so line numbers stay true.
  function mask(lang, src) {
    let out = '';
    const problems = [];
    let i = 0, line = 1;
    const n = src.length;
    const blank = (s) => s.replace(/[^\n]/g, ' ');
    while (i < n) {
      const c = src[i];
      if (c === '\n') { out += c; line++; i++; continue; }
      // comments
      if ((lang === 'py' && c === '#') || (lang === 'js' && c === '/' && src[i + 1] === '/')) {
        const end = src.indexOf('\n', i);
        const stop = end < 0 ? n : end;
        out += blank(src.slice(i, stop));
        i = stop;
        continue;
      }
      if (lang === 'js' && c === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        const stop = end < 0 ? n : end + 2;
        if (end < 0) problems.push({ line, sev: 'error', msg: 'Comment /* is never closed with */' });
        const chunk = src.slice(i, stop);
        out += blank(chunk);
        line += (chunk.match(/\n/g) || []).length;
        i = stop;
        continue;
      }
      // strings
      const triple = lang === 'py' && (src.startsWith('"""', i) || src.startsWith("'''", i));
      if (c === '"' || c === "'" || (lang === 'js' && c === '`') || triple) {
        const q = triple ? src.slice(i, i + 3) : c;
        const multi = triple || c === '`';
        let j = i + q.length;
        let closed = false;
        while (j < n) {
          if (src[j] === '\\') { j += 2; continue; }
          if (src.startsWith(q, j)) { closed = true; break; }
          if (src[j] === '\n' && !multi) break;
          j++;
        }
        const stop = closed ? j + q.length : j;
        if (!closed) problems.push({ line, sev: 'error', msg: `String starting with ${q} is never closed` });
        const chunk = src.slice(i, stop);
        out += q + blank(chunk.slice(q.length, closed ? -q.length : undefined)) + (closed ? q : '');
        line += (chunk.match(/\n/g) || []).length;
        i = stop;
        continue;
      }
      out += c;
      i++;
    }
    return { text: out, problems };
  }

  const PAIRS = { '(': ')', '[': ']', '{': '}' };
  function brackets(text) {
    const problems = [];
    const stack = [];
    let line = 1;
    for (const c of text) {
      if (c === '\n') { line++; continue; }
      if (PAIRS[c]) stack.push({ c, line });
      else if (c === ')' || c === ']' || c === '}') {
        const top = stack.pop();
        if (!top) problems.push({ line, sev: 'error', msg: `'${c}' has no matching opening bracket` });
        else if (PAIRS[top.c] !== c) problems.push({ line, sev: 'error', msg: `'${c}' closes '${top.c}' from line ${top.line}; expected '${PAIRS[top.c]}'` });
      }
    }
    stack.forEach((s) => problems.push({ line: s.line, sev: 'error', msg: `'${s.c}' is never closed` }));
    return problems;
  }

  /* ---------- Python ---------- */
  const PY_BLOCK = /^(if|elif|else|for|while|def|class|try|except|finally|with|async\s+def|async\s+for|async\s+with)\b/;

  function lintPy(src) {
    const { text, problems } = mask('py', src);
    problems.push(...brackets(text));
    const lines = text.split('\n');
    // Join lines that continue inside brackets or after a backslash into logical lines.
    const logical = [];
    let depth = 0, cur = null;
    lines.forEach((raw, idx) => {
      if (cur === null) {
        if (!raw.trim()) return;
        cur = { line: idx + 1, indent: raw.match(/^[ \t]*/)[0], text: raw.trim() };
      } else cur.text += ' ' + raw.trim();
      for (const c of raw) { if (PAIRS[c]) depth++; else if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1); }
      if (depth === 0 && !/\\\s*$/.test(raw)) { logical.push(cur); cur = null; }
    });
    if (cur) logical.push(cur);

    const add = (line, sev, msg) => problems.push({ line, sev, msg });
    const stack = [{ w: 0, kind: 'top' }];
    let expectIndent = null;
    logical.forEach((L) => {
      const t = L.text;
      const w = L.indent.replace(/\t/g, '    ').length;
      if (/\t/.test(L.indent) && / /.test(L.indent)) add(L.line, 'warn', 'Mixed tabs and spaces in indentation');
      else if (!/\t/.test(L.indent) && w % 4) add(L.line, 'warn', `Indent is ${w} spaces; use multiples of 4`);

      // indentation structure
      const top = stack[stack.length - 1];
      if (expectIndent) {
        if (w <= top.w) add(L.line, 'error', `Expected an indented block after line ${expectIndent.line}`);
        else stack.push({ w, kind: expectIndent.kind });
        expectIndent = null;
      } else if (w > top.w) {
        add(L.line, 'error', 'Unexpected indent');
        stack.push({ w, kind: top.kind });
      } else if (w < top.w) {
        while (stack.length > 1 && stack[stack.length - 1].w > w) stack.pop();
        if (stack[stack.length - 1].w !== w) add(L.line, 'error', 'Indent does not line up with any outer block');
      }

      const head = (t.match(PY_BLOCK) || [])[1];
      if (head) {
        const body = t.replace(/:\s*$/, '');
        const hasColon = /:/.test(t.replace(/lambda[^:]*:/g, ''));
        if (!hasColon) add(L.line, 'error', `Missing ':' at the end of the '${head.replace(/\s+/g, ' ')}' line`);
        // A missing ':' still opens the block, so the lines below aren't blamed for it.
        if (!hasColon || /:\s*$/.test(t)) expectIndent = { line: L.line, kind: /def$/.test(head) ? 'def' : head };
        if (/^(if|elif|while)\b/.test(t)) {
          // Drop bracketed parts first, so keyword arguments like f(x=1) don't count.
          let cond = body.replace(/^\w+/, ''), prev;
          do { prev = cond; cond = cond.replace(/\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/g, '()'); } while (cond !== prev);
          if (/(^|[^=!<>:])=(?!=)/.test(cond)) add(L.line, 'error', "Use '==' to compare; a single '=' assigns");
        }
        if (/^else\s+if\b/.test(t)) add(L.line, 'error', "Python writes 'else if' as 'elif'");
      }
      if (/^return\b/.test(t) && !stack.some((s) => s.kind === 'def') && !(expectIndent && expectIndent.kind === 'def')) {
        add(L.line, 'error', "'return' outside a function");
      }
      if (/^(function|let|const|var)\s/.test(t)) add(L.line, 'error', `'${t.split(/\s/)[0]}' is JavaScript; Python uses ${/^function/.test(t) ? "'def'" : 'plain names: x = 1'}`);
      if (/&&|\|\|/.test(t)) add(L.line, 'error', "Python uses 'and' / 'or' instead of && / ||");
      if (/(^|[^!=<>])!(?!=)/.test(t)) add(L.line, 'error', "Python uses 'not' instead of !");
      if (/===|!==/.test(t)) add(L.line, 'error', 'Python uses == and != (no === or !==)');
      if (/\b(true|false|null|undefined)\b/.test(t)) add(L.line, 'error', 'Python spells these True, False and None');
      if (/\w\s*(\+\+|--)(?!\s*\w)/.test(t)) add(L.line, 'error', 'Python has no ++ or --; use += 1 or -= 1');
      if (/\.length\b/.test(t)) add(L.line, 'warn', 'Python uses len(x), not x.length');
      if (/\.push\(/.test(t)) add(L.line, 'warn', 'Python lists use .append(), not .push()');
      if (/;\s*$/.test(t)) add(L.line, 'warn', "No ';' needed at the end of a line");
    });
    if (expectIndent) add(expectIndent.line, 'error', 'This block has no body yet');
    return problems;
  }

  /* ---------- JavaScript ---------- */
  let acornLoad = null;
  function loadAcorn() {
    if (global.acorn) return Promise.resolve(global.acorn);
    if (!acornLoad) {
      acornLoad = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = ACORN_URL;
        s.onload = () => resolve(global.acorn || null);
        s.onerror = () => resolve(null);
        document.head.append(s);
      });
    }
    return acornLoad;
  }

  async function lintJs(src) {
    const { text, problems } = mask('js', src);
    const acorn = await loadAcorn();
    let syntaxOk = true;
    if (acorn) {
      try { acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true }); }
      catch (e) {
        syntaxOk = false;
        problems.push({ line: (e.loc && e.loc.line) || 1, sev: 'error', msg: String(e.message).replace(/\s*\(\d+:\d+\)$/, '') });
      }
    } else {
      try { new Function(src); } catch (e) { syntaxOk = false; problems.push({ line: 1, sev: 'error', msg: e.message }); }
    }
    if (!syntaxOk) problems.push(...brackets(text).filter((p) => !problems.some((q) => q.line === p.line)));
    const add = (line, sev, msg) => problems.push({ line, sev, msg });
    text.split('\n').forEach((t, idx) => {
      const ln = idx + 1;
      if (/(^|[^=!<>])(==|!=)(?!=)/.test(t)) add(ln, 'warn', 'Use === / !== to compare without type conversion');
      if (/(^|[^.\w$])var\s/.test(t)) add(ln, 'warn', "Prefer 'let' or 'const' over 'var'");
      if (/\b(if|while)\s*\(([^()]|\([^()]*\))*[^=!<>]=[^=>]/.test(t)) add(ln, 'warn', "Assignment inside a condition; did you mean '==='?");
      if (/^\s*(def|elif)\b/.test(t)) add(ln, 'error', `'${t.trim().split(/\W/)[0]}' is Python; JavaScript uses ${/def/.test(t) ? "'function'" : "'else if'"}`);
      if (/\b(True|False|None)\b/.test(t)) add(ln, 'error', 'JavaScript spells these true, false and null');
      if (/\b(and|or|not)\s+[\w(]/.test(t) && !/^\s*\/\//.test(t)) add(ln, 'warn', "JavaScript uses && / || / ! instead of and / or / not");
      if (/(^|[^.\w$])len\(/.test(t)) add(ln, 'warn', 'JavaScript uses x.length, not len(x)');
      if (/\.append\(/.test(t)) add(ln, 'warn', 'JavaScript arrays use .push(), not .append()');
    });
    return problems;
  }

  async function check(lang, code) {
    const list = lang === 'js' ? await lintJs(code) : lintPy(code);
    const seen = new Set();
    return list
      .filter((p) => { const k = p.line + p.msg; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => (a.sev === b.sev ? a.line - b.line : a.sev === 'error' ? -1 : 1));
  }

  /* ---------- autocomplete ---------- */
  const WORDS = {
    py: ['and', 'append', 'break', 'class', 'continue', 'def', 'defaultdict', 'deque', 'dict', 'elif', 'else', 'enumerate', 'except', 'False', 'float', 'for', 'heapq',
      'heappop', 'heappush', 'heapify', 'import', 'in', 'int', 'is', 'isinstance', 'items', 'keys', 'lambda', 'len', 'list', 'max', 'min', 'None', 'nonlocal', 'not', 'or',
      'pass', 'pop', 'popleft', 'print', 'range', 'return', 'reversed', 'self', 'set', 'sorted', 'str', 'sum', 'True', 'tuple', 'values', 'while', 'yield', 'zip', 'Counter', 'bisect_left', 'bisect_right'],
    js: ['Array', 'Infinity', 'Map', 'Math', 'Number', 'Object', 'Set', 'String', 'break', 'concat', 'const', 'continue', 'else', 'entries', 'false', 'filter', 'for', 'forEach',
      'function', 'has', 'includes', 'indexOf', 'join', 'keys', 'length', 'let', 'map', 'Math.floor', 'Math.max', 'Math.min', 'null', 'of', 'pop', 'push', 'reduce', 'return',
      'reverse', 'shift', 'slice', 'sort', 'splice', 'split', 'true', 'undefined', 'unshift', 'values', 'while'],
  };
  function complete(lang, code, caret) {
    const before = code.slice(0, caret);
    const m = before.match(/[A-Za-z_][\w.]*$/);
    if (!m || m[0].length < 2) return { from: caret, words: [] };
    const prefix = m[0];
    const doc = new Set((code.slice(0, caret - prefix.length) + ' ' + code.slice(caret)).match(/[A-Za-z_]\w{2,}/g) || []);
    const pool = [...doc, ...WORDS[lang === 'js' ? 'js' : 'py']];
    const seen = new Set();
    const words = pool.filter((w) => {
      if (seen.has(w) || w === prefix || !w.startsWith(prefix)) return false;
      seen.add(w);
      return true;
    }).slice(0, 8);
    return { from: caret - prefix.length, words };
  }

  global.Lint = { check, complete, mask };
})(window);
