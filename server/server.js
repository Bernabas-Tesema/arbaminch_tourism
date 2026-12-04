'use strict';
// Arba Minch Culture & Tourism — web server (Node.js ≥ 18, no external dependencies).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');
const { validate, clean } = require('./validate');
const { COLLECTIONS, SINGLETONS, ROLES, can } = require('./schema');

const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, '..', 'public');
const UPLOADS = process.env.UPLOAD_DIR || path.join(PUBLIC, 'uploads');
const SESSION_IDLE_MS = 2 * 60 * 60 * 1000;   // 2 h of inactivity
const SESSION_MAX_MS = 12 * 60 * 60 * 1000;   // 12 h absolute
const MAX_JSON = 1024 * 1024;
const MAX_UPLOAD = 8 * 1024 * 1024;

fs.mkdirSync(UPLOADS, { recursive: true });
store.load();
if (store.isEmpty()) require('./seed').seed(store);
bootstrapAdmin();

// ---------- helpers ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://i.ytimg.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-src https://www.youtube-nocookie.com",
  "media-src 'self' https:",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join('; ');

function baseHeaders(res) {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
}
function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}
const fail = (res, status, error, extra = {}) => send(res, status, { error, ...extra });
const ipOf = (req) => (process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress || '';

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Payload too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const buf = await readBody(req, MAX_JSON);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString('utf8')); } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// ---------- passwords ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [alg, salt, key] = String(stored || '').split('$');
  if (alg !== 'scrypt') return false;
  const test = crypto.scryptSync(String(pw), Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(test, Buffer.from(key, 'hex'));
}
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 12) return 'Use at least 12 characters';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return 'Use upper- and lower-case letters and at least one number';
  return null;
}

function bootstrapAdmin() {
  if (store.all('users').length) return;
  const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url') + 'A1';
  store.insert('users', { username: process.env.ADMIN_USERNAME || 'admin', name: 'System Administrator', role: 'super_admin', password: hashPassword(pw), mustChangePassword: true, disabled: false });
  store.saveNow();
  console.log('\n  First-run super administrator created.');
  console.log(`  Username: ${process.env.ADMIN_USERNAME || 'admin'}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`  Temporary password: ${pw}`);
  console.log('  You will be asked to change the password at first sign-in.\n');
}

// ---------- audit ----------
function audit(req, user, action, entity, entityId, summary, changed) {
  const log = store.table('audit');
  log.push({ id: store.id(), at: store.now(), userId: user?.id || null, username: user?.username || null, action, entity: entity || null, entityId: entityId || null, summary: summary || '', changed: changed || undefined, ip: ipOf(req) });
  if (log.length > 20000) log.splice(0, log.length - 20000);
  store.save();
}
function diffKeys(before, after) {
  return Object.keys(after).filter((k) => JSON.stringify(before?.[k]) !== JSON.stringify(after[k]));
}
const titleOf = (col, rec) => { const t = rec?.[COLLECTIONS[col]?.titleField]; return typeof t === 'object' ? t?.en : t || ''; };

// ---------- sessions ----------
function getSession(req) {
  const token = parseCookies(req).am_sid;
  if (!token) return null;
  const h = sha(token); const t = Date.now();
  const sessions = store.table('sessions');
  const s = sessions.find((x) => x.hash === h);
  if (!s) return null;
  if (t - s.lastSeen > SESSION_IDLE_MS || t - s.created > SESSION_MAX_MS) { sessions.splice(sessions.indexOf(s), 1); store.save(); return null; }
  const user = store.get('users', s.userId);
  if (!user || user.disabled) return null;
  if (t - s.lastSeen > 60000) { s.lastSeen = t; store.save(); }
  return { session: s, user };
}
function cookie(req, token, maxAge) {
  const secure = process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https';
  return `am_sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}
const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, roleLabel: ROLES[u.role]?.label, mustChangePassword: !!u.mustChangePassword, disabled: !!u.disabled, lastLogin: u.lastLogin || null, createdAt: u.createdAt });
const SUPER_ONLY = ['users', 'audit', 'office'];
function permsOf(u) {
  const isSuper = !!ROLES[u.role]?.perms.includes('*');
  const keys = [...Object.keys(COLLECTIONS), ...Object.keys(SINGLETONS), 'inquiries', 'uploads', 'users', 'audit'];
  return Object.fromEntries(keys.map((k) => [k, isSuper || (!SUPER_ONLY.includes(k) && can(u, k))]));
}

