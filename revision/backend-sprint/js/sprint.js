/* Backend Sprint — registry. Day files call Sprint.day(), lab files call Sprint.lab().
   A lab is a small simulation: the player sets each control, run(picks) computes what happens, and `ok`
   says whether the system held. `answer` is one winning set of picks, used by the checker. */
(function (global) {
  'use strict';
  const Sprint = {
    days: [], labs: [],
    day(d) { this.days.push(d); },
    lab(l) { this.labs.push(l); },
    findLab(id) { return this.labs.find((l) => l.id === id); },
  };
  global.Sprint = Sprint;
})(typeof window !== 'undefined' ? window : globalThis);
