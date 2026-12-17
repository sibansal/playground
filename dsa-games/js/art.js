/* DSA Adventure — sticker-style SVG illustrations (Y2K sparkles, holo gradients, die-cut outlines). */
(function (global) {
  'use strict';

  let uid = 0;
  const id = (p) => `${p}${++uid}`;

  /* 4-point Y2K sparkle */
  const sparkle = (x, y, r, fill) =>
    `<path d="M${x} ${y - r}C${x + r * 0.18} ${y - r * 0.18} ${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}C${x + r * 0.18} ${y + r * 0.18} ${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}C${x - r * 0.18} ${y + r * 0.18} ${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}C${x - r * 0.18} ${y - r * 0.18} ${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="${fill}"/>`;

  const holo = (gid) => `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9CC2C8"/><stop offset=".45" stop-color="#b9a6ff"/>
      <stop offset=".75" stop-color="#ff9ecf"/><stop offset="1" stop-color="#7ee0c3"/></linearGradient>`;

  /* ---------- Byte: the guide (headphones robot). Moods: idle | happy | sad ---------- */
  function guide() {
    const g = id('bh');
    return `<svg class="byte" viewBox="0 0 64 64" aria-hidden="true">
      <defs>${holo(g)}</defs>
      <g class="byte-body">
        <line x1="32" y1="9" x2="32" y2="3" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        <line x1="32" y1="9" x2="32" y2="3" stroke="#9CC2C8" stroke-width="2.5" stroke-linecap="round"/>
        ${sparkle(32, 3, 4, '#fbbf24')}
        <rect x="9" y="10" width="46" height="42" rx="15" fill="#fff"/>
        <rect x="12" y="13" width="40" height="36" rx="12.5" fill="url(#${g})"/>
        <rect x="17" y="19" width="30" height="22" rx="8" fill="#061316"/>
        <path d="M8 30a24 24 0 0 1 48 0" fill="none" stroke="#fff" stroke-width="6"/>
        <path d="M8 30a24 24 0 0 1 48 0" fill="none" stroke="#294C52" stroke-width="3"/>
        <rect x="3" y="26" width="9" height="15" rx="4.5" fill="#fff"/><rect x="4.5" y="27.5" width="6" height="12" rx="3" fill="#ff8fb1"/>
        <rect x="52" y="26" width="9" height="15" rx="4.5" fill="#fff"/><rect x="53.5" y="27.5" width="6" height="12" rx="3" fill="#ff8fb1"/>
        <g class="face-idle"><circle cx="26" cy="28" r="3" fill="#7ee0c3"/><circle cx="38" cy="28" r="3" fill="#7ee0c3"/>
          <path d="M27 35q5 3.5 10 0" stroke="#7ee0c3" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
        <g class="face-happy">${sparkle(26, 28, 4.2, '#fbbf24')}${sparkle(38, 28, 4.2, '#fbbf24')}
          <path d="M26 33.5q6 6 12 0z" fill="#ff9ecf"/></g>
        <g class="face-sad"><path d="M23 26l6 4M29 26l-6 4M35 26l6 4M41 26l-6 4" stroke="#ff8fb1" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M27 37q5 -3.5 10 0" stroke="#ff8fb1" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>
      </g>
    </svg>`;
  }

  /* ---------- Level stickers ---------- */
  function mirror() {
    const g = id('mh');
    return `<svg viewBox="0 0 120 120" class="sticker-art" aria-hidden="true"><defs>${holo(g)}</defs>
      <g transform="rotate(-8 60 60)">
        <rect x="30" y="14" width="60" height="84" rx="30" fill="#fff"/>
        <rect x="35" y="19" width="50" height="74" rx="25" fill="url(#${g})"/>
        <rect x="41" y="25" width="38" height="62" rx="19" fill="#0b2a30" opacity=".85"/>
        <text x="60" y="64" text-anchor="middle" font-family="Inter,system-ui" font-weight="800" font-size="22" fill="#fff">aba</text>
        <path d="M47 34l8-6M47 42l14-11" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
        <rect x="52" y="98" width="16" height="14" rx="4" fill="#fff"/><rect x="55" y="98" width="10" height="11" rx="3" fill="#b9a6ff"/>
      </g>
      ${sparkle(98, 26, 9, '#fbbf24')}${sparkle(20, 84, 7, '#ff9ecf')}${sparkle(104, 90, 5, '#7ee0c3')}
    </svg>`;
  }
  function balloons() {
    const b = (cx, cy, c, rot) => `<g transform="rotate(${rot} ${cx} ${cy})">
        <path d="M${cx} ${cy + 22}q-4 18 4 34" stroke="#fff" stroke-width="2.5" fill="none"/>
        <ellipse cx="${cx}" cy="${cy}" rx="19" ry="23" fill="#fff"/><ellipse cx="${cx}" cy="${cy}" rx="15.5" ry="19.5" fill="${c}"/>
        <ellipse cx="${cx - 6}" cy="${cy - 8}" rx="4" ry="6" fill="#fff" opacity=".55"/>
        <path d="M${cx - 4} ${cy + 22}h8l-4 5z" fill="#fff"/></g>`;
    return `<svg viewBox="0 0 120 120" class="sticker-art" aria-hidden="true">
      ${b(40, 46, '#ff8fb1', -12)}${b(80, 42, '#b9a6ff', 10)}${b(60, 34, '#7ee0c3', 0)}
      <rect x="44" y="86" width="32" height="22" rx="6" fill="#fff"/><rect x="47" y="89" width="26" height="16" rx="4" fill="#c08552"/>
      <path d="M47 95h26M47 100h26" stroke="#8a5a36" stroke-width="1.6"/>
      ${sparkle(104, 20, 8, '#fbbf24')}${sparkle(16, 22, 6, '#9CC2C8')}
    </svg>`;
  }
  function pool() {
    return `<svg viewBox="0 0 120 120" class="sticker-art" aria-hidden="true">
      <rect x="10" y="44" width="100" height="60" rx="18" fill="#fff"/>
      <rect x="15" y="49" width="90" height="50" rx="14" fill="#4fb6ff"/>
      <path d="M22 64q8-6 16 0t16 0t16 0t16 0t16 0" stroke="#bfe6ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M22 82q8-6 16 0t16 0t16 0t16 0" stroke="#bfe6ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
      <g transform="rotate(-10 60 52)">
        <ellipse cx="60" cy="52" rx="30" ry="17" fill="#fff"/>
        <ellipse cx="60" cy="52" rx="26" ry="13.5" fill="#ff8fb1"/>
        <path d="M38 47l8 10M58 39v26M78 47l-8 10" stroke="#fff" stroke-width="5"/>
        <ellipse cx="60" cy="52" rx="11" ry="5.5" fill="#4fb6ff"/>
      </g>
      <rect x="14" y="20" width="8" height="30" rx="4" fill="#fff"/><rect x="98" y="16" width="8" height="34" rx="4" fill="#fff"/>
      ${sparkle(104, 108, 6, '#fbbf24')}${sparkle(34, 18, 7, '#b9a6ff')}
    </svg>`;
  }
  function rain() {
    return `<svg viewBox="0 0 120 120" class="sticker-art" aria-hidden="true">
      <g>
        <path d="M26 66a17 17 0 0 1 4-33a24 24 0 0 1 45-6a19 19 0 0 1 22 23a14 14 0 0 1-3 28H34a14 14 0 0 1-8-12z" fill="#fff"/>
        <path d="M30 63a13 13 0 0 1 4-26a20 20 0 0 1 38-5a15 15 0 0 1 20 19a10 10 0 0 1-2 20H36a10 10 0 0 1-6-8z" fill="#c9d6ff"/>
        <path d="M44 46h12a3 3 0 0 1 3 3v2a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6zM63 46h12a3 3 0 0 1 3 3v2a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6z" fill="#061316"/>
        <path d="M59 49h4" stroke="#061316" stroke-width="2.5"/>
        <path d="M54 64q6 4 12 0" stroke="#061316" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
      ${[[38, 92], [60, 100], [82, 92]].map(([x, y]) => `<path d="M${x} ${y - 12}q7 10 0 14q-7-4 0-14z" fill="#fff"/><path d="M${x} ${y - 8}q4.5 7 0 9q-4.5-2 0-9z" fill="#4fb6ff"/>`).join('')}
      ${sparkle(104, 24, 8, '#fbbf24')}${sparkle(14, 100, 6, '#ff9ecf')}
    </svg>`;
  }

  /* ---------- Hub hero: floating island ---------- */
  function hero() {
    const g = id('hh');
    return `<svg viewBox="0 0 520 270" class="hero-art" role="img" aria-label="Bunny and Bear on a floating island">
      <defs>${holo(g)}
        <radialGradient id="${g}glow"><stop offset="0" stop-color="#538e97" stop-opacity=".45"/><stop offset="1" stop-color="#538e97" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="260" cy="150" rx="230" ry="120" fill="url(#${g}glow)"/>
      <g class="float-slow">
        <path d="M150 168q110 -26 220 0q-20 70 -110 92q-90 -22 -110 -92z" fill="#fff"/>
        <path d="M158 170q102 -22 204 0q-20 60 -102 82q-82 -22 -102 -82z" fill="#294C52"/>
        <path d="M190 196l20 18M300 200l-14 22M250 212v26" stroke="#37666D" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="260" cy="168" rx="112" ry="20" fill="#fff"/>
        <ellipse cx="260" cy="167" rx="106" ry="16" fill="#7ee0c3"/>
        <path d="M318 166q-6 -54 14 -82" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/>
        <path d="M318 166q-6 -54 14 -82" stroke="#c08552" stroke-width="7" fill="none" stroke-linecap="round"/>
        <g fill="#34d399" stroke="#fff" stroke-width="4" stroke-linejoin="round">
          <path d="M332 84q-34 -16 -58 4q30 -6 58 -4z"/><path d="M332 84q30 -22 58 -4q-32 -4 -58 4z"/>
          <path d="M332 84q-14 -30 4 -50q-2 28 -4 50z"/><path d="M332 84q26 -6 40 18q-22 -14 -40 -18z"/></g>
        <text x="214" y="160" font-size="46" text-anchor="middle" class="emoji-sticker">🐰</text>
        <text x="270" y="160" font-size="46" text-anchor="middle" class="emoji-sticker">🐻</text>
      </g>
      <g transform="rotate(-6 92 72)">
        <rect x="34" y="44" width="122" height="52" rx="18" fill="#fff"/>
        <rect x="39" y="49" width="112" height="42" rx="14" fill="url(#${g})"/>
        <text x="95" y="77" text-anchor="middle" font-family="Inter,system-ui" font-weight="800" font-size="17" fill="#061316">no cap, DSA</text>
        <path d="M70 96l-10 18 26-18z" fill="#fff"/></g>
      <g transform="rotate(8 446 70)">
        <circle cx="446" cy="70" r="28" fill="#fff"/><circle cx="446" cy="70" r="23" fill="#fbbf24"/>
        <circle cx="438" cy="65" r="3.2" fill="#061316"/><circle cx="454" cy="65" r="3.2" fill="#061316"/>
        <path d="M435 76q11 10 22 0" stroke="#061316" stroke-width="3" fill="none" stroke-linecap="round"/></g>
      <g transform="rotate(-12 456 196)">
        <rect x="414" y="178" width="84" height="38" rx="10" fill="#fff"/>
        ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${419 + i * 12.5}" y="${183 + (i % 2) * 14}" width="12.5" height="14" fill="#061316"/><rect x="${419 + i * 12.5}" y="${183 + ((i + 1) % 2) * 14}" width="12.5" height="14" fill="#b9a6ff"/>`).join('')}
      </g>
      ${sparkle(120, 190, 12, '#ff9ecf')}${sparkle(400, 130, 10, '#7ee0c3')}${sparkle(480, 30, 7, '#b9a6ff')}${sparkle(30, 150, 7, '#fbbf24')}${sparkle(372, 36, 9, '#fbbf24')}
    </svg>`;
  }

  /* ---------- Generic level sticker: die-cut blob, holo fill, big emoji ---------- */
  const BADGE_FILLS = [
    ['#9CC2C8', '#b9a6ff'], ['#ff9ecf', '#fbbf24'], ['#7ee0c3', '#4fb6ff'], ['#b9a6ff', '#ff9ecf'],
    ['#fbbf24', '#7ee0c3'], ['#4fb6ff', '#9CC2C8'], ['#ff8fb1', '#b9a6ff'],
  ];
  const SPARKS = ['#fbbf24', '#ff9ecf', '#7ee0c3', '#b9a6ff'];
  function badge(emoji, seed = '') {
    let x = 7;
    for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) >>> 0;
    const [a, b] = BADGE_FILLS[x % BADGE_FILLS.length];
    const rot = ((x >> 3) % 15) - 7;
    const g = id('bg');
    const shape = (x >> 5) % 3;
    const outer = shape === 0 ? '<rect x="14" y="14" width="92" height="92" rx="30"/>'
      : shape === 1 ? '<circle cx="60" cy="60" r="47"/>'
      : '<path d="M60 12l13 12 18-2 4 17 15 10-8 16 4 17-17 6-8 16-17-6-17 6-8-16-17-6 4-17-8-16 15-10 4-17 18 2z"/>';
    return `<svg viewBox="0 0 120 120" class="sticker-art" aria-hidden="true">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <g transform="rotate(${rot} 60 60)">
        <g fill="#fff" transform="translate(60 60) scale(1.06) translate(-60 -60)">${outer}</g>
        <g fill="url(#${g})">${outer}</g>
        <ellipse cx="44" cy="34" rx="16" ry="7" fill="#fff" opacity=".35" transform="rotate(-20 44 34)"/>
        <text x="60" y="78" text-anchor="middle" font-size="50" class="emoji-sticker">${emoji}</text>
      </g>
      ${sparkle(102, 20, 8, SPARKS[x % 4])}${sparkle(18, 98, 6, SPARKS[(x >> 2) % 4])}
    </svg>`;
  }

  const LEVEL = { mirror, balloons, pool, rain };
  global.Art = { guide, hero, sparkle, badge, level: (name) => (LEVEL[name] ? LEVEL[name]() : '') };
})(window);
