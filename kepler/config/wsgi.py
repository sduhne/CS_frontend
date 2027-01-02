import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

_django = get_wsgi_application()


def application(environ, start_response):
    """Acepta la petición con o sin el prefijo de publicación (p. ej. /Kepler).

    Lo normal es que el proxy quite el prefijo; si no lo hace, se quita aquí
    para que las rutas funcionen igual en ambos casos.
    """
    from django.conf import settings

    base = settings.BASE_PATH
    path = environ.get("PATH_INFO", "")
    if base and (path == base or path.startswith(base + "/")):
        environ["PATH_INFO"] = path[len(base):] or "/"
    return _django(environ, start_response)
