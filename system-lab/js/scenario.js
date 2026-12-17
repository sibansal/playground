/* System Lab — turn a case into run specs (shared by the UI and the build checker). */
(function (global) {
  'use strict';
  const Lab = global.Lab || (global.Lab = {});

  Lab.designSpec = (c) => ({
    scenario: Object.assign({ events: [] }, c.design.scenario),
    slo: c.design.slo, rules: c.design.rules || [], budget: c.design.budget,
  });

  Lab.chaosSpec = (c) => ({
    scenario: Object.assign({}, c.design.scenario, c.chaos.scenario || {}, { events: c.chaos.events || [] }),
    slo: c.chaos.slo || c.design.slo, rules: c.chaos.rules || c.design.rules || [], // budget is judged on the normal run
  });
})(typeof window !== 'undefined' ? window : globalThis);
