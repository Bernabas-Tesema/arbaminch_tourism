// Visit Arba Minch — public site. Plain JavaScript, no build step.
(function () {
  'use strict';
  const S = window.AMStrings; const Art = window.AMArt;
  const state = { lang: localStorage.getItem('am_lang') === 'am' ? 'am' : 'en', data: null, maps: [], lb: { items: [], i: 0 } };
  const CITY = { lat: 6.03, lng: 37.55 }; // approximate city centre

  // ---------- utilities ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (o) => (!o ? '' : typeof o === 'string' ? o : o[state.lang] || o.en || '');
  const trl = (o) => (o ? (o[state.lang] && o[state.lang].length ? o[state.lang] : o.en) || [] : []);
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  const T = (k) => get(S[state.lang], k) ?? get(S.en, k) ?? k;
  const para = (txt) => esc(txt).split(/\n{2,}/).filter(Boolean).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const media = (item, fallback, alt = '') => item && item.image
    ? `<img src="${esc(item.image)}" alt="${esc(alt)}" loading="lazy" decoding="async">`
    : Art.scene((item && item.scene) || fallback, (item && (item.slug || item.id)) || fallback);
  const fmtDate = (d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => { try { return new Intl.DateTimeFormat(state.lang === 'am' ? 'am-ET' : 'en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')); } catch { return d; } };
  const km = (a, b) => { const R = 6371, rad = (x) => (x * Math.PI) / 180; const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const hasCoords = (x) => typeof x.lat === 'number' && typeof x.lng === 'number';
  const dirUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const amCls = () => (state.lang === 'am' ? ' lang-am' : '');

  const ICON = {
    plane: '<path d="M2 16l20-8-8 20-3-9-9-3z"/>', bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    bed: '<path d="M3 18V7M3 13h18v5M21 18v-3a3 3 0 00-3-3h-7v4"/><circle cx="7" cy="10.5" r="1.5"/>', food: '<path d="M6 3v8a2 2 0 002 2v8M10 3v8M14 3c0 6 4 6 4 10v8"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    hands: '<path d="M7 11l3-3a2 2 0 013 0l4 4a2 2 0 010 3l-3 3a4 4 0 01-5.6 0L5 15"/><path d="M3 13l4-4"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', phone: '<path d="M5 3h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A17 17 0 013 5a2 2 0 012-2z"/>',
    pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', ticket: '<path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3 3 0 000-6H8a3 3 0 010-6h7.5"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', play: '<path d="M8 5v14l11-7z"/>',
  };
  const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ICON.info}</svg>`;

  const NAV = [
    ['/', 'home'], ['/destinations', 'destinations', 'dest'], ['/culture', 'culture'], ['/experiences', 'experiences', 'exp'], ['/map', 'map'],
    ['/directory', 'directory'], ['/events', 'events'], ['/guide', 'guide'], ['/about', 'about'], ['/contact', 'contact'],
  ];

  // ---------- chrome: navigation, mega menu, drawer, footer ----------
  function renderChrome() {
    const d = state.data;
    document.documentElement.lang = state.lang;
    document.body.classList.toggle('lang-am', state.lang === 'am');
    $$('[data-t]').forEach((el) => { el.textContent = T(el.dataset.t); });
    $('[data-t-office]').textContent = state.lang === 'am' ? 'ባህልና ቱሪዝም' : 'Culture & Tourism';
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));

    const PRIMARY = ['/destinations', '/culture', '/experiences', '/map'];
    $('#primary-nav').innerHTML = `<ul>${NAV.filter(([h]) => PRIMARY.includes(h)).map(([href, key, mega]) => `<li><a href="${href}" data-link data-nav="${href}"${mega ? ` data-mega="${mega}" aria-haspopup="true" aria-expanded="false"` : ''}>${esc(T('nav.' + key))}</a></li>`).join('')}</ul>`;

    const OV = [...NAV, ['/gallery', 'gallery']];
    $('#ov-nav').innerHTML = `<ol>${OV.map(([href, key], i) => `<li style="--i:${i}"><a href="${href}" data-link data-nav="${href}" data-ov="${key}"><small>${String(i + 1).padStart(2, '0')}</small><span>${esc(T('nav.' + key))}</span></a></li>`).join('')}</ol>`;
    $('#ov-media').innerHTML = OV.map(([, key]) => { const it = menuImage(key); return `<div class="ov-img" data-ov-img="${key}">${it ? `<img src="${esc(it.image)}" alt="" loading="lazy">` : Art.scene(OV_SCENE[key] || 'lake', key)}</div>`; }).join('');
    const of = d.office || {};
    $('#ov-foot').innerHTML = `<div><small>${esc(T('office'))}</small><p>${esc(tr(of.officeName))}</p></div><div><small>${esc(T('address'))}</small><p>${esc(tr(of.address))}</p></div><div class="ov-lang"><small>${esc(T('language'))}</small><p><button type="button" data-lang="en">English</button> · <button type="button" data-lang="am" lang="am">አማርኛ</button></p></div>`;

    const f = d.office || {};
    const socials = ['facebook', 'telegram', 'instagram', 'youtube', 'x'].filter((k) => f[k]);
    $('#footer').innerHTML = `
      <div class="wrap footer-grid">
        <div class="f-brand">
          <a class="brand" href="/" data-link><span class="logo-slot" aria-hidden="true">${$('.logo-slot svg').outerHTML}</span><span class="brand-text"><strong>Arba Minch</strong><small>${esc(tr(f.officeName))}</small></span></a>
          <p>${esc(T('footerLead'))}</p>
          ${socials.length ? `<div class="socials">${socials.map((k) => `<a href="${esc(f[k])}" target="_blank" rel="noopener">${k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1)}</a>`).join('')}</div>` : ''}
        </div>
        <div><h4>${esc(T('nav.destinations'))}</h4><ul>${d.destinations.slice(0, 7).map((x) => `<li><a href="/destinations/${esc(x.slug)}" data-link>${esc(tr(x.name))}</a></li>`).join('')}</ul></div>
        <div><h4>${esc(T('explore'))}</h4><ul>${['culture', 'experiences', 'map', 'events', 'guide', 'gallery'].map((k) => `<li><a href="/${k}" data-link>${esc(T('nav.' + k))}</a></li>`).join('')}</ul></div>
        <div><h4>${esc(T('office'))}</h4><ul class="f-contact">
          <li>${icon('pin')}<span>${esc(tr(f.address))}</span></li>
          <li>${icon('phone')}<span>${esc(f.phone || '')}</span></li>
          <li>${icon('mail')}<span>${esc(f.email || '')}</span></li>
          ${!f.contactVerified ? `<li class="muted small">${esc(T('placeholder'))}</li>` : ''}
          <li><a href="/about" data-link>${esc(T('nav.about'))}</a> · <a href="/contact" data-link>${esc(T('nav.contact'))}</a></li>
        </ul></div>
      </div>
      <div class="wrap footer-base"><span>© ${new Date().getFullYear()} ${esc(T('rights'))}</span><span>${esc(T('mapAttribution'))} · <a href="/credits" data-link>${esc(T('credits'))}</a></span><a href="/admin" class="staff">${esc(T('staff'))}</a></div>`;
  }

  const OV_SCENE = { home: 'viewpoint', destinations: 'lake', culture: 'village', experiences: 'boat', map: 'viewpoint', directory: 'city', events: 'festival', guide: 'mountains', about: 'city', contact: 'lakeSunset', gallery: 'lakeSunset' };
  function menuImage(key) {
    const d = state.data; const by = (list, slug) => (list || []).find((x) => x.image && (!slug || x.slug === slug));
    const h = d.homepage || {};
    return ({
      home: h.heroImage ? { image: h.heroImage } : null, destinations: by(d.destinations, 'lake-chamo'), culture: by(d.culture, 'houses') || by(d.culture),
      experiences: by(d.experiences, 'wildlife-safari'), map: by(d.destinations, 'arba-minch-viewpoints'), directory: by(d.experiences, 'community-tourism'),
      events: by(d.culture, 'festivals'), guide: by(d.experiences, 'mountain-nature'), about: by(d.culture, 'gamo-heritage'), contact: by(d.destinations, 'lake-abaya'), gallery: by(d.gallery),
    })[key] || null;
  }

  function renderMega(kind) {
    const d = state.data; const mega = $('#mega');
    if (kind === 'dest') {
      mega.innerHTML = `<div class="wrap mega-inner"><div class="mega-head"><p class="eyebrow">${esc(T('megaDest'))}</p><a class="link-arrow" href="/destinations" data-link>${esc(T('megaDestAll'))} ${icon('arrow')}</a><a class="mega-map" href="/map" data-link>${icon('pin')} ${esc(T('megaMap'))}</a></div>
        <div class="mega-grid">${d.destinations.map((x) => `<a class="mega-card" href="/destinations/${esc(x.slug)}" data-link><span class="mega-thumb">${media(x, 'lake')}</span><span><strong>${esc(tr(x.name))}</strong><small>${esc(x.isExcursion ? T('excursion') : tr(x.tagline))}</small></span></a>`).join('')}</div></div>`;
    } else {
      mega.innerHTML = `<div class="wrap mega-inner"><div class="mega-head"><p class="eyebrow">${esc(T('megaExp'))}</p><a class="link-arrow" href="/experiences" data-link>${esc(T('megaExpAll'))} ${icon('arrow')}</a></div>
        <div class="mega-grid four">${d.experiences.map((x) => `<a class="mega-card" href="/experiences#${esc(x.slug)}" data-link><span class="mega-thumb">${media(x, 'lake')}</span><span><strong>${esc(tr(x.title))}</strong><small>${esc(tr(x.where))}</small></span></a>`).join('')}</div></div>`;
    }
    mega.hidden = false; mega.dataset.kind = kind;
    $('#header').classList.add('mega-open');
    $$('[data-mega]').forEach((a) => a.setAttribute('aria-expanded', String(a.dataset.mega === kind)));
  }
  function closeMega() { const m = $('#mega'); if (m.hidden) return; m.hidden = true; $('#header').classList.remove('mega-open'); $$('[data-mega]').forEach((a) => a.setAttribute('aria-expanded', 'false')); }

  function bindChrome() {
    const header = $('#header');
    let timer;
    header.addEventListener('mouseover', (e) => {
      const a = e.target.closest('[data-mega]');
      if (a && matchMedia('(min-width: 1180px)').matches) { clearTimeout(timer); if ($('#mega').hidden || $('#mega').dataset.kind !== a.dataset.mega) renderMega(a.dataset.mega); }
      else if (e.target.closest('#primary-nav a:not([data-mega])')) closeMega();
    });
    header.addEventListener('mouseleave', () => { timer = setTimeout(closeMega, 180); });
    header.addEventListener('mouseenter', () => clearTimeout(timer));
    header.addEventListener('keydown', (e) => {
      const a = e.target.closest('[data-mega]');
      if (a && (e.key === 'ArrowDown' || e.key === ' ')) { e.preventDefault(); renderMega(a.dataset.mega); const first = $('#mega a'); first && first.focus(); }
      if (e.key === 'Escape') { closeMega(); toggleDrawer(false); }
    });
    header.addEventListener('focusout', (e) => { if (!header.contains(e.relatedTarget)) closeMega(); });
    $('#burger').addEventListener('click', () => toggleDrawer(!document.body.classList.contains('menu-open')));
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });
    const ov = $('#overlay');
    ov.addEventListener('mouseover', (e) => { const a = e.target.closest('[data-ov]'); if (a) showOvImage(a.dataset.ov); });
    ov.addEventListener('focusin', (e) => { const a = e.target.closest('[data-ov]'); if (a) showOvImage(a.dataset.ov); });
    ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { toggleDrawer(false); $('#burger').focus(); } });
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  function showOvImage(key) { $$('.ov-img').forEach((el) => el.classList.toggle('on', el.dataset.ovImg === key)); }
  let ovTimer;
  function toggleDrawer(open) {
    const ov = $('#overlay'); if (!ov) return;
    if (open === document.body.classList.contains('menu-open')) return;
    clearTimeout(ovTimer); closeMega();
    $('#burger').setAttribute('aria-expanded', String(open));
    $('.burger-label').textContent = open ? T('close') : T('menu');
    if (open) {
      ov.hidden = false; requestAnimationFrame(() => document.body.classList.add('menu-open'));
      const cur = NAV.find(([h]) => h !== '/' && location.pathname.startsWith(h)); showOvImage(cur ? cur[1] : 'home');
      setTimeout(() => { const a = $('.ov-nav a'); a && a.focus({ preventScroll: true }); }, 400);
    } else {
      document.body.classList.remove('menu-open'); ovTimer = setTimeout(() => { ov.hidden = true; }, 700);
    }
  }
  function setLang(l) { state.lang = l; localStorage.setItem('am_lang', l); renderChrome(); render(); }

  // ---------- shared components ----------
  function pageHero({ label, title, lead, item, scene, small }) {
    return `<section class="page-hero${small ? ' small' : ''}"><div class="ph-media kenburns" data-parallax="0.2">${media(item || { scene }, scene, '')}</div><div class="ph-shade"></div>
      <div class="wrap ph-content reveal"><p class="eyebrow light">${esc(label || '')}</p><h1 class="split">${splitWords(title, 0.15)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</div>${item && item.image && (item.photoCredit || item.credit || item.heroCredit) ? `<p class="credit">${esc(item.photoCredit || item.credit || item.heroCredit)}</p>` : ''}</section>`;
  }
  // Pick a photographed record to use as a page header image.
  const photo = (list, pred = () => true) => (list || []).find((x) => x.image && pred(x));
  const homeHero = () => { const h = state.data.homepage || {}; return h.heroImage ? { image: h.heroImage, heroCredit: h.heroCredit } : null; };
  const splitWords = (text, delay = 0) => esc(text).split(/\s+/).map((w, i) => `<span class="w"><span style="--d:${(delay + i * 0.09).toFixed(2)}s">${w}</span></span>`).join(' ');
  const sectionHead = (label, title, link, linkText, lead) => `<div class="section-head reveal"><div><p class="eyebrow">${esc(label)}</p><h2>${esc(title)}</h2>${lead ? `<p class="section-lead">${esc(lead)}</p>` : ''}</div>${link ? `<a class="link-arrow" href="${link}" data-link>${esc(linkText || T('viewAll'))} ${icon('arrow')}</a>` : ''}</div>`;
  const chips = (name, items, active) => `<div class="chips" role="group" data-chips="${name}">${items.map(([v, l]) => `<button type="button" class="chip" data-value="${esc(v)}" aria-pressed="${v === active}">${esc(l)}</button>`).join('')}</div>`;

  function destCard(x, big) {
    return `<a class="dest-card${big ? ' big' : ''} reveal" href="/destinations/${esc(x.slug)}" data-link>
      <div class="dc-media">${media(x, 'lake', tr(x.name))}</div><div class="dc-shade"></div>
      ${x.isExcursion ? `<span class="badge gold">${esc(T('excursion'))}</span>` : ''}
      <div class="dc-body"><p class="dc-loc">${icon('pin')} ${esc(tr(x.location))}</p><h3>${esc(tr(x.name))}</h3><p class="dc-sum">${esc(tr(x.summary))}</p><span class="btn-ghost">${esc(T('viewDestination'))} ${icon('arrow')}</span></div></a>`;
  }
  function expTile(x) {
    return `<article class="exp-tile reveal" id="${esc(x.slug)}" tabindex="0"><div class="et-media">${media(x, 'savannah', tr(x.title))}</div><div class="et-shade"></div>
      <div class="et-body"><h3>${esc(tr(x.title))}</h3><div class="et-more"><div><p>${esc(tr(x.summary))}</p><dl><div><dt>${esc(T('where'))}</dt><dd>${esc(tr(x.where))}</dd></div><div><dt>${esc(T('best'))}</dt><dd>${esc(tr(x.bestTime))}</dd></div></dl></div></div></div></article>`;
  }
  function eventCard(e) {
    const start = e.startDate; const end = e.endDate && e.endDate !== e.startDate ? e.endDate : '';
    return `<article class="event reveal"><div class="ev-date"><strong>${esc(fmtDate(start, { day: 'numeric' }))}</strong><span>${esc(fmtDate(start, { month: 'short' }))}</span><small>${esc(start.slice(0, 4))}</small></div>
      <div class="ev-media">${media(e, 'festival', tr(e.title))}</div>
      <div class="ev-body"><p class="eyebrow">${esc(e.type)}</p><h3>${esc(tr(e.title))}</h3>
      <p class="meta">${icon('calendar')} ${esc(fmtDate(start))}${end ? ' – ' + esc(fmtDate(end)) : ''}  ·  ${icon('pin')} ${esc(tr(e.location))}</p>
      <p>${esc(tr(e.summary))}</p>${tr(e.dateNote) ? `<p class="note">${esc(T('dateNote'))}: ${esc(tr(e.dateNote))}</p>` : ''}</div></article>`;
  }
  function itinCard(it) {
    const days = []; let cur = null;
    trl(it.plan).forEach((line) => { const m = line.match(/^(Day\s*\d+|ቀን\s*\d+)\s*:\s*(.*)$/i); if (m || !cur) { cur = { label: m ? m[1] : `${T('day')} 1`, steps: [] }; days.push(cur); if (m) { if (m[2]) cur.steps.push(m[2]); return; } } cur.steps.push(line); });
    return `<article class="itin reveal"><header><span class="badge ${it.kind === 'official' ? 'green' : 'outline'}">${esc(it.kind === 'official' ? T('official') : T('suggested'))}</span><span class="itin-days">${it.days} ${esc(it.days === 1 ? T('day') : T('days'))}</span></header>
      <h3>${esc(tr(it.title))}</h3><p>${esc(tr(it.summary))}</p>
      <ol class="timeline">${days.map((d) => `<li><strong>${esc(d.label)}</strong><ul>${d.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></li>`).join('')}</ol>
      ${it.kind !== 'official' ? `<p class="note">${esc(T('suggestedNote'))}</p>` : ''}</article>`;
  }
  function galleryGrid(items) {
    return `<div class="masonry">${items.map((g, i) => `<button type="button" class="m-item ${esc(g.shape || 'square')} reveal" data-lb-open="${i}" aria-label="${esc(tr(g.caption))}">
      <span class="m-media">${media(g, 'lake', tr(g.caption))}</span>${g.mediaType === 'video' ? `<span class="m-play">${icon('play')}</span>` : ''}
      <span class="m-cap"><small>${esc(g.category)}</small>${esc(tr(g.caption))}</span></button>`).join('')}</div>`;
  }

  // ---------- pages ----------
  function pageHome() {
    const d = state.data; const h = d.homepage || {};
    const feat = d.destinations.filter((x) => x.featured);
    return `
    <section class="hero">
      <div class="hero-media kenburns" data-parallax="0.25">${h.heroImage ? `<img src="${esc(h.heroImage)}" alt="" fetchpriority="high">` : Art.scene('viewpoint', 'hero')}</div>
      <div class="hero-shade"></div>
      <div class="wrap hero-content">
        <p class="eyebrow light rise" style="--d:.1s">${esc(tr(h.eyebrow))}</p>
        <h1 class="split">${splitWords(tr(h.headline), 0.35)}</h1>
        <p class="lead rise" style="--d:.45s">${esc(tr(h.lead))}</p>
        <div class="ctas rise" style="--d:.6s"><a class="btn primary" href="/destinations" data-link>${esc(tr(h.ctaPrimary))}</a><a class="btn glass" href="/culture" data-link>${esc(tr(h.ctaSecondary))}</a></div>
      </div>
      ${h.heroCredit ? `<p class="credit">${esc(h.heroCredit)}</p>` : ''}
      <p class="hero-side">6.03° N · 37.55° E — ${esc(state.lang === 'am' ? 'ጋሞ፣ ደቡብ ኢትዮጵያ' : 'Gamo, Southern Ethiopia')}</p>
      <a class="scroll-cue" href="#intro" aria-label="${esc(T('scroll'))}"><span class="sc-line"></span><small>${esc(T('scroll'))}</small></a>
    </section>

    <div class="marquee" aria-hidden="true"><div class="mq-track">${[0, 1].map(() => `<span>${d.destinations.map((x) => `${esc(tr(x.name))}<i>✦</i>`).join('')}</span>`).join('')}</div></div>

    <section class="intro wrap" id="intro">
      <h2 class="display reveal">${esc(tr(h.introTitle))}</h2>
      <div class="intro-side reveal"><p>${esc(tr(h.introText))}</p>
        <ul class="facts"><li><strong>40</strong><span>${state.lang === 'am' ? 'ምንጮች' : 'springs gave the city its name'}</span></li><li><strong>2</strong><span>${state.lang === 'am' ? 'ታላላቅ ሐይቆች' : 'great Rift Valley lakes'}</span></li><li><strong>1</strong><span>${state.lang === 'am' ? 'ብሔራዊ ፓርክ' : 'national park on the doorstep'}</span></li></ul></div>
    </section>

    <section class="section wrap">
      ${sectionHead(T('featured'), T('featuredTitle'), '/destinations', T('megaDestAll'))}
      <div class="dest-bento">${feat.slice(0, 7).map((x, i) => destCard(x, i === 0)).join('')}</div>
    </section>

    <section class="band forest">
      <div class="wrap culture-split">
        <div class="cs-media reveal">${media(d.culture[0], 'village', tr(d.culture[0]?.title))}<span class="cs-tag">${esc(tr(d.culture[0]?.kicker))}</span></div>
        <div class="cs-text">
          <p class="eyebrow gold reveal">${esc(T('cultureLabel'))}</p><h2 class="reveal">${esc(T('cultureTitle'))}</h2><p class="lead reveal">${esc(T('cultureLead'))}</p>
          <div class="story-rail">${d.culture.slice(1, 6).map((c) => `<a class="story reveal" href="/culture#${esc(c.slug)}" data-link><span class="story-media">${media(c, 'village', tr(c.title))}</span><small>${esc(tr(c.kicker))}</small><strong>${esc(tr(c.title))}</strong></a>`).join('')}</div>
          <a class="btn light reveal" href="/culture" data-link>${esc(T('readStory'))} ${esc(T('nav.culture'))}</a>
        </div>
      </div>
    </section>

    <section class="section wrap">
      ${sectionHead(T('expLabel'), T('expTitle'), '/experiences', T('megaExpAll'))}
      <div class="exp-grid">${d.experiences.slice(0, 8).map(expTile).join('')}</div>
    </section>

    <section class="band sand">
      <div class="wrap map-teaser">
        <div class="reveal"><p class="eyebrow">${esc(T('mapLabel'))}</p><h2>${esc(T('mapTitle'))}</h2><p class="lead">${esc(T('mapLead'))}</p><a class="btn primary" href="/map" data-link>${icon('pin')} ${esc(T('openMap'))}</a></div>
        <div class="mt-map reveal" data-map="teaser"></div>
      </div>
    </section>

    ${d.events.length ? `<section class="section wrap">${sectionHead(T('eventsLabel'), T('eventsTitle'), '/events')}<div class="events">${d.events.slice(0, 3).map(eventCard).join('')}</div></section>` : ''}

    <section class="section wrap">
      ${sectionHead(T('guideLabel'), T('itinTitle'), '/guide', T('nav.guide'), T('itinLead'))}
      <div class="itins">${d.itineraries.map(itinCard).join('')}</div>
    </section>

    <section class="section wrap">
      ${sectionHead(T('galleryLabel'), T('galleryTitle'), '/gallery')}
      ${galleryGrid(d.gallery.slice(0, 8))}
    </section>

    <section class="cta-band">
      <div class="cta-media">${media(photo(d.destinations, (x) => x.slug === 'lake-abaya'), 'lakeSunset')}</div><div class="cta-shade"></div>
      <div class="wrap cta-inner reveal"><h2>${esc(T('contactTitle'))}</h2><p class="lead">${esc(T('contactLead'))}</p><a class="btn primary" href="/contact" data-link>${esc(T('tabVisitor'))}</a></div>
    </section>`;
  }

  function pageDestinations() {
    const d = state.data;
    const cats = [...new Set(d.destinations.map((x) => x.category))];
    return pageHero({ label: T('featured'), title: T('nav.destinations'), lead: T('featuredTitle'), scene: 'lake', item: photo(d.destinations, (x) => x.slug === 'lake-chamo') || photo(d.destinations) }) +
      `<section class="section wrap">${chips('dest', [['all', T('all')], ...cats.map((c) => [c, T('cat.' + c)])], 'all')}
      <div class="dest-list">${d.destinations.map((x, i) => `
        <article class="dl-item reveal ${i % 2 ? 'flip' : ''}" data-cat="${esc(x.category)}">
          <a class="dl-media" href="/destinations/${esc(x.slug)}" data-link tabindex="-1">${media(x, 'lake', tr(x.name))}${x.isExcursion ? `<span class="badge gold">${esc(T('excursion'))}</span>` : ''}</a>
          <div class="dl-text"><p class="eyebrow">${esc(T('cat.' + x.category))}</p><h2><a href="/destinations/${esc(x.slug)}" data-link>${esc(tr(x.name))}</a></h2><p class="tagline">${esc(tr(x.tagline))}</p><p>${esc(tr(x.summary))}</p>
            <ul class="mini-facts"><li>${icon('pin')} ${esc(tr(x.location))}</li>${x.distance ? `<li>${icon('route')} ${esc(x.distance)}</li>` : ''}</ul>
            <a class="btn primary" href="/destinations/${esc(x.slug)}" data-link>${esc(T('viewDestination'))}</a></div>
        </article>`).join('')}</div></section>`;
  }

  function pageDestination(slug) {
    const d = state.data; const x = d.destinations.find((y) => y.slug === slug);
    if (!x) return pageNotFound();
    const others = d.destinations.filter((y) => y !== x);
    const nearby = hasCoords(x) ? others.filter(hasCoords).map((y) => ({ y, dist: km(x, y) })).sort((a, b) => a.dist - b.dist).slice(0, 3) : [];
    const photos = (x.photos || []);
    return `
    <section class="page-hero tall"><div class="ph-media kenburns">${media(x, 'lake', tr(x.name))}</div><div class="ph-shade"></div>
      <div class="wrap ph-content reveal"><nav class="crumbs" aria-label="Breadcrumb"><a href="/" data-link>${esc(T('nav.home'))}</a> / <a href="/destinations" data-link>${esc(T('nav.destinations'))}</a></nav>
      ${x.isExcursion ? `<span class="badge gold">${esc(T('excursion'))}</span>` : ''}<h1>${esc(tr(x.name))}</h1><p class="lead">${esc(tr(x.tagline))}</p></div>
      ${x.photoCredit ? `<p class="credit">${esc(x.photoCredit)}</p>` : ''}</section>
    <section class="wrap detail">
      <article class="detail-main">
        <p class="lead dark reveal">${esc(tr(x.summary))}</p>
        <div class="prose reveal${amCls()}">${para(tr(x.story))}</div>
        ${trl(x.highlights).length ? `<h2 class="reveal">${esc(T('highlights'))}</h2><ul class="highlights reveal">${trl(x.highlights).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        ${photos.length ? `<div class="photo-strip reveal">${photos.map((p) => `<img src="${esc(p)}" alt="${esc(tr(x.name))}" loading="lazy">`).join('')}</div>` : ''}
      </article>
      <aside class="detail-side">
        <div class="info-card reveal">
          <h3>${esc(T('visitorInfo'))}</h3>
          ${x.isExcursion ? `<p class="excursion-note">${icon('route')} ${esc(T('excursion'))}</p>` : ''}
          <dl>
            <div><dt>${icon('pin')} ${esc(T('location'))}</dt><dd>${esc(tr(x.location))}</dd></div>
            ${x.distance ? `<div><dt>${icon('route')} ${esc(T('distance'))}</dt><dd>${esc(x.distance)}</dd></div>` : ''}
            ${x.openingHours ? `<div><dt>${icon('clock')} ${esc(T('hours'))}</dt><dd>${esc(x.openingHours)}</dd></div>` : ''}
            ${x.fees ? `<div><dt>${icon('ticket')} ${esc(T('fees'))}</dt><dd>${esc(x.fees)}</dd></div>` : ''}
          </dl>
          ${tr(x.visitorInfo) ? `<p class="small">${esc(tr(x.visitorInfo))}</p>` : ''}
          ${hasCoords(x) ? `<div class="side-map" data-map="single" data-slug="${esc(x.slug)}"></div>${!x.coordsVerified ? `<p class="note">${esc(T('approx'))}</p>` : ''}<a class="btn primary block" href="${dirUrl(x)}" target="_blank" rel="noopener">${icon('route')} ${esc(T('directions'))}</a>` : ''}
        </div>
        ${nearby.length ? `<div class="nearby reveal"><h3>${esc(T('nearby'))}</h3>${nearby.map(({ y, dist }) => `<a href="/destinations/${esc(y.slug)}" data-link><span class="nb-thumb">${media(y, 'lake')}</span><span><strong>${esc(tr(y.name))}</strong><small>≈ ${Math.max(1, Math.round(dist))} ${esc(T('km'))}</small></span></a>`).join('')}</div>` : ''}
      </aside>
    </section>
    <section class="section wrap">${sectionHead(T('more'), T('nav.destinations'), '/destinations')}<div class="rail">${others.map((y) => destCard(y)).join('')}</div></section>`;
  }

  function pageCulture() {
    const d = state.data;
    return pageHero({ label: T('cultureLabel'), title: T('cultureTitle'), lead: T('cultureLead'), scene: 'village', item: d.culture.find((c) => c.image) }) +
      `<section class="section wrap chapters">${d.culture.map((c, i) => `
        <article class="chapter ${i % 2 ? 'flip' : ''}" id="${esc(c.slug)}">
          <div class="ch-media reveal">${media(c, 'village', tr(c.title))}${c.photoCredit ? `<small class="credit">${esc(c.photoCredit)}</small>` : ''}</div>
          <div class="ch-text reveal"><span class="ch-num">${String(i + 1).padStart(2, '0')}</span><p class="eyebrow">${esc(tr(c.kicker))}</p><h2>${esc(tr(c.title))}</h2><p class="lead dark">${esc(tr(c.summary))}</p>${tr(c.body) ? `<div class="prose">${para(tr(c.body))}</div>` : ''}</div>
        </article>`).join('')}</section>
      <section class="band forest quote"><div class="wrap reveal"><blockquote>${state.lang === 'am' ? '«ባህላችን በእጃችን ይሸመናል፣ በልባችን ይኖራል።»' : '“Our culture is woven by our hands and lives in our hearts.”'}</blockquote>
        <a class="btn light" href="/destinations/dorze-village" data-link>${esc(tr(d.destinations.find((x) => x.slug === 'dorze-village')?.name) || 'Dorze')} ${icon('arrow')}</a></div></section>`;
  }

  function pageExperiences() {
    const d = state.data;
    return pageHero({ label: T('expLabel'), title: T('expTitle'), scene: 'boat', item: photo(d.experiences, (x) => x.slug === 'boat-tours') || photo(d.experiences) }) + `<section class="section wrap"><div class="exp-grid large">${d.experiences.map(expTile).join('')}</div></section>`;
  }

  function pageMap() {
    const cats = ['nature', 'lakes', 'wildlife', 'culture', 'viewpoints', 'services'];
    const pts = mapPoints();
    return `<section class="map-page"><aside class="map-side">
        <p class="eyebrow">${esc(T('mapLabel'))}</p><h1>${esc(T('mapTitle'))}</h1><p class="small">${esc(T('mapLead'))}</p>
        ${chips('map', [['all', T('all')], ...cats.filter((c) => pts.some((p) => p.cat === c)).map((c) => [c, T('cat.' + c)])], 'all')}
        <ul class="place-list">${pts.map((p, i) => `<li data-cat="${p.cat}"><button type="button" data-fly="${i}"><span class="dot dot-${p.cat}"></span><span><strong>${esc(p.name)}</strong><small>${esc(T('cat.' + p.cat) || '')}${p.approx ? ' · ' + esc(T('approxShort')) : ''}</small></span></button></li>`).join('')}</ul>
        <p class="note">${esc(T('mapNote'))}</p></aside>
      <div class="map-main" data-map="full"></div></section>`;
  }

  function pageDirectory() {
    const d = state.data; const types = [...new Set(d.listings.map((l) => l.type))];
    const body = d.listings.length ? `${chips('dir', [['all', T('all')], ...types.map((t) => [t, t])], 'all')}
      <div class="listings">${d.listings.map((l) => `<article class="listing reveal" data-cat="${esc(l.type)}"><div class="li-media">${l.image ? `<img src="${esc(l.image)}" alt="${esc(l.name)}" loading="lazy">` : Art.scene(l.type === 'Restaurant' ? 'food' : l.type.includes('Lodge') ? 'viewpoint' : 'city', l.id)}</div>
        <div class="li-body"><p class="eyebrow">${esc(l.type)}</p><h3>${esc(l.name)}</h3><p>${esc(tr(l.description))}</p>
        ${l.address ? `<p class="meta">${icon('pin')} ${esc(l.address)}</p>` : ''}
        ${l.services?.length ? `<ul class="tags">${l.services.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
        <div class="li-actions">${l.phone ? `<a href="tel:${esc(l.phone.replace(/\s/g, ''))}">${icon('phone')} ${esc(l.phone)}</a>` : ''}${l.email ? `<a href="mailto:${esc(l.email)}">${icon('mail')} ${esc(T('email'))}</a>` : ''}${l.website ? `<a href="${esc(l.website)}" target="_blank" rel="noopener">${icon('globe')} ${esc(T('website'))}</a>` : ''}</div>
        <p class="verified">✓ ${esc(T('verified'))}${l.verifiedOn ? ' · ' + esc(fmtDate(l.verifiedOn)) : ''}</p></div></article>`).join('')}</div>`
      : `<div class="empty reveal">${icon('shield', 'big')}<h2>${esc(T('dirEmpty'))}</h2><p>${esc(T('dirEmptyText'))}</p><a class="btn primary" href="/contact" data-link>${esc(T('dirEmptyCta'))}</a></div>`;
    return pageHero({ label: T('dirLabel'), title: T('dirTitle'), lead: T('dirLead'), scene: 'city', item: photo(d.destinations, (x) => x.slug === 'arba-minch-viewpoints'), small: true }) + `<section class="section wrap">${body}</section>`;
  }

  function pageEvents() {
    const d = state.data;
    return pageHero({ label: T('eventsLabel'), title: T('eventsTitle'), scene: 'festival', item: photo(d.events) || photo(d.culture, (x) => x.slug === 'festivals'), small: true }) +
      `<section class="section wrap">${d.events.length ? `<div class="events list">${d.events.map(eventCard).join('')}</div>` : `<div class="empty">${icon('calendar', 'big')}<p>${esc(T('eventsEmpty'))}</p></div>`}</section>`;
  }

  function pageGuide() {
    const d = state.data; const o = d.office || {};
    return pageHero({ label: T('guideLabel'), title: T('guideTitle'), scene: 'mountains', item: photo(d.experiences, (x) => x.slug === 'mountain-nature'), small: true }) + `
      <nav class="subnav wrap" aria-label="${esc(T('nav.guide'))}">${d.guide.map((g) => `<a href="#${esc(g.slug)}">${esc(tr(g.title))}</a>`).join('')}<a href="#itineraries">${esc(T('itinTitle'))}</a><a href="#emergency">${esc(T('emergency'))}</a></nav>
      <section class="section wrap guide-grid">${d.guide.map((g) => `<article class="guide-card reveal" id="${esc(g.slug)}"><span class="gc-icon">${icon(g.icon)}</span><h2>${esc(tr(g.title))}</h2><p class="small">${esc(tr(g.summary))}</p><ul>${trl(g.points).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></article>`).join('')}</section>
      <section class="band sand" id="itineraries"><div class="wrap">${sectionHead(T('guideLabel'), T('itinTitle'), null, null, T('suggestedNote'))}<div class="itins">${d.itineraries.map(itinCard).join('')}</div></div></section>
      <section class="section wrap" id="emergency"><div class="emergency reveal">${icon('phone', 'big')}<div><h2>${esc(T('emergency'))}</h2><ul>${trl(o.emergency).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>${!o.contactVerified ? `<p class="note">${esc(T('placeholder'))}</p>` : ''}</div></div></section>`;
  }

  function pageGallery() {
    const d = state.data; const cats = [...new Set(d.gallery.map((g) => g.category))];
    return pageHero({ label: T('galleryLabel'), title: T('galleryTitle'), scene: 'lakeSunset', item: photo(d.gallery), small: true }) +
      `<section class="section wrap">${chips('gal', [['all', T('all')], ...cats.map((c) => [c, c])], 'all')}<div data-gallery>${galleryGrid(d.gallery)}</div></section>`;
  }

  function pageAbout() {
    const o = state.data.office || {}; const ann = state.data.announcements;
    const list = (title, arr) => trl(arr).length ? `<div class="about-list reveal"><h3>${esc(title)}</h3><ul>${trl(arr).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
    return pageHero({ label: T('aboutLabel'), title: tr(o.officeName), scene: 'city', item: photo(state.data.experiences, (x) => x.slug === 'community-tourism'), small: true }) + `
      <section class="section wrap about">
        ${!o.aboutApproved ? `<p class="notice">${esc(T('draftWording'))}</p>` : ''}
        <div class="about-intro reveal"><p class="lead dark">${esc(tr(o.about))}</p></div>
        <div class="vm"><div class="vm-card reveal"><p class="eyebrow">${esc(T('vision'))}</p><p>${esc(tr(o.vision))}</p></div><div class="vm-card dark reveal"><p class="eyebrow gold">${esc(T('mission'))}</p><p>${esc(tr(o.mission))}</p></div></div>
        <div class="about-lists">${list(T('objectives'), o.objectives)}${list(T('preservation'), o.preservation)}${list(T('promotion'), o.promotion)}</div>
      </section>
      <section class="band sand"><div class="wrap">${sectionHead(T('office'), T('announcements'))}
        ${ann.length ? `<div class="announcements">${ann.map((a) => `<article class="ann reveal"><time>${esc(fmtDate(a.date))}</time>${a.reference ? `<small>Ref. ${esc(a.reference)}</small>` : ''}<h3>${esc(tr(a.title))}</h3><div class="prose">${para(tr(a.body))}</div></article>`).join('')}</div>` : `<p>${esc(T('noAnnouncements'))}</p>`}
      </div></section>
      <section class="section wrap">${officeCard()}</section>`;
  }

  function officeCard() {
    const o = state.data.office || {};
    const socials = ['facebook', 'telegram', 'instagram', 'youtube', 'x'].filter((k) => o[k]);
    return `<div class="office-card reveal"><div><h3>${esc(tr(o.officeName))}</h3>
      ${!o.contactVerified ? `<p class="notice small">${esc(T('placeholder'))}</p>` : ''}
      <dl><div><dt>${icon('pin')} ${esc(T('address'))}</dt><dd>${esc(tr(o.address))}</dd></div>
      <div><dt>${icon('phone')} ${esc(T('phone'))}</dt><dd>${o.contactVerified && o.phone ? `<a href="tel:${esc(o.phone.replace(/\s/g, ''))}">${esc(o.phone)}</a>` : esc(o.phone)}</dd></div>
      <div><dt>${icon('mail')} ${esc(T('officeEmail'))}</dt><dd>${o.contactVerified && o.email ? `<a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : esc(o.email)}</dd></div>
      <div><dt>${icon('clock')} ${esc(T('officeHours'))}</dt><dd>${esc(tr(o.hours))}</dd></div></dl>
      ${socials.length ? `<p class="eyebrow">${esc(T('follow'))}</p><div class="socials dark">${socials.map((k) => `<a href="${esc(o[k])}" target="_blank" rel="noopener">${k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1)}</a>`).join('')}</div>` : ''}
      </div><div class="office-map" data-map="office"></div></div>`;
  }

  function pageContact() {
    const F = (n) => T('f.' + n);
    const topics = ['General question', 'Planning a visit', 'Group or school visit', 'Media & filming', 'Business listing', 'Feedback or complaint', 'Other'];
    const interests = ['wildlife-safari', 'boat-tours', 'cultural-tourism', 'mountain-nature', 'photography', 'food-experiences', 'community-tourism', 'birdwatching'];
    const field = (name, type = 'text', req = false, extra = '') => `<label class="field"><span>${esc(F(name))}${req ? ' *' : ''}</span><input name="${name}" type="${type}"${req ? ' required' : ''} ${extra}><em class="err" data-err="${name}"></em></label>`;
    const hp = '<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>';
    return pageHero({ label: T('contactLabel'), title: T('contactTitle'), lead: T('contactLead'), scene: 'lake', item: homeHero(), small: true }) + `
    <section class="section wrap contact">
      <div class="forms reveal">
        <div class="tabs" role="tablist"><button role="tab" type="button" aria-selected="true" data-tab="contact">${esc(T('tabContact'))}</button><button role="tab" type="button" aria-selected="false" data-tab="visitor">${esc(T('tabVisitor'))}</button></div>
        <form class="form" data-form="contact" novalidate>${hp}
          <div class="row">${field('name', 'text', true, 'autocomplete="name" maxlength="120"')}${field('email', 'email', false, 'autocomplete="email"')}</div>
          <div class="row">${field('phone', 'tel', false, 'autocomplete="tel" maxlength="40"')}<label class="field"><span>${esc(F('topic'))}</span><select name="topic">${topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select></label></div>
          <label class="field"><span>${esc(F('message'))} *</span><textarea name="message" rows="6" required maxlength="3000"></textarea><em class="err" data-err="message"></em></label>
          <button class="btn primary" type="submit">${esc(F('send'))}</button><p class="form-status" role="status"></p></form>
        <form class="form" data-form="visitor" hidden novalidate>${hp}
          <div class="row">${field('name', 'text', true, 'autocomplete="name" maxlength="120"')}${field('country', 'text', false, 'autocomplete="country-name" maxlength="80"')}</div>
          <div class="row">${field('email', 'email', false, 'autocomplete="email"')}${field('phone', 'tel', false, 'autocomplete="tel" maxlength="40"')}</div>
          <div class="row">${field('travelDates', 'text', false, 'maxlength="80" placeholder="e.g. 12–15 January"')}${field('groupSize', 'number', false, 'min="1" max="500"')}</div>
          <fieldset class="field"><legend>${esc(F('interests'))}</legend><div class="chips">${interests.map((s) => { const e = state.data.experiences.find((x) => x.slug === s); return e ? `<label class="chip check"><input type="checkbox" name="interests" value="${esc(tr(e.title))}"><span>${esc(tr(e.title))}</span></label>` : ''; }).join('')}</div></fieldset>
          <label class="field"><span>${esc(F('message'))} *</span><textarea name="message" rows="5" required maxlength="3000"></textarea><em class="err" data-err="message"></em></label>
          <button class="btn primary" type="submit">${esc(F('send'))}</button><p class="form-status" role="status"></p></form>
      </div>
      <div class="contact-side">${officeCard()}</div>
    </section>`;
  }

  function pageCredits() {
    const c = state.data.credits || [];
    return pageHero({ label: T('aboutLabel'), title: T('credits'), lead: T('creditsLead'), scene: 'lake', item: homeHero(), small: true }) +
      `<section class="section wrap"><div class="credits">${c.map((x) => `<figure class="credit-item"><img src="${esc(x.url)}" alt="" loading="lazy"><figcaption><strong>${esc(x.title.replace(/\.(jpe?g|png)$/i, ''))}</strong><span>${esc(x.author)}</span><span>${x.licenseUrl ? `<a href="${esc(x.licenseUrl)}" target="_blank" rel="noopener license">${esc(x.license)}</a>` : esc(x.license)} · <a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(T('source'))}</a></span></figcaption></figure>`).join('')}</div>
      <p class="note">${esc(T('creditsNote'))}</p></section>`;
  }

  function pageNotFound() {
    return `<section class="notfound wrap"><h1>${esc(T('notFound'))}</h1><p>${esc(T('notFoundText'))}</p><a class="btn primary" href="/" data-link>${esc(T('backHome'))}</a></section>`;
  }

  // ---------- maps ----------
  function mapPoints() {
    const d = state.data;
    const pts = d.destinations.filter(hasCoords).map((x) => ({ name: tr(x.name), cat: x.category, lat: x.lat, lng: x.lng, approx: !x.coordsVerified, summary: tr(x.summary), href: `/destinations/${x.slug}`, slug: x.slug, excursion: x.isExcursion }));
    pts.unshift({ name: T('city'), cat: 'viewpoints', lat: CITY.lat, lng: CITY.lng, approx: true, summary: tr(d.homepage?.introText).slice(0, 160) + '…', href: '/', city: true });
    d.listings.filter(hasCoords).forEach((l) => pts.push({ name: l.name, cat: 'services', lat: l.lat, lng: l.lng, approx: false, summary: `${l.type}${l.address ? ' · ' + l.address : ''}`, href: '/directory' }));
    return pts;
  }
  function pinIcon(cat, big) { return L.divIcon({ className: '', html: `<span class="pin pin-${cat}${big ? ' big' : ''}"><i></i></span>`, iconSize: [30, 40], iconAnchor: [15, 38], popupAnchor: [0, -34] }); }
  function popupHtml(p, all) {
    const near = all.filter((q) => q !== p && !q.city).map((q) => ({ q, dist: km(p, q) })).sort((a, b) => a.dist - b.dist).slice(0, 3);
    return `<div class="pop"><strong>${esc(p.name)}</strong>${p.approx ? `<span class="badge outline">${esc(T('approxShort'))}</span>` : ''}${p.excursion ? `<span class="badge gold">${esc(T('excursion'))}</span>` : ''}
      <p>${esc(p.summary)}</p><div class="pop-actions">${p.slug ? `<a href="${p.href}" data-link>${esc(T('viewDestination'))}</a>` : ''}<a href="${dirUrl(p)}" target="_blank" rel="noopener">${esc(T('directions'))}</a></div>
      ${near.length ? `<p class="pop-near"><small>${esc(T('nearby'))}</small>${near.map(({ q, dist }) => `<span>${esc(q.name)} · ≈${Math.max(1, Math.round(dist))} ${esc(T('km'))}</span>`).join('')}</p>` : ''}</div>`;
  }
  function baseMap(el, opts = {}) {
    const map = L.map(el, { scrollWheelZoom: !!opts.scroll, zoomControl: opts.zoomControl !== false, attributionControl: true, dragging: opts.dragging !== false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
    state.maps.push(map); return map;
  }
  function addPoint(map, p, all, layer) {
    const g = L.layerGroup();
    if (p.approx) L.circle([p.lat, p.lng], { radius: 1200, color: '#123C32', weight: 1.5, dashArray: '4 6', fillColor: '#D9A441', fillOpacity: 0.08 }).addTo(g);
    const m = L.marker([p.lat, p.lng], { icon: pinIcon(p.cat, p.city), title: p.name, alt: p.name }).bindPopup(popupHtml(p, all), { maxWidth: 280 }).addTo(g);
    g.addTo(layer || map); return { g, m };
  }
  function initMaps() {
    if (!window.L) return;
    $$('[data-map]').forEach((el) => {
      const kind = el.dataset.map; const all = mapPoints();
      if (kind === 'teaser') {
        const map = baseMap(el, { scroll: false }); const b = [];
        all.forEach((p) => { addPoint(map, p, all); b.push([p.lat, p.lng]); });
        map.fitBounds(b, { padding: [30, 30] });
      } else if (kind === 'single') {
        const x = state.data.destinations.find((y) => y.slug === el.dataset.slug);
        const map = baseMap(el, { scroll: false, zoomControl: true });
        const p = all.find((q) => q.slug === x.slug);
        addPoint(map, p, all); map.setView([x.lat, x.lng], x.slug === 'lake-abaya' ? 9 : 11);
      } else if (kind === 'office') {
        const o = state.data.office || {}; const map = baseMap(el, { scroll: false });
        const p = hasCoords(o) ? { name: tr(o.officeName), cat: 'culture', lat: o.lat, lng: o.lng, approx: false, summary: tr(o.address) } : { name: T('city'), cat: 'viewpoints', lat: CITY.lat, lng: CITY.lng, approx: true, summary: tr(o.address), city: true };
        addPoint(map, p, [p]); map.setView([p.lat, p.lng], 13);
      } else if (kind === 'full') {
        const map = baseMap(el, { scroll: true }); const groups = []; const b = [];
        all.forEach((p) => { groups.push({ p, ...addPoint(map, p, all) }); b.push([p.lat, p.lng]); });
        map.fitBounds(b, { padding: [40, 40] });
        L.control.scale({ imperial: false }).addTo(map);
        $$('[data-fly]').forEach((btn) => btn.addEventListener('click', () => { const { p, m } = groups[+btn.dataset.fly]; map.flyTo([p.lat, p.lng], 12, { duration: 0.8 }); setTimeout(() => m.openPopup(), 850); }));
        bindChips('map', (v) => {
          groups.forEach(({ p, g }) => { const show = v === 'all' || p.cat === v; if (show && !map.hasLayer(g)) g.addTo(map); if (!show && map.hasLayer(g)) map.removeLayer(g); });
          $$('.place-list li').forEach((li) => { li.hidden = !(v === 'all' || li.dataset.cat === v); });
        });
      }
    });
  }

  // ---------- interactions ----------
  function bindChips(name, onChange) {
    const box = $(`[data-chips="${name}"]`); if (!box) return;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      $$('.chip', box).forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      onChange(b.dataset.value);
    });
  }
  function filterByCat(selector) { return (v) => $$(selector).forEach((el) => { el.hidden = !(v === 'all' || el.dataset.cat === v); }); }

  function bindGallery(scope) {
    const items = () => { const all = state.data.gallery; return all; };
    scope.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lb-open]'); if (!b) return;
      const visible = $$('[data-lb-open]', scope).filter((x) => !x.hidden).map((x) => +x.dataset.lbOpen);
      const list = items(); state.lb.items = visible.map((i) => list[i]); state.lb.i = visible.indexOf(+b.dataset.lbOpen);
      openLightbox();
    });
  }
  function ytId(url) { const m = String(url).match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/); return m && m[1]; }
  function openLightbox() {
    const dlg = $('#lightbox'); const g = state.lb.items[state.lb.i]; if (!g) return;
    let m;
    if (g.mediaType === 'video' && g.videoUrl) {
      const id = ytId(g.videoUrl);
      m = id ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1" title="${esc(tr(g.caption))}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>` : `<video src="${esc(g.videoUrl)}" controls autoplay playsinline poster="${esc(g.image || '')}"></video>`;
    } else m = g.image ? `<img src="${esc(g.image)}" alt="${esc(tr(g.caption))}">` : Art.scene(g.scene, g.id);
    $('.lb-media', dlg).innerHTML = m;
    $('figcaption', dlg).innerHTML = `<strong>${esc(tr(g.caption))}</strong><span>${esc(g.category)}${g.credit ? ' · ' + esc(g.credit) : ''}${!g.image ? ' · ' + esc(T('placeholderArt')) : ''}</span><span class="lb-count">${state.lb.i + 1} / ${state.lb.items.length}</span>`;
    if (!dlg.open) dlg.showModal();
  }
  function bindLightbox() {
    const dlg = $('#lightbox');
    const step = (n) => { state.lb.i = (state.lb.i + n + state.lb.items.length) % state.lb.items.length; openLightbox(); };
    dlg.addEventListener('click', (e) => { const a = e.target.closest('[data-lb]')?.dataset.lb; if (a === 'close' || e.target === dlg) dlg.close(); if (a === 'prev') step(-1); if (a === 'next') step(1); });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
    dlg.addEventListener('close', () => { $('.lb-media', dlg).innerHTML = ''; });
  }

  function bindForms() {
    $$('[data-tab]').forEach((t) => t.addEventListener('click', () => {
      $$('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      $$('[data-form]').forEach((f) => { f.hidden = f.dataset.form !== t.dataset.tab; });
    }));
    $$('[data-form]').forEach((form) => form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form); const status = $('.form-status', form); const btn = $('button[type=submit]', form);
      $$('.err', form).forEach((x) => { x.textContent = ''; }); $$('.invalid', form).forEach((x) => x.classList.remove('invalid'));
      const body = { kind: form.dataset.form, lang: state.lang };
      for (const [k, v] of fd.entries()) { if (k === 'interests') (body.interests = body.interests || []).push(v); else body[k] = v; }
      const local = {};
      if (!String(body.name || '').trim()) local.name = T('f.required');
      if (!String(body.message || '').trim()) local.message = T('f.required');
      if (!body.email && !body.phone) local.email = T('f.oneOf');
      if (Object.keys(local).length) return showErrors(form, local, status);
      btn.disabled = true; status.className = 'form-status'; status.textContent = T('f.sending');
      try {
        const res = await fetch('/api/public/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) { if (out.fields) return showErrors(form, out.fields, status); throw new Error(out.error); }
        form.reset(); status.className = 'form-status ok'; status.textContent = `${T('f.sent')} ${T('f.ref')}: ${out.reference || ''}`;
      } catch (err) { status.className = 'form-status bad'; status.textContent = err.message || T('f.fail'); }
      finally { btn.disabled = false; }
    }));
  }
  function showErrors(form, fields, status) {
    for (const [k, msg] of Object.entries(fields)) { const el = $(`[data-err="${k}"]`, form); if (el) el.textContent = msg; const inp = form.elements[k]; if (inp && inp.classList) inp.classList.add('invalid'); }
    status.className = 'form-status bad'; status.textContent = T('f.fix');
    const first = $('.invalid', form); first && first.focus();
  }

  let io;
  function reveal() {
    const els = $$('.reveal:not(.in)');
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach((e) => e.classList.add('in')); return; }
    io = io || new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((e) => io.observe(e));
  }

  // ---------- parallax ----------
  let pxEls = []; let pxTick = false;
  function initParallax() {
    pxEls = matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : $$('[data-parallax]');
    onPx();
  }
  function onPx() {
    if (pxTick) return; pxTick = true;
    requestAnimationFrame(() => { const y = window.scrollY; pxEls.forEach((el) => { el.style.transform = `translate3d(0, ${(y * parseFloat(el.dataset.parallax)).toFixed(1)}px, 0)`; }); pxTick = false; });
  }
  window.addEventListener('scroll', onPx, { passive: true });

  // ---------- router ----------
  const ROUTES = [
    [/^\/$/, pageHome, 'home'], [/^\/destinations\/?$/, pageDestinations, 'destinations'], [/^\/destinations\/([a-z0-9-]+)\/?$/, pageDestination, 'destinations'],
    [/^\/culture\/?$/, pageCulture, 'culture'], [/^\/experiences\/?$/, pageExperiences, 'experiences'], [/^\/map\/?$/, pageMap, 'map'],
    [/^\/directory\/?$/, pageDirectory, 'directory'], [/^\/events\/?$/, pageEvents, 'events'], [/^\/guide\/?$/, pageGuide, 'guide'],
    [/^\/gallery\/?$/, pageGallery, 'gallery'], [/^\/about\/?$/, pageAbout, 'about'], [/^\/contact\/?$/, pageContact, 'contact'], [/^\/credits\/?$/, pageCredits, 'credits'],
  ];
  function render(keepScroll) {
    state.maps.forEach((m) => m.remove()); state.maps = [];
    const path = location.pathname;
    let html = null; let key = null; let title = null;
    for (const [re, fn, k] of ROUTES) { const m = path.match(re); if (m) { html = fn(m[1]); key = k; break; } }
    if (html === null) html = pageNotFound();
    const main = $('#main'); main.innerHTML = html;
    document.body.dataset.page = key || 'notfound';
    if (key === 'destinations' && path.split('/').length > 2) { const x = state.data.destinations.find((y) => y.slug === path.split('/')[2]); title = x && tr(x.name); }
    document.title = `${title || (key && key !== 'home' ? T('nav.' + key) : tr(state.data.homepage?.headline))} — Visit Arba Minch`;
    $$('[data-nav]').forEach((a) => { const on = a.dataset.nav === '/' ? path === '/' : path.startsWith(a.dataset.nav); a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    // page-specific bindings
    bindChips('dest', filterByCat('.dl-item'));
    bindChips('dir', filterByCat('.listing'));
    bindChips('gal', (v) => $$('[data-gallery] .m-item').forEach((el) => { const g = state.data.gallery[+el.dataset.lbOpen]; el.hidden = !(v === 'all' || g.category === v); }));
    $$('.masonry').forEach((m) => bindGallery(m.parentElement));
    bindForms();
    initMaps(); reveal(); initParallax();
    if (!keepScroll) {
      if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) { setTimeout(() => t.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return; } }
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    }
  }
  function navigate(href) {
    const u = new URL(href, location.origin);
    closeMega(); toggleDrawer(false);
    if (u.pathname === location.pathname && u.hash) { history.pushState({}, '', u.pathname + u.hash); const t = document.getElementById(u.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'smooth' }); return; }
    history.pushState({}, '', u.pathname + u.hash); render();
    $('#main').focus({ preventScroll: true });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-link]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); navigate(a.getAttribute('href'));
  });
  window.addEventListener('popstate', () => render());

  // ---------- boot ----------
  async function boot() {
    try {
      const res = await fetch('/api/public/content');
      if (!res.ok) throw new Error();
      state.data = await res.json();
    } catch { $('#main').innerHTML = `<section class="notfound wrap"><p>${esc(T('offline'))}</p></section>`; return; }
    renderChrome(); bindChrome(); bindLightbox(); render();
    const c = $('#curtain');
    if (sessionStorage.getItem('am_seen') || matchMedia('(prefers-reduced-motion: reduce)').matches) c.remove();
    else { sessionStorage.setItem('am_seen', '1'); setTimeout(() => { c.classList.add('done'); setTimeout(() => c.remove(), 1200); }, 1300); }
  }
  boot();
})();
