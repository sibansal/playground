/* Graded missions that are not DSA pattern problems: SQL (real Postgres), backend JavaScript, labs and estimates. */
(function () {
  'use strict';
  const { M, concepts } = window.Lib;

  const SCHEMA = `
CREATE TABLE customers (id int PRIMARY KEY, name text, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers, amount int, status text);
CREATE TABLE employees (id int PRIMARY KEY, name text, dept text, salary int, manager_id int);`;
  const seed = (c, o, e) => `${SCHEMA}\nINSERT INTO customers VALUES ${c};\nINSERT INTO orders VALUES ${o};\nINSERT INTO employees VALUES ${e};`;
  /* A is shown to the player; B and C are hidden */
  const A = seed("(1,'Ava','Pune'),(2,'Raj','Delhi'),(3,'Kim','Pune'),(4,'Noor','Mumbai')",
    "(1,1,80,'paid'),(2,1,70,'paid'),(3,2,200,'failed'),(4,2,30,'paid'),(5,3,120,'paid'),(6,3,90,'failed')",
    "(1,'Ira','Eng',120,NULL),(2,'Max','Eng',120,1),(3,'Zed','Eng',100,1),(4,'Fay','Eng',90,3),(5,'Oli','Ops',80,1),(6,'Pia','Ops',70,5),(7,'Quin','Ops',60,5)");
  const B = seed("(1,'Lina','Goa'),(2,'Omar','Pune'),(3,'Tess','Delhi'),(4,'Hugo','Goa'),(5,'Mei','Pune')",
    "(1,1,100,'paid'),(2,2,60,'paid'),(3,2,60,'paid'),(4,3,500,'failed'),(5,5,101,'paid')",
    "(1,'Ana','HR',50,NULL),(2,'Bo','HR',50,1),(3,'Cy','HR',40,1),(4,'Di','Eng',200,1),(5,'Ed','Eng',150,4),(6,'Flo','Eng',150,4),(7,'Gus','Eng',210,4),(8,'Hal','Ops',90,1)");
  const C = seed("(1,'Solo','Pune')", "(1,1,5,'paid')", "(1,'Uma','Eng',70,NULL),(2,'Vic','Eng',70,1)");

  const sql = (id, concept, title, text, columns, solution, sets) => M(id, { kind: 'sql', topic: 'sql', concept, title, text, columns, solution, sets: sets || [A, B], tables: ['customers', 'orders', 'employees'] });
  sql('join', 'joins', 'Every customer and their orders', 'List every customer with the amount of each of their orders, whatever its status. A customer with no orders must appear once, with NULL.', 'name, amount', 'SELECT c.name, o.amount FROM customers c LEFT JOIN orders o ON o.customer_id = c.id;');
  sql('anti', 'joins', 'Customers who never paid', 'List customers who have no paid order.', 'name', "SELECT c.name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'paid');");
  sql('selfjoin', 'joins', 'Earning more than the manager', 'Find employees who earn more than their manager.', 'name', 'SELECT e.name FROM employees e JOIN employees m ON m.id = e.manager_id WHERE e.salary > m.salary;');
  sql('group', 'grouping', 'Big paying customers', 'For each customer id, total the paid orders. Keep only totals above 100.', 'customer_id, total', "SELECT customer_id, SUM(amount) FROM orders WHERE status = 'paid' GROUP BY customer_id HAVING SUM(amount) > 100;");
  sql('status', 'grouping', 'Order health', 'For each customer id with orders, count all orders and the failed ones (0 when none).', 'customer_id, orders, failed', "SELECT customer_id, COUNT(*), COUNT(*) FILTER (WHERE status = 'failed') FROM orders GROUP BY customer_id;");
  sql('mixed', 'grouping', 'Paid total per city', 'For every city, total the paid order amounts, showing 0 when there are none.', 'city, total', "SELECT c.city, COALESCE(SUM(o.amount), 0) FROM customers c LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid' GROUP BY c.city;");
  sql('sub', 'subqueries', 'Above their department’s average', 'Find employees who earn more than the average salary of their own department.', 'name, salary', 'SELECT e.name, e.salary FROM employees e WHERE e.salary > (SELECT AVG(salary) FROM employees x WHERE x.dept = e.dept);');
  sql('cte', 'subqueries', 'Departments above the company', 'Using a CTE or subquery, list departments whose average salary is above the company average.', 'dept', 'WITH d AS (SELECT dept, AVG(salary) AS a FROM employees GROUP BY dept) SELECT dept FROM d WHERE a > (SELECT AVG(salary) FROM employees);');
  sql('window', 'windows', 'Top two pay levels per department', 'In each department, return everyone on the highest or second-highest salary level. Equal salaries share a level.', 'dept, name, salary', 'SELECT dept, name, salary FROM (SELECT dept, name, salary, DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS l FROM employees) r WHERE l <= 2;');
  sql('running', 'windows', 'Running total per customer', 'For each paid order show the customer’s running paid total, in order-id order.', 'customer_id, id, running', "SELECT customer_id, id, SUM(amount) OVER (PARTITION BY customer_id ORDER BY id) FROM orders WHERE status = 'paid';");
  sql('second', 'second', 'Second-highest salary', 'Return the second-highest distinct salary in the company. If there is none, return one row containing NULL.', 'second_salary', 'SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);', [A, B, C]);

  /* statement missions: the player changes the database, then a probe reads what happened */
  const BIG = 'CREATE TABLE entries (id serial PRIMARY KEY, account_id int, created_at int, amount int);\nINSERT INTO entries (account_id, created_at, amount) SELECT g % 500, g, 1 FROM generate_series(1, 100000) g;\nANALYZE entries;';
  M('index', { kind: 'sql', topic: 'sql', concept: 'indexes', title: 'Make the statement fast', tables: [],
    text: 'entries(id, account_id, created_at, amount) holds 100,000 rows. Create one index so that WHERE account_id = 42 AND created_at > 50000 ORDER BY created_at LIMIT 10 needs no filtering step and no sort.',
    sets: [BIG], solution: 'CREATE INDEX ON entries (account_id, created_at);',
    probe: "CREATE TABLE plan (line text); DO $$ DECLARE r record; BEGIN FOR r IN EXECUTE 'EXPLAIN (COSTS OFF) SELECT * FROM entries WHERE account_id = 42 AND created_at > 50000 ORDER BY created_at LIMIT 10' LOOP INSERT INTO plan VALUES (r.\"QUERY PLAN\"); END LOOP; END $$; SELECT bool_or(line LIKE '%Index%') AND NOT bool_or(line LIKE '%Sort%' OR line LIKE '%Filter:%') AS good FROM plan;" });

  M('transfer', { kind: 'sql', topic: 'sql', concept: 'locks', title: 'Transfer in one transaction', tables: ['accounts', 'entries'],
    text: 'Move 30 from account 1 to account 2 in one transaction: lock both rows (lowest id first), update both balances, and add one entry per account (-30 and +30).',
    sets: ['CREATE TABLE accounts (id int PRIMARY KEY, balance int NOT NULL CHECK (balance >= 0));\nCREATE TABLE entries (account_id int REFERENCES accounts, amount int NOT NULL);\nINSERT INTO accounts VALUES (1, 100), (2, 50);'],
    solution: 'BEGIN;\nSELECT * FROM accounts WHERE id IN (1, 2) ORDER BY id FOR UPDATE;\nUPDATE accounts SET balance = balance - 30 WHERE id = 1;\nUPDATE accounts SET balance = balance + 30 WHERE id = 2;\nINSERT INTO entries VALUES (1, -30), (2, 30);\nCOMMIT;',
    probe: "SELECT 'a' AS k, id, balance FROM accounts UNION ALL SELECT 'e', account_id, amount FROM entries ORDER BY 1, 2;",
    /* the checker cannot see locks in a single-connection database, so it looks for the clause */
    mustInclude: [/for\s+update/i, /commit/i], must: 'Use FOR UPDATE and COMMIT.' });

  M('constraints', { kind: 'sql', topic: 'sql', concept: 'schema', title: 'Tables that refuse bad data', tables: [],
    text: 'Create accounts(id int primary key) and entries(account_id, amount int, key text). Reject: an entry for a missing account, a NULL account, a zero or NULL amount, and a repeated key.',
    sets: ['SELECT 1;'],
    solution: 'CREATE TABLE accounts (id int PRIMARY KEY);\nCREATE TABLE entries (\n  account_id int NOT NULL REFERENCES accounts,\n  amount int NOT NULL CHECK (amount <> 0),\n  key text UNIQUE\n);',
    probe: "CREATE TABLE seen (n serial, what text, accepted boolean);\nINSERT INTO accounts VALUES (1);\nDO $$ DECLARE t text[]; BEGIN\n FOREACH t SLICE 1 IN ARRAY ARRAY[['good', 'INSERT INTO entries VALUES (1,5,''a'')'], ['missing account', 'INSERT INTO entries VALUES (9,5,''b'')'], ['null account', 'INSERT INTO entries VALUES (NULL,5,''c'')'], ['zero', 'INSERT INTO entries VALUES (1,0,''d'')'], ['null amount', 'INSERT INTO entries VALUES (1,NULL,''e'')'], ['repeat key', 'INSERT INTO entries VALUES (1,5,''a'')']] LOOP\n  BEGIN EXECUTE t[2]; INSERT INTO seen (what, accepted) VALUES (t[1], true);\n  EXCEPTION WHEN others THEN INSERT INTO seen (what, accepted) VALUES (t[1], false); END;\n END LOOP; END $$;\nSELECT what, accepted FROM seen ORDER BY n;" });

  /* backend JavaScript */
  const js = (id, concept, title, text, starter, solution, tests) => M(id, { kind: 'js', topic: concepts[concept].topic, concept, title, text, starter, solution, tests });
  js('validate', 'rest', 'Validate a task', 'Return a list of bad field names, in this order: title (non-empty string after trimming), priority (integer 1 to 3).', 'function validate(body: any): string[] {\n\n}',
    'function validate(b) { const e = []; if (typeof b.title !== "string" || !b.title.trim()) e.push("title"); if (!Number.isInteger(b.priority) || b.priority < 1 || b.priority > 3) e.push("priority"); return e; }',
    [['validate({title:"a", priority:2})', []], ['validate({title:"  ", priority:9})', ['title', 'priority']], ['validate({priority:1.5})', ['title', 'priority']]]);
  js('statuses', 'rest', 'Pick the status code', 'error.kind is "validation", "unauthenticated", "forbidden", "missing" or "conflict". Return the status; anything else is 500.', 'function statusFor(error: { kind: string }): number {\n\n}',
    'function statusFor(e) { return { validation: 400, unauthenticated: 401, forbidden: 403, missing: 404, conflict: 409 }[e.kind] || 500; }',
    [['statusFor({kind:"validation"})', 400], ['statusFor({kind:"unauthenticated"})', 401], ['statusFor({kind:"forbidden"})', 403], ['statusFor({kind:"missing"})', 404], ['statusFor({kind:"conflict"})', 409], ['statusFor({kind:"boom"})', 500]]);
  js('settled', 'async', 'Load what you can', 'Await every task (functions returning promises), all started at once. Return {ok: [values], failed: count}.', 'async function loadAll(tasks: Array<() => Promise<any>>) {\n\n}',
    'async function loadAll(t) { const r = await Promise.allSettled(t.map((f) => f())); return { ok: r.filter((x) => x.status === "fulfilled").map((x) => x.value), failed: r.filter((x) => x.status === "rejected").length }; }',
    [['loadAll([async () => 1, async () => { throw new Error("x") }, async () => 3])', { ok: [1, 3], failed: 1 }], ['loadAll([])', { ok: [], failed: 0 }], ['(async () => { let live = 0, peak = 0; const t = async () => { peak = Math.max(peak, ++live); await new Promise((r) => setTimeout(r, 5)); live--; }; await loadAll([t, t, t]); return peak; })()', 3]]);
  js('retry', 'async', 'Retry, then give up', 'Call fn until it resolves, at most `times` attempts. Return its value, or throw the last error.', 'async function retry(fn: () => Promise<any>, times: number) {\n\n}',
    'async function retry(fn, times) { let last; for (let i = 0; i < times; i++) { try { return await fn(); } catch (e) { last = e; } } throw last; }',
    [['(async () => { let n = 0; const v = await retry(async () => { if (++n < 3) throw new Error(); return "ok"; }, 5); return [v, n]; })()', ['ok', 3]], ['(async () => { let n = 0; try { await retry(async () => { n++; throw new Error("e" + n); }, 3); return "resolved"; } catch (e) { return [e.message, n]; } })()', ['e3', 3]]]);
  js('chunks', 'streams', 'Lines from chunks', 'A stream delivers text in arbitrary chunks. Return the complete lines, including a final line with no newline.', 'function lines(chunks: string[]): string[] {\n\n}',
    'function lines(c) { const out = []; let rest = ""; for (const x of c) { const p = (rest + x).split("\\n"); rest = p.pop(); out.push(...p); } if (rest) out.push(rest); return out; }',
    [['lines(["a\\nb", "c\\nd"])', ['a', 'bc', 'd']], ['lines(["x", "y", "\\n"])', ['xy']], ['lines([])', []]]);
  js('cursor', 'apidesign', 'Cursor pagination', 'rows are sorted newest first by (at, id). Return up to `limit` rows strictly after cursor {at, id}; a null cursor means from the start.', 'function page(rows: {at: number, id: number}[], cursor: {at: number, id: number} | null, limit: number) {\n\n}',
    'function page(r, c, l) { return r.filter((x) => !c || x.at < c.at || (x.at === c.at && x.id < c.id)).slice(0, l); }',
    [['page([{at:3,id:5},{at:2,id:4},{at:2,id:3},{at:1,id:1}], null, 2).map((x) => x.id)', [5, 4]], ['page([{at:3,id:5},{at:2,id:4},{at:2,id:3},{at:1,id:1}], {at:2,id:4}, 2).map((x) => x.id)', [3, 1]], ['page([{at:1,id:1}], {at:1,id:1}, 5)', []]]);
  js('dedupe', 'idempotency', 'Charge once', 'Return a handler(key) that calls charge() once per key, even for simultaneous calls, and gives every call that key’s result. If charge fails, the key may be retried.', 'function once(charge: () => Promise<any>) {\n  return async function handler(key: string) {\n\n  };\n}',
    'function once(charge) { const m = new Map(); return function handler(k) { if (!m.has(k)) m.set(k, Promise.resolve().then(charge).catch((e) => { m.delete(k); throw e; })); return m.get(k); }; }',
    [['(async () => { let n = 0; const h = once(async () => ++n); const r = await Promise.all([h("a"), h("a"), h("b")]); return [r, n]; })()', [[1, 1, 2], 2]], ['(async () => { let n = 0; const h = once(async () => { if (++n === 1) throw new Error(); return n; }); try { await h("a"); } catch (e) {} return h("a"); })()', 2]]);
  js('guard', 'auth', 'May they do this?', 'Allow when the user is an admin, or owns the order and the action is "read". A missing user is never allowed.', 'function can(user: any, action: string, order: { ownerId: number }): boolean {\n\n}',
    'function can(u, a, o) { return !!u && (u.role === "admin" || (u.id === o.ownerId && a === "read")); }',
    [['can({id:1,role:"admin"}, "delete", {ownerId:2})', true], ['can({id:2,role:"user"}, "read", {ownerId:2})', true], ['can({id:2,role:"user"}, "delete", {ownerId:2})', false], ['can({id:3,role:"user"}, "read", {ownerId:2})', false], ['can(null, "read", {ownerId:2})', false]]);
  js('ttl', 'caching', 'Cache with a TTL', 'Return {get(key, now), set(key, value, ttl, now)}. get returns null once now >= set time + ttl.', 'function makeCache() {\n\n}',
    'function makeCache() { const m = new Map(); return { set(k, v, t, now) { m.set(k, { v, until: now + t }); }, get(k, now) { const e = m.get(k); return e && now < e.until ? e.v : null; } }; }',
    [['(() => { const c = makeCache(); c.set("a", 1, 10, 0); return [c.get("a", 9), c.get("a", 10), c.get("b", 0)]; })()', [1, null, null]]]);
  js('backoff', 'queues', 'Retry or dead-letter', 'attempt starts at 1. Return {retryIn: ms} doubling from 1000, or {deadLetter: true} once attempt reaches max.', 'function onFailure(attempt: number, max: number) {\n\n}',
    'function onFailure(a, m) { return a >= m ? { deadLetter: true } : { retryIn: 1000 * 2 ** (a - 1) }; }',
    [['onFailure(1, 4)', { retryIn: 1000 }], ['onFailure(3, 4)', { retryIn: 4000 }], ['onFailure(4, 4)', { deadLetter: true }]]);
  js('bucket', 'cap', 'Token bucket', 'Given capacity, refill per second and request times in seconds (ascending), return true/false for each request. The bucket starts full.', 'function limit(capacity: number, rate: number, times: number[]): boolean[] {\n\n}',
    'function limit(c, r, t) { let tokens = c, last = t[0] || 0; return t.map((x) => { tokens = Math.min(c, tokens + (x - last) * r); last = x; if (tokens >= 1) { tokens--; return true; } return false; }); }',
    [['limit(2, 1, [0,0,0,1,1])', [true, true, false, true, false]], ['limit(1, 0.5, [0,1,2])', [true, false, true]]]);
  js('parse', 'llm', 'Trust nothing from the model', 'Return the object if text is JSON with a positive number `amount` and a string `currency`; otherwise null.', 'function parseReply(text: string): any {\n\n}',
    'function parseReply(t) { try { const o = JSON.parse(t); return o && typeof o.amount === "number" && o.amount > 0 && typeof o.currency === "string" ? o : null; } catch (e) { return null; } }',
    [['parseReply(\'{"amount":5,"currency":"INR"}\')', { amount: 5, currency: 'INR' }], ['parseReply("Sure! here you go")', null], ['parseReply(\'{"amount":"5","currency":"INR"}\')', null], ['parseReply("null")', null]]);
  js('retrieve', 'rag', 'Retrieve only their data', 'Return the ids of the k highest-scoring chunks that belong to userId, best first.', 'function retrieve(chunks: {id: number, userId: number, score: number}[], userId: number, k: number): number[] {\n\n}',
    'function retrieve(c, u, k) { return c.filter((x) => x.userId === u).sort((a, b) => b.score - a.score).slice(0, k).map((x) => x.id); }',
    [['retrieve([{id:1,userId:1,score:.2},{id:2,userId:2,score:.99},{id:3,userId:1,score:.9},{id:4,userId:1,score:.5}], 1, 2)', [3, 4]], ['retrieve([{id:2,userId:2,score:1}], 1, 3)', []]]);

  /* simulations as missions */
  [['boot-order', 'migrations'], ['loop-conductor', 'eventloop'], ['pipe-dream', 'streams'], ['request-relay', 'nest'], ['index-hunt', 'indexes'], ['lost-update', 'transactions'], ['deadlock-dance', 'locks'], ['guard-rails', 'schema'],
    ['page-turner', 'apidesign'], ['transfer-storm', 'idempotency'], ['vault-keeper', 'auth'], ['layer-cake', 'docker'], ['port-patrol', 'aws'], ['model-wrangler', 'llm'], ['safe-retrieval', 'rag']]
    .forEach(([lab, concept]) => M('lab-' + lab, { kind: 'lab', topic: concepts[concept].topic, concept, lab }));

  /* estimates: within 25% counts */
  const num = (id, concept, title, text, answer, unit) => M(id, { kind: 'num', topic: concepts[concept].topic, concept, title, text, answer, unit, tol: 0.25 });
  num('qps', 'design', 'Redirect traffic', 'A URL shortener serves 100 million redirects a day. About how many per second on average?', 1157, 'requests/s');
  num('storage', 'shortener', 'Five years of links', '1 million new links a day, 500 bytes each, for 5 years. About how many GB?', 912, 'GB');
  num('cachehit', 'caching', 'Database load', '5,000 reads per second with a 90% cache hit ratio. How many reads per second reach the database?', 500, 'reads/s');
  num('nines', 'cap', 'Downtime budget', 'How many minutes of downtime a month (30 days) does 99.9% allow?', 43, 'minutes');
  num('fanout', 'payments', 'Notification volume', '2 million users each get 3 notifications a day. About how many per second on average?', 69, 'per second');
  num('story', 'stories', 'Story length', 'How many seconds should one project story take?', 120, 'seconds');
})();
