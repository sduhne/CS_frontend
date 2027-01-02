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
from facturacion.services import invoice_from_sale_order
from inventario.models import Warehouse
from inventario.services import deliver_sale_order

from . import services
from .models import SaleOrder, SaleOrderLine


class SaleOrderForm(KForm):
    class Meta:
        model = SaleOrder
        fields = ["partner", "date", "validity_date", "salesperson", "warehouse", "payment_term_days", "currency",
                  "exchange_rate", "client_ref", "notes"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["partner"].queryset = Partner.objects.filter(is_customer=True, active=True)
        self.fields["partner"].widget.attrs["data-partner"] = ""
        self.fields["payment_term_days"].widget.attrs["data-fill"] = "days"
        self.fields["currency"].widget.attrs["data-fill"] = "currency"
        self.fields["exchange_rate"].help_text = "Pesos por unidad de la moneda del documento. En MXN es 1."


LineFormSet = line_formset(SaleOrder, SaleOrderLine, "sale")

TABS = {
    "cotizaciones": Q(status__in=("draft", "sent")),
    "pedidos": Q(status="sale"),
    "entregar": Q(status="sale") & ~Q(delivery_status="full"),
    "facturar": Q(status="sale") & ~Q(invoice_status="full"),
}


@module_required("ventas")
def order_list(request):
    tab = request.GET.get("vista", "todos")
    q = request.GET.get("q", "").strip()
    qs = SaleOrder.objects.select_related("partner", "salesperson")
    if tab in TABS:
        qs = qs.filter(TABS[tab])
    if q:
        qs = qs.filter(Q(number__icontains=q) | Q(partner__name__icontains=q) | Q(client_ref__icontains=q))
    return render(request, "ventas/list.html", {"page": paginate(request, qs), "tab": tab, "q": q})


def order_steps(order):
    if order.status == "cancel":
        return steps([("Cotización", True), ("Pedido", False)], cancelled="Cancelado")
    delivered = "Entrega parcial" if order.delivery_status == "partial" else "Entregado"
    invoiced = "Facturación parcial" if order.invoice_status == "partial" else "Facturado"
    sale = order.status == "sale"
    return steps([
        ("Cotización", True), ("Enviada al cliente", order.status in ("sent", "sale")), ("Pedido confirmado", sale),
        (delivered, sale and order.delivery_status in ("full", "partial")),
        (invoiced, sale and order.invoice_status in ("full", "partial")),
    ])


@module_required("ventas")
def order_detail(request, pk):
    order = get_object_or_404(SaleOrder.objects.select_related("partner", "salesperson", "warehouse", "opportunity"), pk=pk)
    if request.method == "POST":
        action = request.POST.get("accion")
        user = request.user
        if handle_note(request, order):
            pass
        elif action == "enviar":
            attempt(request, lambda: services.mark_sent(order, user), "Cotización marcada como enviada.")
        elif action == "confirmar":
            attempt(request, lambda: services.confirm_order(order, user), "Pedido confirmado.")
        elif action == "entregar":
            attempt(request, lambda: deliver_sale_order(order, user), "Entrega registrada. El inventario y el costo de ventas ya están actualizados.")
        elif action == "facturar":
            invoice = attempt(request, lambda: invoice_from_sale_order(order, user))
            if invoice:
                messages.success(request, "Factura creada en borrador. Revísala y tímbrala.")
                return redirect("facturacion:detail", invoice.pk)
        elif action == "cancelar":
            attempt(request, lambda: services.cancel_order(order, user), "Pedido cancelado.")
        return redirect("ventas:detail", order.pk)
    return render(request, "ventas/detail.html", {
        "order": order, "lines": order.lines.select_related("product").prefetch_related("taxes"),
        "steps": order_steps(order), "invoices": order.invoices.all(), "moves": order.stock_moves.select_related("product"),
        "history": history(order),
    })


@module_required("ventas")
def order_form(request, pk=None):
    order = get_object_or_404(SaleOrder, pk=pk) if pk else None
    if order is not None and not order.is_quote:
        messages.info(request, "Un pedido confirmado ya no se edita. Cancélalo y crea una cotización nueva si hay cambios.")
        return redirect("ventas:detail", order.pk)
    initial = {}
    if order is None:
        today = timezone.localdate()
        initial = {"date": today, "validity_date": today + timedelta(days=15), "salesperson": request.user,
                   "warehouse": Warehouse.objects.first()}
        partner = Partner.objects.filter(pk=request.GET.get("cliente") or 0).first()
        if partner:
            initial.update({"partner": partner, "payment_term_days": partner.payment_term_days, "currency": partner.currency,
                            "salesperson": partner.salesperson or request.user})
    form = SaleOrderForm(request.POST or None, instance=order, initial=initial)
    formset = LineFormSet(request.POST or None, instance=order or SaleOrder())
    if request.method == "POST" and form.is_valid() and formset.is_valid():
        def before(obj):
            if not obj.pk:
                obj.number, obj.created_by = services.next_number(), request.user
        order = save_with_lines(form, formset, before)
        messages.success(request, f"Cotización {order.number} guardada.")
        return redirect("ventas:detail", order.pk)
    return render(request, "ventas/form.html", {
        "form": form, "formset": formset, "order": order, "line_data": line_data(), "partner_data": partner_data(True),
    })


@module_required("ventas")
def order_print(request, pk):
    order = get_object_or_404(SaleOrder.objects.select_related("partner", "salesperson"), pk=pk)
    return render(request, "print/document.html", {
        "doc": order, "partner": order.partner, "lines": order.lines.select_related("product").prefetch_related("taxes"),
        "title": "Cotización" if order.is_quote else "Pedido de venta", "party_label": "Cliente",
        "back": ("ventas:detail", order.pk),
        "meta": [("Fecha", order.date.strftime("%d/%m/%Y")),
                 ("Vigencia", order.validity_date.strftime("%d/%m/%Y") if order.validity_date else ""),
                 ("Condiciones", f"Crédito de {order.payment_term_days} días" if order.payment_term_days else "Contado"),
                 ("Vendedor", order.salesperson.get_full_name() if order.salesperson else "")],
        "legal": "Precios en la moneda indicada. Cotización sujeta a existencias al confirmar el pedido.",
    })


app_name = "ventas"
urlpatterns = [
    path("", order_list, name="list"),
    path("nueva/", order_form, name="new"),
    path("<int:pk>/", order_detail, name="detail"),
    path("<int:pk>/editar/", order_form, name="edit"),
    path("<int:pk>/imprimir/", order_print, name="print"),
]
