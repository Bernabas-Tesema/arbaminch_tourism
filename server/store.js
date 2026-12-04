'use strict';
// Small JSON document store with atomic writes. Swap for PostgreSQL in production
// by reimplementing this module's interface (all/get/insert/update/remove/single/setSingle).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

let db = null;
let writeTimer = null;

function load() {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  else db = { collections: {}, singletons: {}, users: [], sessions: [], audit: [], inquiries: [] };
  return db;
}

function flush() {
  const tmp = FILE + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, FILE);
}
function save() {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(flush, 20);
}
function saveNow() { clearTimeout(writeTimer); flush(); }

const id = () => crypto.randomBytes(9).toString('base64url');
const now = () => new Date().toISOString();

function table(name) {
  load();
  if (['users', 'sessions', 'audit', 'inquiries'].includes(name)) return db[name];
  db.collections[name] = db.collections[name] || [];
  return db.collections[name];
}

module.exports = {
  load, save, saveNow, id, now, table,
  all: (name) => table(name),
  get: (name, recId) => table(name).find((r) => r.id === recId),
  insert(name, rec) {
    const row = { id: id(), createdAt: now(), updatedAt: now(), ...rec };
    table(name).push(row); save(); return row;
  },
  update(name, recId, patch) {
    const row = table(name).find((r) => r.id === recId);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: now() }); save(); return row;
  },
  remove(name, recId) {
    const t = table(name); const i = t.findIndex((r) => r.id === recId);
    if (i < 0) return null; const [row] = t.splice(i, 1); save(); return row;
  },
  single: (name) => { load(); return db.singletons[name] || {}; },
  setSingle(name, val) { load(); db.singletons[name] = { ...val, updatedAt: now() }; save(); return db.singletons[name]; },
  isEmpty: () => { load(); return Object.keys(db.collections).length === 0 && db.users.length === 0; },
};
