from django.shortcuts import render


def forbidden(request, exception=None):
    return render(request, "error.html", {"code": 403, "title": "Tu rol no incluye esta sección",
                  "text": "Pide al administrador que ajuste tu rol si necesitas entrar aquí."}, status=403)


def not_found(request, exception=None):
    return render(request, "error.html", {"code": 404, "title": "Esta página no existe",
                  "text": "Puede que el documento se haya eliminado o que el enlace esté incompleto."}, status=404)


def server_error(request):
    return render(request, "error.html", {"code": 500, "title": "Algo falló de nuestro lado",
                  "text": "El error quedó registrado. Vuelve a intentarlo en un momento."}, status=500)
