# Visit Arba Minch — Culture & Tourism Digital Platform

Official tourism website and content management system for the **Arba Minch City Culture and Tourism Office**, Ethiopia.

- **Public site:** cinematic, editorial-style and bilingual (English / አማርኛ). Pages: Home, Destinations (plus a detail page for each), Culture & Heritage, Experiences, Explore Map, Hotels & Restaurants, Events, Travel Guide, Gallery, About Us, Contact.
- **Staff dashboard** (`/admin`): sign-in, role-based access control, schema-driven editing of every content type with English and Amharic side by side, media library, visitor inquiry inbox, staff accounts and audit log.
- **Backend:** Django 5.2 serves the existing frontend and its `/api/` endpoints. SQLite stores content, staff accounts, sessions and audit records.
- **Luxury design:** Cormorant Garamond with Jost, a centred wordmark header, a full-screen menu with photo previews, word-by-word headline reveals, curtain image reveals, gentle parallax, a slowly moving band of place names, and an opening curtain on first visit. All motion is switched off for visitors who choose "reduce motion".
- Leaflet 1.9.4 is vendored in `public/vendor/leaflet`.

## Run

Install Python dependencies once:

```powershell
python -m pip install -r requirements.txt
```

Then start the site from the project folder:

```powershell
npm start            # Django backend + frontend: http://localhost:3000
npm test             # Django API & security tests
npm run apply-photos  # Fill empty image fields with bundled licensed photos
```

`npm start` runs migrations, initializes the app and starts Django. To run these steps separately:

```powershell
python manage.py migrate
python manage.py init_site
python manage.py runserver 0.0.0.0:3000
```

On first initialization, the app imports existing `data/db.json` content into SQLite at `data/django.sqlite3` and leaves the JSON file untouched. If no JSON database exists, it seeds the site content. Existing staff accounts and compatible password hashes are preserved. A first-run super administrator is created only if there are no existing users; the server prints its temporary password unless `ADMIN_PASSWORD` is set. The user must choose a new password at first sign-in.

To supply first-run credentials in PowerShell, set the variables before the first `npm start`:

```powershell
$env:ADMIN_USERNAME = "admin"
$env:ADMIN_PASSWORD = "Choose-A-Unique-Strong-Password1"
npm start
```

These variables do not change accounts after initialization. The first-run password is temporary; the chosen password must be at least 12 characters with upper- and lower-case letters and a digit.

To create another super administrator without changing existing accounts, run:

```powershell
python manage.py create_admin berni
```

The command prints a strong, one-time temporary password and requires it to be changed at first sign-in. It refuses to overwrite an existing username.

## Deploy to Render

Create a **Python Web Service** connected to this repository. Set:

| Render setting | Value |
|---|---|
| Build Command | `pip install -r requirements.txt` |
| Start Command | `python manage.py migrate --noinput && python manage.py init_site && python -m gunicorn tourism_site.wsgi:application --bind 0.0.0.0:$PORT` |

Add these environment variables in the Render dashboard:

| Variable | Value |
|---|---|
| `DJANGO_SECRET_KEY` | A newly generated secret; for example, run `python -c "import secrets; print(secrets.token_urlsafe(50))"` locally |
| `DJANGO_DEBUG` | `0` |
| `ALLOWED_HOSTS` | Your Render hostname only, e.g. `your-service.onrender.com` (no `https://`) |
| `COOKIE_SECURE` | `1` |
| `TRUST_PROXY` | `1` |
| `ADMIN_USERNAME` | Your first Render administrator username, e.g. `berni` |
| `ADMIN_PASSWORD` | A new, unique password with 12+ characters, upper- and lower-case letters, and a digit |

The local SQLite database and local administrator are not included in Git. Render starts with the bundled site content and creates its first administrator from `ADMIN_USERNAME` and `ADMIN_PASSWORD`. These credentials are only used when initializing an empty database.

**Keep database and upload files between deploys:** attach a Render persistent disk to the web service at `/var/data`, and set `DATA_DIR=/var/data` and `UPLOAD_DIR=/var/data/uploads`. `init_site` copies the bundled licensed photos there on first start. Render persistent disks are available on paid services; without a persistent disk, SQLite changes and uploaded photos are lost when the service restarts or redeploys. The disk is only available at runtime, so run migrations and initialization in the Start Command, not the Build Command.

After deploy, open `https://your-service.onrender.com/`; the dashboard is at `/admin`. The same Django service serves the frontend and backend API. On Render's free tier, the current SQLite database and local uploads are ephemeral; using managed PostgreSQL and object storage requires additional application configuration.

| Variable | Purpose |
|---|---|
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | First-run administrator; only used when initializing an empty database |
| `DATA_DIR` | Data directory; default `data/`, also used to locate the legacy `db.json` |
| `DJANGO_DB` | Optional SQLite database file path; defaults to `data/django.sqlite3` |
| `UPLOAD_DIR` | Upload directory; default `public/uploads/` |
| `DJANGO_SECRET_KEY` | Django secret key; set a unique value outside local development |
| `DJANGO_DEBUG` | Django development mode (default `1`; set to `0` in production) |
| `ALLOWED_HOSTS` | Comma-separated allowed host names |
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
- Every field is validated against the shared schema in `tourism/schema.json`, and unknown fields are dropped.
- Uploads are checked by their file signature (JPEG/PNG/WebP only, max 8 MB) and given random filenames. The browser resizes photos and strips their metadata (including GPS) before upload.
- A strict Content-Security-Policy is set and path traversal is blocked.
- The audit log records every sign-in (including failures), create, update, publish, delete, upload and account change, with the user, IP and changed fields.

## Production notes

- Put the server behind HTTPS (nginx or Caddy) and set `COOKIE_SECURE=1` and `TRUST_PROXY=1`.
- Back up `data/` and `public/uploads/`. The current Django configuration uses SQLite; deploy behind a production WSGI server and HTTPS.
- Map tiles come from openstreetmap.org, whose usage policy is meant for light traffic. For a busy public site, switch the tile URL in `public/js/site.js` to a commercial provider such as Mapbox, MapTiler or Stadia, and update the CSP in `tourism/middleware.py` to match.

## Structure

```
tourism/  Django API, models, validation, data import and management commands
tourism_site/  Django settings, URLs and WSGI entry point
public/   index.html · css/site.css · js/site.js (router & pages) · js/art.js (placeholder scenes) · js/i18n.js
public/admin/  staff dashboard
tourism/tests.py  Django API & security tests
```
