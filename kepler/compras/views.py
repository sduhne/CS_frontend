from datetime import timedelta

from django.contrib import messages
from django.db.models import Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path
from django.utils import timezone

from contactos.models import Partner
from core.lines import line_data, line_formset, partner_data, steps
from core.models import history
from core.ui import KForm, attempt, handle_note, module_required, paginate, save_with_lines
from facturacion.services import bill_from_purchase_order
from inventario.models import Warehouse
from inventario.services import receive_purchase_order

from . import services
from .models import PurchaseOrder, PurchaseOrderLine


class PurchaseOrderForm(KForm):
    class Meta:
        model = PurchaseOrder
        fields = ["partner", "date", "expected_date", "warehouse", "payment_term_days", "currency", "exchange_rate",
                  "supplier_ref", "notes"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["partner"].queryset = Partner.objects.filter(is_supplier=True, active=True)
        self.fields["partner"].widget.attrs["data-partner"] = ""
        self.fields["payment_term_days"].widget.attrs["data-fill"] = "days"
        self.fields["currency"].widget.attrs["data-fill"] = "currency"


LineFormSet = line_formset(PurchaseOrder, PurchaseOrderLine, "purchase")

TABS = {
    "solicitudes": Q(status="draft"),
    "ordenes": Q(status="purchase"),
    "recibir": Q(status="purchase") & ~Q(receipt_status="full"),
    "facturar": Q(status="purchase") & ~Q(invoice_status="full"),
}


@module_required("compras")
def po_list(request):
    tab = request.GET.get("vista", "todos")
    q = request.GET.get("q", "").strip()
    qs = PurchaseOrder.objects.select_related("partner")
    if tab in TABS:
        qs = qs.filter(TABS[tab])
    if q:
        qs = qs.filter(Q(number__icontains=q) | Q(partner__name__icontains=q) | Q(supplier_ref__icontains=q))
    return render(request, "compras/list.html", {"page": paginate(request, qs), "tab": tab, "q": q})


def po_steps(po):
    if po.status == "cancel":
        return steps([("Solicitud", True), ("Orden", False)], cancelled="Cancelada")
    received = "Recepción parcial" if po.receipt_status == "partial" else "Recibida"
    billed = "Facturación parcial" if po.invoice_status == "partial" else "Facturada"
    confirmed = po.status == "purchase"
    return steps([
        ("Solicitud de cotización", True), ("Orden confirmada", confirmed),
        (received, confirmed and po.receipt_status in ("full", "partial")),
        (billed, confirmed and po.invoice_status in ("full", "partial")),
    ])


@module_required("compras")
def po_detail(request, pk):
    po = get_object_or_404(PurchaseOrder.objects.select_related("partner", "warehouse"), pk=pk)
    if request.method == "POST":
        action = request.POST.get("accion")
        user = request.user
        if handle_note(request, po):
            pass
        elif action == "confirmar":
            attempt(request, lambda: services.confirm_purchase(po, user), "Orden de compra confirmada.")
        elif action == "recibir":
            attempt(request, lambda: receive_purchase_order(po, user), "Mercancía recibida. Existencias y costo promedio actualizados.")
        elif action == "facturar":
            bill = attempt(request, lambda: bill_from_purchase_order(po, user))
            if bill:
                messages.success(request, "Factura del proveedor en borrador. Captura su folio y publícala.")
                return redirect("facturacion:edit", bill.pk)
        elif action == "cancelar":
            attempt(request, lambda: services.cancel_purchase(po, user), "Orden cancelada.")
        return redirect("compras:detail", po.pk)
    return render(request, "compras/detail.html", {
        "po": po, "lines": po.lines.select_related("product").prefetch_related("taxes"), "steps": po_steps(po),
        "invoices": po.invoices.all(), "moves": po.stock_moves.select_related("product"), "history": history(po),
    })


@module_required("compras")
def po_form(request, pk=None):
    po = get_object_or_404(PurchaseOrder, pk=pk) if pk else None
    if po is not None and po.status != "draft":
        messages.info(request, "Una orden confirmada ya no se edita.")
        return redirect("compras:detail", po.pk)
    initial = {}
    if po is None:
        today = timezone.localdate()
        initial = {"date": today, "expected_date": today + timedelta(days=5), "warehouse": Warehouse.objects.first()}
    form = PurchaseOrderForm(request.POST or None, instance=po, initial=initial)
    formset = LineFormSet(request.POST or None, instance=po or PurchaseOrder())
    if request.method == "POST" and form.is_valid() and formset.is_valid():
        def before(obj):
            if not obj.pk:
                obj.number, obj.created_by = services.next_number(), request.user
        po = save_with_lines(form, formset, before)
        messages.success(request, f"Solicitud {po.number} guardada.")
        return redirect("compras:detail", po.pk)
    return render(request, "compras/form.html", {
        "form": form, "formset": formset, "po": po, "line_data": line_data(), "partner_data": partner_data(False),
    })


@module_required("compras")
def po_print(request, pk):
    po = get_object_or_404(PurchaseOrder.objects.select_related("partner"), pk=pk)
    return render(request, "print/document.html", {
        "doc": po, "partner": po.partner, "lines": po.lines.select_related("product").prefetch_related("taxes"),
        "title": "Solicitud de cotización" if po.status == "draft" else "Orden de compra", "party_label": "Proveedor",
        "back": ("compras:detail", po.pk),
        "meta": [("Fecha", po.date.strftime("%d/%m/%Y")),
                 ("Entrega esperada", po.expected_date.strftime("%d/%m/%Y") if po.expected_date else ""),
                 ("Condiciones", f"Crédito de {po.payment_term_days} días" if po.payment_term_days else "Contado"),
                 ("Entregar en", str(po.warehouse))],
        "legal": "Favor de citar el folio de esta orden en su factura.",
    })


app_name = "compras"
urlpatterns = [
    path("", po_list, name="list"),
    path("nueva/", po_form, name="new"),
    path("<int:pk>/", po_detail, name="detail"),
    path("<int:pk>/editar/", po_form, name="edit"),
    path("<int:pk>/imprimir/", po_print, name="print"),
]
