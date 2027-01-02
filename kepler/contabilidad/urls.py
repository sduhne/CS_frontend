from django.urls import path

from . import views

app_name = "contabilidad"
urlpatterns = [
    path("", views.entry_list, name="entries"),
    path("polizas/nueva/", views.entry_new, name="entry_new"),
    path("polizas/<int:pk>/", views.entry_detail, name="entry"),
    path("catalogo/", views.account_list, name="accounts"),
    path("catalogo/nueva/", views.account_form, name="account_new"),
    path("catalogo/<int:pk>/", views.account_form, name="account_edit"),
    path("mayor/", views.ledger, name="ledger"),
    path("bancos/", views.banks, name="banks"),
]
