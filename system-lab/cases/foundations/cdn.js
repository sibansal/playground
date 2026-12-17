/* Foundations · CDN & object storage — serve files from the edge, not from app servers. */
Lab.registerCase({
  id: 'cdn',
  world: 'foundations',
  title: 'CDN & object storage',
  icon: '🌍',
  stages: ['brief', 'predict', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A course platform serves videos’ thumbnails, slides and PDFs: <b>30,000 file requests/s</b> from all over the world. Today every file is streamed through your app servers, and each one only manages ~500 files/s.',
    functional: ['Download files and images (99% reads)', 'Upload new files (1% writes)'],
    nonFunctional: ['p99 latency ≤ 120ms', 'Errors ≤ 0.1%', 'Budget ~$600/month for ★★', 'Survive a cache purge after a deploy'],
    numbers: [['Peak downloads', '30,000/s'], ['App serving files', '~500/s per instance'], ['Popular files', '~90% of requests']],
  },

  predict: [
    {
      type: 'estimate',
      q: 'Serving 30,000 files/s from app servers at ~500/s each, ~70% busy. How many instances?',
      unit: 'instances', min: 1, max: 200, log: true, answer: 86, tol: 0.3,
      work: '30,000 ÷ (500 × 0.7) ≈ <b>86 instances</b> (~$5,000/month), just to copy bytes. That is the job of a CDN.',
    },
    {
      type: 'choice',
      q: 'The CDN answers 90% of downloads from its edge. Where should the other 10% (misses) go?',
      options: [
        { t: 'Straight to object storage (the CDN’s origin)', ok: true, why: 'Object storage serves files directly and scales on its own. No app servers needed for downloads.' },
        { t: 'Through the load balancer to app servers that read the file', why: 'Works, but you pay app servers to copy bytes, and a purge sends everything to them.' },
      ],
    },
    {
      type: 'choice',
      q: 'Where should uploaded files live?',
      options: [
        { t: 'In the SQL database as BLOB columns', why: 'Huge rows make backups, replicas and caches slow and expensive.' },
        { t: 'In object storage; keep only the file’s key and metadata in a database', ok: true, why: 'Object storage is cheap, durable and built for large files.' },
        { t: 'On the app server’s disk', why: 'Lost when the instance dies, and other instances cannot see it.' },
      ],
    },
    {
      type: 'choice',
      q: 'You change a file but keep the same URL. The CDN keeps serving the old one. Best fix?',
      options: [
        { t: 'Versioned URLs (e.g. <code>slides.v2.pdf</code> or a content hash)', ok: true, why: 'New content gets a new URL, so caches never serve the wrong version and old URLs can live forever.' },
        { t: 'Set the TTL to 1 second', why: 'Then the CDN barely caches anything.' },
        { t: 'Purge the whole CDN on every change', why: 'Every purge sends all traffic to your origin at once.' },
      ],
    },
  ],

  design: {
    intro: 'Stop streaming files through app servers. Put a <b>CDN</b> in front, with <b>object storage</b> as its origin. Uploads still go through the app.',
    palette: ['cdn', 'obj', 'app', 'lb'],
    start: {
      nodes: [
        { id: 'users', type: 'client', x: 80, y: 240, locked: true },
        { id: 'lb', type: 'lb', x: 420, y: 240, cfg: { n: 2 } },
        { id: 'app', type: 'app', x: 680, y: 240, cfg: { n: 20 } },
        { id: 'files', type: 'obj', x: 940, y: 240 },
      ],
      wires: [['users', 'lb'], ['lb', 'app'], ['app', 'files']],
    },
    scenario: { rps: 30000, read: 0.99, ticks: 60, edgeHit: 0.9, readStore: ['obj'], capScale: { app: 0.5 } },
    slo: { p99: 120, err: 0.001, availability: 0.999 },
    rules: ['durableWrites'],
    budget: 600,
    hints: [
      'Add a <b>CDN</b>. Wire Users → CDN, CDN → Object storage (downloads) and CDN → Load balancer (uploads).',
      'Delete the Users → Load balancer wire so everything enters through the CDN.',
      'With downloads off the app tier, a handful of app instances is plenty for 300 uploads/s.',
    ],
  },

  chaos: {
    intro: 'At <b>15s</b> a course goes viral: <b>4×</b> traffic for 15s. At <b>35s</b> a deploy purges the whole CDN cache. At <b>45s</b> an app instance crashes.',
    events: [
      { at: 15, kind: 'spike', x: 4, dur: 15, ramp: 3, label: 'Viral course: 4× traffic' },
      { at: 35, kind: 'flush', target: 'cdn', label: 'CDN purged by a deploy' },
      { at: 45, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999 },
    rules: ['durableWrites', 'noSPOF'],
    hints: [
      'After a purge, every download is a miss for a few seconds. If misses go to app servers, they melt.',
      'Uploads grow 4× during the spike too: keep enough app instances (or autoscale) for 1,200 uploads/s.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'cdn', type: 'cdn', x: 300, y: 240, cfg: { edge: true } },
      { id: 'lb', type: 'lb', x: 520, y: 360, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 360, cfg: { n: 3, auto: true } },
      { id: 'files', type: 'obj', x: 960, y: 240 },
    ],
    wires: [['users', 'cdn'], ['cdn', 'files'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'files']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'cdn', type: 'cdn', x: 300, y: 240, cfg: { edge: false } },
      { id: 'lb', type: 'lb', x: 520, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 240, cfg: { n: 30 } },
      { id: 'files', type: 'obj', x: 960, y: 240 },
    ],
    wires: [['users', 'cdn'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'files']],
  },

  debrief: {
    summary: 'Static and large content belongs in object storage behind a CDN. The edge answers most requests close to users; misses go straight to object storage, so a purge or a viral spike never reaches your app tier.',
    tradeoffs: [
      { title: 'Pull vs push CDN', a: 'Pull: the edge fetches from origin on the first miss. Zero setup, cold first request.', b: 'Push: you upload content to the CDN ahead of time. Warm, but you manage it.' },
      { title: 'Long TTL + versioned URLs vs short TTL', a: 'Versioned: cache forever, change the URL on change. Best hit ratio.', b: 'Short TTL: simple, but more misses and origin load.' },
      { title: 'Public vs signed URLs', a: 'Public: simplest and most cacheable.', b: 'Signed / expiring URLs: protect private files, still cacheable per signature.' },
      { title: 'Egress cost', a: 'CDN egress is usually cheaper than serving from your region.', b: 'Origin egress on every miss adds up: keep the hit ratio high.' },
    ],
    interview: [
      'Separate static/large content from dynamic APIs early.',
      'Draw: users → CDN → object storage for downloads; uploads via app (or pre-signed URLs straight to storage).',
      'Hit ratio math: 90% at the edge → origin sees 10%.',
      'Invalidation: versioned URLs; avoid mass purges.',
      'Mention pre-signed uploads, multi-region buckets and egress costs.',
    ],
  },

  card: {
    id: 'cdn',
    front: 'Where do files live and how are they served?',
    back: 'In object storage (cheap, durable), with only metadata in the DB. Serve through a CDN whose origin is the bucket, so misses never touch app servers. Use versioned URLs instead of purges.',
  },
});
