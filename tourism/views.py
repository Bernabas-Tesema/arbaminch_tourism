import base64
import hashlib
import json
import logging
import mimetypes
import os
import re
import secrets
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import unquote, urlsplit

from django.conf import settings
from django.http import FileResponse, HttpResponse, JsonResponse

from .models import Document
from .services import (
    COLLECTIONS,
    INQUIRY_FIELDS,
    ROLES,
    SINGLETONS,
    SUPER_ONLY,
    audit,
    check_password,
    clear_limit,
    clean,
    delete_doc,
    diff_keys,
    doc_namespace,
    ensure_initialized,
    get_doc,
    get_ip,
    hash_password,
    limited,
    limit_reached,
    now,
    password_problem,
    permissions_for,
    public_content,
    public_user,
    put_doc,
    role_can,
    safe_equal,
    title_of,
    validate,
)


logger = logging.getLogger(__name__)
COOKIE_NAME = "am_sid"
SESSION_IDLE_MS = 2 * 60 * 60 * 1000
SESSION_MAX_MS = 12 * 60 * 60 * 1000
MAX_JSON = settings.MAX_JSON_BYTES
MAX_UPLOAD = settings.MAX_UPLOAD_BYTES


def json_response(data, status=200, cache_control="no-store"):
    response = JsonResponse(
        data,
        status=status,
        safe=isinstance(data, dict),
        json_dumps_params={"ensure_ascii": False},
    )
    response["Cache-Control"] = cache_control
    return response


def fail(status, message, **extra):
    return json_response({"error": message, **extra}, status)


def body_json(request):
    content_length = request.META.get("CONTENT_LENGTH")
    if content_length and int(content_length) > MAX_JSON:
        return None, fail(413, "Payload too large")
    raw = request.body
    if len(raw) > MAX_JSON:
        return None, fail(413, "Payload too large")
    if not raw:
        return {}, None
    try:
        body = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, fail(400, "Invalid JSON")
    return (body if isinstance(body, dict) else {}), None


def _session_for(request):
    token = request.COOKIES.get(COOKIE_NAME)
    if not token:
        return None
    session_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    session = get_doc("sessions", session_hash)
    if not session:
        return None
    current = int(time.time() * 1000)
    if current - session.get("lastSeen", 0) > SESSION_IDLE_MS or current - session.get("created", 0) > SESSION_MAX_MS:
        delete_doc("sessions", session_hash)
        return None
    user = get_doc("users", session.get("userId"))
    if not user or user.get("disabled"):
        return None
    if current - session.get("lastSeen", 0) > 60000:
        session["lastSeen"] = current
        put_doc("sessions", session_hash, session)
    return {"session": session, "user": user, "hash": session_hash}


def _set_session_cookie(request, response, token, max_age):
    secure = settings.COOKIE_SECURE or request.headers.get("X-Forwarded-Proto") == "https"
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=max_age,
        path="/",
        httponly=True,
        samesite="Strict",
        secure=secure,
    )


def _audit_rows():
    return sorted(doc_namespace("audit"), key=lambda row: row.get("at", ""), reverse=True)


def _public_content():
    return json_response(public_content(), cache_control="public, max-age=30")


