from django.urls import path

from . import views

app_name = "reportes"
urlpatterns = [
    path("", views.report_index, name="index"),
    path("balanza/", views.report_trial_balance, name="balanza"),
    path("resultados/", views.report_income, name="resultados"),
    path("balance/", views.report_balance, name="balance"),
    path("antiguedad/<str:side>/", views.report_aging, name="aging"),
    path("iva/", views.report_iva, name="iva"),
    path("diot/", views.report_diot, name="diot"),
    path("ventas/", views.report_sales, name="ventas"),
    path("contabilidad-electronica/", views.report_electronic, name="electronica"),
]
