import shutil

from django.conf import settings
from django.core.management.base import BaseCommand

from tourism.services import ensure_initialized


class Command(BaseCommand):
    help = "Import existing JSON content or seed a fresh database and create the first administrator."

    def handle(self, *args, **options):
        ensure_initialized()
        source = settings.PUBLIC_DIR / "uploads"
        settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        copied = 0
        if source.resolve() != settings.UPLOAD_DIR.resolve():
            for photo in source.glob("wm-*.jpg"):
                destination = settings.UPLOAD_DIR / photo.name
                if not destination.exists():
                    shutil.copy2(photo, destination)
                    copied += 1
        if copied:
            self.stdout.write("Copied {} bundled photographs to upload storage.".format(copied))
        self.stdout.write(self.style.SUCCESS("Tourism content and administrator are ready."))
