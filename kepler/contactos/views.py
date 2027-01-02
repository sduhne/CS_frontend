from datetime import timedelta

from django import forms
from django.contrib import messages
from django.db.models import Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path
from django.utils import timezone

from contabilidad import reports
from core.ui import KForm, module_required, paginate

from .models import Partner


class PartnerForm(KForm):
    class Meta:
        model = Partner
        fields = ["name", "trade_name", "is_customer", "is_supplier", "rfc", "regimen_fiscal", "uso_cfdi", "zip_code",
                  "street", "colonia", "city", "state", "contact_name", "email", "phone", "payment_term_days",
                  "credit_limit", "forma_pago", "currency", "tipo_tercero", "tipo_operacion", "salesperson", "notes",
                  "active"]
        widgets = {"rfc": forms.TextInput(attrs={"class": "mono", "autocapitalize": "characters"})}


@module_required("contactos")
def partner_list(request):
    tab = request.GET.get("tipo", "todos")
    q = request.GET.get("q", "").strip()
    qs = Partner.objects.select_related("salesperson")
    if tab == "clientes":
        qs = qs.filter(is_customer=True)
    elif tab == "proveedores":
        qs = qs.filter(is_supplier=True)
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(rfc__icontains=q) | Q(email__icontains=q) | Q(city__icontains=q))
    return render(request, "contactos/list.html", {"page": paginate(request, qs), "tab": tab, "q": q})


@module_required("contactos")
def partner_detail(request, pk):
    partner = get_object_or_404(Partner, pk=pk)
    today = timezone.localdate()
    sales_year = reports.sales_by_customer(today - timedelta(days=365), today)
    sold = next((r["amount"] for r in sales_year["rows"] if r["partner"].pk == partner.pk), 0)
    return render(request, "contactos/detail.html", {
        "partner": partner, "sold": sold,
        "invoices": partner.invoices.exclude(status="draft").order_by("-date", "-id")[:8],
        "orders": partner.sale_orders.order_by("-date", "-id")[:5],
        "purchases": partner.purchase_orders.order_by("-date", "-id")[:5],
        "opportunities": partner.opportunities.filter(status="open").select_related("stage")[:5],
    })


@module_required("contactos")
def partner_form(request, pk=None):
    partner = get_object_or_404(Partner, pk=pk) if pk else None
    initial = {}
    if partner is None and request.GET.get("tipo") == "proveedor":
        initial = {"is_customer": False, "is_supplier": True}
    form = PartnerForm(request.POST or None, instance=partner, initial=initial)
    if request.method == "POST" and form.is_valid():
        partner = form.save()
        if partner.rfc_aviso:
            messages.info(request, partner.rfc_aviso)
        messages.success(request, "Contacto guardado.")
        return redirect("contactos:detail", partner.pk)
    return render(request, "contactos/form.html", {"form": form, "partner": partner})


app_name = "contactos"
urlpatterns = [
    path("", partner_list, name="list"),
    path("nuevo/", partner_form, name="new"),
    path("<int:pk>/", partner_detail, name="detail"),
    path("<int:pk>/editar/", partner_form, name="edit"),
]
