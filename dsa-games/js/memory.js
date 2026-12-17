/* DSA Adventure — Memory Garden: spaced-repetition review of rule cards and questions.
   Leitner boxes. A correct answer moves a card up a box (longer wait); a wrong one sends it back to box 0. */
(function (global) {
  'use strict';

  const KEY = 'dsaGames.memory.v1';
  const DAY = 24 * 60 * 60 * 1000;
  const INTERVALS = [1, 3, 7, 16, 35, 90]; // days to wait after leaving box i

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { cards: {}, rules: {} }; } catch (e) { return { cards: {}, rules: {} }; } };
  const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };

  const Memory = {
    INTERVALS,
    /* cards: [{id, q, options, answer, why}] */
    plant(levelId, cards, rule) {
      const d = read();
      const now = Date.now();
      cards.forEach((c) => {
        const id = `${levelId}#${c.id}`;
        if (!d.cards[id]) d.cards[id] = { card: Object.assign({ level: levelId }, c), box: 0, due: now + DAY, seen: 0, right: 0 };
        else d.cards[id].card = Object.assign({ level: levelId }, c); // refresh text, keep schedule
      });
      if (rule) d.rules[levelId] = rule;
      write(d);
    },
    all() { return Object.entries(read().cards).map(([id, e]) => Object.assign({ id }, e)); },
    rules() { return read().rules; },
    due(now = Date.now()) { return this.all().filter((e) => e.due <= now).sort((a, b) => a.due - b.due); },
    grade(id, ok) {
      const d = read();
      const e = d.cards[id];
      if (!e) return null;
      e.seen++;
      if (ok) { e.right++; e.box = Math.min(e.box + 1, INTERVALS.length - 1); } else { e.box = 0; }
      e.due = Date.now() + INTERVALS[ok ? e.box : 0] * DAY;
      write(d);
      return e;
    },
    plantEmoji(box) { return ['🌱', '🌱', '🌿', '🌿', '🌳', '🌸'][box] || '🌱'; },
    reset() { write({ cards: {}, rules: {} }); },
  };

  global.Memory = Memory;
})(window);
