# Revision Track

```
revision/
  index.html            list of tracks
  shared/               styles used by every track
  backend-sprint/
    index.html          loads everything below
    js/                 router, registry, week names, LeetCode titles
    days/day-NN.js      one file per day: tasks, tech, links (no dates: they come from the start date)
    days/day-NN/        full lesson for a day: content and walkthroughs
    labs/<area>/        simulations (sql, database, node, api, infra, ai)
  tools/check.mjs       checks days, links and simulations
```

To add a simulation, call `Sprint.lab({...})` in a file under `labs/` and list its id in a day's `labs`.
Run `node revision/tools/check.mjs` (Node 22.5+) after any change. The site itself has no build step.
