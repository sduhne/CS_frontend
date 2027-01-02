from django.conf import settings
from django.utils import timezone

from .models import Company, profile_of

# (módulo, nombre de la ruta, etiqueta, prefijos de ruta que lo marcan como activo)
NAV = [
    (None, [("tablero", "home", "Tablero", ("home",))]),
    ("Comercial", [
        ("crm", "crm:kanban", "CRM", ("crm",)),
        ("contactos", "contactos:list", "Contactos", ("contactos",)),
        ("ventas", "ventas:list", "Ventas", ("ventas",)),
    ]),
    ("Operaciones", [
        ("compras", "compras:list", "Compras", ("compras",)),
        ("inventario", "inventario:list", "Inventario", ("inventario",)),
    ]),
    ("Finanzas", [
        ("facturacion", "facturacion:list", "Facturación", ("facturacion",)),
        ("facturacion", "pagos:list", "Cobros y pagos", ("pagos",)),
        ("contabilidad", "contabilidad:entries", "Contabilidad", ("contabilidad",)),
        ("reportes", "reportes:index", "Reportes", ("reportes",)),
    ]),
    ("Sistema", [("config", "config:company", "Configuración", ("config",))]),
]


def kepler(request):
    ctx = {"DEMO_MODE": settings.DEMO_MODE, "today": timezone.localdate()}
    user = getattr(request, "user", None)
    if user is None or not user.is_authenticated:
        return ctx
    profile = profile_of(user)
    match = getattr(request, "resolver_match", None)
    namespace = (match.namespace if match and match.namespace else (match.url_name if match else "")) or ""
    groups = []
    for title, items in NAV:
        visible = [
            {"url_name": url, "label": label, "active": namespace in prefixes}
            for module, url, label, prefixes in items if profile.can(module)
        ]
        if visible:
            groups.append({"title": title, "items": visible})
    ctx.update({"company": Company.get(), "profile": profile, "nav_groups": groups})
    return ctx
