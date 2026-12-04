'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'am-test-'));
process.env.DATA_DIR = tmp;
process.env.UPLOAD_DIR = path.join(tmp, 'uploads');
process.env.ADMIN_PASSWORD = 'Initial-Pass-123';
const { server } = require('../server/server');
let base;

before(() => new Promise((r) => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { server.close(); require('../server/store').saveNow(); fs.rmSync(tmp, { recursive: true, force: true }); });

async function req(method, url, { body, cookie, csrf, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (cookie) h.Cookie = cookie;
  if (csrf) h['X-CSRF-Token'] = csrf;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const data = await res.json().catch(() => null);
  return { status: res.status, data, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}
async function login(username, password) {
  const r = await req('POST', '/api/auth/login', { body: { username, password } });
  return { ...r, csrf: r.data?.csrf };
}

let admin;
test('public content only exposes published items', async () => {
  const r = await req('GET', '/api/public/content');
  assert.equal(r.status, 200);
  assert.ok(r.data.destinations.length >= 7);
  assert.ok(r.data.destinations.every((d) => d.status === 'published'));
  assert.equal(r.data.listings.length, 0, 'unverified draft listings must not be public');
  assert.ok(r.data.itineraries.every((i) => i.kind === 'suggested'));
});

test('login, forced password change, then access', async () => {
  const bad = await login('admin', 'wrong');
  assert.equal(bad.status, 401);
  admin = await login('admin', 'Initial-Pass-123');
  assert.equal(admin.status, 200);
  assert.match(admin.cookie, /^am_sid=/);
  const blocked = await req('GET', '/api/admin/stats', { cookie: admin.cookie });
  assert.equal(blocked.status, 403);
  const weak = await req('POST', '/api/auth/password', { cookie: admin.cookie, csrf: admin.csrf, body: { current: 'Initial-Pass-123', next: 'short' } });
  assert.equal(weak.status, 422);
  const ok = await req('POST', '/api/auth/password', { cookie: admin.cookie, csrf: admin.csrf, body: { current: 'Initial-Pass-123', next: 'Strong-Pass-2026' } });
  assert.equal(ok.status, 200);
  assert.equal((await req('GET', '/api/admin/stats', { cookie: admin.cookie })).status, 200);
});

test('mutations require the CSRF token', async () => {
  const r = await req('POST', '/api/admin/c/events', { cookie: admin.cookie, body: { title: { en: 'X' } } });
  assert.equal(r.status, 403);
});

test('validation rejects bad input and drops unknown fields', async () => {
  const bad = await req('POST', '/api/admin/c/destinations', { cookie: admin.cookie, csrf: admin.csrf, body: { slug: 'Bad Slug!', name: { en: '' }, category: 'nope', lat: 200 } });
  assert.equal(bad.status, 422);
  assert.ok(bad.data.fields.slug && bad.data.fields.name && bad.data.fields.category && bad.data.fields.lat);
  const ok = await req('POST', '/api/admin/c/destinations', { cookie: admin.cookie, csrf: admin.csrf, body: { slug: 'test-place', name: { en: 'Test', am: 'ሙከራ' }, category: 'nature', isAdmin: true, image: 'javascript:alert(1)' } });
  assert.equal(ok.status, 422, 'non-upload image URLs are refused');
  const ok2 = await req('POST', '/api/admin/c/destinations', { cookie: admin.cookie, csrf: admin.csrf, body: { slug: 'test-place', name: { en: 'Test', am: 'ሙከራ' }, category: 'nature', isAdmin: true } });
  assert.equal(ok2.status, 201);
  assert.equal(ok2.data.isAdmin, undefined);
  assert.equal(ok2.data.status, 'draft');
  const dup = await req('POST', '/api/admin/c/destinations', { cookie: admin.cookie, csrf: admin.csrf, body: { slug: 'test-place', name: { en: 'Dup' }, category: 'nature' } });
  assert.equal(dup.status, 422);
});

test('listings cannot be published without office verification', async () => {
  const body = { name: 'Example Hotel', type: 'Hotel', status: 'published' };
  const r = await req('POST', '/api/admin/c/listings', { cookie: admin.cookie, csrf: admin.csrf, body });
  assert.equal(r.status, 422);
  assert.ok(r.data.fields.verifiedBy);
  const ok = await req('POST', '/api/admin/c/listings', { cookie: admin.cookie, csrf: admin.csrf, body: { ...body, verifiedBy: 'Staff Member', verifiedOn: '2026-12-01' } });
  assert.equal(ok.status, 201);
  const pub = await req('GET', '/api/public/content');
  assert.equal(pub.data.listings.length, 1);
  assert.equal(pub.data.listings[0].verifiedBy, undefined, 'internal verification fields are not public');
  await req('DELETE', `/api/admin/c/listings/${ok.data.id}`, { cookie: admin.cookie, csrf: admin.csrf });
});

test('role-based access control', async () => {
  const mk = await req('POST', '/api/admin/users', { cookie: admin.cookie, csrf: admin.csrf, body: { username: 'events.officer', name: 'Events Officer', role: 'events_officer', password: 'Temp-Password-1' } });
  assert.equal(mk.status, 201);
  let u = await login('events.officer', 'Temp-Password-1');
  await req('POST', '/api/auth/password', { cookie: u.cookie, csrf: u.csrf, body: { current: 'Temp-Password-1', next: 'Events-Pass-2026' } });
  u = await login('events.officer', 'Events-Pass-2026');
  const ev = await req('POST', '/api/admin/c/events', { cookie: u.cookie, csrf: u.csrf, body: { title: { en: 'Cultural night' }, type: 'Music & dance', startDate: '2027-02-01' } });
  assert.equal(ev.status, 201);
  const dest = await req('POST', '/api/admin/c/destinations', { cookie: u.cookie, csrf: u.csrf, body: { slug: 'x-y', name: { en: 'X' }, category: 'nature' } });
  assert.equal(dest.status, 403);
  assert.equal((await req('GET', '/api/admin/users', { cookie: u.cookie })).status, 403);
  assert.equal((await req('GET', '/api/admin/audit', { cookie: u.cookie })).status, 403);
  assert.equal((await req('PUT', '/api/admin/s/office', { cookie: u.cookie, csrf: u.csrf, body: {} })).status, 403);
  assert.equal((await req('GET', '/api/admin/inquiries', { cookie: u.cookie })).status, 403);
});

test('visitor inquiries: validation, honeypot, review', async () => {
  const bad = await req('POST', '/api/public/inquiries', { body: { name: '', message: '' } });
  assert.equal(bad.status, 422);
  const bot = await req('POST', '/api/public/inquiries', { body: { name: 'Bot', message: 'spam', email: 'a@b.co', website: 'http://spam' } });
  assert.equal(bot.status, 201);
  const ok = await req('POST', '/api/public/inquiries', { body: { kind: 'visitor', name: 'Abebe', email: 'abebe@example.com', message: 'We are 6 people in January.', groupSize: 6 } });
  assert.equal(ok.status, 201);
  assert.ok(ok.data.reference);
  const list = await req('GET', '/api/admin/inquiries', { cookie: admin.cookie });
  assert.equal(list.data.length, 1, 'honeypot submissions are dropped');
  const upd = await req('PATCH', `/api/admin/inquiries/${list.data[0].id}`, { cookie: admin.cookie, csrf: admin.csrf, body: { status: 'answered', note: 'Replied by email' } });
  assert.equal(upd.data.status, 'answered');
});

test('uploads accept real images only', async () => {
  const fake = await req('POST', '/api/admin/upload', { cookie: admin.cookie, csrf: admin.csrf, raw: Buffer.from('<script>alert(1)</script>'), headers: { 'Content-Type': 'image/png' } });
  assert.equal(fake.status, 415);
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a80000000049454e44ae426082', 'hex');
  const ok = await req('POST', '/api/admin/upload', { cookie: admin.cookie, csrf: admin.csrf, raw: png, headers: { 'Content-Type': 'image/png' } });
  assert.equal(ok.status, 201);
  assert.match(ok.data.url, /^\/uploads\/[a-z0-9-]+\.png$/);
});

test('audit log records actions', async () => {
  const r = await req('GET', '/api/admin/audit', { cookie: admin.cookie });
  const actions = new Set(r.data.map((x) => x.action));
  for (const a of ['login', 'login_failed', 'password_change', 'create', 'delete', 'upload']) assert.ok(actions.has(a), `missing ${a}`);
});

test('static paths cannot escape the public folder; SPA fallback works', async () => {
  const res = await fetch(base + '/..%2f..%2fserver%2fserver.js');
  assert.notEqual(res.status, 200);
  const page = await fetch(base + '/destinations/lake-chamo');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<main id="main"/);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
});

test('logout ends the session', async () => {
  const r = await req('POST', '/api/auth/logout', { cookie: admin.cookie, csrf: admin.csrf, body: {} });
  assert.equal(r.status, 200);
  assert.equal((await req('GET', '/api/auth/me', { cookie: admin.cookie })).status, 401);
});
