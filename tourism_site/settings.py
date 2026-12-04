import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("DATA_DIR", BASE_DIR / "data")).resolve()
DATA_DIR.mkdir(parents=True, exist_ok=True)

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "local-development-key-change-before-deploying")
DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"
ALLOWED_HOSTS = [host.strip() for host in os.environ.get("ALLOWED_HOSTS", "*").split(",") if host.strip()]

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "tourism.apps.TourismConfig",
]

MIDDLEWARE = [
    "tourism.middleware.SecurityHeadersMiddleware",
]

ROOT_URLCONF = "tourism_site.urls"
WSGI_APPLICATION = "tourism_site.wsgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.environ.get("DJANGO_DB", str(DATA_DIR / "django.sqlite3")),
        "OPTIONS": {"timeout": 20},
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
TIME_ZONE = "UTC"
LANGUAGE_CODE = "en"
APPEND_SLASH = False
TESTING = "test" in os.sys.argv
UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", BASE_DIR / "public" / "uploads")).resolve()
PUBLIC_DIR = BASE_DIR / "public"
MAX_JSON_BYTES = 1024 * 1024
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
TRUST_PROXY = os.environ.get("TRUST_PROXY") == "1"
COOKIE_SECURE = os.environ.get("COOKIE_SECURE") == "1"
