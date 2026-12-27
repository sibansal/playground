/* Node.js, NestJS, API and auth concepts. */
(function () {
  'use strict';
  const { K } = window.Lib;

  K('migrations', 'node', '🚀', 'Project setup and migrations', { lab: 'boot-order',
    body: `<p>A NestJS service, Postgres in Docker Compose, and versioned migrations.</p>
<ul><li>Use a <b>health check</b> (<code>pg_isready</code>) and <code>depends_on: condition: service_healthy</code>.</li><li>Run migrations as a step before the app serves traffic.</li><li>Never edit an applied migration; add a new one.</li></ul>`,
    walk: [['docker compose up', ['db container starts', 'Postgres still initialising']], ['Health check passes', ['db: healthy']], ['Migration step runs', ['001_accounts', '002_entries']], ['API starts', ['listening on 3000']]],
    q: [['Why is "container started" not enough before the API connects?', 'Postgres may not be accepting connections yet', 'Containers have no network', 'The API starts Postgres', 'Wait for a health check.', 1],
      ['A migration already applied in production has a mistake. What do you do?', 'Write a new migration that corrects it', 'Edit the old file', 'Delete the migrations table', 'Edited history is never re-run.', 1],
      ['Where should the database password live?', 'In environment or secret config, not in the repo', 'In the Dockerfile', 'In the migration', 'Secrets stay out of code and images.']] });

  K('rest', 'api', '🧱', 'CRUD, validation and errors', { code: "function validate(body) {\n  const errors = [];\n  if (typeof body.title !== 'string' || !body.title.trim()) errors.push('title is required');\n  return errors;\n}\nconsole.log(validate({ title: '' }));",
    body: `<p>Resources are nouns; methods are verbs.</p>
<table class="ref"><tr><th>Status</th><th>Meaning</th></tr><tr><td>201</td><td>created</td></tr><tr><td>400 / 422</td><td>invalid input</td></tr><tr><td>401 / 403</td><td>not authenticated / not allowed</td></tr><tr><td>404</td><td>no such resource</td></tr><tr><td>409</td><td>conflict</td></tr><tr><td>500</td><td>our bug</td></tr></table>
<p>Validate at the edge, return one error shape, and never leak stack traces.</p>`,
    walk: [['POST /tasks with { "title": "" }', ['request arrives']], ['Validate before anything else', ['title: required']], ['Respond', ['400', '{ "error": "validation", "details": [...] }']], ['A valid body', ['insert', '201 with Location']]],
    q: [['A logged-in user asks for another user’s order they may not see. Which status?', '403 (or 404 to hide it exists)', '401', '200 with an empty body', '401 means you are not authenticated.', 1],
      ['Which method is not idempotent by definition?', 'POST', 'PUT', 'DELETE', 'Repeating a PUT or DELETE leaves the same state.'],
      ['Why keep one error format across the API?', 'Clients can handle every failure the same way', 'It makes errors impossible', 'HTTP requires it', 'Consistency is part of the contract.']] });

  K('eventloop', 'node', '🎼', 'Event loop', { lab: 'loop-conductor', code: "setTimeout(() => console.log('timeout'), 0);\nPromise.resolve().then(() => console.log('promise'));\nconsole.log('sync');",
    body: `<p>Your JavaScript runs on one thread. Synchronous code finishes first, then queued callbacks run.</p>
<p>After each callback Node drains the <code>process.nextTick</code> queue, then promise microtasks. Phases then include timers, poll (I/O) and check (<code>setImmediate</code>).</p>
<p><b>Trap:</b> a long CPU loop blocks every request.</p>`,
    walk: [['Inside a file-read callback you schedule four things.', ['timeout, immediate, then, nextTick']], ['Stack empties', ['nextTick runs first']], ['Microtasks', ['promise callback']], ['Check phase', ['setImmediate']], ['Next turn, timers', ['setTimeout']]],
    q: [['What runs first after the current synchronous code in a CommonJS script?', 'process.nextTick callbacks', 'setTimeout 0 callbacks', 'setImmediate callbacks', 'nextTick is drained before promise microtasks.'],
      ['One request runs a 2-second CPU loop. What happens to other requests?', 'They wait, because the loop is blocked', 'They run on other threads automatically', 'They fail immediately', 'Move CPU work to a worker thread or another service.', 1],
      ['Inside an I/O callback, which runs first?', 'setImmediate', 'setTimeout 0', 'It is random', 'The check phase follows poll.']],
    practise: ['sleep', 'add-two-promises'] });

  K('async', 'node', '⏳', 'Async patterns', { code: "const ok = Promise.resolve(1);\nconst bad = Promise.reject(new Error('nope'));\nPromise.allSettled([ok, bad]).then((r) => console.log(r.map((x) => x.status)));",
    body: `<p><code>Promise.all</code> rejects on the first failure. <code>allSettled</code> waits for every result.</p>
<p>Awaiting in a loop runs one at a time; starting all at once may overload a dependency, so limit concurrency.</p>
<p>An unhandled rejection crashes modern Node by default.</p>`,
    walk: [['Three calls: 100ms, 50ms (fails), 200ms', ['start all']], ['Promise.all', ['rejects at 50ms', 'other calls keep running']], ['allSettled', ['resolves at 200ms', 'fulfilled, rejected, fulfilled']]],
    q: [['One of three promises in Promise.all rejects. What happens to the others?', 'They keep running; their results are ignored', 'They are cancelled', 'Promise.all waits for them', 'Promises have no built-in cancellation.', 1],
      ['When do you choose allSettled?', 'Each result matters even if some fail', 'Any failure should stop everything', 'You need the fastest result', 'It never rejects.', 1],
      ['for (const id of ids) await fetchUser(id) runs the calls how?', 'One after another', 'All at once', 'In random order', 'Use Promise.all with a concurrency limit.']],
    practise: ['promise-time-limit', 'execute-asynchronous-functions-in-parallel'] });

  K('streams', 'node', '🚰', 'Streams, workers and leaks', { lab: 'pipe-dream',
    body: `<p>Streams process data in chunks. <code>write()</code> returning <code>false</code> means wait for <code>drain</code>; <code>pipeline()</code> handles that and cleans up on errors.</p>
<p><b>Worker threads</b> are for CPU work; I/O is already asynchronous.</p>
<p><b>Common leaks:</b> unbounded caches, listeners never removed, timers never cleared.</p>`,
    walk: [['Source 100 MB/s, sink 20 MB/s', ['buffer empty']], ['Ignore write() = false', ['buffer grows 80 MB every second']], ['Respect backpressure', ['source pauses at the high-water mark', 'memory stays flat']]],
    q: [['What is backpressure?', 'The consumer telling the producer to slow down', 'A memory leak', 'A network error', 'It keeps buffers bounded.'],
      ['Which work belongs on a worker thread?', 'Heavy CPU such as image resizing', 'A database query', 'Reading a file', 'I/O does not block the loop.', 1],
      ['Memory grows until restart and there is an in-process cache with no limit. Fix?', 'Bound it with size or TTL eviction', 'Add more RAM', 'Call garbage collection', 'An unbounded map is a leak.', 1]],
    practise: ['debounce', 'event-emitter'] });

  K('nest', 'node', '🏃', 'NestJS structure', { lab: 'request-relay',
    body: `<p><b>Modules</b> group features. <b>Providers</b> are injected, which makes them easy to replace in tests.</p>
<p>Request order: middleware → guards → interceptors (before) → pipes → handler → interceptors (after). Exception filters catch what is thrown.</p>`,
    walk: [['POST /transfers', ['middleware: request id']], ['Guard', ['token valid?']], ['Pipe', ['body validated and typed']], ['Handler', ['calls TransferService']], ['Interceptor after', ['logs duration']]],
    q: [['Which runs first?', 'Guard', 'Pipe', 'Handler', 'Guards decide whether the request may proceed.'],
      ['Why inject a repository instead of creating it inside the service?', 'You can replace it in tests and change it in one place', 'It runs faster', 'TypeScript requires it', 'That is the point of dependency injection.', 1],
      ['Where should consistent error formatting live?', 'An exception filter', 'Every controller method', 'A pipe', 'One place catches all errors.']],
    practise: [] });

  K('apidesign', 'api', '📖', 'Pagination and versioning', { lab: 'page-turner',
    body: `<p><b>Offset</b> pagination shifts when rows are inserted and slows on deep pages. <b>Cursor</b> pagination asks for rows after the last one seen, using a unique sort key such as <code>(created_at, id)</code>.</p>
<p><b>Versioning:</b> adding optional fields is safe; renaming or removing needs a new version or a transition.</p>`,
    walk: [['Page 1 returns rows 6, 5, 4', ['newest first']], ['Rows 7, 8 and 9 arrive', ['table grows at the top']], ['OFFSET 3', ['returns 6, 5, 4 again']], ['WHERE (created_at, id) < cursor', ['returns 3, 2, 1']]],
    q: [['Why must a cursor key be unique?', 'Ties can cause skipped or repeated rows', 'Indexes need uniqueness', 'HTTP requires it', 'Add the id as a tie-breaker.', 1],
      ['Which change breaks existing clients?', 'Renaming a response field', 'Adding an optional field', 'Adding an endpoint', 'Clients read fields by name.'],
      ['What can offset pagination do that a simple cursor cannot?', 'Jump straight to page 40', 'Stay correct under inserts', 'Use an index', 'That convenience is the trade-off.', 1]],
    practise: [] });

  K('idempotency', 'api', '🌩️', 'Idempotency and concurrency', { lab: 'transfer-storm',
    body: `<p>Clients retry after timeouts, so a payment endpoint must be safe to call twice.</p>
<p>The client sends an <code>Idempotency-Key</code>. Store it with a unique constraint <b>in the same transaction</b> as the effect, and return the stored response on repeats.</p>
<p>Put the balance rule in the write: <code>UPDATE … WHERE balance &gt;= amount</code>.</p>`,
    walk: [['POST /transfers, key k1', ['debit and save k1 in one transaction']], ['Response is lost', ['client times out']], ['Client retries with k1', ['unique key already there']], ['Return the first result', ['money moved once']]],
    q: [['Why save the key in the same transaction as the debit?', 'A crash cannot leave one without the other', 'It is faster', 'Keys expire otherwise', 'Atomicity is the point.', 1],
      ['Keys kept only in server memory fail when?', 'A retry reaches another instance or the server restarts', 'The key is long', 'Traffic is low', 'State must be shared and durable.', 1],
      ['An integration test should use what for this?', 'A real database and concurrent requests', 'A mocked balance', 'One request only', 'Races do not appear against mocks.']],
    practise: [] });

  K('auth', 'api', '🗝️', 'Authentication and authorisation', { lab: 'vault-keeper',
    body: `<p><b>Sessions</b> are stored server side and easy to revoke. <b>JWTs</b> are signed, readable by anyone, and hard to revoke before expiry.</p>
<p>Hash passwords with bcrypt or Argon2. Keep access tokens short-lived and rotate refresh tokens. Check roles and ownership on the server.</p>`,
    walk: [['Login', ['verify password hash']], ['Issue tokens', ['access: 15 min', 'refresh: rotated']], ['Request', ['verify signature and expiry', 'check role and ownership']], ['Refresh token reused', ['revoke the session']]],
    q: [['Is the payload of a signed JWT secret?', 'No, anyone holding it can read it', 'Yes, it is encrypted', 'Only over HTTP', 'Signing proves origin, it does not hide.'],
      ['You must log a user out immediately. Which is easier?', 'Server-side sessions', 'Long-lived JWTs', 'Neither can', 'Delete the session row.', 1],
      ['Why is a fast hash such as SHA-256 wrong for passwords?', 'Attackers can try billions of guesses', 'It is reversible', 'It needs a key', 'Password hashes are deliberately slow and salted.', 1]],
    practise: [] });
})();
