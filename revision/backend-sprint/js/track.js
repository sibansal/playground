/* Backend Sprint — weeks of 7 days and the scorecard topics with their targets. */
(function (g) {
  g.Track = {
    "weeks": [
      {
        "name": "Baseline week",
        "goal": "Honest timed tests, then a head start on SQL. No notes, no AI."
      },
      {
        "name": "SQL and Postgres",
        "goal": "Solve medium SQL unaided and make a transfer safe under concurrency."
      },
      {
        "name": "Node.js, NestJS, APIs and auth",
        "goal": "The ledger API survives 100 concurrent transfers without losing or creating money."
      },
      {
        "name": "Infrastructure and system design",
        "goal": "All nine Foundations cases done."
      },
      {
        "name": "AI, mocks and resume",
        "goal": "Two days of AI, then interview conditions."
      }
    ],
    "topics": [
      [
        "SQL and Postgres",
        3
      ],
      [
        "Node.js and NestJS",
        3
      ],
      [
        "APIs and auth",
        3
      ],
      [
        "DSA",
        2
      ],
      [
        "System design",
        2
      ],
      [
        "Redis, queues, Docker, AWS",
        2
      ],
      [
        "AI features",
        2
      ]
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
