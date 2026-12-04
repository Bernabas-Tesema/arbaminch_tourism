'use strict';
// Freely licensed photographs from Wikimedia Commons (CC0, CC BY, CC BY-SA, public domain),
// stored locally in public/uploads as wm-*.jpg. Their authors, licences and source pages are in
// data-photos/photo-credits.json; the public /credits page lists them, as the licences require.
//
// applyPhotos() fills only EMPTY image fields, so photos the office has uploaded are never replaced.
// Run it on an existing database with:  npm run apply-photos
const fs = require('fs');
const path = require('path');

const CREDITS_FILE = path.join(__dirname, '..', 'data-photos', 'photo-credits.json');
const UPLOADS = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'public', 'uploads');

function loadCredits() {
  try { return JSON.parse(fs.readFileSync(CREDITS_FILE, 'utf8')); } catch { return {}; }
}
const url = (key) => `/uploads/wm-${key}.jpg`;
const exists = (key) => fs.existsSync(path.join(UPLOADS, `wm-${key}.jpg`));
function creditLine(c) {
  if (!c) return '';
  return `Photo: ${c.author || 'Unknown'} · ${c.license} · Wikimedia Commons`;
}

const DESTINATIONS = {
  'nech-sar-national-park': ['nechsar-3', 'nechsar-1', 'nechsar-2', 'nechsar-kudu'],
  'lake-chamo': ['chamo-pelicans', 'chamo-hippo', 'chamo-3', 'chamo-1', 'chamo-5'],
  'lake-abaya': ['abaya-1', 'abaya-sunrise', 'abaya-2', 'abaya-shore'],
  'dorze-village': ['dorze-hut-5', 'dorze-huts', 'dorze-spinning', 'dorze-land-1', 'dorze-inside'],
  'crocodile-market': ['croc-1', 'croc-2', 'chamo-hippo-2'],
  'arba-minch-viewpoints': ['chamo-panorama', 'city-hillside', 'city-view'],
};
const CULTURE = {
  'gamo-heritage': 'dorze-land-2', 'dorze-life': 'dorze-hut-3', weaving: 'dorze-weavings', houses: 'dorze-house',
  'coffee-ceremony': 'coffee-1', festivals: 'meskel-1', crafts: 'city-rural',
};
const EXPERIENCES = {
  'wildlife-safari': 'nechsar-3', 'boat-tours': 'chamo-3', 'cultural-tourism': 'dorze-hut-4', 'mountain-nature': 'dorze-land-3',
  photography: 'abaya-1', 'food-experiences': 'coffee-2', 'community-tourism': 'city-street', birdwatching: 'chamo-pelicans-2',
};
const EVENTS = { 'Meskel (Finding of the True Cross)': 'meskel-2' };
// [key, caption, category, shape]
const GALLERY = [
  ['chamo-panorama', 'Lake Chamo from above Arba Minch', 'Lakes & landscapes', 'wide'],
  ['hero-abaya', 'Lake Abaya seen from Arba Minch', 'Lakes & landscapes', 'square'],
  ['abaya-sunrise', 'Sunrise over Lake Abaya', 'Lakes & landscapes', 'square'],
  ['nechsar-1', "Grant's gazelle in Nech Sar National Park", 'Wildlife', 'square'],
  ['nechsar-3', 'Zebras on the Nech Sar plains', 'Wildlife', 'wide'],
  ['nechsar-kudu', 'Greater kudu in Nech Sar National Park', 'Wildlife', 'tall'],
  ['chamo-hippo-2', 'Hippopotamus in Lake Chamo', 'Wildlife', 'square'],
  ['croc-2', 'Nile crocodile on the shore of Lake Chamo', 'Wildlife', 'wide'],
  ['chamo-pelicans', 'Pelicans on Lake Chamo', 'Wildlife', 'square'],
  ['dorze-land-1', 'Dorze highland landscape', 'Mountains', 'wide'],
  ['dorze-land-3', 'Terraces and enset gardens in the Gamo highlands', 'Mountains', 'square'],
  ['dorze-house', 'A traditional Dorze house', 'Traditional houses', 'tall'],
  ['dorze-hut-4', 'Bamboo-woven Dorze hut', 'Traditional houses', 'square'],
  ['dorze-weavings', 'Dorze cotton weavings', 'Cultural clothing', 'wide'],
  ['dorze-spinning', 'Spinning cotton by hand in Dorze', 'Community life', 'square'],
  ['meskel-1', 'Demera bonfire at Meskel', 'Festivals', 'square'],
  ['coffee-2', 'Ethiopian coffee ceremony', 'Traditional food', 'wide'],
  ['city-street', 'Main street in Arba Minch', 'Community life', 'wide'],
  ['abaya-shore', 'On the shore of Lake Abaya', 'Lakes & landscapes', 'square'],
];

function applyPhotos(store) {
  const credits = loadCredits();
  const ok = (k) => exists(k) && credits[k];
  let n = 0;
  const setImg = (col, rec, key, creditField = 'photoCredit') => {
    if (!ok(key) || rec.image) return;
    store.update(col, rec.id, { image: url(key), [creditField]: creditLine(credits[key]) }); n++;
  };
  for (const d of store.all('destinations')) {
    const keys = (DESTINATIONS[d.slug] || []).filter(ok);
    if (!keys.length) continue;
    setImg('destinations', d, keys[0]);
    if (!(d.photos || []).length && keys.length > 1) store.update('destinations', d.id, { photos: keys.slice(1).map(url) });
  }
  for (const c of store.all('culture')) if (CULTURE[c.slug]) setImg('culture', c, CULTURE[c.slug]);
  for (const e of store.all('experiences')) if (EXPERIENCES[e.slug]) setImg('experiences', e, EXPERIENCES[e.slug]);
  for (const e of store.all('events')) if (EVENTS[e.title?.en]) setImg('events', e, EVENTS[e.title.en]);

  // Replace placeholder-only gallery items with the real photo set (office uploads are kept).
  const gallery = store.all('gallery');
  if (gallery.every((g) => !g.image) && GALLERY.some(([k]) => ok(k))) {
    for (const g of [...gallery]) store.remove('gallery', g.id);
    GALLERY.filter(([k]) => ok(k)).forEach(([k, caption, category, shape], i) => {
      store.insert('gallery', { caption: { en: caption, am: '' }, category, shape, mediaType: 'photo', image: url(k), credit: creditLine(credits[k]), order: i + 1, status: 'published', createdBy: 'seed', updatedBy: 'seed' });
      n++;
    });
  }
  const home = store.single('homepage');
  if (home && !home.heroImage && ok('hero-abaya')) { store.setSingle('homepage', { ...home, heroImage: url('hero-abaya'), heroCredit: creditLine(credits['hero-abaya']) }); n++; }
  return n;
}

// For the public credits page.
function publicCredits() {
  const credits = loadCredits();
  return Object.entries(credits).filter(([k]) => exists(k)).map(([k, c]) => ({ url: url(k), title: c.file, author: c.author, license: c.license, licenseUrl: c.licenseUrl, page: c.page }));
}

module.exports = { applyPhotos, publicCredits };

if (require.main === module) {
  const store = require('./store');
  store.load();
  const n = applyPhotos(store);
  store.saveNow();
  console.log(`Applied ${n} photo assignment(s).`);
}
