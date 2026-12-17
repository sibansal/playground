/* Social · News feed — fan-out on write, timeline caches, and the celebrity problem. */
Lab.registerCase({
  id: 'news-feed',
  world: 'social',
  title: 'News feed',
  icon: '📰',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Users open their home feed and see recent posts from people they follow, newest first. Opening the feed must be fast, and a new post should show up in followers’ feeds within <b>30 seconds</b>.',
    functional: ['Publish a post', 'Read your home feed (posts from people you follow)'],
    nonFunctional: ['Feed p99 ≤ 150ms', 'Errors ≤ 0.1%', 'Posts appear in feeds within 30s', 'Survive a celebrity posting'],
    numbers: [['Traffic', '20,000 req/s'], ['Feed reads', '95%'], ['Active followers per post', '~20 on average'], ['Accounts followed', '~10 active per reader']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Posts per second (20,000 req/s, 5% are posts)?',
      unit: 'posts/s', min: 10, max: 100000, log: true, answer: 1000, tol: 0.2,
      work: '20,000 × 5% = <b>1,000 posts/s</b>.',
    },
    {
      type: 'estimate',
      q: 'Fan-out on write: each post is copied into ~20 followers’ feeds. Timeline writes per second?',
      unit: 'writes/s', min: 100, max: 1000000, log: true, answer: 20000, tol: 0.2,
      work: '1,000 × 20 = <b>20,000 timeline writes/s</b>. Cheap in an in-memory timeline cache, heavy for a database.',
    },
    {
      type: 'estimate',
      q: 'Fan-out on read instead: each feed read gathers posts from ~10 followed accounts. Store reads per second for 19,000 feed reads/s?',
      unit: 'reads/s', min: 1000, max: 10000000, log: true, answer: 190000, tol: 0.25,
      work: '19,000 × 10 = <b>190,000 reads/s</b> on every refresh. That is why feeds are precomputed.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Push (fan-out on write) or pull (fan-out on read) for most users?',
      options: [
        { t: 'Push: precompute each follower’s feed when a post is made', ok: true, why: 'Reads (95%) become one cache lookup. Writes do more work, in the background.' },
        { t: 'Pull: build the feed from followees on every read', why: 'Simple writes, but every refresh fans out to many stores: slow and expensive at 19k reads/s.' },
      ],
    },
    {
      type: 'choice',
      q: 'A celebrity with 50M followers posts. Push means 50M timeline writes. Best approach?',
      options: [
        { t: 'Hybrid: push for normal accounts, pull for celebrities and merge at read time', ok: true, why: 'Followers fetch the few celebrity posts on read; nobody writes 50M timelines.' },
        { t: 'Push anyway, synchronously', why: 'The post request would take minutes.' },
        { t: 'Rate-limit celebrities', why: 'They are the reason people use the app.' },
      ],
    },
    {
      type: 'choice',
      q: 'What does a timeline entry store?',
      options: [
        { t: 'Post ids (plus a timestamp), not full posts', ok: true, why: 'Small entries; post bodies are fetched (and cached) separately and edits show up everywhere.' },
        { t: 'A full copy of the post', why: 'Edits and deletes would have to touch millions of copies.' },
      ],
    },
  ],

  design: {
    intro: 'Serve <b>19,000 feed reads/s</b> with p99 ≤ 150ms and fan each post out to followers within 30s.',
    palette: ['lb', 'app', 'cache', 'kv', 'queue', 'worker', 'sql'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }],
      wires: [],
    },
    scenario: { rps: 20000, read: 0.95, ticks: 60, fanout: 20, fanin: 10, job: true, capScale: { app: 2, worker: 2 } },
    slo: { p99: 150, err: 0.001, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 3000,
    hints: [
      'Reads: LB → App → Cache (timelines) → KV store (posts). A miss rebuilds from ~10 followees, so keep the hit rate high.',
      'Posts: App → KV store (the post) and App → Queue → Workers → Cache (push into followers’ timelines).',
      'Writing 20 timelines per post synchronously would multiply the store load by 20.',
    ],
  },

  chaos: {
    intro: 'At <b>20s</b> a celebrity posts: for 15s each fan-out job has <b>5×</b> more followers to write. At <b>45s</b> two fan-out workers crash.',
    events: [
      { at: 20, kind: 'fanout', x: 5, dur: 15, label: 'Celebrity post: 5× fan-out per job' },
      { at: 45, kind: 'kill', target: 'worker', count: 2, label: 'Two fan-out workers crashed' },
    ],
    slo: { p99: 250, err: 0.005, availability: 0.999, lag: 30 },
    rules: ['asyncWork', 'durableWrites', 'noSPOF'],
    hints: [
      'Fan-out jobs get 5× heavier: autoscale the workers or the queue lag blows past 30s.',
      'A timeline miss rebuilds from ~10 followees: keep the timeline cache big enough (L) that misses stay rare.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 14 } },
      { id: 'tl', type: 'cache', x: 760, y: 120, cfg: { n: 3, size: 'L' } },
      { id: 'posts', type: 'kv', x: 1000, y: 240, cfg: { n: 4 } },
      { id: 'q', type: 'queue', x: 760, y: 380, cfg: { n: 2 } },
      { id: 'fan', type: 'worker', x: 1000, y: 420, cfg: { n: 8, auto: true } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'tl'], ['tl', 'posts'], ['app', 'posts'], ['app', 'q'], ['q', 'fan'], ['fan', 'tl']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 290, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 500, y: 240, cfg: { n: 14 } },
      { id: 'posts', type: 'kv', x: 760, y: 240, cfg: { n: 6 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'posts']],
  },

  debrief: {
    summary: 'Reads dominate, so precompute: fan out each post to followers’ timeline caches in the background (push), keep timelines as lists of post ids, and switch to pull for celebrities (hybrid). Size workers for fan-out bursts and watch lag.',
    tradeoffs: [
      { title: 'Push vs pull', a: 'Push: instant reads, heavy writes; wasted work for inactive followers.', b: 'Pull: cheap writes, slow fan-in reads; fine for celebrities and inactive users.' },
      { title: 'Hybrid', a: 'Push for normal accounts; pull celebrity posts at read time and merge.', b: 'Threshold on follower count (e.g. > 100k) decides the path.' },
      { title: 'Ranking', a: 'Chronological: simple, cacheable, predictable.', b: 'Ranked: better engagement, needs feature lookups and a scoring service at read time.' },
      { title: 'Timeline storage', a: 'In-memory lists capped at ~800 ids per user.', b: 'Rebuild older pages from the store on demand.' },
    ],
    interview: [
      'Clarify: follow graph sizes, feed freshness, ranking or chronological.',
      'Estimate: posts/s, fan-out writes/s, fan-in reads/s; reads ≫ writes → push.',
      'Design: post → store + queue → fan-out workers → timeline cache; read → timeline cache → post cache/store.',
      'Celebrity problem → hybrid push/pull.',
      'Extras: pagination by cursor, deletes, privacy changes, inactive users.',
    ],
  },

  card: {
    id: 'news-feed',
    front: 'News feed: push or pull?',
    back: 'Push (fan-out on write) for most users: a post goes to a queue, workers append its id to followers’ timeline caches, reads are one lookup. Pull for celebrities (merge at read time) to avoid millions of writes. Timelines store ids, not posts.',
  },
});
