/* System Lab — worlds and case registry. Case content lives in one file per case, loaded when opened. */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  Lab.WORLDS = [
    { id: 'foundations', name: 'Foundations', icon: '🧱', blurb: 'The building blocks every design reuses.' },
    { id: 'classic', name: 'Classic cases', icon: '🔗', blurb: 'The interview favourites, end to end.' },
    { id: 'social', name: 'Social & real-time', icon: '💬', blurb: 'Feeds, chat and live updates at scale.' },
    { id: 'scale', name: 'Heavy scale', icon: '🚀', blurb: 'Video, search, crawling and telemetry.' },
    { id: 'correct', name: 'Correctness-critical', icon: '🔐', blurb: 'Money, inventory and consensus.' },
  ];

  // A case without a file yet can be listed with { id, world, title, tag, soon: true }.
  const live = (world, id, title, tag) => ({ id, world, title, tag, file: 'cases/' + world + '/' + id + '.js' });

  Lab.CASES = [
    live('foundations', 'load-balancer', 'Load balancing', 'Horizontal scaling'),
    live('foundations', 'caching', 'Caching', 'Hit ratio, TTL, invalidation'),
    live('foundations', 'replication', 'DB replication', 'Read replicas, lag'),
    live('foundations', 'sharding', 'Sharding', 'Partition keys, hot shards'),
    live('foundations', 'queues', 'Queues & async work', 'Backpressure, retries'),
    live('foundations', 'cdn', 'CDN & object storage', 'Edge caching'),
    live('foundations', 'cap', 'Consistency & CAP', 'Partitions you trigger'),
    live('foundations', 'rate-limit', 'Rate limiting', 'Token bucket'),
    live('foundations', 'nines', 'Availability math', 'Nines and redundancy'),
    live('classic', 'url-shortener', 'URL shortener', 'Read-heavy, unique IDs'),
    live('classic', 'pastebin', 'Pastebin / file share', 'Object storage + CDN'),
    live('classic', 'rate-limiter-svc', 'Rate limiter service', 'Distributed counters'),
    live('classic', 'id-generator', 'Unique ID generator', 'Snowflake-style IDs'),
    live('classic', 'notifications', 'Notification system', 'Fan-out queues'),
    live('classic', 'typeahead', 'Typeahead', 'Precompute + edge cache'),
    live('social', 'news-feed', 'News feed', 'Push vs pull fan-out'),
    live('social', 'chat', 'Chat app', 'WebSockets, ordering'),
    live('social', 'photo-feed', 'Photo sharing feed', 'Upload pipeline'),
    live('social', 'leaderboard', 'Leaderboard', 'Sorted sets'),
    live('social', 'live-comments', 'Live comments', 'Pub/sub, hot topics'),
    live('scale', 'video', 'Video streaming', 'Transcoding, CDN egress'),
    live('scale', 'proximity', 'Ride matching', 'Geo-indexing'),
    live('scale', 'crawler', 'Web crawler', 'Politeness, dedupe'),
    live('scale', 'search', 'Search', 'Inverted index'),
    live('scale', 'metrics', 'Metrics & logging', 'Stream ingestion'),
    live('correct', 'payments', 'Payments', 'Idempotency, ledger'),
    live('correct', 'booking', 'Ticket booking', 'No overselling'),
    live('correct', 'kv-store', 'Distributed KV store', 'Quorums'),
    live('correct', 'scheduler', 'Job scheduler', 'Leader election'),
  ];

  /* Stage catalogue: name + icon shown in the progress strip. */
  Lab.STAGES = {
    brief: { name: 'Brief', icon: '📋' },
    predict: { name: 'Predict', icon: '🔮' },
    estimate: { name: 'Estimate', icon: '🧮' },
    api: { name: 'API & data', icon: '🧩' },
    design: { name: 'Design', icon: '🛠️' },
    chaos: { name: 'Chaos', icon: '⚡' },
    debrief: { name: 'Debrief', icon: '🎓' },
    recap: { name: 'Recap', icon: '🃏' },
  };
})(typeof window !== 'undefined' ? window : globalThis);
