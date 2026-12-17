/* Classic · Pastebin / file share — blobs in object storage, metadata in a key-value store, reads at the edge. */
Lab.registerCase({
  id: 'pastebin',
  world: 'classic',
  title: 'Pastebin / file share',
  icon: '📋',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'Build a service where anyone can paste text or upload a file (up to 10 MB) and share a link like <code>pb.io/k3J9xQ</code>. Pastes are read far more than they are written, and expire after a chosen time.',
    functional: ['Create a paste or file, get a short link', 'Open a link to read the content', 'Pastes expire (1 hour to never)'],
    nonFunctional: ['p99 ≤ 100ms', 'Errors ≤ 0.1%', 'Nothing lost once created', 'Links never collide'],
    numbers: [['New pastes', '~250/s at peak'], ['Reads : writes', '20 : 1'], ['Average size', '100 KB'], ['Keep for', 'up to 5 years']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Peak <b>reads</b> per second (250 writes/s, 20 reads per write)?',
      unit: 'reads/s', min: 10, max: 100000, log: true, answer: 5000, tol: 0.3,
      work: '250 × 20 = <b>5,000 reads/s</b>.',
    },
    {
      type: 'estimate',
      q: 'Storage per <b>day</b> at ~250 pastes/s × 100 KB (assume peak all day, as an upper bound)?',
      unit: 'TB/day', min: 0.1, max: 100, log: true, answer: 2.2, tol: 0.35,
      work: '250 × 86,400 ≈ 21.6M pastes × 100 KB ≈ <b>2.2 TB/day</b>. Years of that is petabytes: object storage, not a database.',
    },
    {
      type: 'estimate',
      q: 'Read <b>bandwidth</b> at 5,000 reads/s × 100 KB, in GB/s?',
      unit: 'GB/s', min: 0.01, max: 100, log: true, answer: 0.5, tol: 0.35,
      work: '5,000 × 100 KB = 500 MB/s ≈ <b>0.5 GB/s</b> (~4 Gbit/s). Serve it from a CDN, not your app servers.',
    },
  ],

  api: [
    {
      type: 'multi',
      q: 'Which endpoints does v1 need?',
      options: [
        { t: '<code>POST /pastes {content, expiresIn}</code> → <code>{key}</code>', ok: true },
        { t: '<code>GET /{key}</code> → content', ok: true },
        { t: '<code>GET /pastes?q=…</code> full-text search', why: 'Nice later, but a whole search system. Out of scope.' },
      ],
      why: 'Create and read. Expiry is a field, not an endpoint.',
    },
    {
      type: 'choice',
      q: 'Where does a 100 KB paste body go?',
      options: [
        { t: 'Object storage, keyed by the paste key', ok: true, why: 'Cheap, durable, made for blobs, and a CDN can serve it directly.' },
        { t: 'A TEXT column in SQL', why: 'Big rows slow backups, replication and caches. Reads become heavy queries.' },
      ],
    },
    {
      type: 'choice',
      q: 'How do expired pastes disappear?',
      options: [
        { t: 'Check expiry on read and return 404; a background job (or a bucket lifecycle rule) deletes later', ok: true, why: 'Reads never serve expired content, and deletion happens off the request path.' },
        { t: 'Scan every paste on every request', why: 'Billions of rows per request.' },
        { t: 'Never delete anything', why: 'Storage grows forever and users expect expiry to mean gone.' },
      ],
    },
  ],

  design: {
    intro: 'Serve <b>5,000 reads/s</b> of 100 KB pastes with p99 ≤ 100ms. Pastes must survive restarts and keys must never collide.',
    palette: ['cdn', 'obj', 'kv', 'idgen', 'app', 'lb', 'sql', 'cache'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }],
      wires: [],
    },
    scenario: { rps: 5000, read: 0.95, ticks: 60, edgeHit: 0.7, readStore: ['obj'], capScale: { sql: 0.2 } },
    slo: { p99: 100, err: 0.001, availability: 0.999 },
    rules: ['uniqueIds', 'durableWrites'],
    budget: 1100,
    hints: [
      'Reads: Users → CDN → Object storage. Most reads never reach your servers.',
      'Writes: CDN → Load balancer → App, and the app writes the body to Object storage and metadata to a Key-value store.',
      'Wire an <b>ID generator</b> to the app for collision-free keys.',
    ],
  },

  chaos: {
    intro: 'A paste goes viral at <b>15s</b>: <b>5×</b> traffic for 20s. At <b>40s</b> an app instance crashes.',
    events: [
      { at: 15, kind: 'spike', x: 5, dur: 20, ramp: 4, label: 'Viral paste: 5× traffic' },
      { at: 40, kind: 'kill', target: 'app', count: 1, label: 'App instance crashed' },
    ],
    slo: { p99: 150, err: 0.005, availability: 0.999 },
    rules: ['uniqueIds', 'durableWrites', 'noSPOF'],
    hints: [
      'Writes grow 5× too: 1,250 creates/s for 20 seconds. Autoscale the app.',
      'Every hop needs a spare: LB, app, ID generator.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'cdn', type: 'cdn', x: 300, y: 240, cfg: { edge: true } },
      { id: 'lb', type: 'lb', x: 520, y: 380, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 740, y: 380, cfg: { n: 2, auto: true } },
      { id: 'ids', type: 'idgen', x: 960, y: 500, cfg: { n: 2 } },
      { id: 'meta', type: 'kv', x: 960, y: 380, cfg: { n: 3 } },
      { id: 'blobs', type: 'obj', x: 960, y: 200 },
    ],
    wires: [['users', 'cdn'], ['cdn', 'blobs'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'ids'], ['app', 'meta'], ['app', 'blobs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 8 } },
      { id: 'ids', type: 'idgen', x: 740, y: 380, cfg: { n: 2 } },
      { id: 'db', type: 'sql', x: 740, y: 240, cfg: { replicas: 1, shards: 1 } },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'ids'], ['app', 'db']],
  },

  debrief: {
    summary: 'Split content from metadata: bodies in object storage, a small record (key, owner, expiry) in a key-value store. Serve reads from a CDN in front of the bucket, so app servers only handle creates. IDs from a generator; expiry enforced on read and cleaned up in the background.',
    tradeoffs: [
      { title: 'Upload through the app vs pre-signed URLs', a: 'Through the app: simple, the app validates the body, but it carries every byte.', b: 'Pre-signed URL: the client uploads straight to storage; the app only signs. Scales better.' },
      { title: 'Expiry: lazy vs active', a: 'Lazy: 404 on read past expiry, delete in batches later. Cheap.', b: 'Active: timers per paste. Precise, but many timers to manage.' },
      { title: 'Random keys vs counter keys', a: 'Random (base62, 8 chars): unguessable, needs a collision check.', b: 'Counter / ID ranges: never collide, but guessable. Use for public pastes only.' },
      { title: 'Dedupe identical content', a: 'Hash the body and store it once: saves space.', b: 'Store every paste separately: simpler deletes and expiry.' },
    ],
    interview: [
      'Clarify: size limits, expiry, public vs private, read:write ratio.',
      'Estimate: 5k reads/s, ~0.5 GB/s egress, ~2 TB/day upper bound → object storage + CDN.',
      'API: POST /pastes → key; GET /{key}.',
      'Design: CDN → bucket for reads; LB → app → (ID gen, KV metadata, bucket) for writes.',
      'Extras: expiry cleanup job, pre-signed uploads, abuse limits, private pastes with signed URLs.',
    ],
  },

  card: {
    id: 'pastebin',
    front: 'Pastebin in one breath?',
    back: 'Bodies in object storage; key/owner/expiry metadata in a KV store; keys from an ID generator. Reads: CDN → bucket (app never sees them). Writes: LB → app. Expiry checked on read, deleted by a background job or lifecycle rule.',
  },
});
