import secrets
import re
import string

from django.core.management.base import BaseCommand, CommandError

from tourism.services import (
    ROLES,
    doc_namespace,
    ensure_initialized,
    hash_password,
    now,
    password_problem,
    put_doc,
)


class Command(BaseCommand):
    help = "Create a super administrator with a one-time generated password."

    def add_arguments(self, parser):
        parser.add_argument("username")

    def handle(self, *args, **options):
        ensure_initialized()
        username = options["username"].strip().lower()
        if not re.fullmatch(r"[a-z0-9._-]{3,40}", username):
            raise CommandError("Username must be 3–40 characters: letters, numbers, dot, dash or underscore.")
        if any(user.get("username") == username for user in doc_namespace("users")):
            raise CommandError("A user with that username already exists.")

        alphabet = string.ascii_letters + string.digits
        password = (
            secrets.choice(string.ascii_lowercase)
            + secrets.choice(string.ascii_uppercase)
            + secrets.choice(string.digits)
            + "".join(secrets.choice(alphabet) for _ in range(21))
        )
        password = "".join(secrets.SystemRandom().sample(password, len(password)))
        if password_problem(password):
            raise CommandError("Could not generate a password that meets the site policy.")

        user_id = secrets.token_urlsafe(9)
        timestamp = now()
        user = {
            "id": user_id,
            "username": username,
            "name": username.capitalize(),
            "role": "super_admin",
            "password": hash_password(password),
            "mustChangePassword": True,
            "disabled": False,
            "createdAt": timestamp,
            "updatedAt": timestamp,
        }
        put_doc("users", user_id, user)
        audit_id = secrets.token_urlsafe(9)
        put_doc(
            "audit",
            audit_id,
            {
                "id": audit_id,
                "at": timestamp,
                "userId": None,
                "username": "local-console",
                "action": "create",
                "entity": "users",
                "entityId": user_id,
                "summary": 'Created super administrator "{}" via local console'.format(username),
                "changed": None,
                "ip": "local console",
            },
        )

        self.stdout.write(self.style.SUCCESS("Super administrator created."))
        self.stdout.write("Username: {}".format(username))
        self.stdout.write("Role: {}".format(ROLES["super_admin"]["label"]))
        self.stdout.write("Temporary password: {}".format(password))
        self.stdout.write("Change this password at first sign-in.")
