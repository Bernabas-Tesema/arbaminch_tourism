import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from django.conf import settings
from django.db import transaction

from .models import Document


_schema_path = Path(__file__).with_name("schema.json")
with _schema_path.open(encoding="utf-8") as schema_file:
    SCHEMA = json.load(schema_file)
COLLECTIONS = SCHEMA["collections"]
SINGLETONS = SCHEMA["singletons"]
ROLES = SCHEMA["roles"]
SUPER_ONLY = {"users", "audit", "office"}
LANGS = ("en", "am")
INQUIRY_FIELDS = [
    {"name": "kind", "type": "select", "options": ["contact", "visitor"], "default": "contact", "required": True},
    {"name": "name", "type": "text", "required": True, "max": 120},
    {"name": "email", "type": "email"},
    {"name": "phone", "type": "text", "max": 40, "pattern": r"^[0-9+()\s-]{0,40}$", "help": "Digits, spaces and + ( ) - only"},
    {"name": "country", "type": "text", "max": 80},
    {"name": "topic", "type": "select", "options": ["General question", "Planning a visit", "Group or school visit", "Media & filming", "Business listing", "Feedback or complaint", "Other"], "default": "General question"},
    {"name": "travelDates", "type": "text", "max": 80},
    {"name": "groupSize", "type": "number", "min": 1, "max": 500},
    {"name": "interests", "type": "list"},
    {"name": "message", "type": "text", "required": True, "max": 3000},
    {"name": "lang", "type": "select", "options": ["en", "am"], "default": "en"},
]

_rate_buckets = {}
_rate_lock = threading.Lock()
_init_lock = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def clean(value):
    if value is None:
        value = ""
    elif not isinstance(value, str):
        if isinstance(value, (dict, list)):
            value = "[object Object]" if isinstance(value, dict) else ",".join(map(str, value))
        else:
            value = str(value)
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", value).strip()


def doc_namespace(namespace):
    return list(Document.objects.filter(namespace=namespace).values_list("payload", flat=True))


def get_doc(namespace, key):
    row = Document.objects.filter(namespace=namespace, key=str(key)).first()
    return row.payload if row else None


def put_doc(namespace, key, payload):
    Document.objects.update_or_create(namespace=namespace, key=str(key), defaults={"payload": payload})
    return payload


def delete_doc(namespace, key):
    return Document.objects.filter(namespace=namespace, key=str(key)).delete()[0] > 0


def _insert_import(namespace, key, payload):
    if key is not None:
        Document.objects.get_or_create(
            namespace=namespace,
            key=str(key),
            defaults={"payload": payload},
        )


def _import_data(source):
    with source.open(encoding="utf-8") as data_file:
        data = json.load(data_file)
    for collection, rows in data.get("collections", {}).items():
        for row in rows:
            _insert_import("c:" + collection, row.get("id"), row)
    for name, row in data.get("singletons", {}).items():
        _insert_import("s", name, row)
    for namespace in ("users", "sessions", "audit", "inquiries"):
        for row in data.get(namespace, []):
            key = row.get("hash") if namespace == "sessions" else row.get("id")
            _insert_import(namespace, key, row)


def _load_seed():
    seed_path = Path(__file__).with_name("default_data.json")
    with seed_path.open(encoding="utf-8") as seed_file:
        data = json.load(seed_file)
    for collection, rows in data.get("collections", {}).items():
        for row in rows:
            _insert_import("c:" + collection, row.get("id"), row)
    for name, row in data.get("singletons", {}).items():
        _insert_import("s", name, row)


def hash_password(password):
    salt = os.urandom(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=64)
    return "scrypt${}${}".format(salt.hex(), derived.hex())


