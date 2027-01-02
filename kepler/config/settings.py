"""Configuración de Kepler ERP.

Todo lo que cambia entre entornos se lee de variables de entorno (o de un
archivo .env junto a manage.py). Los valores por defecto sirven para
desarrollo local.
"""
import os
import sys
from pathlib import Path

import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(path):
    if not path.exists():
        return
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BASE_DIR / ".env")


def env(name, default=""):
    return os.environ.get(name, default)


def env_bool(name, default=False):
    return env(name, "1" if default else "0").lower() in ("1", "true", "yes", "on")


def env_list(name, default=""):
    return [v.strip() for v in env(name, default).split(",") if v.strip()]


DEBUG = env_bool("KEPLER_DEBUG", False)
TESTING = len(sys.argv) > 1 and sys.argv[1] == "test"
SECRET_KEY = env("KEPLER_SECRET_KEY") or ("dev-insecure-key-only-for-local-use" if (DEBUG or TESTING) else "")
if not SECRET_KEY or SECRET_KEY == "se-genera-en-el-servidor":
    raise RuntimeError("Define KEPLER_SECRET_KEY (o KEPLER_DEBUG=1 para desarrollo local).")

ALLOWED_HOSTS = env_list("KEPLER_ALLOWED_HOSTS", "localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = env_list("KEPLER_CSRF_TRUSTED_ORIGINS")

# Ruta bajo la que se publica la aplicación, p. ej. "/Kepler". El proxy
# (Caddy) debe quitar el prefijo antes de pasar la petición.
BASE_PATH = env("KEPLER_BASE_PATH").rstrip("/")
if BASE_PATH and not BASE_PATH.startswith("/"):
    BASE_PATH = "/" + BASE_PATH
FORCE_SCRIPT_NAME = BASE_PATH or None

# Modo demostración: muestra las credenciales de prueba en el login y un
# aviso permanente de que los datos son ficticios.
DEMO_MODE = env_bool("KEPLER_DEMO", False)

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.humanize",
    "core",
    "contactos",
    "crm",
    "inventario",
    "ventas",
    "compras",
    "facturacion",
    "contabilidad",
    "portal",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "core.middleware.SecurityHeadersMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "core.context.kepler",
            ],
        },
    },
]

DATABASES = {
    "default": dj_database_url.config(
        env="KEPLER_DATABASE_URL",
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=60,
    )
}
if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    DATABASES["default"].setdefault("OPTIONS", {})
    DATABASES["default"]["OPTIONS"].update(
        {
            "timeout": 20,
            "transaction_mode": "IMMEDIATE",
            "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;",
        }
    )

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

LOGIN_URL = "login"
LOGIN_REDIRECT_URL = "home"
LOGOUT_REDIRECT_URL = "login"

LANGUAGE_CODE = "es-mx"
TIME_ZONE = "America/Mexico_City"
USE_I18N = True
USE_TZ = True

STATIC_URL = f"{BASE_PATH}/static/"
# El proxy quita el prefijo, así que WhiteNoise siempre atiende /static/.
WHITENOISE_STATIC_PREFIX = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "static"]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        if (DEBUG or TESTING)
        else "whitenoise.storage.CompressedManifestStaticFilesStorage"
    },
}

# Nombres propios para no chocar con otras aplicaciones del mismo dominio.
SESSION_COOKIE_NAME = "kepler_sessionid"
CSRF_COOKIE_NAME = "kepler_csrftoken"
SESSION_COOKIE_AGE = 60 * 60 * 12
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
# Las cookies sólo viajan bajo la ruta de Kepler, no al resto del dominio.
SESSION_COOKIE_PATH = BASE_PATH or "/"
CSRF_COOKIE_PATH = BASE_PATH or "/"
X_FRAME_OPTIONS = "DENY"
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"

# Intentos fallidos de acceso permitidos por usuario e IP antes de la pausa.
LOGIN_MAX_ATTEMPTS = 8
LOGIN_LOCK_SECONDS = 300

if env_bool("KEPLER_HTTPS", False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    USE_X_FORWARDED_HOST = True

# La redirección a HTTPS y HSTS las aplica el proxy del sitio (Caddy), no la aplicación.
SILENCED_SYSTEM_CHECKS = ["security.W004", "security.W008"]

MESSAGE_STORAGE = "django.contrib.messages.storage.session.SessionStorage"

# Proveedor de timbrado. "demo" no timbra: sólo asigna un folio interno.
PAC_PROVIDER = env("KEPLER_PAC", "demo")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {"django.request": {"handlers": ["console"], "level": "ERROR", "propagate": False}},
}
