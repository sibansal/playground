/* System Lab — sound effects: short synthesized tones (Web Audio, no files), with a remembered mute toggle. */
(function (global) {
  'use strict';
  const Lab = global.Lab;

  const PREFS = 'systemLab.prefs.v1';
  const prefs = (() => { try { return Object.assign({ muted: false }, JSON.parse(localStorage.getItem(PREFS))); } catch (e) { return { muted: false }; } })();
  const save = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

  let actx;
  function tone(notes, dur = 0.1, type = 'sine', vol = 0.1, gap) {
    if (prefs.muted) return;
    try {
      actx = actx || new (global.AudioContext || global.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime;
      notes.forEach((freq, i) => {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        const t = t0 + i * (gap || dur);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(actx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
    } catch (e) { /* audio unavailable */ }
  }

  Lab.sfx = {
    place: () => tone([392, 587], 0.06, 'sine', 0.09),
    wire: () => tone([523, 784], 0.05, 'triangle', 0.08),
    remove: () => tone([330, 220], 0.06, 'sine', 0.07),
    tap: () => tone([880], 0.035, 'sine', 0.05),
    good: () => tone([660, 990], 0.09, 'sine', 0.1),
    bad: () => tone([247, 196], 0.13, 'triangle', 0.09),
    run: () => tone([262, 330, 392], 0.08, 'triangle', 0.07, 0.06),
    alarm: () => tone([880, 660, 880, 660], 0.11, 'sawtooth', 0.045),
    win: () => tone([523, 659, 784, 1047], 0.12, 'sine', 0.1),
    lose: () => tone([392, 311, 233], 0.16, 'triangle', 0.09),
    flip: () => tone([740], 0.05, 'sine', 0.06),
    cheer: () => tone([659, 880, 1175], 0.09, 'sine', 0.09),
  };

  Lab.sound = {
    get muted() { return prefs.muted; },
    toggle() { prefs.muted = !prefs.muted; save(); if (!prefs.muted) Lab.sfx.tap(); return prefs.muted; },
    bind(btn) {
      const paint = () => {
        btn.textContent = prefs.muted ? '🔇' : '🔊';
        btn.setAttribute('aria-pressed', String(!prefs.muted));
        btn.title = prefs.muted ? 'Sound off (tap to turn on)' : 'Sound on (tap to mute)';
      };
      btn.addEventListener('click', () => { Lab.sound.toggle(); paint(); });
      paint();
    },
  };
})(window);
