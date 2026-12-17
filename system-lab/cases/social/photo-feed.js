/* Social · Photo sharing feed — upload pipeline, background thumbnails, images from the edge. */
Lab.registerCase({
  id: 'photo-feed',
  world: 'social',
  title: 'Photo sharing feed',
  icon: '📸',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'People upload photos and scroll a feed of images from friends. Each upload needs thumbnails in 3 sizes (<b>~1.5s</b> of CPU). Scrolling must stay smooth, and images come from all over the world.',
    functional: ['Upload a photo', 'Generate 3 thumbnail sizes', 'Scroll a feed of photos'],
    nonFunctional: ['p99 ≤ 150ms', 'Errors ≤ 0.1%', 'Thumbnails ready within 20s', 'Originals never lost'],
    numbers: [['Traffic', '15,000 req/s'], ['Uploads', '2% (300/s)'], ['Images served from the CDN', '~85%'], ['One thumbnail worker', '~30 photos/s']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Thumbnail workers needed for 300 uploads/s at ~30/s each, ~70% busy?',
      unit: 'workers', min: 1, max: 100, step: 1, answer: 14, accept: [13, 16],
      work: '300 ÷ (30 × 0.7) ≈ <b>14 workers</b>.',
    },
    {
      type: 'estimate',
      q: 'Storage per day: 300 uploads/s × 2 MB original (thumbnails are small), in TB?',
      unit: 'TB/day', min: 1, max: 1000, log: true, answer: 52, tol: 0.3,
      work: '300 × 86,400 ≈ 26M photos × 2 MB ≈ <b>52 TB/day</b> at peak rate. Object storage with lifecycle tiers.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'How does a 2 MB upload get to storage most efficiently?',
      options: [
        { t: 'The app returns a pre-signed URL; the phone uploads straight to object storage', ok: true, why: 'App servers never carry the bytes. (In this simulation the app writes it, to keep the canvas small.)' },
        { t: 'Stream every byte through the app servers', why: 'Works, but app servers spend their time copying bytes.' },
      ],
    },
    {
      type: 'choice',
      q: 'When should the feed show a new photo?',
      options: [
        { t: 'Right away with a placeholder (or once thumbnails are ready, which takes seconds)', ok: true, why: 'Resizing is async. The post record exists immediately; the images fill in.' },
        { t: 'Only after the upload request finishes resizing', why: 'Users wait 1.5s+ on every upload, longer under load.' },
      ],
    },
    {
      type: 'multi',
      q: 'What goes in the photo’s metadata record?',
      options: [
        { t: 'photo id, owner id, created time', ok: true },
        { t: 'object keys for the original and each thumbnail', ok: true },
        { t: 'the image bytes', why: 'Bytes live in object storage; the record points to them.' },
      ],
    },
  ],

  design: {
    intro: 'Serve the feed and images at <b>15,000 req/s</b> (p99 ≤ 150ms), and make thumbnails for <b>300 uploads/s</b> in the background.',
    palette: ['cdn', 'lb', 'app', 'cache', 'kv', 'obj', 'queue', 'worker'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, locked: true }],
      wires: [],
    },
    scenario: { rps: 15000, read: 0.98, ticks: 60, edgeHit: 0.85, job: true, jobMs: 1500, workerStore: true, capScale: { worker: 0.3, app: 1.5 } },
    slo: { p99: 150, err: 0.001, availability: 0.999, lag: 20 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 2200,
    hints: [
      'Users → CDN → LB → App. The CDN serves ~85% of requests (images).',
      'Feed reads: App → Cache → KV store (photo records).',
      'Uploads: App → Object storage (original) + KV (record) + Queue → Workers → Object storage (thumbnails).',
    ],
  },

  chaos: {
    intro: 'Holiday morning at <b>15s</b>: <b>3×</b> traffic and uploads for 20s. At <b>40s</b> two thumbnail workers crash.',
    events: [
      { at: 15, kind: 'spike', x: 3, dur: 20, ramp: 5, label: 'Holiday: 3× traffic and uploads' },
      { at: 40, kind: 'kill', target: 'worker', count: 2, label: 'Two workers crashed' },
    ],
    slo: { p99: 200, err: 0.005, availability: 0.999, lag: 20 },
    rules: ['asyncWork', 'durableWrites', 'noSPOF'],
    hints: [
      'Autoscale both the app tier and the thumbnail workers.',
      'The queue absorbs the burst; lag only matters if workers never catch up.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'cdn', type: 'cdn', x: 280, y: 240, cfg: { edge: true } },
      { id: 'lb', type: 'lb', x: 480, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 680, y: 240, cfg: { n: 3, auto: true } },
      { id: 'cache', type: 'cache', x: 900, y: 100, cfg: { n: 2, size: 'M' } },
      { id: 'meta', type: 'kv', x: 1120, y: 180, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 900, y: 400, cfg: { n: 2 } },
      { id: 'thumbs', type: 'worker', x: 1120, y: 420, cfg: { n: 14, auto: true } },
      { id: 'blobs', type: 'obj', x: 1340, y: 300 },
    ],
    wires: [['users', 'cdn'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'cache'], ['cache', 'meta'], ['app', 'meta'], ['app', 'blobs'], ['app', 'q'], ['q', 'thumbs'], ['thumbs', 'blobs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240 },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 12 } },
      { id: 'meta', type: 'kv', x: 760, y: 140, cfg: { n: 3 } },
      { id: 'thumbs', type: 'worker', x: 760, y: 340, cfg: { n: 16 } },
      { id: 'blobs', type: 'obj', x: 1000, y: 240 },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'meta'], ['app', 'blobs'], ['app', 'thumbs'], ['thumbs', 'blobs']],
  },

  debrief: {
    summary: 'Split the upload pipeline from the read path. Uploads land in object storage (ideally via pre-signed URLs), a record goes in a KV store, and a queue feeds thumbnail workers. Reads come mostly from the CDN; feed metadata from a cache.',
    tradeoffs: [
      { title: 'Resize on upload vs on demand', a: 'On upload: predictable reads, wasted work for photos nobody views.', b: 'On demand at the edge (image CDN): no pipeline, first view is slower.' },
      { title: 'Pre-signed upload vs through the app', a: 'Pre-signed: app never sees bytes; needs a “finished upload” callback/event.', b: 'Through the app: simpler validation, expensive at scale.' },
      { title: 'Storage tiers', a: 'Hot tier for recent photos.', b: 'Infrequent-access/cold tiers for old originals: much cheaper.' },
    ],
    interview: [
      'Clarify upload size/rate, sizes needed, feed type, global users.',
      'Upload: pre-signed URL → bucket → event → queue → thumbnail workers → bucket; record in KV.',
      'Read: CDN for images; feed service → cache → metadata store.',
      'Scale workers on queue lag; idempotent jobs; dead-letter bad images.',
      'Extras: dedupe by hash, moderation step in the pipeline, storage tiers.',
    ],
  },

  card: {
    id: 'photo-feed',
    front: 'Photo upload pipeline?',
    back: 'Client uploads to object storage (pre-signed URL); a record goes to a KV store; an event/queue drives thumbnail workers that write back to storage. Reads: CDN for images, cache + KV for the feed. Scale workers on lag.',
  },
});