def _login(request):
    body, error = body_json(request)
    if error:
        return error
    username = clean(body.get("username")).lower()
    ip = get_ip(request)
    bucket_key = "login:{}:{}".format(ip, username)
    if limited("loginip:" + ip, 30, 15 * 60 * 1000) or limit_reached(bucket_key, 5):
        return fail(429, "Too many failed attempts. Wait 15 minutes and try again.")
    user = next((row for row in doc_namespace("users") if row.get("username") == username), None)
    accepted = bool(user and not user.get("disabled") and check_password(body.get("password", ""), user.get("password")))
    if not accepted:
        limited(bucket_key, 5, 15 * 60 * 1000)
        audit(request, None, "login_failed", "users", user.get("id") if user else None, 'Failed sign-in for "{}"'.format(username[:60]))
        return fail(401, "Incorrect username or password")

    clear_limit(bucket_key)
    token = secrets.token_urlsafe(32)
    csrf = secrets.token_urlsafe(24)
    current = int(time.time() * 1000)
    session_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    session = {
        "hash": session_hash,
        "userId": user["id"],
        "csrf": csrf,
        "created": current,
        "lastSeen": current,
        "ip": ip,
        "ua": request.headers.get("User-Agent", "")[:200],
    }
    put_doc("sessions", session_hash, session)
    user["lastLogin"] = now()
    user["updatedAt"] = now()
    put_doc("users", user["id"], user)
    audit(request, user, "login", "users", user["id"], "Signed in")
    response = json_response({"user": public_user(user), "csrf": csrf, "perms": permissions_for(user)})
    _set_session_cookie(request, response, token, SESSION_MAX_MS // 1000)
    return response


def _check_csrf(request, session):
    if not safe_equal(request.headers.get("X-CSRF-Token", ""), session.get("csrf", "")):
        return fail(403, "Security token missing or expired. Reload the page.")
    origin = request.headers.get("Origin")
    if origin and urlsplit(origin).netloc != request.get_host():
        return fail(403, "Cross-site request refused")
    return None


def _password_change(request, user, session):
    body, error = body_json(request)
    if error:
        return error
    if not check_password(str(body.get("current", "")), user.get("password")):
        return fail(400, "Current password is incorrect", fields={"current": "Incorrect"})
    problem = password_problem(body.get("next"))
    if problem:
        return fail(422, problem, fields={"next": problem})
    user["password"] = hash_password(body["next"])
    user["mustChangePassword"] = False
    user["updatedAt"] = now()
    put_doc("users", user["id"], user)
    for row in doc_namespace("sessions"):
        if row.get("userId") == user["id"] and row.get("hash") != session["hash"]:
            delete_doc("sessions", row["hash"])
    audit(request, user, "password_change", "users", user["id"], "Changed own password")
    return json_response({"ok": True})


def _needs(user, permission):
    return role_can(user, permission)


def _collection_api(request, user, collection, record_id):
    definition = COLLECTIONS[collection]
    namespace = "c:" + collection
    if request.method == "GET":
        if not _needs(user, "read"):
            return fail(403, "Your role does not allow this action")
        if record_id:
            record = get_doc(namespace, record_id)
            return json_response(record) if record else fail(404, "Not found")
        rows = doc_namespace(namespace)
        rows.sort(key=lambda row: str(row.get("updatedAt", "")), reverse=True)
        rows.sort(key=lambda row: row.get("order") if row.get("order") is not None else 100)
        return json_response(rows)

    if not _needs(user, collection):
        return fail(403, "Your role does not allow this action")
    if request.method == "DELETE" and record_id:
        record = get_doc(namespace, record_id)
        if not record:
            return fail(404, "Not found")
        delete_doc(namespace, record_id)
        audit(request, user, "delete", collection, record_id, 'Deleted {} "{}"'.format(definition["singular"].lower(), title_of(collection, record)))
        return json_response({"ok": True})
    if request.method not in ("POST", "PUT") or (request.method == "PUT" and not record_id):
        return fail(405, "Method not allowed")

    body, error = body_json(request)
    if error:
        return error
    value, errors = validate(definition["fields"], body)
    if value.get("slug"):
        duplicate = any(
            row.get("slug") == value["slug"] and row.get("id") != record_id
            for row in doc_namespace(namespace)
        )
        if duplicate:
            errors["slug"] = "Another item already uses this slug"
    if definition.get("publishRequires") and value.get("status") == "published":
        for field in definition["publishRequires"]:
            if not value.get(field):
                errors[field] = "Required before this listing can be published (office verification)"
    if errors:
        return fail(422, "Please correct the highlighted fields", fields=errors)

    if request.method == "POST":
        record_id = secrets.token_urlsafe(9)
        record = {
            "id": record_id,
            "createdAt": now(),
            "updatedAt": now(),
            **value,
            "createdBy": user["username"],
            "updatedBy": user["username"],
        }
        put_doc(namespace, record_id, record)
        audit(request, user, "create", collection, record_id, 'Created {} "{}"'.format(definition["singular"].lower(), title_of(collection, record)))
        return json_response(record, 201)

    before = get_doc(namespace, record_id)
    if not before:
        return fail(404, "Not found")
    changed = diff_keys(before, value)
    record = {
        **before,
        **value,
        "id": record_id,
        "updatedAt": now(),
        "updatedBy": user["username"],
    }
    put_doc(namespace, record_id, record)
    transition = " ({} → {})".format(before.get("status"), value.get("status")) if "status" in changed else ""
    action = "publish" if before.get("status") != value.get("status") and value.get("status") == "published" else "update"
    audit(request, user, action, collection, record_id, 'Updated {} "{}"{}'.format(definition["singular"].lower(), title_of(collection, record), transition), changed)
    return json_response(record)


def _singleton_api(request, user, name):
    namespace = "s"
    if request.method == "GET":
        if not _needs(user, "read"):
            return fail(403, "Your role does not allow this action")
        return json_response(get_doc(namespace, name) or {})
    if request.method != "PUT":
        return fail(405, "Method not allowed")
    permission = "__super" if name == "office" else name
    if not _needs(user, permission):
        return fail(403, "Your role does not allow this action")
    body, error = body_json(request)
    if error:
        return error
    value, errors = validate(SINGLETONS[name]["fields"], body)
    if errors:
        return fail(422, "Please correct the highlighted fields", fields=errors)
    before = get_doc(namespace, name) or {}
    changed = diff_keys(before, value)
    record = {**value, "updatedAt": now(), "updatedBy": user["username"]}
    put_doc(namespace, name, record)
    audit(request, user, "update", name, name, "Updated {}".format(SINGLETONS[name]["label"]), changed)
    return json_response(record)


def _image_extension(data):
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _upload(request, user):
    if not _needs(user, "uploads"):
        return fail(403, "Your role does not allow this action")
    if limited("up:" + user["id"], 60, 60 * 60 * 1000):
        return fail(429, "Upload limit reached, try again later")
    content_length = request.META.get("CONTENT_LENGTH")
    if content_length and int(content_length) > MAX_UPLOAD:
        return fail(413, "Payload too large")
    data = request.body
    if len(data) > MAX_UPLOAD:
        return fail(413, "Payload too large")
    extension = _image_extension(data)
    if not extension:
        return fail(415, "Only JPEG, PNG or WebP photographs are accepted")
    settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = _base36(int(time.time() * 1000))
    name = "{}-{}.{}".format(timestamp, secrets.token_hex(5), extension)
    with (settings.UPLOAD_DIR / name).open("wb") as image_file:
        image_file.write(data)
    original = clean(unquote(request.headers.get("X-Filename", "")))[:120]
    audit(request, user, "upload", "media", name, "Uploaded photo {} ({} KB)".format(original or name, round(len(data) / 1024)))
    return json_response({"url": "/uploads/" + name}, 201)


def _base36(number):
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    result = ""
    while number:
        number, remainder = divmod(number, 36)
        result = digits[remainder] + result
    return result or "0"


def _media_api(request, user, filename=None):
    if filename is None:
        if request.method != "GET":
            return fail(405, "Method not allowed")
        if not _needs(user, "read"):
            return fail(403, "Your role does not allow this action")
        settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        files = []
        for path in settings.UPLOAD_DIR.iterdir():
            if path.is_file() and re.search(r"\.(?:jpg|png|webp)$", path.name):
                stat = path.stat()
                files.append({
                    "url": "/uploads/" + path.name,
                    "size": stat.st_size,
                    "at": datetime.fromtimestamp(stat.st_mtime, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
                })
        files.sort(key=lambda row: row["at"], reverse=True)
        return json_response(files)
    if request.method != "DELETE":
        return fail(405, "Method not allowed")
    if not _needs(user, "uploads"):
        return fail(403, "Your role does not allow this action")
    if not re.fullmatch(r"[a-z0-9-]+\.(?:jpg|png|webp)", filename):
        return fail(404, "Not found")
    path = settings.UPLOAD_DIR / filename
    if not path.is_file():
        return fail(404, "Not found")
    path.unlink()
    audit(request, user, "delete", "media", filename, "Deleted photo " + filename)
    return json_response({"ok": True})


def _inquiries_api(request, user, inquiry_id=None):
    if not _needs(user, "inquiries"):
        return fail(403, "Your role does not allow this action")
    rows = doc_namespace("inquiries")
    if request.method == "GET":
        rows.sort(key=lambda row: row.get("createdAt", ""), reverse=True)
        return json_response([{key: value for key, value in row.items() if key != "ip"} for row in rows])
    record = get_doc("inquiries", inquiry_id) if inquiry_id else None
    if not record:
        return fail(404, "Not found")
    if request.method == "PATCH":
        body, error = body_json(request)
        if error:
            return error
        patch = {}
        if body.get("status"):
            if body["status"] not in ("new", "in_progress", "answered", "closed"):
                return fail(422, "Invalid status")
            patch["status"] = body["status"]
        if body.get("note"):
            notes = list(record.get("notes") or [])
            notes.append({"at": now(), "by": user["username"], "text": clean(body["note"])[:2000]})
            patch["notes"] = notes
        record.update(patch)
        record["updatedAt"] = now()
        put_doc("inquiries", inquiry_id, record)
        summary = "Inquiry from {}: {}".format(record.get("name", ""), "status → " + patch["status"] if patch.get("status") else "note added")
        audit(request, user, "update", "inquiries", inquiry_id, summary)
        return json_response(record)
    if request.method == "DELETE":
        if not _needs(user, "__super"):
            return fail(403, "Your role does not allow this action")
        delete_doc("inquiries", inquiry_id)
        audit(request, user, "delete", "inquiries", inquiry_id, "Deleted inquiry from {}".format(record.get("name", "")))
        return json_response({"ok": True})
    return fail(405, "Method not allowed")


def _users_api(request, user, target_id=None):
    if not _needs(user, "__super"):
        return fail(403, "Your role does not allow this action")
    if request.method == "GET":
        if target_id:
            target = get_doc("users", target_id)
            return json_response(public_user(target)) if target else fail(404, "Not found")
        return json_response([public_user(row) for row in doc_namespace("users")])
    body, error = body_json(request) if request.method != "DELETE" else ({}, None)
    if error:
        return error
    errors = {}
    if body.get("role") is not None and body["role"] not in ROLES:
        errors["role"] = "Unknown role"
    if body.get("name") is not None and not clean(body["name"]):
        errors["name"] = "Required"
    if request.method == "POST":
        username = clean(body.get("username")).lower()
        if not re.fullmatch(r"[a-z0-9._-]{3,40}", username):
            errors["username"] = "3–40 characters: letters, numbers, dot, dash"
        elif any(row.get("username") == username for row in doc_namespace("users")):
            errors["username"] = "Username already taken"
        problem = password_problem(body.get("password"))
        if problem:
            errors["password"] = problem
        if not body.get("role"):
            errors["role"] = "Required"
        if errors:
            return fail(422, "Please correct the highlighted fields", fields=errors)
        record_id = secrets.token_urlsafe(9)
        new_user = {
            "id": record_id,
            "username": username,
            "name": clean(body.get("name"))[:120],
            "role": body["role"],
            "password": hash_password(body["password"]),
            "mustChangePassword": True,
            "disabled": False,
            "createdAt": now(),
            "updatedAt": now(),
        }
        put_doc("users", record_id, new_user)
        audit(request, user, "create", "users", record_id, 'Created staff account "{}" ({})'.format(username, ROLES[new_user["role"]]["label"]))
        return json_response(public_user(new_user), 201)

    target = get_doc("users", target_id) if target_id else None
    if not target:
        return fail(404, "Not found")
    if request.method == "PUT":
        if body.get("password"):
            problem = password_problem(body["password"])
            if problem:
                errors["password"] = problem
        if target["id"] == user["id"] and (body.get("disabled") or (body.get("role") and body["role"] != user["role"])):
            errors["role"] = "You cannot demote or disable your own account"
        if errors:
            return fail(422, "Please correct the highlighted fields", fields=errors)
        patch = {}
        if "name" in body:
            patch["name"] = clean(body["name"])[:120]
        if body.get("role"):
            patch["role"] = body["role"]
        if "disabled" in body:
            patch["disabled"] = bool(body["disabled"])
        if body.get("password"):
            patch["password"] = hash_password(body["password"])
            patch["mustChangePassword"] = True
        target.update(patch)
        target["updatedAt"] = now()
        put_doc("users", target["id"], target)
        if patch.get("disabled") or "password" in patch or "role" in patch:
            for session in doc_namespace("sessions"):
                if session.get("userId") == target["id"]:
                    delete_doc("sessions", session["hash"])
        changed = [key for key in patch if key != "password"]
        if "password" in patch:
            changed.append("password (reset)")
        audit(request, user, "update", "users", target["id"], 'Updated staff account "{}"'.format(target["username"]), changed)
        return json_response(public_user(target))
    if request.method == "DELETE":
        if target["id"] == user["id"]:
            return fail(422, "You cannot delete your own account")
        delete_doc("users", target["id"])
        audit(request, user, "delete", "users", target["id"], 'Deleted staff account "{}"'.format(target["username"]))
        return json_response({"ok": True})
    return fail(405, "Method not allowed")


def _stats(user):
    counts = {}
    for collection in COLLECTIONS:
        rows = doc_namespace("c:" + collection)
        counts[collection] = {
            "total": len(rows),
            "published": sum(1 for row in rows if row.get("status") == "published"),
        }
    inquiries = doc_namespace("inquiries")
    return json_response({
        "counts": counts,
        "inquiries": {
            "total": len(inquiries),
            "new": sum(1 for row in inquiries if row.get("status") == "new"),
        },
        "recent": _audit_rows()[:8] if "*" in ROLES.get(user.get("role"), {}).get("perms", []) else [],
    })


def _api(request):
    path = request.path
    method = request.method
    ip = get_ip(request)

    if path == "/api/public/content" and method == "GET":
        return _public_content()

    if path == "/api/public/inquiries" and method == "POST":
        if limited("inq:" + ip, 5, 15 * 60 * 1000):
            return fail(429, "Too many messages. Please try again later.")
        body, error = body_json(request)
        if error:
            return error
        if body.get("website"):
            return json_response({"ok": True}, 201)
        value, errors = validate(INQUIRY_FIELDS, body)
        if not value.get("email") and not value.get("phone"):
            errors["email"] = "Give an email address or a phone number so we can reply"
        if errors:
            return fail(422, "Please check the highlighted fields", fields=errors)
        record_id = secrets.token_urlsafe(9)
        record = {
            "id": record_id,
            "createdAt": now(),
            "updatedAt": now(),
            **value,
            "status": "new",
            "notes": [],
            "ip": ip,
        }
        put_doc("inquiries", record_id, record)
        return json_response({"ok": True, "reference": record_id[:8].upper()}, 201)

    if path == "/api/auth/login" and method == "POST":
        return _login(request)

    current = _session_for(request) if path.startswith(("/api/auth/", "/api/admin/")) else None
    if path == "/api/auth/me" and method == "GET":
        if not current:
            return fail(401, "Not signed in")
        user = current["user"]
        return json_response({"user": public_user(user), "csrf": current["session"]["csrf"], "perms": permissions_for(user)})

    if not path.startswith(("/api/auth/", "/api/admin/")):
        return fail(404, "Not found")
    if not current:
        return fail(401, "Not signed in")
    user = current["user"]
    session = current["session"]
    if method != "GET":
        csrf_error = _check_csrf(request, session)
        if csrf_error:
            return csrf_error

    if path == "/api/auth/logout" and method == "POST":
        delete_doc("sessions", current["hash"])
        audit(request, user, "logout", "users", user["id"], "Signed out")
        response = json_response({"ok": True})
        response.delete_cookie(COOKIE_NAME, path="/", samesite="Strict")
        return response
    if path == "/api/auth/password" and method == "POST":
        return _password_change(request, user, session)
    if user.get("mustChangePassword"):
        return fail(403, "Change your temporary password first", mustChangePassword=True)

    if path == "/api/admin/schema" and method == "GET":
        return json_response({
            "collections": COLLECTIONS,
            "singletons": SINGLETONS,
            "roles": {key: value["label"] for key, value in ROLES.items()},
            "inquiryTopics": INQUIRY_FIELDS[5]["options"],
        })
    if path == "/api/admin/stats" and method == "GET":
        return _stats(user)

    match = re.fullmatch(r"/api/admin/c/([a-z]+)(?:/([A-Za-z0-9_-]+))?", path)
    if match and match.group(1) in COLLECTIONS:
        return _collection_api(request, user, match.group(1), match.group(2))

    match = re.fullmatch(r"/api/admin/s/([a-z]+)", path)
    if match and match.group(1) in SINGLETONS:
        return _singleton_api(request, user, match.group(1))

    if path == "/api/admin/upload":
        if method != "POST":
            return fail(405, "Method not allowed")
        return _upload(request, user)
    if path == "/api/admin/media":
        return _media_api(request, user)
    match = re.fullmatch(r"/api/admin/media/([^/]+)", path)
    if match:
        return _media_api(request, user, match.group(1))

    match = re.fullmatch(r"/api/admin/inquiries(?:/([A-Za-z0-9_-]+))?", path)
    if match:
        return _inquiries_api(request, user, match.group(1))

    match = re.fullmatch(r"/api/admin/users(?:/([A-Za-z0-9_-]+))?", path)
    if match:
        return _users_api(request, user, match.group(1))

    if path == "/api/admin/audit" and method == "GET":
        if not _needs(user, "__super"):
            return fail(403, "Your role does not allow this action")
        query = request.GET.get("q", "").lower()
        rows = _audit_rows()
        if query:
            rows = [
                row for row in rows
                if query in "{} {} {} {}".format(
                    row.get("username", ""),
                    row.get("action", ""),
                    row.get("entity", ""),
                    row.get("summary", ""),
                ).lower()
            ]
        return json_response(rows[:500])
    return fail(404, "Not found")


def _safe_file(root, relative):
    candidate = (root / relative).resolve()
    try:
        if os.path.commonpath((str(root.resolve()), str(candidate))) != str(root.resolve()):
            return None
    except ValueError:
        return None
    return candidate


def _static(request):
    if request.method not in ("GET", "HEAD"):
        return fail(405, "Method not allowed")
    relative = unquote(request.path)
    if relative in ("/admin", "/admin/"):
        relative = "/admin/index.html"
    if relative.startswith("/uploads/"):
        root = settings.UPLOAD_DIR
        relative = relative[len("/uploads/"):]
    else:
        root = settings.PUBLIC_DIR
        relative = relative.lstrip("/")
    file_path = _safe_file(root, relative)
    if not file_path:
        return HttpResponse("Bad path", status=400, content_type="text/plain")
    if not file_path.is_file():
        if Path(relative).suffix or request.path.startswith("/admin/") or request.path.startswith("/uploads/"):
            return HttpResponse("Not found", status=404, content_type="text/plain")
        file_path = settings.PUBLIC_DIR / "index.html"
    if not file_path.is_file():
        return HttpResponse("Not found", status=404, content_type="text/plain")
    content_type = mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
    response = FileResponse(file_path.open("rb"), content_type=content_type)
    immutable = any(part in ("uploads", "vendor") for part in file_path.parts)
    response["Cache-Control"] = "public, max-age=31536000, immutable" if immutable else (
        "no-cache" if file_path.suffix.lower() == ".html" else "public, max-age=300"
    )
    return response


def dispatch(request):
    if request.path.startswith("/api/"):
        try:
            ensure_initialized()
            return _api(request)
        except Exception:
            logger.exception("Unhandled Django API error")
            return fail(500, "Server error")
    return _static(request)
