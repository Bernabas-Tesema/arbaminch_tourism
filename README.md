# Visit Arba Minch — Culture & Tourism Digital Platform

Official tourism website and content management system for the **Arba Minch City Culture and Tourism Office**, Ethiopia.

- **Public site:** cinematic, editorial-style and bilingual (English / አማርኛ). Pages: Home, Destinations (plus a detail page for each), Culture & Heritage, Experiences, Explore Map, Hotels & Restaurants, Events, Travel Guide, Gallery, About Us, Contact.
- **Staff dashboard** (`/admin`): sign-in, role-based access control, schema-driven editing of every content type with English and Amharic side by side, media library, visitor inquiry inbox, staff accounts and audit log.
- **Luxury design:** Cormorant Garamond with Jost, a centred wordmark header, a full-screen menu with photo previews, word-by-word headline reveals, curtain image reveals, gentle parallax, a slowly moving band of place names, and an opening curtain on first visit. All motion is switched off for visitors who choose "reduce motion".
- **No dependencies:** Node.js ≥ 18 only. Leaflet 1.9.4 is vendored in `public/vendor/leaflet`.

## Run

```bash
npm start            # http://localhost:3000   staff: http://localhost:3000/admin
npm test             # API & security tests
```

On first start the server creates the content database (`data/db.json`) and a super administrator called `admin`. It prints a temporary password, or uses `ADMIN_PASSWORD` if you set it. A new password must be chosen at first sign-in.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 3000) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | First-run administrator |
| `DATA_DIR`, `UPLOAD_DIR` | Where content and photos are stored |
| `COOKIE_SECURE=1` | Mark the session cookie `Secure`. Set this in production behind HTTPS |
| `TRUST_PROXY=1` | Trust `X-Forwarded-For` when running behind a reverse proxy |

## Before launch: the office must verify

This build deliberately contains **no invented facts presented as verified**:

1. **Photography:** the site ships with freely licensed photos of Arba Minch from Wikimedia Commons (CC0 / CC BY / CC BY-SA), stored locally as `public/uploads/wm-*.jpg`. Each one is credited on the page and on the **/credits** page, which these licences require, so keep that page linked. Credits live in `data-photos/photo-credits.json`. Replacing a photo through the dashboard keeps whatever you upload; `npm run apply-photos` only fills empty image fields. Topics with no suitable free photo (Timket, kocho, music and dance) still show illustrated placeholders until the office uploads its own.
2. **Coordinates:** pins are approximate (about ±1 km) and the map shows them with a dashed circle. Check each one on site, correct it, and tick *Coordinates verified*.
3. **Business directory:** four well-known establishments are seeded as **drafts with no contact details**. The server refuses to publish any listing until a staff member records *Verified by* and *Verification date*.
4. **Contact details:** the office phone, email and address are placeholders. The site labels them as such until *Contact details verified* is ticked (under Office & contact).
5. **Vision, mission and About text:** this is draft wording, and the site shows a notice until *officially approved* is ticked.
6. **Event dates:** Timket and Meskel follow the Ethiopian calendar and are marked "to be confirmed". World Tourism Day is a draft.
7. **Amharic:** headlines and interface strings are translated, but a native editor should review them. Long texts fall back to English until translated. The dashboard shows Amharic coverage.
8. **Emergency numbers:** the national numbers (991 / 907 / 939) need confirming, and local hospital numbers adding.

## Roles

| Role | Can manage |
|---|---|
| Super administrator | Everything, including staff accounts, office/contact details, audit log and deleting inquiries |
| Content editor | Destinations, culture, experiences, travel guide, itineraries, gallery, homepage, photos |
| Events & communications officer | Events, announcements, photos |
| Directory officer | Hotels, restaurants and services, photos |
| Visitor support officer | Visitor inquiries |
| Read-only reviewer | Can view the dashboard |

## Security

- Passwords are hashed with scrypt. The policy requires 12+ characters with upper case, lower case and a digit. Temporary passwords must be changed at first sign-in.
- Sessions use random tokens, stored hashed, in an `HttpOnly; SameSite=Strict` cookie. They expire after 2 h idle or 12 h total. Changing a password, changing a role or disabling an account ends that person's sessions.
- CSRF protection: a session-bound token is required in a header, plus an Origin check.
- Sign-in is limited to 5 failed attempts per user/IP per 15 min. Inquiries and uploads are also rate-limited, and the forms include a honeypot field.
- Every field is validated against `server/schema.js` on the server, and unknown fields are dropped.
- Uploads are checked by their file signature (JPEG/PNG/WebP only, max 8 MB) and given random filenames. The browser resizes photos and strips their metadata (including GPS) before upload.
- A strict Content-Security-Policy is set and path traversal is blocked.
- The audit log records every sign-in (including failures), create, update, publish, delete, upload and account change, with the user, IP and changed fields.

## Production notes

- Put the server behind HTTPS (nginx or Caddy) and set `COOKIE_SECURE=1` and `TRUST_PROXY=1`.
- Back up `data/` and `public/uploads/`. `server/store.js` is a small, swappable interface, so for heavier use it can be reimplemented on PostgreSQL.
- Map tiles come from openstreetmap.org, whose usage policy is meant for light traffic. For a busy public site, switch the tile URL in `public/js/site.js` to a commercial provider such as Mapbox, MapTiler or Stadia, and update the CSP in `server/server.js` to match.

## Structure

```
server/   server.js (HTTP, API, auth, RBAC, audit) · schema.js · validate.js · store.js · seed.js
public/   index.html · css/site.css · js/site.js (router & pages) · js/art.js (placeholder scenes) · js/i18n.js
public/admin/  staff dashboard
test/     API & security tests
```
