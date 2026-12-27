/* API labs: cursor pagination, concurrent idempotent transfers, auth. */
(function (global) {
  'use strict';
  const lab = (l) => global.Sprint.lab(l);
  const line = (text, cls) => ({ text, cls });
  const ok = (t) => line(t, 'ok');
  const bad = (t) => line(t, 'no');

  lab({ id: 'page-turner', icon: '📖', name: 'Page Turner', topic: 'Cursor pagination',
    goal: 'Page through newest-first history while new rows arrive. Show every old row exactly once. Some rows share a timestamp.',
    controls: [{ key: 'page', label: 'Next page is requested with', options: ['OFFSET 3', 'cursor on created_at', 'cursor on (created_at, id)'] }],
    answer: { page: 'cursor on (created_at, id)' },
    lesson: 'Offsets shift when rows are inserted. A cursor must be unique, so break timestamp ties with the id.',
    run(p) {
      const rows = [[6, 50], [5, 40], [4, 30], [3, 30], [2, 20], [1, 10]]; /* [id, created_at] */
      const first = rows.slice(0, 3), last = first[2];
      const after = [[8, 70], [7, 60]].concat(rows);
      const second = p.page === 'OFFSET 3' ? after.slice(3, 6)
        : p.page === 'cursor on created_at' ? after.filter((r) => r[1] < last[1]).slice(0, 3)
          : after.filter((r) => r[1] < last[1] || (r[1] === last[1] && r[0] < last[0])).slice(0, 3);
      const ids = (a) => a.map((r) => r[0]);
      const seen = ids(first).concat(ids(second));
      const dup = seen.filter((x, i) => seen.indexOf(x) !== i), missed = [6, 5, 4, 3, 2, 1].filter((x) => !seen.includes(x));
      const good = !dup.length && !missed.length;
      return { ok: good, log: [line('Page 1: ' + ids(first).join(', ')), line('Rows 7 and 8 are inserted'), line('Page 2: ' + ids(second).join(', ')),
        dup.length ? bad('Shown twice: ' + dup.join(', ')) : ok('No duplicates'), missed.length ? bad('Never shown: ' + missed.join(', ')) : ok('Nothing skipped')] };
    } });

  lab({ id: 'transfer-storm', icon: '🌩️', name: 'Transfer Storm', topic: 'Idempotency and concurrency',
    goal: '100 transfers of 10 hit an account holding 500, and 20 of them are sent twice after a timeout. Never go negative, never charge twice, and survive losing an API instance.',
    controls: [
      { key: 'check', label: 'Balance check', options: ['SELECT in the app, then UPDATE', 'UPDATE ... WHERE balance >= 10'] },
      { key: 'idem', label: 'Retries', options: ['not handled', 'keys kept in server memory', 'unique key saved in the same transaction'] },
      { key: 'servers', label: 'API instances', options: ['1', '3'] },
    ],
    answer: { check: 'UPDATE ... WHERE balance >= 10', idem: 'unique key saved in the same transaction', servers: '3' },
    lesson: 'Put the rule in the write itself, and store the idempotency key in the same transaction so every instance sees it.',
    run(p) {
      const safe = p.check !== 'SELECT in the app, then UPDATE';
      const doubles = p.idem === 'not handled' ? 20 : p.idem === 'keys kept in server memory' && p.servers === '3' ? 13 : 0;
      const charges = safe ? 50 : 100 + doubles;
      const balance = 500 - charges * 10;
      const good = balance >= 0 && doubles === 0 && p.servers === '3';
      return { ok: good, log: [line(`${charges} debits committed`), (balance >= 0 ? ok : bad)('Final balance: ' + balance),
        doubles ? bad(`About ${doubles} retries can be charged again`) : ok('No request can be charged twice'),
        p.servers === '3' ? ok('Survives losing one instance') : bad('One instance is a single point of failure')] };
    } });

  lab({ id: 'vault-keeper', icon: '🗝️', name: 'Vault Keeper', topic: 'Passwords, tokens and roles',
    goal: 'Survive four attacks: a leaked database, a stolen access token, a stolen refresh token, and a user who edits the client.',
    controls: [
      { key: 'hash', label: 'Store passwords as', options: ['plain SHA-256', 'bcrypt or Argon2'] },
      { key: 'access', label: 'Access token lives', options: ['30 days', '15 minutes'] },
      { key: 'refresh', label: 'Refresh token', options: ['reusable forever', 'rotated, reuse revokes the session'] },
      { key: 'role', label: 'Admin role is checked', options: ['in the client', 'on the server'] },
    ],
    answer: { hash: 'bcrypt or Argon2', access: '15 minutes', refresh: 'rotated, reuse revokes the session', role: 'on the server' },
    lesson: 'Slow password hashes, short access tokens, rotating refresh tokens, and every permission checked on the server.',
    run(p) {
      const c = [[p.hash === 'bcrypt or Argon2', 'Leaked hashes are slow to crack', 'Fast hashes fall to guessing'],
        [p.access === '15 minutes', 'Stolen access token dies soon', 'Stolen access token works for a month'],
        [p.refresh !== 'reusable forever', 'Second use of a refresh token ends the session', 'Thief keeps minting tokens'],
        [p.role === 'on the server', 'Edited client still gets 403', 'User makes themselves admin']];
      return { ok: c.every((x) => x[0]), log: c.map((x) => (x[0] ? ok(x[1]) : bad(x[2]))) };
    } });
})(typeof window !== 'undefined' ? window : globalThis);
