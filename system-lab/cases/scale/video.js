/* Heavy scale · Video streaming — CDN for segments, a transcoding pipeline for uploads. */
Lab.registerCase({
  id: 'video',
  world: 'scale',
  title: 'Video streaming',
  icon: '🎬',
  stages: ['brief', 'estimate', 'api', 'design', 'chaos', 'debrief', 'recap'],

  brief: {
    lead: 'A video platform: viewers stream videos as small <b>segments</b> (a few seconds each), and creators upload new videos that must be transcoded into several qualities. Bandwidth is the biggest bill.',
    functional: ['Stream videos (adaptive quality)', 'Upload a video', 'Transcode each upload into 5 renditions'],
    nonFunctional: ['Segment p99 ≤ 100ms', 'Errors ≤ 0.1%', 'New videos playable within 5 minutes', 'Survive a premiere'],
    numbers: [['Segment requests', '50,000/s'], ['Uploads', '~10/s'], ['Popular content', '~95% of views'], ['Transcode', '~60s per video per worker']],
  },

  estimate: [
    {
      type: 'estimate',
      q: 'Egress at 50,000 segment requests/s × 1 MB each, in GB/s?',
      unit: 'GB/s', min: 1, max: 1000, log: true, answer: 50, tol: 0.25,
      work: '50,000 × 1 MB = <b>50 GB/s</b> (~400 Gbit/s). Only a CDN with edges everywhere can serve that.',
    },
    {
      type: 'estimate',
      q: 'With a 95% CDN hit ratio, how much egress still comes from your origin, in GB/s?',
      unit: 'GB/s', min: 0.1, max: 100, log: true, answer: 2.5, tol: 0.25,
      work: '50 × 5% = <b>2.5 GB/s</b> from object storage. Every point of hit ratio is real money.',
    },
    {
      type: 'estimate',
      q: 'Transcode workers for 10 uploads/s if each worker finishes ~2 videos/s (in parallel), ~70% busy?',
      unit: 'workers', min: 1, max: 50, step: 1, answer: 7, accept: [6, 9],
      work: '10 ÷ (2 × 0.7) ≈ <b>7 workers</b>. Premieres bring upload bursts too: autoscale on queue lag.',
    },
  ],

  api: [
    {
      type: 'choice',
      q: 'Why split videos into short segments at several bitrates (HLS/DASH)?',
      options: [
        { t: 'The player switches quality per segment as bandwidth changes, and segments cache well at the CDN', ok: true, why: 'Adaptive bitrate streaming: no buffering on a weak network, sharp video on a strong one.' },
        { t: 'To make files smaller in total', why: 'Several renditions use more storage, not less.' },
      ],
    },
    {
      type: 'choice',
      q: 'Where do segment requests go?',
      options: [
        { t: 'CDN → object storage (origin). App servers never stream bytes.', ok: true, why: 'Streaming through app servers costs ~200 req/s per instance; the CDN is built for it.' },
        { t: 'LB → app → object storage', why: 'You would need hundreds of app servers to copy bytes.' },
      ],
    },
    {
      type: 'order',
      q: 'Order the upload pipeline.',
      items: ['Upload original to object storage', 'Record video metadata', 'Enqueue a transcode job', 'Workers write 5 renditions', 'Mark the video playable'],
    },
  ],

  design: {
    intro: 'Stream <b>50,000 segments/s</b> (p99 ≤ 100ms) and transcode <b>10 uploads/s</b> within 5 minutes. App servers manage only ~200 segment requests/s each.',
    palette: ['cdn', 'obj', 'lb', 'app', 'kv', 'queue', 'worker'],
    start: {
      nodes: [{ id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers + creators', locked: true }],
      wires: [],
    },
    scenario: { rps: 50000, read: 0.9998, ticks: 60, edgeHit: 0.95, readStore: ['obj'], job: true, jobMs: 60000, fanout: 5, workerStore: true, capScale: { app: 0.2, worker: 0.02 } },
    slo: { p99: 100, err: 0.001, availability: 0.999, lag: 300 },
    rules: ['asyncWork', 'durableWrites'],
    budget: 1500,
    hints: [
      'Viewing: Users → CDN → Object storage. The CDN answers ~95% at the edge.',
      'Uploads: CDN → LB → App → Object storage (original) + KV store (metadata) + Queue → Workers → Object storage (renditions).',
      'Each transcode takes ~60s; workers run ~2 at a time each, so 10 uploads/s needs ~7 workers.',
    ],
  },

  chaos: {
    intro: 'A premiere at <b>15s</b>: <b>3×</b> traffic and uploads for 20s. At <b>40s</b> two transcode workers crash.',
    events: [
      { at: 15, kind: 'spike', x: 3, dur: 20, ramp: 4, label: 'Premiere: 3× traffic' },
      { at: 40, kind: 'kill', target: 'worker', count: 2, label: 'Two transcode workers crashed' },
    ],
    slo: { p99: 120, err: 0.005, availability: 0.999, lag: 300 },
    rules: ['asyncWork', 'durableWrites', 'noSPOF'],
    hints: [
      'The CDN and object storage scale on their own; the app tier and workers do not.',
      'Autoscale transcode workers on backlog so new videos stay within 5 minutes.',
    ],
  },

  reference: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers + creators' },
      { id: 'cdn', type: 'cdn', x: 290, y: 240, cfg: { edge: true } },
      { id: 'lb', type: 'lb', x: 500, y: 380, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 710, y: 380, cfg: { n: 2 } },
      { id: 'meta', type: 'kv', x: 930, y: 500, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 930, y: 300, cfg: { n: 2 } },
      { id: 'tx', type: 'worker', x: 1150, y: 300, cfg: { n: 7, auto: true } },
      { id: 'blobs', type: 'obj', x: 1150, y: 120 },
    ],
    wires: [['users', 'cdn'], ['cdn', 'blobs'], ['cdn', 'lb'], ['lb', 'app'], ['app', 'blobs'], ['app', 'meta'], ['app', 'q'], ['q', 'tx'], ['tx', 'blobs']],
  },
  naive: {
    nodes: [
      { id: 'users', type: 'client', x: 80, y: 240, label: 'Viewers + creators' },
      { id: 'lb', type: 'lb', x: 300, y: 240, cfg: { n: 2 } },
      { id: 'app', type: 'app', x: 520, y: 240, cfg: { n: 40 } },
      { id: 'meta', type: 'kv', x: 760, y: 380, cfg: { n: 3 } },
      { id: 'q', type: 'queue', x: 760, y: 120, cfg: { n: 2 } },
      { id: 'tx', type: 'worker', x: 980, y: 120, cfg: { n: 8 } },
      { id: 'blobs', type: 'obj', x: 980, y: 300 },
    ],
    wires: [['users', 'lb'], ['lb', 'app'], ['app', 'blobs'], ['app', 'meta'], ['app', 'q'], ['q', 'tx'], ['tx', 'blobs']],
  },

  debrief: {
    summary: 'Two separate systems: a read path where a CDN serves segmented, multi-bitrate video straight from object storage, and a write path where uploads flow through a queue to transcode workers. Egress cost and CDN hit ratio dominate the economics.',
    tradeoffs: [
      { title: 'Transcode everything vs on demand', a: 'All renditions up front: instant playback at any quality, more storage and compute.', b: 'Popular-only or just-in-time: cheaper for the long tail, slower first view.' },
      { title: 'Own CDN vs third-party', a: 'Own edge (or ISP-embedded caches): cheaper at giant scale.', b: 'Commercial CDN: no ops, pay per GB.' },
      { title: 'Segment length', a: 'Short (2s): faster quality switches and start, more requests.', b: 'Long (6–10s): fewer requests, slower adaptation.' },
      { title: 'Chunked parallel transcoding', a: 'Split the video into chunks and transcode in parallel: much faster for long videos.', b: 'One worker per video: simpler, slower.' },
    ],
    interview: [
      'Clarify: views vs uploads, video lengths, qualities, global audience, live vs VOD.',
      'Estimate egress (GB/s) and storage per day; show CDN hit ratio impact on cost.',
      'Read path: player → CDN → object storage; manifest + segments; ABR.',
      'Write path: upload (resumable, pre-signed) → queue → transcode (chunked) → renditions → mark playable.',
      'Extras: thumbnails, DRM, view counts via stream aggregation, regional replication.',
    ],
  },

  card: {
    id: 'video',
    front: 'Video streaming: the two paths?',
    back: 'Read: player fetches a manifest, then short segments at an adaptive bitrate from a CDN whose origin is object storage. Write: resumable upload to storage → queue → (chunked) transcode workers → renditions → playable. CDN hit ratio drives cost.',
  },
});
