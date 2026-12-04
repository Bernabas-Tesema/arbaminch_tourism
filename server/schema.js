'use strict';
// One schema drives validation on the server and the forms in the admin dashboard.
// Field types: text, textarea, i18n (EN/AM text), i18nText (EN/AM long text),
// i18nList (EN/AM, one item per line), list, number, bool, date, select, image, images, url, email.

const STATUS = { name: 'status', label: 'Publication status', type: 'select', options: ['draft', 'published'], default: 'draft', required: true };
const ORDER = { name: 'order', label: 'Display order', type: 'number', default: 100 };

const COLLECTIONS = {
  destinations: {
    label: 'Destinations', singular: 'Destination', titleField: 'name',
    fields: [
      { name: 'slug', label: 'URL slug', type: 'text', required: true, pattern: '^[a-z0-9-]{2,60}$', help: 'lowercase-with-dashes, used in the page address' },
      { name: 'name', label: 'Name', type: 'i18n', required: true, max: 120 },
      { name: 'tagline', label: 'Tagline', type: 'i18n', max: 160 },
      { name: 'summary', label: 'Short description', type: 'i18nText', max: 400 },
      { name: 'story', label: 'Full story', type: 'i18nText', max: 6000 },
      { name: 'highlights', label: 'Highlights (one per line)', type: 'i18nList' },
      { name: 'category', label: 'Map category', type: 'select', options: ['nature', 'lakes', 'wildlife', 'culture', 'viewpoints'], required: true },
      { name: 'scene', label: 'Placeholder artwork', type: 'select', options: ['savannah', 'lake', 'lakeSunset', 'springs', 'village', 'crocodile', 'viewpoint', 'mountains', 'city'], default: 'lake' },
      { name: 'location', label: 'Location', type: 'i18n', max: 160 },
      { name: 'isExcursion', label: 'Excursion outside the city', type: 'bool', default: false },
      { name: 'distance', label: 'Distance from city centre', type: 'text', max: 80 },
      { name: 'openingHours', label: 'Opening hours', type: 'text', max: 120 },
      { name: 'fees', label: 'Entrance fees', type: 'text', max: 200 },
      { name: 'visitorInfo', label: 'Visitor information', type: 'i18nText', max: 1500 },
      { name: 'lat', label: 'Latitude', type: 'number', min: -90, max: 90 },
      { name: 'lng', label: 'Longitude', type: 'number', min: -180, max: 180 },
      { name: 'coordsVerified', label: 'Coordinates verified on site', type: 'bool', default: false, help: 'Leave off until checked: the public map will mark the pin as approximate.' },
      { name: 'image', label: 'Cover photograph', type: 'image' },
      { name: 'photos', label: 'Additional photographs', type: 'images' },
      { name: 'photoCredit', label: 'Photo credit', type: 'text', max: 200 },
      { name: 'featured', label: 'Feature on homepage', type: 'bool', default: true },
      ORDER, STATUS,
    ],
  },
  culture: {
    label: 'Culture & Heritage', singular: 'Heritage story', titleField: 'title',
    fields: [
      { name: 'slug', label: 'URL slug', type: 'text', required: true, pattern: '^[a-z0-9-]{2,60}$' },
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 120 },
      { name: 'kicker', label: 'Theme label', type: 'i18n', max: 60 },
      { name: 'summary', label: 'Short story', type: 'i18nText', max: 500 },
      { name: 'body', label: 'Article', type: 'i18nText', max: 8000 },
      { name: 'scene', label: 'Placeholder artwork', type: 'select', options: ['village', 'weaving', 'coffee', 'dance', 'food', 'mountains', 'festival', 'craft'], default: 'village' },
      { name: 'image', label: 'Photograph', type: 'image' },
      { name: 'photoCredit', label: 'Photo credit', type: 'text', max: 200 },
      ORDER, STATUS,
    ],
  },
  experiences: {
    label: 'Experiences', singular: 'Experience', titleField: 'title',
    fields: [
      { name: 'slug', label: 'URL slug', type: 'text', required: true, pattern: '^[a-z0-9-]{2,60}$' },
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 80 },
      { name: 'summary', label: 'Description', type: 'i18nText', max: 500 },
      { name: 'where', label: 'Where it happens', type: 'i18n', max: 160 },
      { name: 'bestTime', label: 'Best time', type: 'i18n', max: 160 },
      { name: 'scene', label: 'Placeholder artwork', type: 'select', options: ['savannah', 'lake', 'boat', 'village', 'mountains', 'viewpoint', 'food', 'birds', 'crocodile'], default: 'savannah' },
      { name: 'image', label: 'Photograph', type: 'image' },
      { name: 'photoCredit', label: 'Photo credit', type: 'text', max: 200 },
      ORDER, STATUS,
    ],
  },
  events: {
    label: 'Events & Festivals', singular: 'Event', titleField: 'title',
    fields: [
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 140 },
      { name: 'type', label: 'Type', type: 'select', options: ['Cultural celebration', 'Religious festival', 'Music & dance', 'Tourism exhibition', 'Community celebration'], required: true },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date' },
      { name: 'dateNote', label: 'Date note', type: 'i18n', max: 200, help: 'e.g. "Follows the Ethiopian calendar; confirm closer to the date"' },
      { name: 'location', label: 'Location', type: 'i18n', max: 160 },
      { name: 'summary', label: 'Description', type: 'i18nText', max: 2000 },
      { name: 'scene', label: 'Placeholder artwork', type: 'select', options: ['festival', 'dance', 'village', 'city'], default: 'festival' },
      { name: 'image', label: 'Event photograph', type: 'image' },
      { name: 'photoCredit', label: 'Photo credit', type: 'text', max: 200 },
      STATUS,
    ],
  },
  listings: {
    label: 'Hotels, Restaurants & Services', singular: 'Listing', titleField: 'name',
    fields: [
      { name: 'name', label: 'Business name', type: 'text', required: true, max: 120 },
      { name: 'type', label: 'Type', type: 'select', options: ['Hotel', 'Lodge & resort', 'Restaurant', 'Tour operator', 'Local guide', 'Transport', 'Cultural tourism provider'], required: true },
      { name: 'description', label: 'Description', type: 'i18nText', max: 1000 },
      { name: 'address', label: 'Location / address', type: 'text', max: 200 },
      { name: 'phone', label: 'Phone', type: 'text', max: 60, pattern: '^[0-9+()\\s-]{0,60}$' },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'website', label: 'Website or booking link', type: 'url' },
      { name: 'services', label: 'Services (one per line)', type: 'list' },
      { name: 'lat', label: 'Latitude', type: 'number', min: -90, max: 90 },
      { name: 'lng', label: 'Longitude', type: 'number', min: -180, max: 180 },
      { name: 'image', label: 'Photograph', type: 'image' },
      { name: 'verifiedBy', label: 'Verified by (office staff name)', type: 'text', max: 120 },
      { name: 'verifiedOn', label: 'Verification date', type: 'date' },
      { name: 'licenseNo', label: 'Licence / registration no.', type: 'text', max: 80 },
      STATUS,
    ],
    // A business can only be published once the office has recorded who verified it.
    publishRequires: ['verifiedBy', 'verifiedOn'],
  },
  guide: {
    label: 'Travel Guide', singular: 'Guide section', titleField: 'title',
    fields: [
      { name: 'slug', label: 'Anchor', type: 'text', required: true, pattern: '^[a-z0-9-]{2,60}$' },
      { name: 'icon', label: 'Icon', type: 'select', options: ['plane', 'bus', 'sun', 'bed', 'food', 'shield', 'hands', 'info', 'phone'], default: 'info' },
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 100 },
      { name: 'summary', label: 'Lead', type: 'i18n', max: 240 },
      { name: 'points', label: 'Key points (one per line)', type: 'i18nList' },
      ORDER, STATUS,
    ],
  },
  itineraries: {
    label: 'Suggested Itineraries', singular: 'Itinerary', titleField: 'title',
    fields: [
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 100 },
      { name: 'days', label: 'Number of days', type: 'number', min: 1, max: 14, required: true },
      { name: 'kind', label: 'Kind', type: 'select', options: ['suggested', 'official'], default: 'suggested', required: true, help: 'Only mark "official" for packages the office itself operates.' },
      { name: 'summary', label: 'Summary', type: 'i18n', max: 240 },
      { name: 'plan', label: 'Day plan (one step per line, start a line with "Day 2:" to begin a new day)', type: 'i18nList' },
      ORDER, STATUS,
    ],
  },
  gallery: {
    label: 'Gallery', singular: 'Gallery item', titleField: 'caption',
    fields: [
      { name: 'caption', label: 'Caption', type: 'i18n', required: true, max: 160 },
      { name: 'category', label: 'Category', type: 'select', options: ['Lakes & landscapes', 'Wildlife', 'Mountains', 'Traditional houses', 'Cultural clothing', 'Festivals', 'Traditional food', 'Community life'], required: true },
      { name: 'mediaType', label: 'Media type', type: 'select', options: ['photo', 'video'], default: 'photo' },
      { name: 'image', label: 'Photograph / video poster', type: 'image' },
      { name: 'videoUrl', label: 'Video link (YouTube or MP4)', type: 'url' },
      { name: 'scene', label: 'Placeholder artwork', type: 'select', options: ['lake', 'lakeSunset', 'savannah', 'mountains', 'village', 'weaving', 'festival', 'food', 'crocodile', 'birds', 'dance', 'coffee'], default: 'lake' },
      { name: 'shape', label: 'Tile shape', type: 'select', options: ['tall', 'wide', 'square'], default: 'square' },
      { name: 'credit', label: 'Credit', type: 'text', max: 200 },
      ORDER, STATUS,
    ],
  },
  announcements: {
    label: 'Official Announcements', singular: 'Announcement', titleField: 'title',
    fields: [
      { name: 'title', label: 'Title', type: 'i18n', required: true, max: 160 },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'body', label: 'Announcement', type: 'i18nText', required: true, max: 5000 },
      { name: 'reference', label: 'Reference number', type: 'text', max: 60 },
      STATUS,
    ],
  },
};