def check_password(password, stored):
    try:
        algorithm, salt_hex, key_hex = str(stored).split("$")
        if algorithm != "scrypt":
            return False
        expected = bytes.fromhex(key_hex)
        actual = hashlib.scrypt(
            str(password).encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=16384,
            r=8,
            p=1,
            dklen=len(expected),
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def password_problem(password):
    if not isinstance(password, str) or len(password) < 12:
        return "Use at least 12 characters"
    if not re.search(r"[a-z]", password) or not re.search(r"[A-Z]", password) or not re.search(r"[0-9]", password):
        return "Use upper- and lower-case letters and at least one number"
    return None


def _bootstrap_admin():
    if Document.objects.filter(namespace="users").exists():
        return
    password = os.environ.get("ADMIN_PASSWORD")
    generated = not password
    if generated:
        password = base64.urlsafe_b64encode(os.urandom(12)).decode("ascii").rstrip("=") + "A1"
    username = os.environ.get("ADMIN_USERNAME") or "admin"
    user = {
        "id": secrets.token_urlsafe(9),
        "username": username.lower(),
        "name": "System Administrator",
        "role": "super_admin",
        "password": hash_password(password),
        "mustChangePassword": True,
        "disabled": False,
        "createdAt": now(),
        "updatedAt": now(),
    }
    _insert_import("users", user["id"], user)
    if generated:
        print("\n  First-run super administrator created.")
        print("  Username: {}".format(user["username"]))
        print("  Temporary password: {}".format(password))
        print("  You will be asked to change the password at first sign-in.\n")


def ensure_initialized():
    if Document.objects.exists():
        return
    with _init_lock:
        if Document.objects.exists():
            return
        with transaction.atomic():
            legacy = settings.DATA_DIR / "db.json"
            if not settings.TESTING and legacy.is_file():
                _import_data(legacy)
            if not Document.objects.filter(namespace__startswith="c:").exists() and not Document.objects.filter(namespace="s").exists():
                _load_seed()
            _bootstrap_admin()


def role_can(user, permission):
    role = ROLES.get(user.get("role"))
    if not role:
        return False
    if "*" in role["perms"]:
        return True
    if permission == "read":
        return True
    return permission in role["perms"]


def permissions_for(user):
    is_super = "*" in ROLES.get(user.get("role"), {}).get("perms", [])
    keys = [*COLLECTIONS, *SINGLETONS, "inquiries", "uploads", "users", "audit"]
    return {
        key: is_super or (key not in SUPER_ONLY and role_can(user, key))
        for key in keys
    }


def public_user(user):
    role = ROLES.get(user.get("role"), {})
    return {
        "id": user.get("id"),
        "username": user.get("username"),
        "name": user.get("name"),
        "role": user.get("role"),
        "roleLabel": role.get("label"),
        "mustChangePassword": bool(user.get("mustChangePassword")),
        "disabled": bool(user.get("disabled")),
        "lastLogin": user.get("lastLogin"),
        "createdAt": user.get("createdAt"),
    }


def get_ip(request):
    if settings.TRUST_PROXY:
        forwarded = request.headers.get("X-Forwarded-For", "")
        if forwarded:
            return forwarded.split(",", 1)[0].strip()
    return request.META.get("REMOTE_ADDR", "")


def limited(key, maximum, window_ms):
    current = time.time() * 1000
    with _rate_lock:
        bucket = _rate_buckets.get(key, {"n": 0, "reset": current + window_ms})
        if current > bucket["reset"]:
            bucket = {"n": 0, "reset": current + window_ms}
        bucket["n"] += 1
        _rate_buckets[key] = bucket
        return bucket["n"] > maximum


def limit_reached(key, maximum):
    current = time.time() * 1000
    with _rate_lock:
        bucket = _rate_buckets.get(key)
        if not bucket:
            return False
        if current > bucket["reset"]:
            _rate_buckets.pop(key, None)
            return False
        return bucket["n"] >= maximum


def clear_limit(key):
    with _rate_lock:
        _rate_buckets.pop(key, None)


def audit(request, user, action, entity, entity_id, summary, changed=None):
    rows = doc_namespace("audit")
    record = {
        "id": secrets.token_urlsafe(9),
        "at": now(),
        "userId": (user or {}).get("id"),
        "username": (user or {}).get("username"),
        "action": action,
        "entity": entity,
        "entityId": entity_id,
        "summary": summary or "",
        "changed": changed or None,
        "ip": get_ip(request),
    }
    _insert_import("audit", record["id"], record)
    if len(rows) >= 20000:
        oldest = sorted(rows, key=lambda row: row.get("at", ""))[: len(rows) - 19999]
        for row in oldest:
            delete_doc("audit", row.get("id"))


def diff_keys(before, after):
    return [key for key, value in after.items() if before.get(key) != value]


def title_of(collection, record):
    title = record.get(COLLECTIONS[collection].get("titleField"))
    return title.get("en", "") if isinstance(title, dict) else title or ""


def published(collection):
    rows = [row for row in doc_namespace("c:" + collection) if row.get("status") == "published"]
    return sorted(rows, key=lambda row: row.get("order") if row.get("order") is not None else 100)


def public_credits():
    credits_path = settings.BASE_DIR / "data-photos" / "photo-credits.json"
    if not credits_path.is_file():
        return []
    with credits_path.open(encoding="utf-8") as credits_file:
        credits = json.load(credits_file)
    return [
        {
            "url": "/uploads/wm-{}.jpg".format(key),
            "title": credit.get("file"),
            "author": credit.get("author"),
            "license": credit.get("license"),
            "licenseUrl": credit.get("licenseUrl"),
            "page": credit.get("page"),
        }
        for key, credit in credits.items()
        if (settings.UPLOAD_DIR / "wm-{}.jpg".format(key)).is_file()
    ]


def public_content():
    today = datetime.now(timezone.utc).date().isoformat()
    listings = [{key: value for key, value in row.items() if key not in ("verifiedBy", "licenseNo")} for row in published("listings")]
    events = [row for row in published("events") if (row.get("endDate") or row.get("startDate") or "") >= today]
    events.sort(key=lambda row: row.get("startDate", ""))
    itineraries = sorted(published("itineraries"), key=lambda row: row.get("days") or 0)
    announcements = sorted(published("announcements"), key=lambda row: row.get("date", ""), reverse=True)[:12]
    return {
        "homepage": get_doc("s", "homepage") or {},
        "office": get_doc("s", "office") or {},
        "destinations": published("destinations"),
        "culture": published("culture"),
        "experiences": published("experiences"),
        "events": events,
        "listings": listings,
        "guide": published("guide"),
        "itineraries": itineraries,
        "gallery": published("gallery"),
        "announcements": announcements,
        "credits": public_credits(),
        "generatedAt": now(),
    }


def validate(fields, incoming, partial=False):
    value = {}
    errors = {}
    incoming = incoming if isinstance(incoming, dict) else {}
    for field in fields:
        name = field["name"]
        if partial and name not in incoming:
            continue
        raw = incoming.get(name)

        def error(message):
            errors[name] = message

        field_type = field["type"]
        if field_type in ("i18n", "i18nText"):
            source = raw if isinstance(raw, dict) else {"en": raw}
            result = {lang: clean(source.get(lang, "")) for lang in LANGS}
            if field.get("max"):
                for lang, text in result.items():
                    if len(text) > field["max"]:
                        error("{} text is longer than {} characters".format(lang.upper(), field["max"]))
            if field.get("required") and not result["en"]:
                error("English text is required")
            raw = result
        elif field_type == "i18nList":
            source = raw if isinstance(raw, dict) else {"en": raw}
            result = {}
            for lang in LANGS:
                items = source.get(lang, [])
                if isinstance(items, str):
                    items = items.split("\n")
                if not isinstance(items, list):
                    items = []
                items = [clean(item) for item in items]
                result[lang] = [item for item in items if item][:60]
                if any(len(item) > 400 for item in result[lang]):
                    error("Each line must be under 400 characters")
            raw = result
        elif field_type == "list":
            items = raw.split("\n") if isinstance(raw, str) else raw
            if not isinstance(items, list):
                items = []
            raw = [item for item in (clean(item) for item in items) if item][:40]
        elif field_type == "number":
            if raw in ("", None):
                raw = field.get("default")
                if raw is None and field.get("required"):
                    error("Required")
            else:
                try:
                    raw = float(raw)
                    if not (raw == raw and abs(raw) != float("inf")):
                        raise ValueError
                except (TypeError, ValueError):
                    error("Must be a number")
                else:
                    if raw.is_integer():
                        raw = int(raw)
                    if field.get("min") is not None and raw < field["min"]:
                        error("Must be at least {}".format(field["min"]))
                    if field.get("max") is not None and raw > field["max"]:
                        error("Must be at most {}".format(field["max"]))
        elif field_type == "bool":
            raw = raw is True or raw in ("true", "on", 1)
        elif field_type == "date":
            raw = clean(raw)
            if raw and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
                error("Use the format YYYY-MM-DD")
            elif raw:
                try:
                    date.fromisoformat(raw)
                except ValueError:
                    error("Not a valid date")
            if field.get("required") and not raw:
                error("Required")
        elif field_type == "select":
            raw = clean(raw) or field.get("default", "")
            if raw and raw not in field.get("options", []):
                error("Choose one of the listed options")
            if field.get("required") and not raw:
                error("Required")
        elif field_type == "image":
            raw = clean(raw)
            if not re.fullmatch(r"|/uploads/[a-zA-Z0-9_-]+\.(?:jpg|png|webp)", raw):
                error("Upload the image through the media uploader")
        elif field_type == "images":
            items = raw if isinstance(raw, list) else str(raw or "").split("\n")
            raw = [clean(item) for item in items]
            raw = [item for item in raw if item][:30]
            if not all(re.fullmatch(r"/uploads/[a-zA-Z0-9_-]+\.(?:jpg|png|webp)", item) for item in raw):
                error("Upload images through the media uploader")
        elif field_type == "url":
            raw = clean(raw)
            if raw:
                parsed = urlsplit(raw)
                if parsed.scheme not in ("http", "https") or not parsed.netloc:
                    error("Must be a full http(s):// address")
        elif field_type == "email":
            raw = clean(raw)
            if raw and not re.fullmatch(r"[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}", raw):
                error("Not a valid email address")
        else:
            raw = clean(raw)
            if field.get("required") and not raw:
                error("Required")
            if field.get("max") and len(raw) > field["max"]:
                error("Longer than {} characters".format(field["max"]))
            if raw and field.get("pattern") and not re.search(field["pattern"], raw):
                error(field.get("help") or "Invalid format")
        value[name] = raw
    return value, errors


def safe_equal(left, right):
    return hmac.compare_digest(str(left).encode("utf-8"), str(right).encode("utf-8"))
