# Revision Track

```
revision/
  index.html            list of tracks
  shared/               styles and the in-browser Postgres wrapper (pg.js)
  backend-sprint/
    index.html          loads everything below
    days/day-NN.js      one file per day: tasks, tech, lessons and missions (no dates: they come from the start date)
    lib/                lessons and questions by area (sql, backend, dsa, systems), missions, registry
    labs/<area>/        extra simulations (sql, database, node, api, infra, ai)
    js/                 router and scorecard (app), day page (lesson), scoring (score), code runner (runner)
  tools/check.mjs       checks days, lessons, missions, links and scoring
```

## Adding content

- A lesson and its questions: `Lib.K(...)` in a file under `lib/`.
- An exercise: `Lib.M(...)` in `lib/missions.js`.
- A simulation: `Sprint.lab({...})` in a file under `labs/`.
- Put the ids in a day file. A timed day (one with `minutes`) needs an exercise for every topic it asks about.

## Scorecard

It is filled from timed tests only and cannot be edited. A topic the plan never tests with a timer (AI) uses practice days.

## Checking

Run `node revision/tools/check.mjs` (Node 22.5+) after any change. It does not run the SQL missions, which need the browser.

The site has no build step. The SQL and code exercises load Postgres (PGlite) and the TypeScript stripper from jsDelivr, so they need a network connection.
