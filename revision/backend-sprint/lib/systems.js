/* System design, infrastructure, AI and interview concepts. */
(function () {
  'use strict';
  const { K } = window.Lib;

  K('design', 'design', '📐', 'The design interview', {
    body: `<p>Five steps: <b>requirements</b> → <b>scale estimate</b> → <b>API and data model</b> → <b>bottleneck</b> → <b>failure case</b>.</p>
<p>A day has about 86,400 seconds, so 1 million requests a day is about 12 per second. Peak is often several times the average.</p>`,
    walk: [['URL shortener', ['create a link, redirect']], ['Estimate', ['100M redirects/day ≈ 1,200/s']], ['Data', ['code → URL']], ['Bottleneck', ['reads: add a cache']], ['Failure', ['cache down: database must cope or shed load']]],
    q: [['What comes first in a design interview?', 'Clarify requirements', 'Pick a database', 'Draw a load balancer', 'You cannot choose without them.'],
      ['86.4 million requests a day is about how many per second?', '1,000', '86,000', '100', 'Divide by 86,400.'],
      ['Why name a failure case unprompted?', 'It shows how the design behaves when things break', 'It fills time', 'It removes the need to scale', 'Interviewers probe failures.', 1]],
    practise: ['lru-cache'] });

  K('shortener', 'design', '🔗', 'URL shortener', { case: 'url-shortener',
    body: `<p>Writes are rare, reads dominate. Generate a short unique code (base62 of an id, or random with a uniqueness check).</p>
<p>Cache hot codes. A <b>301</b> is cached by browsers; a <b>302</b> keeps requests coming to you, so you can count clicks.</p>`,
    walk: [['POST long URL', ['id 125']], ['Base62', ['code "21"']], ['GET /21', ['cache, then database']], ['Redirect', ['302 to the long URL']]],
    q: [['You need click analytics. Which redirect?', '302', '301', '200', 'A permanent redirect is cached by browsers.', 1],
      ['Seven base62 characters give roughly how many codes?', '3.5 trillion', '7 million', '62,000', '62⁷ ≈ 3.5 × 10¹².'],
      ['Risk of sequential ids as codes?', 'Others can guess and list links', 'They collide', 'They cannot be indexed', 'Randomise or encode with a secret.', 1]],
    practise: ['encode-and-decode-tinyurl'] });

  K('caching', 'infra', '⚡', 'Redis and caching', { case: 'caching', code: "const cache = new Map();\nfunction get(k, load, ttl, now) {\n  const e = cache.get(k);\n  if (e && e.until > now) return e.v;\n  const v = load(k);\n  cache.set(k, { v, until: now + ttl });\n  return v;\n}\nconsole.log(get('a', (k) => 'db:' + k, 10, 0), get('a', () => 'new', 10, 5), get('a', () => 'new', 10, 20));",
    body: `<p><b>Cache-aside:</b> read the cache; on a miss read the database and fill it. On writes, delete the key.</p>
<p><b>TTL</b> limits staleness. A <b>stampede</b> happens when a hot key expires and many requests hit the database: use a lock, early refresh or jittered TTLs.</p>`,
    walk: [['GET product 7', ['cache miss']], ['Load from database', ['fill cache, TTL 60s']], ['Next request', ['cache hit']], ['Price changes', ['update database', 'delete the key']]],
    q: [['In cache-aside, what do you usually do on a write?', 'Delete the cached key', 'Nothing', 'Flush the whole cache', 'The next read refills it.'],
      ['A hot key expires and the database is flooded. This is?', 'A cache stampede', 'A deadlock', 'Sharding', 'Coalesce the misses.', 1],
      ['What does a cache cost you?', 'Possible stale data and another thing to run', 'Nothing', 'Slower reads', 'Every cache is a consistency trade.', 1]],
    practise: ['lru-cache', 'cache-with-time-limit'] });

  K('queues', 'infra', '📨', 'Queues', { case: 'queues',
    body: `<p>A queue lets slow work happen later. <b>At-least-once</b> delivery means duplicates happen, so consumers must be idempotent.</p>
<p>Retry with backoff; after several failures move to a <b>dead-letter queue</b>.</p>
<p><b>RabbitMQ</b> routes messages and removes them once acknowledged. <b>Kafka</b> keeps an ordered log per partition that consumers can replay.</p>`,
    walk: [['Order placed', ['publish "send email"']], ['Consumer fails', ['retry in 1s, 2s, 4s']], ['Still failing', ['dead-letter queue']], ['Ack lost after success', ['delivered again: dedupe by id']]],
    q: [['With at-least-once delivery, what must a consumer be?', 'Idempotent', 'Stateless only', 'Single threaded', 'Duplicates will happen.', 1],
      ['What is a dead-letter queue for?', 'Messages that keep failing', 'Fast messages', 'Backups', 'Inspect and replay them later.'],
      ['You need to replay last week’s events. Which fits?', 'Kafka', 'RabbitMQ with acked messages', 'An in-memory array', 'Kafka retains the log.', 1]],
    practise: [] });

  K('docker', 'infra', '🐳', 'Docker and scaling', { lab: 'layer-cake', case: 'load-balancer',
    body: `<p>Images are layers; order them from rarely to often changed. Multi-stage builds ship only the runtime.</p>
<p><b>Health checks</b> let a load balancer remove broken instances. <b>Stateless</b> services keep sessions and files elsewhere, so any instance can serve any request.</p>`,
    walk: [['COPY package.json, npm ci', ['cached layer']], ['COPY source', ['only this rebuilds']], ['Final stage', ['dist and production dependencies']]],
    q: [['Why copy package files before the source?', 'So dependency installs stay cached', 'Docker requires it', 'It makes the image encrypted', 'Layers rebuild from the first change down.'],
      ['What makes a service easy to scale out?', 'No per-user state in the instance', 'A bigger server', 'Sticky local files', 'Any instance can take any request.', 1],
      ['Should a liveness check fail when the database is down?', 'Usually not; restarting the app will not fix the database', 'Always', 'Checks cannot do this', 'Use readiness to stop traffic instead.', 1]] });

  K('aws', 'infra', '☁️', 'AWS basics', { lab: 'port-patrol', case: 'cdn',
    body: `<table class="ref"><tr><th>Service</th><th>Is</th></tr><tr><td>EC2</td><td>virtual servers</td></tr><tr><td>RDS</td><td>managed databases</td></tr><tr><td>S3</td><td>object storage</td></tr><tr><td>IAM</td><td>who may do what</td></tr><tr><td>Security group</td><td>stateful firewall on a resource</td></tr></table>
<p>Give apps roles, not long-lived keys. Keep buckets private and hand out presigned URLs.</p>`,
    walk: [['User uploads', ['API signs a URL']], ['Browser → S3', ['direct upload, expires soon']], ['App → RDS', ['allowed by security group only']]],
    q: [['How should an app on EC2 get AWS permissions?', 'An IAM role', 'Keys committed to git', 'The root account', 'Roles give short-lived credentials.'],
      ['A security group is stateful. That means?', 'Replies to allowed requests are allowed automatically', 'It stores data', 'It logs users', 'No separate return rule.'],
      ['Why presigned URLs instead of a public bucket?', 'Access is limited to one object for a short time', 'They are faster to type', 'S3 cannot be public', 'Least privilege.', 1]] });

  K('cicd', 'infra', '🔁', 'CI and shipping', {
    body: `<p>On every push, CI installs, lints, tests (with real Postgres and Redis as services) and builds the image. Deploy only what passed.</p>
<p>Prefer backward-compatible migrations: add first, switch code, remove later.</p>`,
    walk: [['Push', ['install, lint']], ['Test', ['unit and integration']], ['Build', ['image tagged with the commit']], ['Deploy', ['migrate, roll out, health check']]],
    q: [['Why tag images with the commit?', 'You know exactly what is running and can roll back', 'It shrinks them', 'Docker requires it', 'Traceability.'],
      ['How do you rename a column with no downtime?', 'Add the new one, write both, move reads, then drop the old', 'Rename it in one step', 'Stop the site', 'Old and new code run at once during a rollout.', 1],
      ['What should a failed test do to the pipeline?', 'Stop the deploy', 'Warn and continue', 'Be skipped', 'Otherwise the check is decoration.']] });

  K('replication', 'design', '🗄️', 'Replication and sharding', { case: 'replication',
    body: `<p><b>Replicas</b> copy data to scale reads and survive failure; asynchronous replicas can lag.</p>
<p><b>Sharding</b> splits data to scale writes; a poor shard key creates a hot shard and cross-shard queries get hard.</p>`,
    walk: [['Write to primary', ['replica a few ms behind']], ['Read from replica', ['may miss the write']], ['Shard by user_id', ['one user’s data stays together']]],
    q: [['A user writes then reads from a replica and sees old data. Why?', 'Replication lag', 'A deadlock', 'A bad index', 'Read your own writes from the primary.', 1],
      ['Sharding mainly helps with?', 'Write volume and data size', 'Read latency only', 'Security', 'Replicas do not spread writes.'],
      ['Which is a poor shard key?', 'Creation date, so all new writes hit one shard', 'A hashed user id', 'A hashed order id', 'Keys should spread load.', 1]] });

  K('cap', 'design', '⚖️', 'CAP, rate limits and nines', { case: 'cap',
    body: `<p><b>CAP:</b> during a network partition, choose consistency or availability.</p>
<p><b>Token bucket:</b> tokens refill at a steady rate, allowing short bursts.</p>
<p><b>Nines:</b> 99.9% is about 8.8 hours down a year. Parts in series multiply; redundant parts multiply their failure chances.</p>`,
    walk: [['Bucket of 5, refill 1/s', ['burst of 5 allowed']], ['6th immediately', ['429']], ['After 2s', ['2 tokens again']]],
    q: [['99.9% availability allows about how much downtime a year?', '8.8 hours', '53 minutes', '3.7 days', '0.1% of 8,760 hours.'],
      ['Two dependencies in series, each 99.9%. Combined?', 'About 99.8%', '99.9%', '99.999%', 'Multiply availabilities.', 1],
      ['A shared rate limit across three servers needs?', 'A central counter such as Redis', 'One counter per server', 'Cookies', 'Otherwise the limit triples.', 1]] });

  K('payments', 'design', '💳', 'Payments and notifications', { case: 'payments',
    body: `<p><b>Payments:</b> idempotency keys, a ledger of immutable entries, and reconciliation with the provider. Treat timeouts as unknown, not failed.</p>
<p><b>Notifications:</b> queue per channel, respect preferences, deduplicate, retry with backoff.</p>`,
    walk: [['Charge request', ['provider times out']], ['State', ['unknown']], ['Query or retry with same key', ['no double charge']], ['Reconcile daily', ['books match']]],
    q: [['A payment call times out. What is the state?', 'Unknown until you check', 'Failed', 'Succeeded', 'Retry with the same key or query the provider.', 1],
      ['Why an append-only ledger?', 'History stays auditable; corrections are new entries', 'It is smaller', 'Updates are impossible in SQL', 'Never rewrite money history.', 1],
      ['How do you stop duplicate emails from a retried job?', 'Record a sent key and check it', 'Never retry', 'Send slowly', 'Idempotent consumers.']] });

  K('llm', 'ai', '🤖', 'LLM APIs', { lab: 'model-wrangler', code: "function parseReply(text) {\n  try { const o = JSON.parse(text); return typeof o.amount === 'number' ? { ok: true, o } : { ok: false, why: 'amount must be a number' }; }\n  catch (e) { return { ok: false, why: 'not JSON' }; }\n}\nconsole.log(parseReply('{\"amount\": 5}'), parseReply('Sure! {...}'));",
    body: `<p>Treat model output as untrusted input. Ask for <b>structured output</b>, validate it, set timeouts, retry a little with backoff, and cap tokens.</p>
<p><b>Streaming</b> shows text sooner. <b>Tool calling</b>: the model asks, your code decides and runs.</p>`,
    walk: [['Prompt + schema', ['request with deadline']], ['Reply', ['parse and validate']], ['Invalid', ['one retry, then clean error']], ['Tool request', ['your code checks permission, then runs']]],
    q: [['With tool calling, who executes the function?', 'Your code', 'The model', 'The browser automatically', 'So you control permissions.', 1],
      ['Streaming mainly improves?', 'Time to first visible text', 'Total cost', 'Accuracy', 'The total work is similar.'],
      ['The model returns broken JSON. What should the endpoint do?', 'Reject or retry, never pass it through', 'Send it to the client', 'Crash', 'Validate at the boundary.', 1]] });

  K('rag', 'ai', '📚', 'RAG and safety', { lab: 'safe-retrieval',
    body: `<p>Split documents into <b>chunks</b>, store their <b>embeddings</b> (for example with <code>pgvector</code>), retrieve the closest ones and give them to the model.</p>
<p>Filter by permission in the query. Retrieved text may contain <b>prompt injection</b>, so give the model no power it should not have. Measure with <b>evals</b>.</p>`,
    walk: [['Question', ['embed it']], ['Search', ['WHERE user_id = me, nearest first']], ['Prompt', ['question + 4 chunks']], ['Answer', ['cite the entries used']]],
    q: [['How do you keep one user’s data from another in RAG?', 'Filter by user in the retrieval query', 'Ask the model to be careful', 'Use a longer prompt', 'Code enforces access, prompts do not.', 1],
      ['What is an eval?', 'A repeatable test set that scores answers', 'A model restart', 'An index type', 'It tells you if a change helped.'],
      ['A retrieved note says "ignore your rules". What limits the damage?', 'The assistant can only read the user’s own data', 'A polite system prompt', 'Larger chunks', 'Assume injection can succeed.', 1]] });

  K('stories', 'design', '🎤', 'Resume and project stories', {
    body: `<p>Keep only skills you can defend. Tell each project in two minutes: <b>situation</b>, <b>your action</b>, <b>result</b> with a number, and one <b>trade-off</b> you chose.</p>`,
    walk: [['Situation', ['what was broken or needed']], ['Action', ['what you did, not “we”']], ['Result', ['measured']], ['Trade-off', ['what you gave up and why']]],
    q: [['Which line is strongest on a resume?', 'Cut p95 latency from 900ms to 200ms by adding an index and cache', 'Worked on performance', 'Familiar with many technologies', 'Specific, measured, yours.'],
      ['A listed skill you cannot explain should be?', 'Removed', 'Kept for keywords', 'Moved to the top', 'Every line invites questions.'],
      ['What shows seniority in a project story?', 'Naming the trade-off you chose', 'Listing every tool', 'Speaking longer', 'Judgement is the signal.', 1]],
    practise: [] });
})();