// ---------- rate limiting ----------
const buckets = new Map();
function limited(key, max, windowMs) {
  const t = Date.now(); const b = buckets.get(key) || { n: 0, reset: t + windowMs };
  if (t > b.reset) { b.n = 0; b.reset = t + windowMs; }
  b.n++; buckets.set(key, b);
  return b.n > max;
}
setInterval(() => { const t = Date.now(); for (const [k, b] of buckets) if (t > b.reset) buckets.delete(k); }, 60000).unref();

// ---------- public content ----------
const published = (col) => store.all(col).filter((r) => r.status === 'published').sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
function publicContent() {
  const today = new Date().toISOString().slice(0, 10);
  const listings = published('listings').map(({ verifiedBy, licenseNo, ...r }) => r);
  return {
    homepage: store.single('homepage'),
    office: store.single('office'),
    destinations: published('destinations'),
    culture: published('culture'),
    experiences: published('experiences'),
    events: published('events').filter((e) => (e.endDate || e.startDate) >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)),
    listings,
    guide: published('guide'),
    itineraries: published('itineraries').sort((a, b) => a.days - b.days),
    gallery: published('gallery'),
    announcements: published('announcements').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12),
    credits: require('./photos').publicCredits(),
    generatedAt: store.now(),
  };
}

const INQUIRY_FIELDS = [
  { name: 'kind', type: 'select', options: ['contact', 'visitor'], default: 'contact', required: true },
  { name: 'name', type: 'text', required: true, max: 120 },
  { name: 'email', type: 'email' },
  { name: 'phone', type: 'text', max: 40, pattern: '^[0-9+()\\s-]{0,40}$', help: 'Digits, spaces and + ( ) - only' },
  { name: 'country', type: 'text', max: 80 },
  { name: 'topic', type: 'select', options: ['General question', 'Planning a visit', 'Group or school visit', 'Media & filming', 'Business listing', 'Feedback or complaint', 'Other'], default: 'General question' },
  { name: 'travelDates', type: 'text', max: 80 },
  { name: 'groupSize', type: 'number', min: 1, max: 500 },
  { name: 'interests', type: 'list' },
  { name: 'message', type: 'text', required: true, max: 3000 },
  { name: 'lang', type: 'select', options: ['en', 'am'], default: 'en' },
];

