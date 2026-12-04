// Illustrated SVG landscapes used as art-directed placeholders until the office uploads
// its own licensed photography. Every scene is generated from a seed, so it is stable.
(function () {
  const C = { forest: '#123C32', emerald: '#237A57', lake: '#167D9A', sand: '#E9DCC5', gold: '#D9A441', white: '#FFFFFF' };
  let uid = 0;

  function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  function ridge(r, y, amp, steps, h = 1000, w = 1600) {
    let d = `M0 ${h} L0 ${y}`; const n = steps;
    let prev = y;
    for (let i = 1; i <= n; i++) {
      const x = (w / n) * i; const ny = y + (r() - 0.5) * amp * 2;
      const cx = x - w / n / 2; d += ` Q${cx.toFixed(0)} ${(prev + (r() - 0.5) * amp).toFixed(0)} ${x.toFixed(0)} ${ny.toFixed(0)}`; prev = ny;
    }
    return d + ` L${w} ${h} Z`;
  }
  const grad = (id, stops, vertical = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;

  const SKIES = {
    day: [[0, '#8fc3d1'], [0.55, '#d9ebe4'], [1, '#f3eedd']],
    golden: [[0, '#2a5a63'], [0.45, '#d6a65a'], [0.8, '#f1cf8b'], [1, '#f7e3b5']],
    dusk: [[0, '#14303a'], [0.5, '#7a4f45'], [0.8, '#d9944a'], [1, '#e9b866']],
    night: [[0, '#0b1f22'], [0.6, '#1c3b3a'], [1, '#4a3a2a']],
    forest: [[0, '#cfe3d4'], [1, '#7fae8f']],
    warm: [[0, '#3a2418'], [1, '#7a4a2a']],
  };

  function acacia(x, y, s, col) {
    return `<g fill="${col}" transform="translate(${x} ${y}) scale(${s})"><path d="M-2 0 L-1 -40 L-14 -60 L-12 -61 L0 -46 L10 -64 L12 -63 L2 -42 L3 0Z"/><ellipse cx="-16" cy="-64" rx="30" ry="7"/><ellipse cx="14" cy="-68" rx="34" ry="8"/><ellipse cx="-2" cy="-72" rx="22" ry="6"/></g>`;
  }
  function hut(x, y, s, col, stripe) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-40 0 C-44 -60 -28 -120 0 -140 C28 -120 44 -60 40 0Z" fill="${col}"/>${[...Array(7)].map((_, i) => `<path d="M${-40 + i * 2} ${-i * 18} Q0 ${-i * 18 - 6} ${40 - i * 2} ${-i * 18}" stroke="${stripe}" stroke-width="2" fill="none" opacity=".55"/>`).join('')}<path d="M-12 0 L-10 -28 Q0 -36 10 -28 L12 0Z" fill="${stripe}" opacity=".7"/><path d="M-6 -134 L0 -160 L6 -134Z" fill="${col}"/></g>`;
  }
  function person(x, y, s, col, arms = 0) {
    return `<g fill="${col}" transform="translate(${x} ${y}) scale(${s})"><circle cx="0" cy="-58" r="7"/><path d="M-9 -48 Q0 -52 9 -48 L12 -18 L7 0 L2 0 L0 -16 L-2 0 L-7 0 L-12 -18Z"/>${arms ? `<path d="M-9 -46 L-24 ${-62 - arms} L-21 ${-64 - arms} L-6 -44Z M9 -46 L24 ${-62 - arms} L21 ${-64 - arms} L6 -44Z"/>` : ''}</g>`;
  }
  function croc(x, y, s, col) {
    return `<g fill="${col}" transform="translate(${x} ${y}) scale(${s})"><path d="M-70 0 Q-60 -9 -30 -10 L30 -10 Q50 -9 62 -4 L80 -2 L62 0Z"/><path d="M-70 0 L-110 3 L-70 4Z"/>${[...Array(8)].map((_, i) => `<path d="M${-24 + i * 7} -10 l3 -4 l3 4z"/>`).join('')}</g>`;
  }
  function bird(x, y, s, col) { return `<path d="M${x - 10 * s} ${y} q${5 * s} ${-6 * s} ${10 * s} 0 q${5 * s} ${-6 * s} ${10 * s} 0" stroke="${col}" stroke-width="${2.2 * s}" fill="none" stroke-linecap="round"/>`; }

  function water(id, y, top, bottom, r, h = 1000) {
    let lines = '';
    for (let i = 0; i < 26; i++) { const ly = y + 6 + r() * (h - y - 10); const lx = r() * 1600; const lw = 30 + r() * 160; lines += `<rect x="${lx.toFixed(0)}" y="${ly.toFixed(0)}" width="${lw.toFixed(0)}" height="2" rx="1" fill="#fff" opacity="${(0.08 + r() * 0.18).toFixed(2)}"/>`; }
    return `<defs>${grad(id, [[0, top], [1, bottom]])}</defs><rect x="0" y="${y}" width="1600" height="${h - y}" fill="url(#${id})"/>${lines}`;
  }

  function scene(kind, seed) {
    const r = rng(kind + ':' + (seed || '')); const k = 'a' + (++uid);
    let sky = 'day', sun = null, body = '';
    const sunAt = (x, y, rad, col, glow = 0.35) => `<defs><radialGradient id="${k}g"><stop offset="0" stop-color="${col}" stop-opacity="${glow}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${rad * 5}" fill="url(#${k}g)"/><circle cx="${x}" cy="${y}" r="${rad}" fill="${col}"/>`;

    switch (kind) {
      case 'lake': case 'boat':
        sky = 'day'; sun = sunAt(1180, 260, 46, '#fff6dc', 0.5);
        body = `<path d="${ridge(r, 440, 50, 7)}" fill="#7fa7a5" opacity=".7"/><path d="${ridge(r, 520, 40, 9)}" fill="#3f7a6c"/>${water(k + 'w', 600, '#2a93ad', '#0f5e75', r)}<path d="${ridge(r, 900, 25, 6)}" fill="${C.forest}"/>`;
        if (kind === 'boat') body += `<g transform="translate(700 740)"><path d="M-120 0 Q0 30 120 0 L100 18 Q0 40 -100 18Z" fill="#1d2b2a"/>${person(-30, 0, 0.9, '#1d2b2a')}${person(40, 0, 0.9, '#1d2b2a')}</g>`;
        for (let i = 0; i < 5; i++) body += bird(300 + r() * 600, 180 + r() * 160, 1 + r(), '#244');
        break;
      case 'lakeSunset':
        sky = 'dusk'; sun = sunAt(800, 540, 70, '#f6c46a', 0.55);
        body = `<path d="${ridge(r, 520, 35, 8)}" fill="#5a3a35" opacity=".85"/>${water(k + 'w', 600, '#c47a3f', '#4a2a22', r)}<rect x="770" y="600" width="60" height="400" fill="#f6c46a" opacity=".18"/><path d="${ridge(r, 900, 30, 5)}" fill="#23150f"/>${acacia(260, 905, 1.6, '#23150f')}`;
        for (let i = 0; i < 6; i++) body += bird(500 + r() * 700, 200 + r() * 200, 1 + r() * 1.2, '#2a1a14');
        break;
      case 'savannah': case 'birds':
        sky = kind === 'birds' ? 'day' : 'golden'; sun = sunAt(1240, 330, 52, '#fff1c8', 0.5);
        body = `<path d="${ridge(r, 470, 40, 6)}" fill="#6d8a7f" opacity=".75"/><path d="${ridge(r, 600, 22, 10)}" fill="#c9a35a"/><path d="${ridge(r, 690, 20, 8)}" fill="#b48a3e"/><path d="${ridge(r, 860, 18, 6)}" fill="#7a5a26"/>`;
        body += acacia(320, 700, 2.2, '#2b2a1c') + acacia(1100, 640, 1.2, '#3c3a26') + acacia(1420, 760, 2.6, '#2b2a1c');
        if (kind === 'savannah') for (let i = 0; i < 4; i++) { const x = 640 + i * 70; body += `<g fill="#2b2a1c" transform="translate(${x} 700)"><ellipse cx="0" cy="-26" rx="26" ry="12"/><rect x="-20" y="-20" width="4" height="22"/><rect x="16" y="-20" width="4" height="22"/><path d="M20 -32 L36 -52 L42 -48 L28 -26Z"/></g>`; }
        else { body = body.replace(/#c9a35a|#b48a3e|#7a5a26/g, (m) => ({ '#c9a35a': '#7fb3a8', '#b48a3e': '#2a8aa3', '#7a5a26': '#1b5e55' }[m])); for (let i = 0; i < 7; i++) body += `<g fill="#f4f1ea" transform="translate(${420 + i * 110 + r() * 30} ${800 + r() * 40})"><ellipse rx="30" ry="16"/><path d="M18 -6 Q40 -40 30 -60 L36 -60 Q48 -38 26 -4Z"/><path d="M30 -60 L60 -54 L32 -54Z" fill="${C.gold}"/></g>`; }
        for (let i = 0; i < 8; i++) body += bird(200 + r() * 1100, 160 + r() * 200, 0.8 + r() * 1.4, '#2b2a1c');
        break;
      case 'springs':
        sky = 'forest';
        for (let i = 0; i < 4; i++) body += `<path d="${ridge(r, 260 + i * 160, 80, 12)}" fill="${['#5e9a74', '#3d7d5a', '#24603f', '#123c32'][i]}" opacity=".95"/>`;
        for (let i = 0; i < 14; i++) { const x = r() * 1600; body += `<rect x="${x.toFixed(0)}" y="0" width="${(6 + r() * 16).toFixed(0)}" height="1000" fill="#0d2a22" opacity="${(0.25 + r() * 0.4).toFixed(2)}"/>`; }
        body += `<path d="M700 1000 Q760 820 720 700 Q690 600 800 520 L840 520 Q760 610 790 710 Q830 840 820 1000Z" fill="#7cc6d6" opacity=".85"/>`;
        for (let i = 0; i < 30; i++) body += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 700).toFixed(0)}" r="${(2 + r() * 6).toFixed(1)}" fill="#f5f0c8" opacity="${(0.2 + r() * 0.5).toFixed(2)}"/>`;
        break;
      case 'village': case 'mountains':
        sky = kind === 'village' ? 'day' : 'golden'; sun = sunAt(1300, 220, 40, '#fff6dc', 0.4);
        body = `<path d="${ridge(r, 380, 90, 6)}" fill="#8ab0a0" opacity=".6"/><path d="${ridge(r, 480, 80, 7)}" fill="#4f8a6c"/><path d="${ridge(r, 600, 60, 8)}" fill="#2f6e50"/>`;
        for (let i = 0; i < 6; i++) body += `<path d="M0 ${640 + i * 26} Q800 ${600 + i * 26 + (r() - 0.5) * 30} 1600 ${630 + i * 26}" stroke="#a6c48a" stroke-width="3" fill="none" opacity=".35"/>`;
        body += `<path d="${ridge(r, 780, 30, 6)}" fill="#1f4d36"/>`;
        if (kind === 'village') body += hut(420, 830, 2.2, '#8a6a3c', '#d9c195') + hut(1020, 800, 1.6, '#7a5c32', '#d9c195') + hut(1300, 860, 2.6, '#6a4e2a', '#e2cda4') + `<path d="${ridge(r, 900, 10, 4)}" fill="#163f2c"/>` + person(760, 900, 1.6, '#173021');
        else body += `<path d="${ridge(r, 900, 20, 5)}" fill="${C.forest}"/>`;
        break;
      case 'crocodile':
        sky = 'day'; sun = sunAt(300, 220, 40, '#fff6dc', 0.4);
        body = `<path d="${ridge(r, 420, 40, 6)}" fill="#7da59c" opacity=".7"/>${water(k + 'w', 520, '#3a9ab0', '#1a5e6c', r)}<path d="M0 760 Q500 700 1000 730 Q1300 750 1600 720 L1600 1000 L0 1000Z" fill="#d8c08a"/><path d="M0 860 Q600 820 1600 850 L1600 1000 L0 1000Z" fill="#bfa36a"/>`;
        body += croc(420, 770, 1.8, '#3b3a2a') + croc(900, 790, 2.4, '#2e2d20') + croc(1300, 760, 1.5, '#45432f') + croc(650, 880, 2.8, '#2a281c');
        break;
      case 'viewpoint': case 'city':
        sky = kind === 'city' ? 'dusk' : 'golden'; sun = sunAt(1250, 300, 48, '#fff0c4', 0.5);
        body = `<path d="${ridge(r, 420, 50, 6)}" fill="#7a9c92" opacity=".7"/><path d="M0 560 Q400 520 700 560 L700 640 Q350 620 0 650Z" fill="#b5703f" opacity=".9"/><path d="M900 560 Q1250 520 1600 560 L1600 660 Q1250 630 900 650Z" fill="${C.lake}"/><path d="M640 560 Q800 520 960 560 L960 660 Q800 620 640 650Z" fill="#2f6e50"/><path d="${ridge(r, 700, 40, 7)}" fill="#24603f"/><path d="${ridge(r, 860, 30, 5)}" fill="${C.forest}"/>`;
        if (kind === 'city') for (let i = 0; i < 40; i++) body += `<rect x="${(r() * 1600).toFixed(0)}" y="${(720 + r() * 160).toFixed(0)}" width="${(10 + r() * 22).toFixed(0)}" height="${(8 + r() * 14).toFixed(0)}" fill="#f2c46b" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
        else body += acacia(240, 880, 2.4, '#0c2a22');
        break;
      case 'weaving': case 'craft': {
        sky = 'warm';
        const cols = ['#f4efe2', C.gold, '#b8402e', C.emerald, '#1e5a8a', '#f4efe2', '#2b2b2b'];
        for (let i = 0; i < 26; i++) { const y = i * 40; const c = cols[Math.floor(r() * cols.length)]; body += `<rect x="0" y="${y}" width="1600" height="${(8 + r() * 30).toFixed(0)}" fill="${c}" opacity="${i % 3 ? 0.9 : 0.5}"/>`; }
        for (let i = 0; i < 12; i++) body += `<path d="M${i * 140} 380 l70 -50 l70 50 l-70 50z" fill="none" stroke="${C.gold}" stroke-width="6"/>`;
        body += `<rect x="0" y="0" width="1600" height="1000" fill="url(#${k}v)"/><defs>${grad(k + 'v', [[0, '#000', 0], [1, '#000', 0.35]])}</defs>`;
        break; }
      case 'coffee':
        sky = 'warm'; sun = sunAt(800, 380, 140, '#f2b25c', 0.35);
        body = `<rect y="700" width="1600" height="300" fill="#3a2214"/><g transform="translate(800 690)" fill="#1a0f09"><path d="M-70 0 Q-110 -90 -40 -150 L-30 -230 Q0 -250 30 -230 L40 -150 Q110 -90 70 0Z"/><path d="M40 -140 Q120 -170 130 -110 L110 -105 Q100 -140 50 -120Z"/></g>`;
        for (let i = 0; i < 5; i++) body += `<g transform="translate(${360 + i * 110} 760)" fill="#f2e6d2"><path d="M-26 0 L26 0 L20 34 Q0 44 -20 34Z"/></g>`;
        for (let i = 0; i < 4; i++) body += `<path d="M${770 + i * 20} 440 q-30 -60 0 -120 q30 -60 0 -120" stroke="#f6e9d0" stroke-width="5" fill="none" opacity=".35"/>`;
        break;
      case 'food':
        sky = 'warm';
        body = `<circle cx="800" cy="560" r="380" fill="#efe2c8"/><circle cx="800" cy="560" r="340" fill="#d8c09a"/><circle cx="660" cy="470" r="90" fill="#9a3b1e"/><circle cx="930" cy="480" r="80" fill="#c78a2c"/><circle cx="800" cy="680" r="100" fill="#6c4c22"/><circle cx="960" cy="680" r="60" fill="${C.emerald}"/><circle cx="620" cy="680" r="60" fill="#b8402e"/>`;
        for (let i = 0; i < 80; i++) body += `<circle cx="${(500 + r() * 600).toFixed(0)}" cy="${(260 + r() * 600).toFixed(0)}" r="3" fill="#a88c62" opacity=".4"/>`;
        break;
      case 'festival': case 'dance':
        sky = 'night';
        for (let i = 0; i < 60; i++) body += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 500).toFixed(0)}" r="${(1 + r() * 2).toFixed(1)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
        body += `<path d="${ridge(r, 600, 50, 6)}" fill="#162b28"/>`;
        if (kind === 'festival') body += `<defs><radialGradient id="${k}f"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient></defs><circle cx="800" cy="700" r="420" fill="url(#${k}f)"/><path d="M800 380 L700 800 L900 800Z" fill="#3a2a1a"/><path d="M800 420 Q740 560 780 640 Q760 560 820 500 Q840 600 830 660 Q880 560 800 420Z" fill="#ffb347"/><path d="M720 800 Q760 600 800 520 Q840 600 880 800Z" fill="#ff8a2a" opacity=".85"/>`;
        else body += `<defs><radialGradient id="${k}f"><stop offset="0" stop-color="#e8a34a" stop-opacity=".7"/><stop offset="1" stop-color="#e8a34a" stop-opacity="0"/></radialGradient></defs><circle cx="800" cy="760" r="520" fill="url(#${k}f)"/>`;
        body += `<rect y="860" width="1600" height="140" fill="#0d1a17"/>`;
        for (let i = 0; i < 18; i++) body += person(60 + i * 88 + r() * 20, 880 + r() * 20, 1.6 + r() * 0.8, '#0d1a17', kind === 'dance' && i % 2 ? 10 + r() * 20 : 0);
        break;
      default: sky = 'day';
    }
    const top = `<defs>${grad(k + 's', SKIES[sky])}</defs><rect width="1600" height="1000" fill="url(#${k}s)"/>`;
    return `<svg class="art" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${top}${sun || ''}${body}</svg>`;
  }

  window.AMArt = { scene };
})();
