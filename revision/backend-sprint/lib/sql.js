/* SQL concepts. */
(function () {
  'use strict';
  const { K } = window.Lib;

  K('joins', 'sql', '🤝', 'Joins', { sim: 'join',
    body: `<p>A join builds pairs of rows that satisfy <code>ON</code>.</p>
<table class="ref"><tr><th>Join</th><th>Keeps</th></tr><tr><td><code>INNER</code></td><td>only matched pairs</td></tr><tr><td><code>LEFT</code></td><td>every left row; NULLs where nothing matches</td></tr><tr><td>self join</td><td>one table under two aliases</td></tr><tr><td>anti join</td><td><code>LEFT JOIN … WHERE right.id IS NULL</code></td></tr></table>
<p><b>Traps:</b> a <code>WHERE</code> test such as <code>o.status = 'paid'</code> on the right table drops the unmatched rows (<code>IS NULL</code>, used by the anti join, is the exception). Joining to many rows multiplies the left row, which inflates sums.</p>`,
    q: [["You LEFT JOIN orders to customers, then add WHERE orders.status = 'paid'. What happens to customers with no orders?", 'They disappear, because NULL = \'paid\' is not true', 'They stay, with NULL status', 'The query raises an error', 'WHERE runs after the join. Put the condition in ON to keep unmatched rows.', 1],
      ['What does NULL = NULL evaluate to?', 'Unknown (NULL)', 'True', 'False', 'Use IS NULL, or IS NOT DISTINCT FROM.'],
      ['One customer has 3 orders and 2 addresses. You join all three tables and SUM(order.amount). What happens?', 'The sum is doubled', 'The sum is correct', 'The query fails', 'Each order row is repeated once per address. Aggregate before joining.', 1]],
    sql: "SELECT c.name, o.amount, o.status\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'\nORDER BY c.name;",
    practise: ['combine-two-tables', 'customers-who-never-order', 'employees-earning-more-than-their-managers'] });

  K('grouping', 'sql', '🪣', 'Grouping', { sim: 'group',
    body: `<p><code>GROUP BY</code> turns many rows into one row per key. Every selected column must be in the key or inside an aggregate (Postgres also allows other columns of a table when you group by its primary key).</p>
<p>Order of work: <code>WHERE</code> (rows) → <code>GROUP BY</code> → aggregates → <code>HAVING</code> (groups).</p>
<p><b>Conditional aggregation:</b> <code>COUNT(*) FILTER (WHERE status = 'failed')</code>.</p>
<p><b>Traps:</b> <code>SUM</code> of no values is NULL, not 0. <code>COUNT(column)</code> ignores NULLs.</p>`,
    q: [['What is the difference between WHERE and HAVING?', 'WHERE filters rows before grouping; HAVING filters groups after', 'HAVING is only a faster WHERE', 'WHERE works on groups; HAVING on rows', 'Aggregates do not exist yet when WHERE runs.'],
      ['A group has 3 rows and one has NULL in discount. What are COUNT(*) and COUNT(discount)?', '3 and 2', '3 and 3', '2 and 2', 'COUNT(column) skips NULLs.'],
      ['A filter on a plain column could go in WHERE or HAVING. Why prefer WHERE?', 'Fewer rows reach the grouping step', 'HAVING cannot mention columns', 'WHERE runs after aggregation', 'Filtering early means less work, and it can use an index.', 1]],
    sql: "SELECT customer_id,\n       COUNT(*) AS orders,\n       COUNT(*) FILTER (WHERE status = 'failed') AS failed,\n       SUM(amount) FILTER (WHERE status = 'paid') AS paid\nFROM orders\nGROUP BY customer_id\nORDER BY customer_id;",
    practise: ['duplicate-emails', 'classes-with-at-least-5-students', 'monthly-transactions-i'] });

  K('subqueries', 'sql', '🪆', 'Subqueries and CTEs', { sim: 'sub',
    body: `<p>A subquery is a query used as a value, a list or a table.</p>
<p><b>Correlated:</b> it mentions the outer row, so it is logically evaluated once per row.</p>
<p><b>CTE:</b> <code>WITH avg_pay AS (…)</code> names a result so the main query reads top to bottom.</p>
<p><b>Traps:</b> <code>NOT IN</code> with a NULL in the list returns nothing; prefer <code>NOT EXISTS</code>.</p>`,
    q: [['A NOT IN (subquery) returns no rows at all. What is the likely cause?', 'The subquery returns a NULL', 'The subquery returns duplicates', 'The subquery is correlated', 'x <> NULL is unknown, so no row can pass. NOT EXISTS does not have this trap.', 1],
      ['What makes a subquery correlated?', 'It refers to a column of the outer row', 'It returns more than one row', 'It is written with WITH', 'Logically it is evaluated once for each outer row.'],
      ['What is EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id) true for?', 'Customers with at least one order', 'Customers with exactly one order', 'Every customer', 'EXISTS only asks whether any row comes back, so duplicates do not matter.']],
    sql: 'WITH avg_pay AS (\n  SELECT dept, AVG(salary) AS a FROM employees GROUP BY dept\n)\nSELECT e.name, e.dept, e.salary, ROUND(p.a, 1) AS dept_avg\nFROM employees e\nJOIN avg_pay p USING (dept)\nWHERE e.salary > p.a;',
    practise: ['department-highest-salary', 'product-price-at-a-given-date', 'exchange-seats'] });

  K('windows', 'sql', '🪟', 'Window functions', { sim: 'window',
    body: `<p>A window function computes across related rows <b>without collapsing them</b>.</p>
<p><code>fn() OVER (PARTITION BY group ORDER BY column)</code></p>
<table class="ref"><tr><th>Function</th><th>For 120, 120, 100</th></tr><tr><td><code>ROW_NUMBER</code></td><td>1, 2, 3</td></tr><tr><td><code>RANK</code></td><td>1, 1, 3</td></tr><tr><td><code>DENSE_RANK</code></td><td>1, 1, 2</td></tr></table>
<p><code>LAG</code> reads the previous row; <code>SUM(x) OVER (ORDER BY d)</code> is a running total.</p>
<p><b>Trap:</b> windows run after <code>WHERE</code> and <code>HAVING</code>, so filter their result in an outer query.</p>`,
    q: [['Salaries are 120, 120, 100. What does RANK give, ordered high to low?', '1, 1, 3', '1, 1, 2', '1, 2, 3', 'DENSE_RANK gives 1, 1, 2 and ROW_NUMBER gives 1, 2, 3.'],
      ['Why can’t you write WHERE ROW_NUMBER() OVER (...) = 1?', 'Window functions run after WHERE, so wrap the query first', 'ROW_NUMBER cannot be compared', 'It needs PARTITION BY', 'Use a subquery or CTE, then filter outside.'],
      ['You need exactly one latest row per user, even when timestamps tie. Which is right?', 'ROW_NUMBER with a tie-breaker in ORDER BY', 'RANK', 'DENSE_RANK', 'RANK and DENSE_RANK return every tied row.', 1]],
    sql: 'SELECT dept, name, salary,\n  ROW_NUMBER() OVER w AS row_number,\n  RANK()       OVER w AS rank,\n  DENSE_RANK() OVER w AS dense_rank\nFROM employees\nWINDOW w AS (PARTITION BY dept ORDER BY salary DESC);',
    practise: ['rank-scores', 'department-top-three-salaries', 'last-person-to-fit-in-the-bus'] });

  K('second', 'sql', '🥈', 'Second-highest value', { sim: 'second',
    body: `<p>Three reliable ways. Say which you chose and why.</p>
<ul><li><code>MAX</code> below the <code>MAX</code>: simple, and returns NULL by itself.</li><li><code>SELECT DISTINCT … ORDER BY … DESC OFFSET 1 LIMIT 1</code>: easy to change to the Nth, but wrap it in a subquery to get NULL instead of no row.</li><li><code>DENSE_RANK() = 2</code>: best when you need it per group.</li></ul>
<p><b>Traps:</b> ties at the top. In Postgres, <code>ORDER BY … DESC</code> puts NULLs first unless you add <code>NULLS LAST</code>.</p>`,
    q: [['Two people share the top salary. What does ORDER BY salary DESC OFFSET 1 LIMIT 1 return?', 'The top salary again', 'The second-highest distinct salary', 'Nothing', 'Use DISTINCT, DENSE_RANK, or MAX below the MAX.', 1],
      ['Everyone earns the same. What does SELECT MAX(salary) ... WHERE salary < (SELECT MAX(salary) ...) return?', 'One row with NULL', 'No rows', 'The shared salary', 'An aggregate with no GROUP BY always returns one row.'],
      ['You now need the Nth highest per department. Which approach extends best?', 'DENSE_RANK partitioned by department', 'Nesting N MAX subqueries', 'One global OFFSET', 'Ranking per partition handles any N and ties.', 1]],
    sql: 'SELECT (\n  SELECT DISTINCT salary FROM employees\n  ORDER BY salary DESC\n  OFFSET 1 LIMIT 1\n) AS second_salary;',
    practise: ['second-highest-salary', 'nth-highest-salary'] });

  K('indexes', 'sql', '🔎', 'Indexes and query plans', {
    body: `<p>An index is a sorted copy of some columns, so Postgres can jump to matching rows instead of reading the table.</p>
<ul><li><b>Composite order:</b> equality columns first, then the range or sort column.</li><li><b>Partial:</b> <code>CREATE INDEX … WHERE status = 'pending'</code> indexes only the rows you search.</li><li><code>EXPLAIN ANALYZE</code> runs the query and shows the real plan and times.</li></ul>
<p><b>Cost:</b> every index slows writes and takes space. On a tiny table a sequential scan is often cheaper.</p>`,
    walk: [['Query: WHERE account_id = 42 AND created_at > last week ORDER BY created_at.', ['1,000,000 rows, no index']], ['Sequential scan', ['read every row', 'keep 20', 'sort them']], ['Index on (created_at, account_id)', ['walk every entry from last week', 'discard other accounts']], ['Index on (account_id, created_at)', ['jump to account 42', 'jump to last week', 'read 20 rows already in order']]],
    q: [['Which index best serves WHERE account_id = ? AND created_at > ? ORDER BY created_at?', '(account_id, created_at)', '(created_at, account_id)', '(created_at)', 'Equality first, then range and sort.', 1],
      ['What does EXPLAIN ANALYZE do that EXPLAIN does not?', 'It actually runs the query and reports real timings', 'It adds missing indexes', 'It only checks syntax', 'So wrap it in a transaction you roll back when the statement writes.'],
      ['Why not index every column?', 'Writes get slower, because each index must be kept current', 'Postgres allows only one index per table', 'Indexes make reads slower', 'Indexes trade write cost and space for read speed.', 1]],
    practise: ['rising-temperature', 'consecutive-numbers'] });

  K('transactions', 'sql', '💸', 'Transactions and isolation', {
    body: `<p><b>ACID:</b> atomic, consistent, isolated, durable.</p>
<table class="ref"><tr><th>Level (Postgres)</th><th>You get</th></tr><tr><td>Read committed (default)</td><td>each statement sees the latest committed data</td></tr><tr><td>Repeatable read</td><td>one snapshot; conflicting updates fail</td></tr><tr><td>Serializable</td><td>as if one at a time; failures must be retried</td></tr></table>
<p><b>MVCC:</b> updates write new row versions, so readers do not block writers.</p>
<p><b>Lost update:</b> two transactions read 100, both write their own total. Fix with an atomic <code>SET balance = balance + x</code>, <code>SELECT … FOR UPDATE</code>, or a higher level plus retry.</p>`,
    walk: [['Balance is 100. T1 adds 50, T2 adds 30, both at once.', ['balance = 100']], ['Both read', ['T1 sees 100', 'T2 sees 100']], ['T1 writes its total and commits', ['balance = 150']], ['T2 writes its stale total', ['balance = 130', 'the +50 is lost']], ['With SET balance = balance + amount', ['T2 waits, then adds to 150', 'balance = 180']]],
    q: [['What is a lost update?', 'One write silently overwrites another made from the same old value', 'A rollback after a crash', 'An UPDATE that matches no rows', 'Both transactions read before either wrote.', 1],
      ['What is the default isolation level in Postgres?', 'Read committed', 'Serializable', 'Repeatable read', 'Raise it only when you can retry failures.'],
      ['Under Repeatable read, two transactions update the same row. What does the second get?', 'A serialization error it should retry', 'A silent overwrite', 'A dirty read', 'The application must retry the whole transaction.', 1]],
    practise: [] });

  K('locks', 'sql', '🔒', 'Row locks and deadlocks', {
    body: `<p><b>Pessimistic:</b> <code>SELECT … FOR UPDATE</code> locks the row until commit. <b>Optimistic:</b> update with <code>WHERE version = ?</code> and retry when no row changed.</p>
<p><b>Deadlock:</b> each transaction holds what the other wants. Postgres aborts one. Prevent it by locking rows in one fixed order.</p>
<p>A constraint such as <code>CHECK (balance &gt;= 0)</code> is a last line of defence against overdraft.</p>`,
    walk: [['A pays B while B pays A.', ['two rows: A, B']], ['Each locks its sender', ['T1 holds A', 'T2 holds B']], ['Each wants the other row', ['T1 waits for B', 'T2 waits for A', 'deadlock']], ['Lock the lower id first', ['T1 holds A', 'T2 waits for A', 'T1 takes B and commits']]],
    q: [['How do you prevent a deadlock between two transfers?', 'Lock accounts in the same order every time', 'Use longer transactions', 'Add an index', 'A fixed order means no cycle can form.', 1],
      ['When does optimistic locking fit best?', 'Conflicts are rare and a retry is cheap', 'Every request hits the same row', 'You cannot retry', 'Under heavy contention, retries pile up.', 1],
      ['When is a FOR UPDATE lock released?', 'When the transaction commits or rolls back', 'When the SELECT finishes', 'After one second', 'So keep transactions short.']],
    practise: [] });

  K('schema', 'sql', '🛡️', 'Schema design', {
    body: `<p><b>Normalise</b> so each fact lives once: 1NF atomic values, 2NF and 3NF no columns that depend on only part of the key or on another non-key column.</p>
<p><b>Constraints:</b> <code>NOT NULL</code>, <code>UNIQUE</code>, <code>CHECK</code>, <code>REFERENCES</code>. Store money as integer cents or <code>numeric</code>, never float.</p>
<p><b>Denormalise</b> only for a measured read problem, and decide how the copy stays correct.</p>`,
    walk: [['One table: order, customer name, customer city.', ['repeated on every order']], ['A customer moves city', ['some rows updated, some missed', 'two truths']], ['Split customers and orders', ['city stored once', 'orders reference customers']], ['Add constraints', ['bad rows rejected by the database']]],
    q: [['Why is float a poor type for money?', 'It cannot represent many decimal fractions exactly', 'It is too small', 'It cannot be indexed', '0.1 + 0.2 is not exactly 0.3.'],
      ['When is denormalising reasonable?', 'A measured read is too slow and you can keep the copy correct', 'Always, to avoid joins', 'Never', 'It is a trade: faster reads, harder writes.', 1],
      ['The app checks an email is unique before inserting. Is a UNIQUE constraint still needed?', 'Yes, two requests can both pass the check', 'No, the check is enough', 'Only with one server', 'The database is the only place that sees all writers.', 1]],
    practise: ['delete-duplicate-emails'] });
})();
