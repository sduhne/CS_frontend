from django.urls import include, path

from core import views as core

config_patterns = ([
    path("empresa/", core.company, name="company"),
    path("usuarios/", core.users, name="users"),
    path("usuarios/nuevo/", core.user_form, name="user_new"),
    path("usuarios/<int:pk>/", core.user_form, name="user_edit"),
    path("catalogos/", core.catalogs, name="catalogs"),
    path("demo/", core.demo_data, name="demo"),
], "config")

urlpatterns = [
    path("", core.home, name="home"),
    path("entrar/", core.login_view, name="login"),
    path("salir/", core.logout_view, name="logout"),
    path("configuracion/", include(config_patterns)),
    path("contactos/", include("contactos.urls")),
    path("crm/", include("crm.urls")),
    path("ventas/", include("ventas.urls")),
    path("compras/", include("compras.urls")),
    path("inventario/", include("inventario.urls")),
    path("facturacion/", include("facturacion.urls")),
    path("pagos/", include("facturacion.urls_pagos")),
    path("contabilidad/", include("contabilidad.urls")),
    path("reportes/", include("contabilidad.urls_reportes")),
    path("portal/", include("portal.urls")),
]

handler403 = "core.errors.forbidden"
handler404 = "core.errors.not_found"
handler500 = "core.errors.server_error"
