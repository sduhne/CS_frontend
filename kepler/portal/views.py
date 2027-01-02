"""Portal de clientes: cada usuario ve únicamente los documentos de su empresa."""
from functools import wraps

from django.contrib import messages
from django.contrib.auth.views import redirect_to_login
from django.db.models import Sum
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path
from django.utils import timezone

from core.models import Company, profile_of
from core.ui import attempt, paginate
from facturacion import cfdi
from facturacion.models import Invoice, Payment
from facturacion.views import invoice_steps, print_context
from ventas.models import SaleOrder
from ventas.services import confirm_order
from ventas.views import order_steps

NAV = [("portal:home", "Resumen"), ("portal:orders", "Pedidos y cotizaciones"), ("portal:invoices", "Facturas"),
       ("portal:payments", "Pagos")]


def portal_required(view):
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return redirect_to_login(request.get_full_path())
        profile = profile_of(request.user)
        if not profile.is_portal:
            return redirect("home")
        if profile.partner_id is None:
            raise Http404("Tu usuario todavía no está ligado a un cliente.")
        request.profile, request.partner = profile, profile.partner
        return view(request, *args, **kwargs)
    return wrapper


def _ctx(request, active, **extra):
    nav = [{"url_name": name, "label": label, "active": name == active} for name, label in NAV]
    return {"portal_nav": nav, "partner": request.partner, **extra}


def _orders(request):
    """Pedidos y cotizaciones ya enviadas. Los borradores internos no se muestran."""
    return SaleOrder.objects.filter(partner=request.partner).exclude(status="draft")


def _invoices(request):
    return Invoice.objects.filter(partner=request.partner, kind__in=("out_invoice", "out_refund")).exclude(status="draft")


def _payments(request):
    return Payment.objects.filter(partner=request.partner, kind="inbound", status="posted")


@portal_required
def home(request):
    today = timezone.localdate()
    open_qs = _invoices(request).filter(kind="out_invoice", status="posted", amount_residual__gt=0)
    overdue = open_qs.filter(due_date__lt=today)
    quotes = _orders(request).filter(status="sent")
    return render(request, "portal/home.html", _ctx(
        request, "portal:home",
        balance=open_qs.aggregate(s=Sum("amount_residual"))["s"] or 0,
        overdue_total=overdue.aggregate(s=Sum("amount_residual"))["s"] or 0,
        overdue_count=overdue.count(), open_count=open_qs.count(),
        open_invoices=open_qs.order_by("due_date")[:8], quotes=quotes[:5],
        orders=_orders(request).filter(status="sale")[:5],
    ))


@portal_required
def orders(request):
    return render(request, "portal/orders.html", _ctx(request, "portal:orders", page=paginate(request, _orders(request))))


@portal_required
def order_detail(request, pk):
    order = get_object_or_404(_orders(request), pk=pk)
    if request.method == "POST" and request.POST.get("accion") == "aceptar":
        if order.status == "sent":
            if attempt(request, lambda: confirm_order(order, request.user),
                       "Cotización aceptada. Ya es un pedido en firme y el equipo de ventas fue avisado."):
                return redirect("portal:order", order.pk)
        else:
            messages.info(request, "Este documento ya no está pendiente de aceptación.")
        return redirect("portal:order", order.pk)
    return render(request, "portal/order.html", _ctx(
        request, "portal:orders", order=order, steps=order_steps(order),
        lines=order.lines.select_related("product").prefetch_related("taxes"),
        invoices=order.invoices.exclude(status="draft"),
    ))


@portal_required
def order_print(request, pk):
    order = get_object_or_404(_orders(request), pk=pk)
    return render(request, "print/document.html", {
        "doc": order, "partner": order.partner, "lines": order.lines.select_related("product").prefetch_related("taxes"),
        "title": "Cotización" if order.is_quote else "Pedido", "party_label": "Cliente", "back": ("portal:order", order.pk),
        "meta": [("Fecha", order.date.strftime("%d/%m/%Y")),
                 ("Vigencia", order.validity_date.strftime("%d/%m/%Y") if order.validity_date else ""),
                 ("Condiciones", f"Crédito {order.payment_term_days} días" if order.payment_term_days else "Contado"),
                 ("Moneda", order.currency), ("Su orden de compra", order.client_ref)],
        "legal": "Precios en la moneda indicada. Los impuestos se desglosan conforme a las disposiciones fiscales vigentes.",
    })


@portal_required
def invoices(request):
    tab = request.GET.get("estado", "todas")
    qs = _invoices(request)
    if tab == "abiertas":
        qs = qs.filter(kind="out_invoice", status="posted", amount_residual__gt=0)
    elif tab == "pagadas":
        qs = qs.filter(status="paid")
    return render(request, "portal/invoices.html", _ctx(request, "portal:invoices", page=paginate(request, qs), tab=tab))


@portal_required
def invoice_detail(request, pk):
    inv = get_object_or_404(_invoices(request), pk=pk)
    return render(request, "portal/invoice.html", _ctx(
        request, "portal:invoices", inv=inv, steps=invoice_steps(inv),
        lines=inv.lines.select_related("product").prefetch_related("taxes"),
        allocations=inv.allocations.filter(payment__status="posted").select_related("payment"),
    ))


@portal_required
def invoice_xml(request, pk):
    inv = get_object_or_404(_invoices(request), pk=pk)
    response = HttpResponse(cfdi.build_invoice_xml(inv), content_type="application/xml; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{Company.get().rfc}_{inv.number}.xml"'
    return response


@portal_required
def invoice_print(request, pk):
    inv = get_object_or_404(_invoices(request).select_related("partner"), pk=pk)
    return render(request, "print/document.html", {**print_context(inv), "back": ("portal:invoice", inv.pk)})


@portal_required
def payments(request):
    qs = _payments(request).select_related("bank_account").prefetch_related("allocations__invoice")
    return render(request, "portal/payments.html", _ctx(request, "portal:payments", page=paginate(request, qs)))


@portal_required
def payment_xml(request, pk):
    payment = get_object_or_404(_payments(request), pk=pk)
    if not payment.cfdi_uuid:
        raise Http404
    response = HttpResponse(cfdi.build_payment_xml(payment), content_type="application/xml; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{Company.get().rfc}_{payment.number}.xml"'
    return response


app_name = "portal"
urlpatterns = [
    path("", home, name="home"),
    path("pedidos/", orders, name="orders"),
    path("pedidos/<int:pk>/", order_detail, name="order"),
    path("pedidos/<int:pk>/imprimir/", order_print, name="order_print"),
    path("facturas/", invoices, name="invoices"),
    path("facturas/<int:pk>/", invoice_detail, name="invoice"),
    path("facturas/<int:pk>/xml/", invoice_xml, name="invoice_xml"),
    path("facturas/<int:pk>/imprimir/", invoice_print, name="invoice_print"),
    path("pagos/", payments, name="payments"),
    path("pagos/<int:pk>/xml/", payment_xml, name="payment_xml"),
]
