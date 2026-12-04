'use strict';
// Validates and normalises a record against its schema fields.
// Returns { value, errors } — unknown keys are dropped, so clients cannot set arbitrary properties.

const LANGS = ['en', 'am'];
const clean = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
const isUpload = (s) => s === '' || /^\/uploads\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(s);

function validate(fields, input, { partial = false } = {}) {
  const value = {}; const errors = {};
  input = input && typeof input === 'object' ? input : {};
  for (const f of fields) {
    if (partial && !(f.name in input)) continue;
    let v = input[f.name];
    const err = (m) => { errors[f.name] = m; };
    switch (f.type) {
      case 'i18n': case 'i18nText': {
        const o = {};
        for (const l of LANGS) {
          o[l] = clean(v && typeof v === 'object' ? v[l] : (l === 'en' ? v : ''));
          if (f.max && o[l].length > f.max) err(`${l.toUpperCase()} text is longer than ${f.max} characters`);
        }
        if (f.required && !o.en) err('English text is required');
        v = o; break;
      }
      case 'i18nList': {
        const o = {};
        for (const l of LANGS) {
          let arr = v && typeof v === 'object' && !Array.isArray(v) ? v[l] : (l === 'en' ? v : []);
          if (typeof arr === 'string') arr = arr.split('\n');
          o[l] = (Array.isArray(arr) ? arr : []).map(clean).filter(Boolean).slice(0, 60);
          if (o[l].some((s) => s.length > 400)) err('Each line must be under 400 characters');
        }
        v = o; break;
      }
      case 'list': {
        let arr = typeof v === 'string' ? v.split('\n') : v;
        v = (Array.isArray(arr) ? arr : []).map(clean).filter(Boolean).slice(0, 40);
        break;
      }
      case 'number': {
        if (v === '' || v === null || v === undefined) { v = f.default ?? null; if (f.required && v === null) err('Required'); break; }
        v = Number(v);
        if (!Number.isFinite(v)) { err('Must be a number'); break; }
        if (f.min !== undefined && v < f.min) err(`Must be at least ${f.min}`);
        if (f.max !== undefined && v > f.max) err(`Must be at most ${f.max}`);
        break;
      }
      case 'bool': v = v === true || v === 'true' || v === 'on' || v === 1; break;
      case 'date': {
        v = clean(v);
        if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) err('Use the format YYYY-MM-DD');
        else if (v && isNaN(Date.parse(v))) err('Not a valid date');
        if (f.required && !v) err('Required');
        break;
      }
      case 'select': {
        v = clean(v) || f.default || '';
        if (v && !f.options.includes(v)) err('Choose one of the listed options');
        if (f.required && !v) err('Required');
        break;
      }
      case 'image': {
        v = clean(v);
        if (!isUpload(v)) err('Upload the image through the media uploader');
        break;
      }
      case 'images': {
        const arr = Array.isArray(v) ? v : String(v || '').split('\n');
        v = arr.map(clean).filter(Boolean).slice(0, 30);
        if (!v.every(isUpload)) err('Upload images through the media uploader');
        break;
      }
      case 'url': {
        v = clean(v);
        if (v) { try { const u = new URL(v); if (!['http:', 'https:'].includes(u.protocol)) throw 0; } catch { err('Must be a full http(s):// address'); } }
        break;
      }
      case 'email': {
        v = clean(v);
        if (v && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v)) err('Not a valid email address');
        break;
      }
      default: {
        v = clean(v);
        if (f.required && !v) err('Required');
        if (f.max && v.length > f.max) err(`Longer than ${f.max} characters`);
        if (v && f.pattern && !new RegExp(f.pattern).test(v)) err(f.help || 'Invalid format');
      }
    }
    value[f.name] = v;
  }
  return { value, errors };
}

module.exports = { validate, clean, LANGS };