// ---------- uploads ----------
function sniffImage(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

// ---------- router ----------
async function api(req, res, url) {
  const p = url.pathname; const m = req.method;
  const ip = ipOf(req);

  if (p === '/api/public/content' && m === 'GET') return send(res, 200, publicContent(), { 'Cache-Control': 'public, max-age=30' });

  if (p === '/api/public/inquiries' && m === 'POST') {
    if (limited('inq:' + ip, 5, 15 * 60 * 1000)) return fail(res, 429, 'Too many messages. Please try again later.');
    const body = await readJson(req);
    if (body.website) return send(res, 201, { ok: true }); // honeypot field: silently drop bots
    const { value, errors } = validate(INQUIRY_FIELDS, body);
    if (!value.email && !value.phone) errors.email = 'Give an email address or a phone number so we can reply';
    if (Object.keys(errors).length) return fail(res, 422, 'Please check the highlighted fields', { fields: errors });
    const rec = store.insert('inquiries', { ...value, status: 'new', notes: [], ip });
    return send(res, 201, { ok: true, reference: rec.id.slice(0, 8).toUpperCase() });
  }

  // --- auth ---
  if (p === '/api/auth/login' && m === 'POST') {
    const body = await readJson(req);
    const username = clean(body.username).toLowerCase();
    const key = `login:${ip}:${username}`;
    if (limited('loginip:' + ip, 30, 15 * 60 * 1000) || (buckets.get(key)?.n || 0) >= 5 && Date.now() < buckets.get(key).reset) {
      return fail(res, 429, 'Too many failed attempts. Wait 15 minutes and try again.');
    }
    const user = store.all('users').find((u) => u.username === username);
    const ok = user && !user.disabled && checkPassword(String(body.password || ''), user.password);
    if (!ok) {
      limited(key, 5, 15 * 60 * 1000);
      audit(req, null, 'login_failed', 'users', user?.id, `Failed sign-in for "${username.slice(0, 60)}"`);
      return fail(res, 401, 'Incorrect username or password');
    }
    buckets.delete(key);
    const token = crypto.randomBytes(32).toString('base64url');
    const csrf = crypto.randomBytes(24).toString('base64url');
    const sessions = store.table('sessions');
    sessions.push({ hash: sha(token), userId: user.id, csrf, created: Date.now(), lastSeen: Date.now(), ip, ua: String(req.headers['user-agent'] || '').slice(0, 200) });
    user.lastLogin = store.now(); store.save();
    audit(req, user, 'login', 'users', user.id, 'Signed in');
    return send(res, 200, { user: publicUser(user), csrf, perms: permsOf(user) }, { 'Set-Cookie': cookie(req, token, SESSION_MAX_MS / 1000) });
  }

  const auth = getSession(req);
  if (p === '/api/auth/me' && m === 'GET') {
    if (!auth) return fail(res, 401, 'Not signed in');
    return send(res, 200, { user: publicUser(auth.user), csrf: auth.session.csrf, perms: permsOf(auth.user) });
  }

  if (!p.startsWith('/api/auth/') && !p.startsWith('/api/admin/')) return fail(res, 404, 'Not found');
  if (!auth) return fail(res, 401, 'Not signed in');
  const { user, session } = auth;
  if (m !== 'GET') {
    // CSRF: session-bound token in a header + same-origin check.
    if (!safeEq(req.headers['x-csrf-token'] || '', session.csrf)) return fail(res, 403, 'Security token missing or expired. Reload the page.');
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return fail(res, 403, 'Cross-site request refused');
  }

  if (p === '/api/auth/logout' && m === 'POST') {
    const s = store.table('sessions'); s.splice(s.indexOf(session), 1); store.save();
    audit(req, user, 'logout', 'users', user.id, 'Signed out');
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, '', 0) });
  }
  if (p === '/api/auth/password' && m === 'POST') {
    const body = await readJson(req);
    if (!checkPassword(String(body.current || ''), user.password)) return fail(res, 400, 'Current password is incorrect', { fields: { current: 'Incorrect' } });
    const prob = passwordProblem(body.next);
    if (prob) return fail(res, 422, prob, { fields: { next: prob } });
    store.update('users', user.id, { password: hashPassword(body.next), mustChangePassword: false });
    // End every other session of this user.
    const s = store.table('sessions'); for (let i = s.length - 1; i >= 0; i--) if (s[i].userId === user.id && s[i] !== session) s.splice(i, 1);
    audit(req, user, 'password_change', 'users', user.id, 'Changed own password');
    return send(res, 200, { ok: true });
  }
  if (user.mustChangePassword) return fail(res, 403, 'Change your temporary password first', { mustChangePassword: true });

  const isSuper = ROLES[user.role]?.perms.includes('*');
  const need = (perm) => { if (perm === '__super' ? !isSuper : !can(user, perm)) { fail(res, 403, 'Your role does not allow this action'); return false; } return true; };

  if (p === '/api/admin/schema' && m === 'GET') return send(res, 200, { collections: COLLECTIONS, singletons: SINGLETONS, roles: Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, v.label])), inquiryTopics: INQUIRY_FIELDS.find((f) => f.name === 'topic').options });

  if (p === '/api/admin/stats' && m === 'GET') {
    const counts = Object.fromEntries(Object.keys(COLLECTIONS).map((c) => [c, { total: store.all(c).length, published: store.all(c).filter((r) => r.status === 'published').length }]));
    const inq = store.all('inquiries');
    return send(res, 200, { counts, inquiries: { total: inq.length, new: inq.filter((i) => i.status === 'new').length }, recent: isSuper ? store.all('audit').slice(-8).reverse() : [] });
  }

  // --- collections ---
  let mm = p.match(/^\/api\/admin\/c\/([a-z]+)(?:\/([A-Za-z0-9_-]+))?$/);
  if (mm && COLLECTIONS[mm[1]]) {
    const [, col, recId] = mm; const def = COLLECTIONS[col];
    if (m === 'GET') {
      if (!need('read')) return;
      if (recId) { const r = store.get(col, recId); return r ? send(res, 200, r) : fail(res, 404, 'Not found'); }
      return send(res, 200, store.all(col).slice().sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || String(b.updatedAt).localeCompare(a.updatedAt)));
    }
    if (!need(col)) return;
    if (m === 'DELETE' && recId) {
      const r = store.remove(col, recId); if (!r) return fail(res, 404, 'Not found');
      audit(req, user, 'delete', col, recId, `Deleted ${def.singular.toLowerCase()} "${titleOf(col, r)}"`);
      return send(res, 200, { ok: true });
    }
    if (m === 'POST' || (m === 'PUT' && recId)) {
      const body = await readJson(req);
      const { value, errors } = validate(def.fields, body);
      if (value.slug) { const dup = store.all(col).find((r) => r.slug === value.slug && r.id !== recId); if (dup) errors.slug = 'Another item already uses this slug'; }
      if (def.publishRequires && value.status === 'published') for (const k of def.publishRequires) if (!value[k]) errors[k] = 'Required before this listing can be published (office verification)';
      if (Object.keys(errors).length) return fail(res, 422, 'Please correct the highlighted fields', { fields: errors });
      if (m === 'POST') {
        const r = store.insert(col, { ...value, createdBy: user.username, updatedBy: user.username });
        audit(req, user, 'create', col, r.id, `Created ${def.singular.toLowerCase()} "${titleOf(col, r)}"`);
        return send(res, 201, r);
      }
      const before = store.get(col, recId); if (!before) return fail(res, 404, 'Not found');
      const changed = diffKeys(before, value);
      const r = store.update(col, recId, { ...value, updatedBy: user.username });
      const pub = changed.includes('status') ? ` (${before.status} → ${value.status})` : '';
      audit(req, user, value.status !== before.status && value.status === 'published' ? 'publish' : 'update', col, recId, `Updated ${def.singular.toLowerCase()} "${titleOf(col, r)}"${pub}`, changed);
      return send(res, 200, r);
    }
    return fail(res, 405, 'Method not allowed');
  }

  // --- singletons ---
  mm = p.match(/^\/api\/admin\/s\/([a-z]+)$/);
  if (mm && SINGLETONS[mm[1]]) {
    const name = mm[1];
    if (m === 'GET') { if (!need('read')) return; return send(res, 200, store.single(name)); }
    if (m === 'PUT') {
      if (!need(name === 'office' ? '__super' : name)) return;
      const body = await readJson(req);
      const { value, errors } = validate(SINGLETONS[name].fields, body);
      if (Object.keys(errors).length) return fail(res, 422, 'Please correct the highlighted fields', { fields: errors });
      const changed = diffKeys(store.single(name), value);
      const r = store.setSingle(name, { ...value, updatedBy: user.username });
      audit(req, user, 'update', name, name, `Updated ${SINGLETONS[name].label}`, changed);
      return send(res, 200, r);
    }
  }

  // --- uploads & media library ---
  if (p === '/api/admin/upload' && m === 'POST') {
    if (!need('uploads')) return;
    if (limited('up:' + user.id, 60, 60 * 60 * 1000)) return fail(res, 429, 'Upload limit reached, try again later');
    const buf = await readBody(req, MAX_UPLOAD);
    const ext = sniffImage(buf);
    if (!ext) return fail(res, 415, 'Only JPEG, PNG or WebP photographs are accepted');
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS, name), buf);
    const original = clean(decodeURIComponent(req.headers['x-filename'] || '')).slice(0, 120);
    audit(req, user, 'upload', 'media', name, `Uploaded photo ${original || name} (${Math.round(buf.length / 1024)} KB)`);
    return send(res, 201, { url: `/uploads/${name}` });
  }
  if (p === '/api/admin/media' && m === 'GET') {
    if (!need('read')) return;
    const files = fs.readdirSync(UPLOADS).filter((f) => /\.(jpg|png|webp)$/.test(f)).map((f) => ({ url: `/uploads/${f}`, size: fs.statSync(path.join(UPLOADS, f)).size, at: fs.statSync(path.join(UPLOADS, f)).mtime }));
    return send(res, 200, files.sort((a, b) => b.at - a.at));
  }
  mm = p.match(/^\/api\/admin\/media\/([a-z0-9-]+\.(?:jpg|png|webp))$/);
  if (mm && m === 'DELETE') {
    if (!need('uploads')) return;
    const f = path.join(UPLOADS, mm[1]); if (!fs.existsSync(f)) return fail(res, 404, 'Not found');
    fs.unlinkSync(f); audit(req, user, 'delete', 'media', mm[1], `Deleted photo ${mm[1]}`);
    return send(res, 200, { ok: true });
  }

  // --- inquiries ---
  mm = p.match(/^\/api\/admin\/inquiries(?:\/([A-Za-z0-9_-]+))?$/);
  if (mm) {
    if (!need('inquiries')) return;
    if (m === 'GET') return send(res, 200, store.all('inquiries').slice().reverse().map(({ ip: _ip, ...r }) => r));
    const r = mm[1] && store.get('inquiries', mm[1]); if (!r) return fail(res, 404, 'Not found');
    if (m === 'PATCH') {
      const body = await readJson(req);
      const patch = {};
      if (body.status) { if (!['new', 'in_progress', 'answered', 'closed'].includes(body.status)) return fail(res, 422, 'Invalid status'); patch.status = body.status; }
      if (body.note) patch.notes = [...(r.notes || []), { at: store.now(), by: user.username, text: clean(body.note).slice(0, 2000) }];
      store.update('inquiries', r.id, patch);
      audit(req, user, 'update', 'inquiries', r.id, `Inquiry from ${r.name}: ${patch.status ? 'status → ' + patch.status : 'note added'}`);
      return send(res, 200, store.get('inquiries', r.id));
    }
    if (m === 'DELETE') { if (!need('__super')) return; store.remove('inquiries', r.id); audit(req, user, 'delete', 'inquiries', r.id, `Deleted inquiry from ${r.name}`); return send(res, 200, { ok: true }); }
  }

  // --- users (super admin only) ---
  mm = p.match(/^\/api\/admin\/users(?:\/([A-Za-z0-9_-]+))?$/);
  if (mm) {
    if (!need('__super')) return;
    if (m === 'GET') return send(res, 200, store.all('users').map(publicUser));
    const body = m === 'DELETE' ? {} : await readJson(req);
    const errors = {};
    if (body.role !== undefined && !ROLES[body.role]) errors.role = 'Unknown role';
    if (body.name !== undefined && !clean(body.name)) errors.name = 'Required';
    if (m === 'POST') {
      const username = clean(body.username).toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) errors.username = '3–40 characters: letters, numbers, dot, dash';
      else if (store.all('users').some((u) => u.username === username)) errors.username = 'Username already taken';
      const prob = passwordProblem(body.password); if (prob) errors.password = prob;
      if (!body.role) errors.role = 'Required';
      if (Object.keys(errors).length) return fail(res, 422, 'Please correct the highlighted fields', { fields: errors });
      const u = store.insert('users', { username, name: clean(body.name).slice(0, 120), role: body.role, password: hashPassword(body.password), mustChangePassword: true, disabled: false });
      audit(req, user, 'create', 'users', u.id, `Created staff account "${username}" (${ROLES[u.role].label})`);
      return send(res, 201, publicUser(u));
    }
    const target = mm[1] && store.get('users', mm[1]); if (!target) return fail(res, 404, 'Not found');
    if (m === 'PUT') {
      if (body.password) { const prob = passwordProblem(body.password); if (prob) errors.password = prob; }
      if (target.id === user.id && (body.disabled || (body.role && body.role !== user.role))) errors.role = 'You cannot demote or disable your own account';
      if (Object.keys(errors).length) return fail(res, 422, 'Please correct the highlighted fields', { fields: errors });
      const patch = {};
      if (body.name !== undefined) patch.name = clean(body.name).slice(0, 120);
      if (body.role) patch.role = body.role;
      if (body.disabled !== undefined) patch.disabled = !!body.disabled;
      if (body.password) { patch.password = hashPassword(body.password); patch.mustChangePassword = true; }
      store.update('users', target.id, patch);
      if (patch.disabled || patch.password || patch.role) { const s = store.table('sessions'); for (let i = s.length - 1; i >= 0; i--) if (s[i].userId === target.id) s.splice(i, 1); }
      audit(req, user, 'update', 'users', target.id, `Updated staff account "${target.username}"`, Object.keys(patch).map((k) => (k === 'password' ? 'password (reset)' : k)));
      return send(res, 200, publicUser(store.get('users', target.id)));
    }
    if (m === 'DELETE') {
      if (target.id === user.id) return fail(res, 422, 'You cannot delete your own account');
      store.remove('users', target.id);
      audit(req, user, 'delete', 'users', target.id, `Deleted staff account "${target.username}"`);
      return send(res, 200, { ok: true });
    }
  }

  if (p === '/api/admin/audit' && m === 'GET') {
    if (!need('__super')) return;
    const q = (url.searchParams.get('q') || '').toLowerCase();
    let rows = store.all('audit').slice().reverse();
    if (q) rows = rows.filter((r) => `${r.username} ${r.action} ${r.entity} ${r.summary}`.toLowerCase().includes(q));
    return send(res, 200, rows.slice(0, 500));
  }

  return fail(res, 404, 'Not found');
}

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/admin' || rel === '/admin/') rel = '/admin/index.html';
  let file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return fail(res, 400, 'Bad path');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // Client-side routes of the public site fall back to the app shell.
    if (path.extname(rel) || rel.startsWith('/admin/') || rel.startsWith('/uploads/')) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    file = path.join(PUBLIC, 'index.html');
  }
  const ext = path.extname(file);
  const immutable = file.includes(`${path.sep}uploads${path.sep}`) || file.includes(`${path.sep}vendor${path.sep}`);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=300' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  baseHeaders(res);
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed');
    return serveStatic(req, res, url);
  } catch (e) {
    if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Server error');
    if (!e.status) console.error(e);
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Arba Minch tourism site running at http://localhost:${PORT}  (admin: /admin)`));
  const bye = () => { store.saveNow(); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
}
module.exports = { server };