// Singletons: one record each.
const SINGLETONS = {
  homepage: {
    label: 'Homepage', fields: [
      { name: 'eyebrow', label: 'Small label', type: 'i18n', max: 60 },
      { name: 'headline', label: 'Headline', type: 'i18n', required: true, max: 120 },
      { name: 'lead', label: 'Supporting description', type: 'i18nText', max: 300 },
      { name: 'ctaPrimary', label: 'Primary button', type: 'i18n', max: 40 },
      { name: 'ctaSecondary', label: 'Secondary button', type: 'i18n', max: 40 },
      { name: 'heroImage', label: 'Hero photograph (landscape, 2400px+ wide)', type: 'image' },
      { name: 'heroCredit', label: 'Hero photo credit', type: 'text', max: 200 },
      { name: 'introTitle', label: 'Intro title', type: 'i18n', max: 140 },
      { name: 'introText', label: 'Intro text', type: 'i18nText', max: 800 },
    ],
  },
  office: {
    label: 'Tourism Office & Contact', fields: [
      { name: 'officeName', label: 'Office name', type: 'i18n', required: true, max: 160 },
      { name: 'about', label: 'About the office', type: 'i18nText', max: 3000 },
      { name: 'vision', label: 'Vision', type: 'i18nText', max: 800 },
      { name: 'mission', label: 'Mission', type: 'i18nText', max: 1200 },
      { name: 'objectives', label: 'Tourism development objectives (one per line)', type: 'i18nList' },
      { name: 'preservation', label: 'Cultural preservation activities (one per line)', type: 'i18nList' },
      { name: 'promotion', label: 'Tourism promotion activities (one per line)', type: 'i18nList' },
      { name: 'address', label: 'Office address', type: 'i18n', max: 240 },
      { name: 'phone', label: 'Official phone', type: 'text', max: 60 },
      { name: 'email', label: 'Official email', type: 'text', max: 120 },
      { name: 'hours', label: 'Office hours', type: 'i18n', max: 160 },
      { name: 'lat', label: 'Office latitude', type: 'number', min: -90, max: 90 },
      { name: 'lng', label: 'Office longitude', type: 'number', min: -180, max: 180 },
      { name: 'facebook', label: 'Facebook page', type: 'url' },
      { name: 'telegram', label: 'Telegram channel', type: 'url' },
      { name: 'instagram', label: 'Instagram', type: 'url' },
      { name: 'youtube', label: 'YouTube', type: 'url' },
      { name: 'x', label: 'X (Twitter)', type: 'url' },
      { name: 'emergency', label: 'Emergency contacts (one per line, "Name: number")', type: 'i18nList' },
      { name: 'aboutApproved', label: 'About / vision / mission text officially approved', type: 'bool', default: false, help: 'While off, the About page shows a "draft wording" notice.' },
      { name: 'contactVerified', label: 'Contact details verified', type: 'bool', default: false, help: 'While off, the public site labels the details as placeholders.' },
    ],
  },
};

// Role-based access control. "*" grants every permission.
const ROLES = {
  super_admin: { label: 'Super administrator', perms: ['*'] },
  content_editor: {
    label: 'Content editor',
    perms: ['destinations', 'culture', 'experiences', 'guide', 'itineraries', 'gallery', 'homepage', 'uploads'],
  },
  events_officer: { label: 'Events & communications officer', perms: ['events', 'announcements', 'uploads'] },
  directory_officer: { label: 'Directory officer', perms: ['listings', 'uploads'] },
  inquiry_officer: { label: 'Visitor support officer', perms: ['inquiries'] },
  viewer: { label: 'Read-only reviewer', perms: ['read'] },
};

function can(user, perm) {
  if (!user) return false;
  const role = ROLES[user.role];
  if (!role) return false;
  if (role.perms.includes('*')) return true;
  if (perm === 'read') return true; // every signed-in staff member can read the dashboard
  return role.perms.includes(perm);
}

module.exports = { COLLECTIONS, SINGLETONS, ROLES, can };
