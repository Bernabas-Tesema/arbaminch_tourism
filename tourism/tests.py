import json
import os
import tempfile
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from .services import (
    _import_data,
    check_password,
    doc_namespace,
    ensure_initialized,
    get_doc,
    hash_password,
    password_problem,
)


class TourismApiTests(TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"ADMIN_USERNAME": "admin", "ADMIN_PASSWORD": "Initial-Pass-123"})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        ensure_initialized()
        self.csrf = ""

    def api(self, method, url, body=None, raw=None, headers=None):
        request = getattr(self.client, method.lower())
        kwargs = {"content_type": "application/json"} if body is not None else {}
        if body is not None:
            kwargs["data"] = json.dumps(body)
        elif raw is not None:
            kwargs.update({"data": raw, "content_type": "application/octet-stream"})
        if headers:
            kwargs["headers"] = headers
        return request(url, **kwargs)

    def login(self, username="admin", password="Initial-Pass-123", change_password=True):
        response = self.api("post", "/api/auth/login", {"username": username, "password": password})
        if response.status_code == 200:
            self.csrf = response.json()["csrf"]
            if response.json()["user"]["mustChangePassword"] and change_password:
                self.api(
                    "post",
                    "/api/auth/password",
                    {"current": password, "next": "Strong-Pass-2026"},
                    headers=self.csrf_headers(),
                )
        return response

    def csrf_headers(self):
        return {"X-CSRF-Token": self.csrf}

    def test_public_content_only_returns_published_items(self):
        response = self.client.get("/api/public/content")
        self.assertEqual(response.status_code, 200)
        content = response.json()
        self.assertGreaterEqual(len(content["destinations"]), 7)
        self.assertTrue(all(row["status"] == "published" for row in content["destinations"]))
        self.assertEqual(content["listings"], [])
        self.assertTrue(all(row["kind"] == "suggested" for row in content["itineraries"]))
        dorze = next(row for row in content["destinations"] if row["slug"] == "dorze-village")
        self.assertEqual(content["homepage"]["heroImage"], dorze["image"])

    def test_scrypt_hashes_from_node_remain_usable(self):
        stored = "scrypt$01010101010101010101010101010101$4e19cfd0399570d097563e504b0d5df1501c0c397d889290b84551c275a790197e1de577c2cdab1eaac4416c8735f0c3ea543e490a281d9ac6fef65afeee4efb"
        self.assertTrue(check_password("CrossLanguage-Pass-123", stored))
        self.assertFalse(check_password("incorrect", stored))

    def test_login_password_change_and_session_access(self):
        self.assertEqual(self.login(password="wrong").status_code, 401)
        response = self.login(change_password=False)
        self.assertEqual(response.status_code, 200)
        self.assertIn("am_sid", self.client.cookies)
        self.assertEqual(self.client.get("/api/admin/stats").status_code, 403)

        weak = self.api(
            "post",
            "/api/auth/password",
            {"current": "Initial-Pass-123", "next": "short"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(weak.status_code, 422)
        changed = self.api(
            "post",
            "/api/auth/password",
            {"current": "Initial-Pass-123", "next": "Strong-Pass-2026"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(self.client.get("/api/admin/stats").status_code, 200)

    def test_csrf_validation_rbac_and_collection_validation(self):
        self.login()
        missing_csrf = self.api("post", "/api/admin/c/events", {"title": {"en": "x"}})
        self.assertEqual(missing_csrf.status_code, 403)

        bad = self.api(
            "post",
            "/api/admin/c/destinations",
            {"slug": "Bad Slug!", "name": {"en": ""}, "category": "nope", "lat": 200},
            headers=self.csrf_headers(),
        )
        self.assertEqual(bad.status_code, 422)
        self.assertTrue({"slug", "name", "category", "lat"}.issubset(bad.json()["fields"]))

        created = self.api(
            "post",
            "/api/admin/c/destinations",
            {
                "slug": "test-place",
                "name": {"en": "Test", "am": "ሙከራ"},
                "category": "nature",
                "isAdmin": True,
            },
            headers=self.csrf_headers(),
        )
        self.assertEqual(created.status_code, 201)
        self.assertNotIn("isAdmin", created.json())
        self.assertEqual(created.json()["status"], "draft")

        duplicate = self.api(
            "post",
            "/api/admin/c/destinations",
            {"slug": "test-place", "name": {"en": "Again"}, "category": "nature"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(duplicate.status_code, 422)

        created_again = self.api(
            "post",
            "/api/admin/c/destinations",
            {
                "slug": "image-check",
                "name": {"en": "Image check"},
                "category": "nature",
                "image": "javascript:alert(1)",
            },
            headers=self.csrf_headers(),
        )
        self.assertEqual(created_again.status_code, 422)

    def test_business_listings_require_verification(self):
        self.login()
        body = {"name": "Example Hotel", "type": "Hotel", "status": "published"}
        invalid = self.api("post", "/api/admin/c/listings", body, headers=self.csrf_headers())
        self.assertEqual(invalid.status_code, 422)
        self.assertIn("verifiedBy", invalid.json()["fields"])
        created = self.api(
            "post",
            "/api/admin/c/listings",
            {**body, "verifiedBy": "Staff Member", "verifiedOn": "2026-12-01"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(created.status_code, 201)
        public = self.client.get("/api/public/content").json()["listings"][0]
        self.assertNotIn("verifiedBy", public)
        self.assertNotIn("licenseNo", public)

    def test_staff_role_permissions_are_enforced(self):
        self.login()
        created = self.api(
            "post",
            "/api/admin/users",
            {
                "username": "events.officer",
                "name": "Events Officer",
                "role": "events_officer",
                "password": "Temp-Password-1",
            },
            headers=self.csrf_headers(),
        )
        self.assertEqual(created.status_code, 201)

        officer = self.login("events.officer", "Temp-Password-1")
        self.assertEqual(officer.status_code, 200)
        event = self.api(
            "post",
            "/api/admin/c/events",
            {"title": {"en": "Cultural night"}, "type": "Music & dance", "startDate": "2027-02-01"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(event.status_code, 201)
        denied = self.api(
            "post",
            "/api/admin/c/destinations",
            {"slug": "restricted-place", "name": {"en": "Restricted"}, "category": "nature"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/audit").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/inquiries").status_code, 403)
        office = self.api("put", "/api/admin/s/office", {}, headers=self.csrf_headers())
        self.assertEqual(office.status_code, 403)

    def test_inquiry_honeypot_and_staff_review(self):
        invalid = self.api("post", "/api/public/inquiries", {"name": "", "message": ""})
        self.assertEqual(invalid.status_code, 422)
        bot = self.api(
            "post",
            "/api/public/inquiries",
            {"name": "Bot", "message": "spam", "email": "a@b.co", "website": "http://spam"},
        )
        self.assertEqual(bot.status_code, 201)
        submitted = self.api(
            "post",
            "/api/public/inquiries",
            {"kind": "visitor", "name": "Visitor", "email": "visitor@example.com", "message": "Planning a visit"},
        )
        self.assertEqual(submitted.status_code, 201)

        self.login()
        inquiries = self.client.get("/api/admin/inquiries").json()
        self.assertEqual(len(inquiries), 1)
        updated = self.api(
            "patch",
            "/api/admin/inquiries/" + inquiries[0]["id"],
            {"status": "answered", "note": "Replied"},
            headers=self.csrf_headers(),
        )
        self.assertEqual(updated.json()["status"], "answered")

    def test_upload_checks_image_signature(self):
        self.login()
        fake = self.api(
            "post",
            "/api/admin/upload",
            raw=b"<script>alert(1)</script>",
            headers=self.csrf_headers(),
        )
        self.assertEqual(fake.status_code, 415)
        png = bytes.fromhex(
            "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a80000000049454e44ae426082"
        )
        accepted = self.api(
            "post",
            "/api/admin/upload",
            raw=png,
            headers=self.csrf_headers(),
        )
        self.assertEqual(accepted.status_code, 201)
        self.assertRegex(accepted.json()["url"], r"^/uploads/[a-z0-9-]+\.png$")

    def test_static_spa_fallback_and_security_headers(self):
        response = self.client.get("/destinations/lake-chamo")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, '<main id="main"', html=False)
        self.assertIn("default-src 'self'", response["Content-Security-Policy"])
        traversal = self.client.get("/..%2f..%2fserver%2fserver.js")
        self.assertNotEqual(traversal.status_code, 200)

    def test_logout_ends_session(self):
        self.login()
        logout = self.api("post", "/api/auth/logout", {}, headers=self.csrf_headers())
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)


class LegacyImportTests(TestCase):
    def test_import_preserves_ids_and_legacy_password_hashes(self):
        stored_hash = hash_password("Existing-Pass-123")
        content = {
            "collections": {"destinations": [{"id": "existing-id", "slug": "existing-place"}]},
            "singletons": {"homepage": {"headline": {"en": "Existing"}}},
            "users": [{"id": "user-1", "username": "legacy", "password": stored_hash}],
            "sessions": [{"hash": "session-hash", "userId": "user-1"}],
            "audit": [{"id": "audit-1", "action": "login"}],
            "inquiries": [{"id": "inquiry-1", "name": "Visitor"}],
        }
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "db.json"
            source.write_text(json.dumps(content), encoding="utf-8")
            _import_data(source)
        self.assertEqual(get_doc("c:destinations", "existing-id")["slug"], "existing-place")
        self.assertEqual(get_doc("s", "homepage")["headline"]["en"], "Existing")
        self.assertEqual(get_doc("users", "user-1")["username"], "legacy")
        self.assertEqual(get_doc("sessions", "session-hash")["userId"], "user-1")
        self.assertEqual(get_doc("audit", "audit-1")["action"], "login")
        self.assertEqual(get_doc("inquiries", "inquiry-1")["name"], "Visitor")


class AdminProvisioningTests(TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"ADMIN_USERNAME": "admin", "ADMIN_PASSWORD": "Initial-Pass-123"})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        ensure_initialized()

    def test_create_admin_uses_a_strong_temporary_password_and_prevents_duplicates(self):
        output = StringIO()
        call_command("create_admin", "berni", stdout=output)
        user = next(row for row in doc_namespace("users") if row["username"] == "berni")
        password = next(line.split(": ", 1)[1] for line in output.getvalue().splitlines() if line.startswith("Temporary password: "))

        self.assertEqual(user["role"], "super_admin")
        self.assertTrue(user["mustChangePassword"])
        self.assertIsNone(password_problem(password))
        self.assertTrue(check_password(password, user["password"]))
        self.assertTrue(any(row["entityId"] == user["id"] for row in doc_namespace("audit")))
        with self.assertRaises(CommandError):
            call_command("create_admin", "berni", stdout=StringIO())


class InitSiteCommandTests(TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"ADMIN_USERNAME": "admin", "ADMIN_PASSWORD": "Initial-Pass-123"})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        ensure_initialized()

    def test_bundled_photos_are_copied_to_external_upload_storage_without_overwriting(self):
        with tempfile.TemporaryDirectory() as directory:
            upload_dir = Path(directory)
            existing = upload_dir / "wm-dorze-hut-5.jpg"
            existing.write_bytes(b"keep existing upload")
            with override_settings(UPLOAD_DIR=upload_dir):
                call_command("init_site", stdout=StringIO())
            self.assertEqual(existing.read_bytes(), b"keep existing upload")
            self.assertTrue((upload_dir / "wm-abaya-1.jpg").is_file())
