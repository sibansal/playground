/* System Lab — single-page app: hash router + view lifecycle.
 *   #/                     hub
 *   #/case/:id[/:stage]    case study (first unlocked stage by default)
 *   #/sandbox              free build
 *   #/ai[/:stage]          AI Lab (beta): AI-written challenges
 *   #/deck                 concept cards
 */
(function (global) {
  'use strict';
  const Lab = global.Lab;

  let unmount = null;
  let seq = 0;

  function parse(hash) {
    const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] === 'case' && parts[1]) return { view: 'case', params: { id: parts[1], stage: parts[2] } };
    if (parts[0] === 'sandbox') return { view: 'sandbox', params: {} };
    if (parts[0] === 'deck') return { view: 'deck', params: {} };
    if (parts[0] === 'ai') return { view: 'ai', params: { stage: parts[1] } };
    return { view: 'hub', params: {} };
  }

  async function route() {
    const my = ++seq;
    const { view, params } = parse(location.hash);
    if (view === 'case' && !params.stage) {
      try {
        const c = await Lab.loadCase(params.id);
        if (my !== seq) return;
        location.replace('#/case/' + c.id + '/' + c.stages[Lab.views.case.unlockedIndex(c)]);
        return;
      } catch (e) { /* the case view shows the error */ }
    }
    if (unmount) { try { unmount(); } catch (e) { console.error(e); } unmount = null; }
    Lab.closeSheets();
    const main = document.getElementById('view');
    const fresh = main.cloneNode(false);
    main.replaceWith(fresh);
    fresh.dataset.view = view;
    document.body.dataset.view = view;
    const back = document.getElementById('backLink');
    const lbl = document.getElementById('backLbl');
    if (view === 'hub') { back.href = '../index.html'; lbl.textContent = ' Playground'; back.setAttribute('aria-label', 'Back to the playground'); } else { back.href = '#/'; lbl.textContent = ' Lab'; back.setAttribute('aria-label', 'Back to the lab'); }
    const out = await Lab.views[view].mount(fresh, params);
    if (my !== seq) { if (typeof out === 'function') out(); return; }
    unmount = typeof out === 'function' ? out : null;
    Lab.hud();
  }

  Lab.appFrame();
  Lab.sound.bind(document.getElementById('muteBtn'));
  Lab.hud();
  addEventListener('hashchange', route);
  route();
  global.LabDebug = { route, parse };
})(window);
