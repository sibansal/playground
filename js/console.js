/* The play console: open the browser console on any page and type play.help().
   Progress commands, a few cheats and some harmless fun. Everything stays in this browser.
   play.refresh() lives in refresh.js. */
(function () {
  'use strict';
  var script = document.currentScript;
  var ROOT = new URL('../', script ? script.src : location.href).href;
  var UNDO = 'play.undo', CHEATED = 'play.cheated';
  var PREFS = /prefs|sidebar/;
  var play = window.play = window.play || {};

  /* ---------- helpers ---------- */
  var loading = {};
  function load(path) {
    loading[path] = loading[path] || new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = ROOT + path;
      s.async = false;
      s.onload = resolve;
      s.onerror = function () { delete loading[path]; reject(new Error('Could not load ' + path)); };
      document.head.appendChild(s);
    });
    return loading[path];
  }
  function progressApi() {
    return window.PlaygroundProgress ? Promise.resolve(window.PlaygroundProgress)
      : load('js/progress.js').then(function () { return window.PlaygroundProgress; });
  }
  var read = function (key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };
  var write = function (key, value) { localStorage.setItem(key, JSON.stringify(value)); };
  var reload = function () { setTimeout(function () { location.reload(); }, 900); };
  var say = function (msg, color) { console.log('%c' + msg, 'color:' + (color || '#9CC2C8') + ';font-weight:600'); };
  var fail = function (e) { say('✗ ' + e.message, '#f87171'); };

  /* keeps the real progress: a second cheat does not overwrite the backup with cheated data */
  function backup(api) {
    if (localStorage.getItem(CHEATED) && localStorage.getItem(UNDO)) return;
    write(UNDO, api.collect());
  }

  /* ---------- progress ---------- */
  play.progress = function () {
    var cases = Object.values(read('systemLab.v1', {}).cases || {});
    var levels = Object.values(read('dsaGames.v2', {}).levels || {});
    var rv = read('revision.v1', {});
    console.table({
      'DSA Adventure': { done: levels.filter(function (l) { return l.done && l.done.recap; }).length + ' levels', xp: read('dsaGames.v2', {}).xp || 0 },
      'System Lab': { done: cases.filter(function (c) { return c.done && c.done.recap; }).length + ' cases', xp: read('systemLab.v1', {}).xp || 0 },
      'Backend Sprint': { done: Object.values(rv.days || {}).filter(Boolean).length + ' days', xp: '–' },
    });
    return 'Type play.export() to back this up.';
  };
  play.export = function () { progressApi().then(function (api) { api.exportFile(); say('⬇️ Backup downloaded.'); }).catch(fail); return 'Exporting…'; };
  play.import = function () { progressApi().then(function (api) { api.open(); }).catch(fail); return 'Opening the progress dialog…'; };

  var AREAS = { dsa: ['dsaGames.', 'dsa_'], system: ['systemLab.'], revision: ['revision.'], all: ['dsaGames.', 'dsa_', 'systemLab.', 'revision.'] };
  play.reset = function (area) {
    area = area || 'all';
    if (!AREAS[area]) return "Use play.reset(), play.reset('dsa'), play.reset('system') or play.reset('revision').";
    if (!window.confirm('Reset ' + (area === 'all' ? 'ALL progress' : area + ' progress') + ' in this browser? play.undo() can bring it back.')) return 'Nothing changed.';
    progressApi().then(function (api) {
      var data = api.collect();
      write(UNDO, data);
      localStorage.removeItem(CHEATED);
      Object.keys(data).forEach(function (k) {
        if (!PREFS.test(k) && AREAS[area].some(function (p) { return k.indexOf(p) === 0; })) localStorage.removeItem(k);
      });
      say('🧹 Progress cleared. play.undo() restores it. Reloading…');
      reload();
    }).catch(fail);
    return 'Resetting…';
  };
  play.undo = function () {
    var data = read(UNDO, null);
    if (!data) return 'Nothing to undo.';
    progressApi().then(function (api) {
      api.restore(data);
      localStorage.removeItem(UNDO);
      localStorage.removeItem(CHEATED);
      say('↩️ Your earlier progress is back. Reloading…');
      reload();
    }).catch(fail);
    return 'Restoring…';
  };

  /* ---------- cheats ---------- */
  function sprintData() {
    if (window.Sprint) return Promise.resolve(window.Sprint);
    var files = ['js/sprint.js', 'labs/sql/sim.js', 'labs/sql/levels.js', 'labs/database/labs.js', 'labs/node/labs.js', 'labs/api/labs.js', 'labs/infra/labs.js', 'labs/ai/labs.js'];
    for (var n = 1; n <= 35; n++) files.push('days/day-' + (n < 10 ? '0' : '') + n + '.js');
    return Promise.all(files.map(function (f) { return load('revision/backend-sprint/' + f); })).then(function () { return window.Sprint; });
  }
  function finishSprint(last) {
    return sprintData().then(function (sprint) {
      var s = Object.assign({ stars: {}, days: {}, tasks: {}, skipped: {}, lessons: {} }, read('revision.v1', {}));
      sprint.days.forEach(function (d) {
        if (d.n > last) return;
        var questions = Math.min(20, d.concepts.length * (d.per || 3)), missions = d.missions.length;
        s.days[d.n] = true;
        delete s.skipped[d.n];
        d.tasks.forEach(function (t, i) { s.tasks[d.n + ':' + i] = true; });
        var lesson = s.lessons[d.n] || { answers: {}, code: {}, stuck: {}, solved: {}, start: null, ui: {} };
        lesson.result = { cheated: true, solved: {}, built: missions, missions: missions, right: questions, questions: questions, score: 3,
          topics: { sql: 3, node: 3, api: 3, dsa: 3, design: 3, infra: 3, ai: 3 }, minutes: 0, at: Date.now() };
        lesson.ui = { step: 'score' };
        s.lessons[d.n] = lesson;
      });
      if (last >= sprint.days.length) sprint.labs.forEach(function (l) { s.stars[l.id] = 3; });
      write('revision.v1', s);
    });
  }
  function finishGames() {
    return (window.Worlds ? Promise.resolve() : load('dsa-games/js/worlds.js')).then(function () {
      var d = Object.assign({ levels: {}, xp: 0 }, read('dsaGames.v2', {}));
      window.Worlds.all.forEach(function (lv) {
        var level = d.levels[lv.id] || { done: {}, xp: 0 };
        ['story', 'play', 'robot', 'boss', 'code', 'recap'].forEach(function (stage) { level.done[stage] = true; });
        d.levels[lv.id] = level;
      });
      d.xp = Math.max(d.xp || 0, 9999);
      write('dsaGames.v2', d);
    });
  }
  function finishSystem() {
    return (window.Lab && window.Lab.CASES ? Promise.resolve() : load('system-lab/cases/index.js')).then(function () {
      var d = Object.assign({ xp: 0, cases: {}, cards: [] }, read('systemLab.v1', {}));
      window.Lab.CASES.forEach(function (c) {
        var one = d.cases[c.id] || { done: {}, stars: {} };
        Object.keys(window.Lab.STAGES).forEach(function (stage) { one.done[stage] = true; });
        one.stars = { pass: true, budget: true, chaos: true };
        d.cases[c.id] = one;
      });
      d.xp = Math.max(d.xp || 0, 9999);
      write('systemLab.v1', d);
    });
  }
  function cheat(work, done) {
    progressApi().then(function (api) {
      backup(api);
      return work().then(function () {
        localStorage.setItem(CHEATED, '1');
        say(done + ' play.undo() brings your real progress back. Reloading…', '#fde68a');
        play.party();
        reload();
      });
    }).catch(fail);
    return 'Cheating…';
  }
  play.cheat = function () {
    return cheat(function () { return Promise.all([finishGames(), finishSystem(), finishSprint(35)]); }, '🏆 Every track completed.');
  };
  play.skip = function (day) {
    day = Math.floor(Number(day));
    if (!(day >= 1 && day <= 35)) return 'Use play.skip(n) with a day from 1 to 35.';
    return cheat(function () { return finishSprint(day); }, '⏩ Backend Sprint days 1 to ' + day + ' completed.');
  };
  play.xp = function (n) {
    n = Math.floor(Number(n)) || 1000;
    return cheat(function () {
      var g = Object.assign({ levels: {}, xp: 0 }, read('dsaGames.v2', {})), s = Object.assign({ xp: 0, cases: {}, cards: [] }, read('systemLab.v1', {}));
      g.xp += n; s.xp += n;
      write('dsaGames.v2', g); write('systemLab.v1', s);
      return Promise.resolve();
    }, '✨ +' + n + ' XP.');
  };

  /* ---------- hacks: jump around and poke the page ---------- */
  var PLACES = { home: 'index.html', dsa: 'dsa.html', games: 'dsa-games/index.html', patterns: 'dsa_25_patterns_all_article_problems_interactive.html',
    hard: 'dsa_25_patterns_hard_interactive.html', ai: 'dsa-ai-lab/index.html', system: 'system-lab/index.html', revision: 'revision/index.html',
    sprint: 'revision/backend-sprint/index.html', health: 'ai-health.html' };
  play.go = function (place, day) {
    if (!PLACES[place]) return 'Places: ' + Object.keys(PLACES).join(', ') + '. Example: play.go("sprint", 5)';
    location.href = ROOT + PLACES[place] + (place === 'sprint' && day ? '#/day/' + Math.floor(Number(day)) : '');
    return 'Teleporting…';
  };
  play.edit = function () {
    document.designMode = document.designMode === 'on' ? 'off' : 'on';
    return document.designMode === 'on' ? '✏️ Click any text and rewrite it. Run play.edit() again to stop.' : 'Editing off.';
  };
  play.xray = function () { return toggleStyle('xray', '*{outline:1px solid rgba(94,234,212,.45)!important}') ? '🩻 X-ray on.' : 'X-ray off.'; };

  /* ---------- fun ---------- */
  function toggleStyle(name, css) {
    var old = document.getElementById('play-' + name);
    if (old) { old.remove(); return false; }
    var st = document.createElement('style');
    st.id = 'play-' + name;
    st.className = 'play-fx';
    st.textContent = css;
    document.head.appendChild(st);
    return true;
  }
  function layer(tag) {
    var el = document.createElement(tag);
    el.className = 'play-fx';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;overflow:hidden';
    document.body.appendChild(el);
    return el;
  }
  play.party = function () {
    var box = layer('div'), colors = ['#DCEBED', '#9CC2C8', '#4F8C96', '#fde68a', '#5eead4'];
    for (var i = 0; i < 120; i++) {
      var bit = document.createElement('i');
      bit.style.cssText = 'position:absolute;top:-16px;width:8px;height:13px;border-radius:2px;left:' + Math.random() * 100 + '%;background:' + colors[i % 5];
      box.appendChild(bit);
      bit.animate([{ transform: 'none' }, { transform: 'translateY(110vh) rotate(720deg)' }], { duration: 1600 + Math.random() * 1600, delay: Math.random() * 500, fill: 'forwards' });
    }
    setTimeout(function () { box.remove(); }, 3900);
    return '🎉';
  };
  play.matrix = function () {
    var c = layer('canvas'), x = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    var drops = Array.from({ length: Math.ceil(c.width / 14) }, function () { return Math.random() * -40; });
    var timer = setInterval(function () {
      if (!c.isConnected) return clearInterval(timer);
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#5eead4'; x.font = '14px monospace';
      drops.forEach(function (y, i) {
        x.fillText(String.fromCharCode(0x30a0 + Math.random() * 90), i * 14, y * 14);
        drops[i] = y * 14 > c.height && Math.random() > 0.975 ? 0 : y + 1;
      });
    }, 60);
    setTimeout(function () { c.remove(); }, 8000);
    return 'Wake up, Neo…';
  };
  play.barrel = function () { document.body.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 1200, easing: 'ease-in-out' }); return '🛩️ Do a barrel roll!'; };
  play.flip = function () { return toggleStyle('flip', 'body{transform:rotate(180deg)}') ? '🙃 Run play.flip() again to stand up.' : '🙂'; };
  play.disco = function () { return toggleStyle('disco', '@keyframes play-hue{to{filter:hue-rotate(360deg)}}html{animation:play-hue 6s linear infinite}') ? '🪩 play.disco() again to stop.' : 'Music off.'; };
  play.gravity = function () {
    document.querySelectorAll('h1,h2,h3,p,a,button,li').forEach(function (el) {
      el.animate([{ transform: 'none' }, { transform: 'translateY(' + (40 + Math.random() * 260) + 'px) rotate(' + (Math.random() * 50 - 25) + 'deg)' }, { transform: 'none' }],
        { duration: 2600, easing: 'cubic-bezier(.5,0,.5,1)' });
    });
    return '🍎 Newton says hi.';
  };
  play.hack = function () {
    ['Connecting to mainframe…', 'Bypassing firewall (it is a static site)…', 'Downloading more RAM…', 'Cracking the password: ********', 'ACCESS GRANTED. You now have exactly the same access as before.']
      .forEach(function (line, i) { setTimeout(function () { say('> ' + line, '#34d399'); }, i * 700); });
    return '🕶️';
  };
  play.sudo = function () { return '🔒 Nice try. This incident will not be reported to anyone.'; };
  play.coffee = function () { return '\n      ( (\n       ) )\n    ........\n    |      |]\n    \\      /\n     `----\'\n☕ Break time. The code will wait.'; };
  var JOKES = ['There are two hard things in computing: cache invalidation, naming things, and off-by-one errors.',
    'A SQL query walks into a bar, walks up to two tables and asks: can I JOIN you?',
    'Why do programmers prefer dark mode? Because light attracts bugs.',
    'I would tell you a UDP joke, but you might not get it.'];
  play.joke = function () { return JOKES[Math.floor(Math.random() * JOKES.length)]; };
  play.calm = function () {
    document.querySelectorAll('.play-fx').forEach(function (el) { el.remove(); });
    document.designMode = 'off';
    return '🧘 All quiet.';
  };

  /* ---------- help ---------- */
  var HELP = [
    ['play.help()', 'Progress', 'This list'],
    ['play.progress()', 'Progress', 'What you have finished'],
    ['play.export() / play.import()', 'Progress', 'Back up or restore a progress file'],
    ['play.reset() / play.reset("dsa")', 'Progress', 'Clear all progress, or one of dsa, system, revision (asks first)'],
    ['play.undo()', 'Progress', 'Bring back progress from before a reset or cheat'],
    ['play.refresh()', 'Site', 'Re-download the whole site past the cache'],
    ['play.cheat()', 'Cheat', 'Complete every track'],
    ['play.skip(10)', 'Cheat', 'Complete Backend Sprint up to day 10'],
    ['play.xp(5000)', 'Cheat', 'Add XP'],
    ['play.go("sprint", 5)', 'Hack', 'Jump to a page or day'],
    ['play.edit()', 'Hack', 'Make the page text editable'],
    ['play.xray()', 'Hack', 'Outline every element'],
    ['play.hack()', 'Fun', 'Very serious hacking'],
    ['play.matrix()', 'Fun', 'Green rain'],
    ['play.party()', 'Fun', 'Confetti'],
    ['play.disco() / play.flip()', 'Fun', 'Colour cycle, upside down (run again to stop)'],
    ['play.barrel() / play.gravity()', 'Fun', 'Spin the page, drop the text'],
    ['play.coffee() / play.joke() / play.sudo()', 'Fun', 'Small talk'],
    ['play.calm()', 'Fun', 'Stop all effects'],
  ];
  play.help = function () {
    console.table(HELP.map(function (r) { return { command: r[0], kind: r[1], does: r[2] }; }));
    return 'Everything stays in this browser.';
  };

  say('🎮 Type play.help() for console commands.');
})();
