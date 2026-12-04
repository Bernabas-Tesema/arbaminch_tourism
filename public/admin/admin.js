// Staff dashboard — schema-driven content management.
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  const S = { user: null, csrf: null, perms: {}, schema: null };

  // ---------- API ----------
  async function api(method, url, body, raw) {
    const opts = { method, headers: {}, credentials: 'same-origin' };
    if (method !== 'GET') opts.headers['X-CSRF-Token'] = S.csrf || '';
    if (raw) { opts.body = raw.body; Object.assign(opts.headers, raw.headers); }
    else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(url, opts);
    const out = await res.json().catch(() => ({}));
    if (res.status === 401 && !url.endsWith('/login')) { S.user = null; renderLogin('Your session has ended. Please sign in again.'); throw Object.assign(new Error(out.error || 'Signed out'), { silent: true }); }
    if (!res.ok) throw Object.assign(new Error(out.error || 'Request failed'), { fields: out.fields, status: res.status, data: out });
    return out;
  }
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(t._h); t._h = setTimeout(() => { t.className = ''; }, 3200); }
  const fail = (e) => { if (!e.silent) toast(e.message, true); };
  const fmt = (d) => d ? new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const en = (v) => (v && typeof v === 'object' ? v.en : v) || '';

  // ---------- auth screens ----------
  function renderLogin(msg) {
    app.innerHTML = `<div class="auth"><form class="auth-card" id="login" autocomplete="on">
      <div class="auth-brand"><img src="/favicon.svg" alt=""><div><strong>Arba Minch</strong><small>Culture & Tourism — Staff</small></div></div>
      <h1>Sign in</h1><p class="muted">For authorised staff of the Arba Minch City Culture and Tourism Office.</p>
      ${msg ? `<p class="alert">${esc(msg)}</p>` : ''}
      <label>Username<input name="username" autocomplete="username" required autofocus></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit">Sign in</button><p class="err" id="lerr"></p>
      <a class="muted small" href="/">← Back to the public website</a></form></div>`;
    $('#login').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new FormData(e.target); const btn = $('button', e.target); btn.disabled = true;
      try { const out = await api('POST', '/api/auth/login', { username: f.get('username'), password: f.get('password') }); Object.assign(S, out); start(); }
      catch (err) { $('#lerr').textContent = err.message; } finally { btn.disabled = false; }
    });
  }
  function renderChangePassword(forced) {
    const html = `<form class="auth-card" id="pw"><h1>${forced ? 'Choose a new password' : 'Change password'}</h1>
      ${forced ? '<p class="muted">You signed in with a temporary password. Choose your own before continuing.</p>' : ''}
      <label>Current password<input name="current" type="password" autocomplete="current-password" required></label>
      <label>New password<input name="next" type="password" autocomplete="new-password" required minlength="12"><small class="muted">At least 12 characters with upper- and lower-case letters and a number.</small></label>
      <label>Repeat new password<input name="again" type="password" autocomplete="new-password" required></label>
      <button class="btn primary">Save password</button><p class="err" id="perr"></p>${forced ? '' : '<button type="button" class="btn ghost" data-close>Cancel</button>'}</form>`;
    if (forced) app.innerHTML = `<div class="auth">${html}</div>`; else openModal(html);
    const form = $('#pw');
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const f = new FormData(form);
      if (f.get('next') !== f.get('again')) { $('#perr').textContent = 'The new passwords do not match'; return; }
      try { await api('POST', '/api/auth/password', { current: f.get('current'), next: f.get('next') }); toast('Password changed'); S.user.mustChangePassword = false; closeModal(); if (forced) start(); }
      catch (err) { $('#perr').textContent = err.message; }
    });
  }

  // ---------- layout ----------
  const NAV = [
    ['Overview', [['dashboard', 'Dashboard', 'read']]],
    ['Website content', [['s/homepage', 'Homepage', 'homepage'], ['c/destinations', 'Destinations', 'destinations'], ['c/culture', 'Culture & Heritage', 'culture'], ['c/experiences', 'Experiences', 'experiences'], ['c/guide', 'Travel Guide', 'guide'], ['c/itineraries', 'Itineraries', 'itineraries'], ['c/gallery', 'Gallery', 'gallery'], ['media', 'Media library', 'uploads']]],
    ['Events & directory', [['c/events', 'Events & Festivals', 'events'], ['c/announcements', 'Announcements', 'announcements'], ['c/listings', 'Hotels & Services', 'listings']]],
    ['Visitors', [['inquiries', 'Visitor inquiries', 'inquiries']]],
    ['Administration', [['s/office', 'Office & contact', 'office'], ['users', 'Staff accounts', 'users'], ['audit', 'Audit log', 'audit']]],
  ];
  function shell() {
    app.innerHTML = `<div class="layout"><aside class="side" id="side"><div class="side-brand"><img src="/favicon.svg" alt=""><div><strong>Arba Minch</strong><small>Tourism CMS</small></div></div>
      <nav>${NAV.map(([group, items]) => { const vis = items; return `<p class="nav-group">${group}</p>${vis.map(([r, l, p]) => `<a href="#/${r}" data-route="${r}" class="${p !== 'read' && !S.perms[p] ? 'ro' : ''}">${esc(l)}${p !== 'read' && !S.perms[p] ? '<span class="lock" title="Read-only for your role">view</span>' : ''}</a>`).join('')}`; }).join('')}</nav></aside>
      <div class="main"><header class="top"><button class="btn ghost menu" id="menu" aria-label="Menu">☰</button><span class="crumb" id="crumb"></span>
        <div class="me"><a class="btn ghost" href="/" target="_blank" rel="noopener">View website ↗</a><details class="usermenu"><summary>${esc(S.user.name)} <small>${esc(S.user.roleLabel)}</small></summary><div><button class="linkbtn" id="chpw">Change password</button><button class="linkbtn" id="logout">Sign out</button></div></details></div></header>
        <section id="view" class="view"></section></div></div>`;
    // Hide admin-only links for non-super-admins entirely.
    $$('.side a').forEach((a) => { const r = a.dataset.route; if (['users', 'audit'].includes(r) && !S.perms[r]) a.remove(); if (r === 'inquiries' && !S.perms.inquiries) a.remove(); });
    $('#logout').addEventListener('click', async () => { try { await api('POST', '/api/auth/logout', {}); } catch {} S.user = null; renderLogin('You have signed out.'); });
    $('#chpw').addEventListener('click', () => renderChangePassword(false));
    $('#menu').addEventListener('click', () => $('#side').classList.toggle('open'));
  }

  // ---------- router ----------
  async function route() {
    if (!S.user) return;
    const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
    $$('.side a').forEach((a) => a.classList.toggle('active', h === a.dataset.route || h.startsWith(a.dataset.route + '/')));
    $('#side').classList.remove('open');
    const view = $('#view'); view.innerHTML = '<div class="center"><span class="spinner"></span></div>';
    const parts = h.split('/');
    try {
      if (parts[0] === 'dashboard') return await viewDashboard(view);
      if (parts[0] === 'c' && S.schema.collections[parts[1]]) return parts[2] ? await viewEdit(view, parts[1], parts[2]) : await viewList(view, parts[1]);
      if (parts[0] === 's' && S.schema.singletons[parts[1]]) return await viewSingleton(view, parts[1]);
      if (parts[0] === 'media') return await viewMedia(view);
      if (parts[0] === 'inquiries') return await viewInquiries(view, parts[1]);
      if (parts[0] === 'users') return await viewUsers(view);
      if (parts[0] === 'audit') return await viewAudit(view);
      view.innerHTML = '<p>Page not found.</p>';
    } catch (e) { if (!e.silent) view.innerHTML = `<p class="alert">${esc(e.message)}</p>`; }
  }
  const crumb = (t) => { $('#crumb').textContent = t; document.title = `${t} — Tourism CMS`; };

  // ---------- dashboard ----------
  async function viewDashboard(view) {
    crumb('Dashboard');
    const st = await api('GET', '/api/admin/stats');
    const C = S.schema.collections;
    // Translation coverage: how many published items have Amharic for their title field.
    const cov = [];
    for (const c of ['destinations', 'culture', 'experiences', 'events', 'guide']) {
      const rows = await api('GET', `/api/admin/c/${c}`); const tf = C[c].titleField;
      cov.push([C[c].label, rows.length, rows.filter((r) => r[tf] && r[tf].am).length]);
    }
    view.innerHTML = `<h1>Welcome, ${esc(S.user.name.split(' ')[0])}</h1><p class="muted">Signed in as ${esc(S.user.roleLabel)}.</p>
      <div class="stats">${Object.entries(st.counts).map(([k, v]) => `<a class="stat" href="#/c/${k}"><strong>${v.published}</strong><span>${esc(C[k].label)}</span><small>${v.total - v.published} draft</small></a>`).join('')}
      ${S.perms.inquiries ? `<a class="stat accent" href="#/inquiries"><strong>${st.inquiries.new}</strong><span>New visitor inquiries</span><small>${st.inquiries.total} total</small></a>` : ''}</div>
      <div class="grid2"><div class="card"><h2>Amharic coverage</h2><p class="muted small">Items with an Amharic title. Open an item to add translations next to the English text.</p>
        ${cov.map(([l, total, am]) => `<div class="bar-row"><span>${esc(l)}</span><div class="bar"><i style="width:${total ? Math.round((am / total) * 100) : 0}%"></i></div><small>${am}/${total}</small></div>`).join('')}</div>
      <div class="card"><h2>Before launch</h2><ul class="check">
        <li>Replace placeholder artwork with licensed photography (Media library).</li>
        <li>Verify every destination's coordinates on site, then tick "Coordinates verified".</li>
        <li>Enter verified office phone, email and address, then tick "Contact details verified".</li>
        <li>Approve the About / vision / mission wording.</li>
        <li>Verify and publish hotel, restaurant and service listings.</li>
        <li>Have a native editor review all Amharic text.</li></ul></div></div>
      ${st.recent.length ? `<div class="card"><h2>Recent activity</h2>${auditTable(st.recent)}<a href="#/audit">Full audit log →</a></div>` : ''}`;
  }

  // ---------- lists ----------
  async function viewList(view, col) {
    const def = S.schema.collections[col]; crumb(def.label);
    const rows = await api('GET', `/api/admin/c/${col}`);
    const canEdit = S.perms[col];
    const title = (r) => { const v = r[def.titleField]; return typeof v === 'object' ? v.en : v; };
    const extra = { events: (r) => r.startDate, listings: (r) => r.type, gallery: (r) => r.category, announcements: (r) => r.date, destinations: (r) => r.category, itineraries: (r) => `${r.days} day · ${r.kind}` }[col] || (() => '');
    view.innerHTML = `<div class="head"><div><h1>${esc(def.label)}</h1><p class="muted">${rows.length} item${rows.length === 1 ? '' : 's'}${canEdit ? '' : ' · read-only for your role'}</p></div>
      <div class="head-tools"><input type="search" id="q" placeholder="Search…" aria-label="Search"><select id="fs" aria-label="Status"><option value="">All statuses</option><option>published</option><option>draft</option></select>${canEdit ? `<a class="btn primary" href="#/c/${col}/new">+ New ${esc(def.singular.toLowerCase())}</a>` : ''}</div></div>
      ${col === 'listings' ? '<p class="info">Only list real businesses. A listing can be published only after a staff member records who verified it and when (licence, address and contacts checked).</p>' : ''}
      <div class="card flush"><table class="table"><thead><tr><th>Title</th><th>Details</th><th>Amharic</th><th>Status</th><th>Updated</th></tr></thead><tbody>
      ${rows.map((r) => `<tr data-href="#/c/${col}/${r.id}" data-s="${esc((title(r) + ' ' + extra(r)).toLowerCase())}" data-st="${esc(r.status)}"><td><a href="#/c/${col}/${r.id}">${esc(title(r) || '(untitled)')}</a></td><td class="muted">${esc(extra(r) || '')}</td><td>${typeof r[def.titleField] === 'object' ? (r[def.titleField].am ? '<span class="ok">✓</span>' : '<span class="muted">—</span>') : '<span class="muted">n/a</span>'}</td><td><span class="pill ${esc(r.status)}">${esc(r.status)}</span></td><td class="muted small">${fmt(r.updatedAt)}<br>${esc(r.updatedBy || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nothing here yet.</td></tr>'}
      </tbody></table></div>`;
    const filter = () => { const q = $('#q').value.toLowerCase(); const st = $('#fs').value; $$('tbody tr[data-s]', view).forEach((tr) => { tr.hidden = !(tr.dataset.s.includes(q) && (!st || tr.dataset.st === st)); }); };
    $('#q').addEventListener('input', filter); $('#fs').addEventListener('change', filter);
    $$('tr[data-href]', view).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
  }

  // ---------- form builder ----------
  function fieldHtml(f, val, ro) {
    const id = 'f_' + f.name; const dis = ro ? ' disabled' : '';
    const req = f.required ? ' <b class="req">*</b>' : '';
    const help = f.help ? `<small class="help">${esc(f.help)}</small>` : '';
    const err = `<em class="err" data-err="${f.name}"></em>`;
    const lbl = `<span class="lbl">${esc(f.label)}${req}</span>`;
    switch (f.type) {
      case 'i18n': case 'i18nText': case 'i18nList': {
        const v = val || {}; const asText = (x) => (Array.isArray(x) ? x.join('\n') : x || '');
        const tag = f.type === 'i18n' ? (l) => `<input name="${f.name}.${l}" value="${esc(asText(v[l]))}" ${f.max ? `maxlength="${f.max}"` : ''}${dis}${l === 'am' ? ' lang="am"' : ''}>` : (l) => `<textarea name="${f.name}.${l}" rows="${f.type === 'i18nText' && (f.max || 0) > 1000 ? 9 : 4}"${dis}${l === 'am' ? ' lang="am"' : ''}>${esc(asText(v[l]))}</textarea>`;
        return `<div class="field wide">${lbl}<div class="i18n"><label><small class="lang-tag">English</small>${tag('en')}</label><label><small class="lang-tag am">አማርኛ Amharic</small>${tag('am')}</label></div>${help}${err}</div>`;
      }
      case 'bool': return `<label class="field check"><input type="checkbox" name="${f.name}" ${val ? 'checked' : ''}${dis}> <span>${esc(f.label)}</span>${help}${err}</label>`;
      case 'select': return `<label class="field">${lbl}<select name="${f.name}"${dis}>${f.required ? '' : '<option value="">—</option>'}${f.options.map((o) => `<option ${o === (val ?? f.default) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>${help}${err}</label>`;
      case 'number': return `<label class="field">${lbl}<input type="number" step="any" name="${f.name}" value="${val ?? ''}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''}${dis}>${help}${err}</label>`;
      case 'date': return `<label class="field">${lbl}<input type="date" name="${f.name}" value="${esc(val || '')}"${dis}>${help}${err}</label>`;
      case 'list': return `<label class="field wide">${lbl}<textarea name="${f.name}" rows="4"${dis}>${esc((val || []).join('\n'))}</textarea>${help}${err}</label>`;
      case 'textarea': return `<label class="field wide">${lbl}<textarea name="${f.name}" rows="5"${dis}>${esc(val || '')}</textarea>${help}${err}</label>`;
      case 'image': return `<div class="field">${lbl}<div class="img-field" data-img="${f.name}"><input type="hidden" name="${f.name}" value="${esc(val || '')}"><div class="img-prev">${val ? `<img src="${esc(val)}" alt="">` : '<span>No photo — placeholder artwork is shown</span>'}</div>${ro ? '' : `<div class="img-actions"><label class="btn ghost sm">Upload<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label><button type="button" class="btn ghost sm" data-pick>Library</button><button type="button" class="btn ghost sm" data-clear>Remove</button></div>`}</div>${help}${err}</div>`;
      case 'images': return `<div class="field wide">${lbl}<div class="imgs-field" data-imgs="${f.name}"><input type="hidden" name="${f.name}" value="${esc((val || []).join('\n'))}"><div class="thumbs">${(val || []).map((u) => `<span class="thumb"><img src="${esc(u)}" alt="">${ro ? '' : `<button type="button" data-rm="${esc(u)}" aria-label="Remove">×</button>`}</span>`).join('')}</div>${ro ? '' : `<div class="img-actions"><label class="btn ghost sm">Upload photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label><button type="button" class="btn ghost sm" data-pick>From library</button></div>`}</div>${help}${err}</div>`;
      default: return `<label class="field">${lbl}<input type="${f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text'}" name="${f.name}" value="${esc(val ?? '')}" ${f.max ? `maxlength="${f.max}"` : ''}${dis}>${help}${err}</label>`;
    }
  }
  function readForm(form, fields) {
    const out = {};
    for (const f of fields) {
      if (['i18n', 'i18nText'].includes(f.type)) out[f.name] = { en: form.elements[`${f.name}.en`].value, am: form.elements[`${f.name}.am`].value };
      else if (f.type === 'i18nList') out[f.name] = { en: form.elements[`${f.name}.en`].value.split('\n'), am: form.elements[`${f.name}.am`].value.split('\n') };
      else if (f.type === 'bool') out[f.name] = form.elements[f.name].checked;
      else if (f.type === 'list' || f.type === 'images') out[f.name] = form.elements[f.name].value.split('\n').filter(Boolean);
      else out[f.name] = form.elements[f.name].value;
    }
    return out;
  }
  function clientCheck(fields, data) {
    const errs = {};
    for (const f of fields) {
      const v = data[f.name];
      if (f.required && (typeof v === 'object' && v !== null ? !String(v.en || '').trim() : !String(v ?? '').trim())) errs[f.name] = f.type.startsWith('i18n') ? 'English text is required' : 'Required';
      if (f.pattern && v && !new RegExp(f.pattern).test(v)) errs[f.name] = f.help || 'Invalid format';
    }
    return errs;
  }
  function showErrors(form, errs) {
    $$('.err', form).forEach((e) => { e.textContent = ''; }); $$('.has-err', form).forEach((e) => e.classList.remove('has-err'));
    Object.entries(errs || {}).forEach(([k, m]) => { const el = $(`[data-err="${k}"]`, form); if (el) { el.textContent = m; el.closest('.field')?.classList.add('has-err'); } });
    const first = $('.has-err', form); if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Images: downscale large photos and strip metadata (incl. GPS) by re-encoding in the browser.
  async function prepareImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Use JPEG, PNG or WebP photos');
    try {
      const bmp = await createImageBitmap(file); const max = 2400; const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      return await new Promise((res) => c.toBlob((b) => res(b || file), type, 0.86));
    } catch { return file; }
  }
  async function upload(file) {
    const blob = await prepareImage(file);
    if (blob.size > 8 * 1024 * 1024) throw new Error('Photo is larger than 8 MB even after resizing');
    const out = await api('POST', '/api/admin/upload', undefined, { body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name) } });
    return out.url;
  }
  async function pickFromLibrary(multi) {
    const files = await api('GET', '/api/admin/media');
    return new Promise((resolve) => {
      openModal(`<h2>Media library</h2>${files.length ? `<div class="lib">${files.map((f) => `<button type="button" class="lib-item" data-url="${esc(f.url)}"><img src="${esc(f.url)}" alt="" loading="lazy"></button>`).join('')}</div>` : '<p class="muted">No photos uploaded yet.</p>'}<div class="actions">${multi ? '<button class="btn primary" data-done>Add selected</button>' : ''}<button class="btn ghost" data-close>Cancel</button></div>`, () => resolve([]));
      const sel = new Set();
      $$('.lib-item').forEach((b) => b.addEventListener('click', () => { if (!multi) { closeModal(true); resolve([b.dataset.url]); return; } b.classList.toggle('sel'); sel.has(b.dataset.url) ? sel.delete(b.dataset.url) : sel.add(b.dataset.url); }));
      const done = $('[data-done]'); if (done) done.addEventListener('click', () => { closeModal(true); resolve([...sel]); });
    });
  }
  function bindImageFields(form) {
    $$('[data-img]', form).forEach((box) => {
      const input = $('input[type=hidden]', box); const prev = $('.img-prev', box);
      const set = (u) => { input.value = u; prev.innerHTML = u ? `<img src="${esc(u)}" alt="">` : '<span>No photo — placeholder artwork is shown</span>'; };
      $('input[type=file]', box)?.addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; prev.classList.add('busy'); try { set(await upload(f)); toast('Photo uploaded'); } catch (err) { fail(err); } prev.classList.remove('busy'); e.target.value = ''; });
      $('[data-pick]', box)?.addEventListener('click', async () => { const [u] = await pickFromLibrary(false); if (u) set(u); });
      $('[data-clear]', box)?.addEventListener('click', () => set(''));
    });
    $$('[data-imgs]', form).forEach((box) => {
      const input = $('input[type=hidden]', box); const thumbs = $('.thumbs', box);
      const list = () => input.value.split('\n').filter(Boolean);
      const draw = (arr) => { input.value = arr.join('\n'); thumbs.innerHTML = arr.map((u) => `<span class="thumb"><img src="${esc(u)}" alt=""><button type="button" data-rm="${esc(u)}" aria-label="Remove">×</button></span>`).join(''); };
      thumbs.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) draw(list().filter((u) => u !== b.dataset.rm)); });
      $('input[type=file]', box)?.addEventListener('change', async (e) => { for (const f of e.target.files) { try { draw([...list(), await upload(f)]); } catch (err) { fail(err); } } e.target.value = ''; });
      $('[data-pick]', box)?.addEventListener('click', async () => { const us = await pickFromLibrary(true); draw([...new Set([...list(), ...us])]); });
    });
  }

  // ---------- edit ----------
  async function viewEdit(view, col, recId) {
    const def = S.schema.collections[col]; const isNew = recId === 'new';
    const rec = isNew ? {} : await api('GET', `/api/admin/c/${col}/${recId}`);
    const ro = !S.perms[col];
    const title = isNew ? `New ${def.singular.toLowerCase()}` : en(rec[def.titleField]) || def.singular;
    crumb(`${def.label} › ${title}`);
    const publicUrl = col === 'destinations' && rec.slug ? `/destinations/${rec.slug}` : { culture: '/culture', experiences: '/experiences', events: '/events', listings: '/directory', guide: '/guide', itineraries: '/guide', gallery: '/gallery', announcements: '/about' }[col];
    view.innerHTML = `<div class="head"><div><a class="muted small" href="#/c/${col}">← ${esc(def.label)}</a><h1>${esc(title)}</h1>${isNew ? '' : `<p class="muted small">Created ${fmt(rec.createdAt)} by ${esc(rec.createdBy || '—')} · Last updated ${fmt(rec.updatedAt)} by ${esc(rec.updatedBy || '—')}</p>`}</div>
      <div class="head-tools">${!isNew && publicUrl && rec.status === 'published' ? `<a class="btn ghost" href="${publicUrl}" target="_blank" rel="noopener">View on site ↗</a>` : ''}</div></div>
      ${ro ? '<p class="info">Your role can view but not change this content.</p>' : ''}
      <form class="card form" id="edit" novalidate><div class="fields">${def.fields.map((f) => fieldHtml(f, rec[f.name] ?? f.default, ro)).join('')}</div>
      ${ro ? '' : `<div class="actions sticky"><button class="btn primary" type="submit">${isNew ? 'Create' : 'Save changes'}</button><a class="btn ghost" href="#/c/${col}">Cancel</a>${isNew ? '' : '<button type="button" class="btn danger" id="del">Delete</button>'}</div>`}</form>`;
    const form = $('#edit'); bindImageFields(form);
    if (ro) return;
    let dirty = false; form.addEventListener('input', () => { dirty = true; });
    const leave = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', leave);
    window.addEventListener('hashchange', () => window.removeEventListener('beforeunload', leave), { once: true });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const data = readForm(form, def.fields);
      const errs = clientCheck(def.fields, data); if (Object.keys(errs).length) return showErrors(form, errs);
      try {
        const saved = await api(isNew ? 'POST' : 'PUT', `/api/admin/c/${col}${isNew ? '' : '/' + recId}`, data);
        dirty = false; toast(isNew ? 'Created' : 'Saved');
        if (isNew) location.hash = `#/c/${col}/${saved.id}`; else route();
      } catch (err) { showErrors(form, err.fields); fail(err); }
    });
    $('#del')?.addEventListener('click', async () => {
      if (!(await confirmBox(`Delete "${title}"? This cannot be undone.`))) return;
      try { await api('DELETE', `/api/admin/c/${col}/${recId}`); dirty = false; toast('Deleted'); location.hash = `#/c/${col}`; } catch (err) { fail(err); }
    });
  }

  async function viewSingleton(view, name) {
    const def = S.schema.singletons[name]; crumb(def.label);
    const rec = await api('GET', `/api/admin/s/${name}`); const ro = !S.perms[name];
    view.innerHTML = `<div class="head"><div><h1>${esc(def.label)}</h1>${rec.updatedAt ? `<p class="muted small">Last updated ${fmt(rec.updatedAt)} by ${esc(rec.updatedBy || '—')}</p>` : ''}</div></div>
      ${name === 'office' ? '<p class="info">Enter only official, verified contact information. Until "Contact details verified" is ticked, the public site labels these details as placeholders.</p>' : ''}
      ${ro ? '<p class="info">Your role can view but not change this content.</p>' : ''}
      <form class="card form" id="edit" novalidate><div class="fields">${def.fields.map((f) => fieldHtml(f, rec[f.name] ?? f.default, ro)).join('')}</div>${ro ? '' : '<div class="actions sticky"><button class="btn primary">Save changes</button></div>'}</form>`;
    const form = $('#edit'); bindImageFields(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); const data = readForm(form, def.fields);
      const errs = clientCheck(def.fields, data); if (Object.keys(errs).length) return showErrors(form, errs);
      try { await api('PUT', `/api/admin/s/${name}`, data); toast('Saved'); route(); } catch (err) { showErrors(form, err.fields); fail(err); }
    });
  }

  // ---------- media ----------
  async function viewMedia(view) {
    crumb('Media library'); const files = await api('GET', '/api/admin/media'); const can = S.perms.uploads;
    view.innerHTML = `<div class="head"><div><h1>Media library</h1><p class="muted">${files.length} photos. Large photos are resized to 2400 px and their metadata (including GPS location) is removed on upload.</p></div>
      ${can ? '<div class="head-tools"><label class="btn primary">Upload photos<input type="file" id="up" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div>' : ''}</div>
      <div class="lib big">${files.map((f) => `<figure class="lib-item"><img src="${esc(f.url)}" alt="" loading="lazy"><figcaption><small>${Math.round(f.size / 1024)} KB</small><button class="linkbtn" data-copy="${esc(f.url)}">Copy link</button>${can ? `<button class="linkbtn danger" data-del="${esc(f.url)}">Delete</button>` : ''}</figcaption></figure>`).join('') || '<p class="muted">No photos yet.</p>'}</div>`;
    $('#up')?.addEventListener('change', async (e) => { for (const f of e.target.files) { try { await upload(f); } catch (err) { fail(err); } } toast('Upload complete'); route(); });
    view.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-copy]'); if (c) { navigator.clipboard?.writeText(location.origin + c.dataset.copy); toast('Link copied'); }
      const d = e.target.closest('[data-del]');
      if (d && await confirmBox('Delete this photo? Pages using it will show placeholder artwork.')) { try { await api('DELETE', `/api/admin/media/${d.dataset.del.split('/').pop()}`); toast('Deleted'); route(); } catch (err) { fail(err); } }
    });
  }

  // ---------- inquiries ----------
  const ST = { new: 'New', in_progress: 'In progress', answered: 'Answered', closed: 'Closed' };
  async function viewInquiries(view, sel) {
    crumb('Visitor inquiries'); const rows = await api('GET', '/api/admin/inquiries');
    const cur = rows.find((r) => r.id === sel);
    view.innerHTML = `<div class="head"><div><h1>Visitor inquiries</h1><p class="muted">${rows.filter((r) => r.status === 'new').length} new · ${rows.length} total</p></div><div class="head-tools"><select id="fs"><option value="">All</option>${Object.entries(ST).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>
      <div class="inbox"><div class="card flush list">${rows.map((r) => `<a class="msg ${r.id === sel ? 'active' : ''}" href="#/inquiries/${r.id}" data-st="${r.status}"><span class="pill ${r.status}">${ST[r.status]}</span><strong>${esc(r.name)}</strong><small>${esc(r.kind === 'visitor' ? 'Visit planning' : r.topic)} · ${fmt(r.createdAt)}</small><p>${esc(r.message.slice(0, 110))}</p></a>`).join('') || '<p class="muted pad">No inquiries yet.</p>'}</div>
      <div class="card detail-pane">${cur ? `<h2>${esc(cur.name)}</h2><p class="muted small">${fmt(cur.createdAt)} · ${cur.kind === 'visitor' ? 'Visitor inquiry' : 'Contact form'} · reference ${esc(cur.id.slice(0, 8).toUpperCase())} · language ${cur.lang === 'am' ? 'Amharic' : 'English'}</p>
        <dl class="kv">${[['Email', cur.email && `<a href="mailto:${esc(cur.email)}">${esc(cur.email)}</a>`], ['Phone', esc(cur.phone)], ['Country', esc(cur.country)], ['Topic', esc(cur.topic)], ['Travel dates', esc(cur.travelDates)], ['Group size', esc(cur.groupSize)], ['Interests', esc((cur.interests || []).join(', '))]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        <blockquote>${esc(cur.message).replace(/\n/g, '<br>')}</blockquote>
        <label class="field">Status<select id="ist">${Object.entries(ST).map(([k, v]) => `<option value="${k}" ${k === cur.status ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <h3>Internal notes</h3>${(cur.notes || []).map((n) => `<div class="note"><small>${esc(n.by)} · ${fmt(n.at)}</small><p>${esc(n.text)}</p></div>`).join('') || '<p class="muted small">No notes yet.</p>'}
        <form id="nf" class="row-form"><input name="note" placeholder="Add an internal note…" maxlength="2000"><button class="btn ghost">Add note</button></form>
        ${S.user.role === 'super_admin' ? '<button class="btn danger sm" id="idel">Delete inquiry</button>' : ''}` : '<p class="muted">Select an inquiry to read it.</p>'}</div></div>`;
    $('#fs').addEventListener('change', (e) => $$('.msg', view).forEach((m) => { m.hidden = e.target.value && m.dataset.st !== e.target.value; }));
    if (!cur) return;
    $('#ist').addEventListener('change', async (e) => { try { await api('PATCH', `/api/admin/inquiries/${cur.id}`, { status: e.target.value }); toast('Status updated'); route(); } catch (err) { fail(err); } });
    $('#nf').addEventListener('submit', async (e) => { e.preventDefault(); const v = e.target.note.value.trim(); if (!v) return; try { await api('PATCH', `/api/admin/inquiries/${cur.id}`, { note: v }); route(); } catch (err) { fail(err); } });
    $('#idel')?.addEventListener('click', async () => { if (await confirmBox('Delete this inquiry permanently?')) { try { await api('DELETE', `/api/admin/inquiries/${cur.id}`); location.hash = '#/inquiries'; } catch (err) { fail(err); } } });
  }

  // ---------- users ----------
  async function viewUsers(view) {
    crumb('Staff accounts'); const users = await api('GET', '/api/admin/users'); const roles = S.schema.roles;
    view.innerHTML = `<div class="head"><div><h1>Staff accounts</h1><p class="muted">Give each person their own account with the smallest role they need.</p></div><div class="head-tools"><button class="btn primary" id="nu">+ New account</button></div></div>
      <div class="card"><h2>Roles</h2><ul class="roles">${Object.entries(roles).map(([k, v]) => `<li><strong>${esc(v)}</strong> <code>${k}</code></li>`).join('')}</ul></div>
      <div class="card flush"><table class="table"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr><td>${esc(u.name)}</td><td><code>${esc(u.username)}</code></td><td>${esc(u.roleLabel)}</td><td>${u.disabled ? '<span class="pill draft">disabled</span>' : '<span class="pill published">active</span>'}${u.mustChangePassword ? ' <span class="pill new">temp password</span>' : ''}</td><td class="muted small">${fmt(u.lastLogin)}</td><td><button class="linkbtn" data-edit="${u.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
    const form = (u) => `<h2>${u ? 'Edit ' + esc(u.username) : 'New staff account'}</h2><form id="uf" class="form" novalidate>
      ${u ? '' : '<label class="field">Username<input name="username" required pattern="[a-z0-9._-]{3,40}" autocomplete="off"><em class="err" data-err="username"></em></label>'}
      <label class="field">Full name<input name="name" required value="${esc(u?.name || '')}"><em class="err" data-err="name"></em></label>
      <label class="field">Role<select name="role">${Object.entries(roles).map(([k, v]) => `<option value="${k}" ${u?.role === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select><em class="err" data-err="role"></em></label>
      <label class="field">${u ? 'Reset password (leave empty to keep)' : 'Temporary password'}<input name="password" type="text" autocomplete="off" ${u ? '' : 'required'} minlength="12"><small class="help">At least 12 characters, upper and lower case and a number. The person must change it at first sign-in.</small><em class="err" data-err="password"></em></label>
      ${u ? `<label class="field check"><input type="checkbox" name="disabled" ${u.disabled ? 'checked' : ''}> <span>Disable this account (signs the person out)</span></label>` : ''}
      <div class="actions"><button class="btn primary">${u ? 'Save' : 'Create account'}</button><button type="button" class="btn ghost" data-close>Cancel</button>${u && u.id !== S.user.id ? '<button type="button" class="btn danger" id="udel">Delete</button>' : ''}</div></form>`;
    const open = (u) => {
      openModal(form(u)); const f = $('#uf');
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); const d = Object.fromEntries(new FormData(f)); d.disabled = !!f.elements.disabled?.checked; if (u && !d.password) delete d.password;
        try { await api(u ? 'PUT' : 'POST', `/api/admin/users${u ? '/' + u.id : ''}`, d); closeModal(); toast('Saved'); route(); } catch (err) { showErrors(f, err.fields); fail(err); }
      });
      $('#udel')?.addEventListener('click', async () => { if (await confirmBox(`Delete the account "${u.username}"?`)) { try { await api('DELETE', `/api/admin/users/${u.id}`); closeModal(); route(); } catch (err) { fail(err); } } });
    };
    $('#nu').addEventListener('click', () => open(null));
    $$('[data-edit]', view).forEach((b) => b.addEventListener('click', () => open(users.find((u) => u.id === b.dataset.edit))));
  }

  // ---------- audit ----------
  const auditTable = (rows) => `<table class="table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>IP</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="small muted">${fmt(r.at)}</td><td>${esc(r.username || '—')}</td><td><span class="pill act-${esc(r.action)}">${esc(r.action.replace('_', ' '))}</span></td><td>${esc(r.summary)}${r.changed?.length ? `<br><small class="muted">Fields: ${esc(r.changed.join(', '))}</small>` : ''}</td><td class="small muted">${esc(r.ip || '')}</td></tr>`).join('')}</tbody></table>`;
  async function viewAudit(view) {
    crumb('Audit log');
    const load = async (q = '') => { const rows = await api('GET', '/api/admin/audit' + (q ? `?q=${encodeURIComponent(q)}` : '')); $('#al').innerHTML = rows.length ? auditTable(rows) : '<p class="muted pad">No matching entries.</p>'; };
    view.innerHTML = `<div class="head"><div><h1>Audit log</h1><p class="muted">Every sign-in, change, upload and deletion is recorded. Showing the latest 500 entries.</p></div><div class="head-tools"><input type="search" id="aq" placeholder="Filter by user, action or text…"></div></div><div class="card flush" id="al"></div>`;
    await load(); let t; $('#aq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => load(e.target.value), 250); });
  }

  // ---------- modal ----------
  let onModalClose = null;
  function openModal(html, onClose) { const m = $('#modal'); m.innerHTML = `<div class="modal-body">${html}</div>`; onModalClose = onClose || null; m.showModal(); m.addEventListener('click', modalClick); }
  function modalClick(e) { if (e.target.closest('[data-close]') || e.target === $('#modal')) closeModal(); }
  function closeModal(silent) { const m = $('#modal'); if (m.open) m.close(); m.removeEventListener('click', modalClick); if (!silent && onModalClose) onModalClose(); onModalClose = null; }
  function confirmBox(msg) {
    return new Promise((resolve) => {
      openModal(`<p class="confirm">${esc(msg)}</p><div class="actions"><button class="btn danger" data-yes>Yes, continue</button><button class="btn ghost" data-close>Cancel</button></div>`, () => resolve(false));
      $('[data-yes]').addEventListener('click', () => { closeModal(true); resolve(true); });
    });
  }

  // ---------- start ----------
  async function start() {
    if (S.user.mustChangePassword) return renderChangePassword(true);
    S.schema = await api('GET', '/api/admin/schema');
    shell(); route();
  }
  window.addEventListener('hashchange', route);
  (async () => {
    try { const me = await api('GET', '/api/auth/me'); Object.assign(S, me); start(); }
    catch (e) { if (!S.user) renderLogin(); }
  })();
})();
