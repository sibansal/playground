/* Database labs: migrations, indexes, lost updates, deadlocks, schema constraints. Models, not a real database. */
(function (global) {
  'use strict';
  const lab = (l) => global.Sprint.lab(l);
  const line = (text, cls) => ({ text, cls });
  const ok = (t) => line(t, 'ok');
  const bad = (t) => line(t, 'no');

  lab({ id: 'boot-order', icon: '🚀', name: 'Boot Order', topic: 'Docker Compose and migrations',
    goal: 'A fresh clone must start on the first try, and a teammate with an existing database must get the new column.',
    controls: [
      { key: 'wait', label: 'API starts when the Postgres container', options: ['has started', 'passes its health check'] },
      { key: 'when', label: 'Migrations run', options: ['as a step before the API starts', 'whenever someone remembers'] },
      { key: 'change', label: 'To add a column you', options: ['edit the first migration', 'add a new migration'] },
    ],
    answer: { wait: 'passes its health check', when: 'as a step before the API starts', change: 'add a new migration' },
    lesson: 'A started container is not a ready database. Applied migrations are history: never edit them, add the next one.',
    run(p) {
      const ready = p.wait === 'passes its health check', auto = p.when === 'as a step before the API starts', fresh = p.change === 'add a new migration';
      const log = [line('docker compose up'), ready ? ok('Postgres healthy, then the API starts') : bad('API connects while Postgres is still initialising: connection refused'),
        auto ? ok('Migrations applied to the empty database') : bad('No tables yet: relation "accounts" does not exist'),
        line('A teammate pulls your change and runs it again'),
        fresh ? (auto ? ok('New migration runs; the column appears') : bad('New migration is never run')) : bad('The first migration is already recorded as applied, so the column is never added')];
      return { ok: ready && auto && fresh, log };
    } });

  lab({ id: 'index-hunt', icon: '🔎', name: 'Index Hunt', topic: 'Composite indexes and query plans',
    goal: 'Serve WHERE account_id = 42 AND created_at > last week ORDER BY created_at without reading rows you throw away or sorting. (1,000,000 rows, 1,000 accounts, 2% from last week.)',
    controls: [{ key: 'index', label: 'CREATE INDEX ON entries', options: ['(nothing)', '(created_at)', '(account_id)', '(account_id, created_at)', '(created_at, account_id)'] }],
    answer: { index: '(account_id, created_at)' },
    lesson: 'Put equality columns first, then the range or sort column. Real planners decide by cost, so confirm with EXPLAIN ANALYZE.',
    run(p) {
      const m = {
        '(nothing)': ['Seq Scan', 1000000, true], '(created_at)': ['Index Scan on created_at, then filter account_id', 20000, false],
        '(account_id)': ['Index Scan on account_id, then filter date', 1000, true], '(account_id, created_at)': ['Index Scan on both columns', 20, false],
        '(created_at, account_id)': ['Range scan over every account in the date window', 20000, false],
      }[p.index];
      const [plan, read, sort] = m, good = read <= 20 && !sort;
      return { ok: good, log: [line('Plan: ' + plan), (read <= 20 ? ok : bad)(`Entries examined: ${read.toLocaleString('en-US')} to return 20 rows`),
        sort ? bad('Extra Sort step for ORDER BY') : ok('Rows come out already ordered'), line('Every index also slows each INSERT a little')] };
    } });

  lab({ id: 'lost-update', icon: '💸', name: 'Lost Update', topic: 'Isolation levels and MVCC',
    goal: 'Balance is 100. Two requests add 50 and 30 at the same moment. End with 180 and no failed request.',
    controls: [
      { key: 'write', label: 'How the code updates', options: ['read, add in the app, write', 'UPDATE SET balance = balance + amount', 'SELECT FOR UPDATE, then write'] },
      { key: 'iso', label: 'Isolation level', options: ['Read committed', 'Repeatable read'] },
      { key: 'retry', label: 'On a serialization error', options: ['return the error', 'retry the transaction'] },
    ],
    answer: { write: 'UPDATE SET balance = balance + amount', iso: 'Read committed', retry: 'return the error' },
    lesson: 'In Postgres, Read committed loses updates made from stale reads. Lock the row or update atomically. Repeatable read detects the clash, but you must retry.',
    run(p) {
      const atomic = p.write === 'UPDATE SET balance = balance + amount', locked = p.write === 'SELECT FOR UPDATE, then write';
      const log = [line('T1: BEGIN (+50)'), line('T2: BEGIN (+30)')];
      if (p.iso === 'Repeatable read') {
        log.push(line('T1 writes first; T2 tries to change the same row'), bad('T2: could not serialize access due to concurrent update'));
        const again = p.retry === 'retry the transaction';
        log.push(again ? ok('T2 retries on fresh data: balance 180') : bad('T2 gives up: balance 150, one request failed'));
        return { ok: again, log };
      }
      if (atomic) log.push(ok('T2 waits for T1, then adds to the new value: balance 180'));
      else if (locked) log.push(line('T1 locks the row; T2 waits at SELECT'), ok('T2 reads 150 and writes 180'));
      else log.push(line('T1 reads 100. T2 reads 100.'), line('T1 writes 150. T2 writes 130.'), bad('Balance 130: the +50 is lost'));
      return { ok: atomic || locked, log };
    } });

  lab({ id: 'deadlock-dance', icon: '🔒', name: 'Deadlock Dance', topic: 'Row locks and deadlocks',
    goal: 'At the same moment, A pays B and B pays A. Both transfers must succeed on the first try without overdrawing.',
    controls: [
      { key: 'lock', label: 'Lock rows with', options: ['no lock', 'SELECT FOR UPDATE'] },
      { key: 'order', label: 'Lock order', options: ['sender first', 'lowest account id first'] },
    ],
    answer: { lock: 'SELECT FOR UPDATE', order: 'lowest account id first' },
    lesson: 'Lock rows in one fixed order and a cycle cannot form. Without a lock, a balance check can go stale before the write.',
    run(p) {
      if (p.lock === 'no lock') return { ok: false, log: [line('Both check the balance with a plain SELECT'), line('Another debit can commit between the check and the write'), bad('The check is stale: the account can be overdrawn')] };
      if (p.order === 'sender first') return { ok: false, log: [line('T1 locks A. T2 locks B.'), line('T1 wants B (waits). T2 wants A (waits).'), bad('deadlock detected: Postgres aborts one transfer')] };
      return { ok: true, log: [line('T1 locks A. T2 wants A first too, so it waits.'), line('T1 locks B and commits'), ok('T2 runs next: both transfers succeed')] };
    } });

  lab({ id: 'guard-rails', icon: '🛡️', name: 'Guard Rails', topic: 'Constraints and schema design',
    goal: 'The database itself must reject every bad insert, even when the application has a bug.',
    controls: [
      { key: 'money', label: 'Amount column', options: ['float', 'integer cents with CHECK (amount <> 0)'] },
      { key: 'account', label: 'account_id column', options: ['plain integer', 'NOT NULL REFERENCES accounts'] },
      { key: 'key', label: 'idempotency_key column', options: ['plain text', 'UNIQUE'] },
    ],
    answer: { money: 'integer cents with CHECK (amount <> 0)', account: 'NOT NULL REFERENCES accounts', key: 'UNIQUE' },
    lesson: 'Constraints are the last line of defence: exact money types, foreign keys for ownership, unique keys for retries.',
    run(p) {
      const money = p.money !== 'float', fk = p.account !== 'plain integer', uq = p.key === 'UNIQUE';
      const row = (good, yes, no) => (good ? ok(yes) : bad(no));
      return { ok: money && fk && uq, log: [
        row(money, 'Zero amount rejected; cents add up exactly', '0.1 + 0.2 = 0.30000000000000004, and zero entries slip in'),
        row(fk, 'Entry for account 999 rejected', 'Entry saved for an account that does not exist'),
        row(uq, 'Repeated request key rejected', 'The same payment is inserted twice')] };
    } });
})(typeof window !== 'undefined' ? window : globalThis);
