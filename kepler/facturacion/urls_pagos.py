from django.urls import path

from . import views

app_name = "pagos"
urlpatterns = [
    path("", views.payment_list, name="list"),
    path("<int:pk>/", views.payment_detail, name="detail"),
    path("<int:pk>/xml/", views.payment_xml, name="xml"),
]
