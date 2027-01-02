from django import forms
from django.contrib import messages
from django.db.models import Q
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path
from django.utils import timezone

from contabilidad.models import BankAccount
from contactos.models import Partner
from core import sat
from core.lines import line_data, line_formset, partner_data, steps
from core.models import Company, history
from core.templatetags.kepler import fmt
from core.ui import KForm, KPlainForm, attempt, handle_note, module_required, paginate, save_with_lines

from . import cfdi, services
from .models import Invoice, InvoiceLine, Payment
from .pac import get_pac

SALE_FIELDS = ["partner", "date", "payment_term_days", "metodo_pago", "forma_pago", "uso_cfdi", "currency",
               "exchange_rate", "notes"]
PURCHASE_FIELDS = ["partner", "supplier_ref", "supplier_uuid", "date", "payment_term_days", "metodo_pago", "forma_pago",
                   "currency", "exchange_rate", "notes"]


class InvoiceForm(KForm):
    class Meta:
        model = Invoice
        fields = sorted(set(SALE_FIELDS + PURCHASE_FIELDS))

    def __init__(self, *args, kind="out_invoice", **kwargs):
        super().__init__(*args, **kwargs)
        selling = kind.startswith("out")
        wanted = SALE_FIELDS if selling else PURCHASE_FIELDS
        self.fields = {name: self.fields[name] for name in wanted}
        partners = Partner.objects.filter(active=True)
        self.fields["partner"].queryset = partners.filter(is_customer=True) if selling else partners.filter(is_supplier=True)
        self.fields["partner"].label = "Cliente" if selling else "Proveedor"
        self.fields["partner"].widget.attrs["data-partner"] = ""
        self.fields["payment_term_days"].widget.attrs["data-fill"] = "days"
        self.fields["currency"].widget.attrs["data-fill"] = "currency"
        if selling:
            self.fields["uso_cfdi"].widget.attrs["data-fill"] = "uso"
            self.fields["metodo_pago"].help_text = "PPD cuando se cobra después: la forma de pago queda en 99 y cada cobro genera su complemento."
        if kind.endswith("refund"):
            self.fields["partner"].disabled = True
            for name in ("payment_term_days", "metodo_pago"):
                self.fields.pop(name, None)


class PaymentForm(KPlainForm):
    amount = forms.DecimalField(label="Importe", max_digits=16, decimal_places=2, min_value=0)
    date = forms.DateField(label="Fecha")
    bank_account = forms.ModelChoiceField(label="Cuenta de banco o caja", queryset=BankAccount.objects.filter(active=True))
    forma_pago = forms.ChoiceField(label="Forma de pago", choices=[c for c in sat.FORMA_PAGO if c[0] != "99"])
    exchange_rate = forms.DecimalField(label="Tipo de cambio del día", max_digits=12, decimal_places=4, required=False)
    reference = forms.CharField(label="Referencia", max_length=120, required=False, help_text="Número de operación, cheque o SPEI.")


SaleLines = line_formset(Invoice, InvoiceLine, "sale")
PurchaseLines = line_formset(Invoice, InvoiceLine, "purchase")


def _side(inv_or_kind):
    kind = inv_or_kind if isinstance(inv_or_kind, str) else inv_or_kind.kind
    return "clientes" if kind.startswith("out") else "proveedores"


@module_required("facturacion")
def invoice_list(request, side="clientes"):
    tab = request.GET.get("estado", "todas")
    q = request.GET.get("q", "").strip()
    kinds = ("out_invoice", "out_refund") if side == "clientes" else ("in_invoice", "in_refund")
    qs = Invoice.objects.filter(kind__in=kinds).select_related("partner")
    today = timezone.localdate()
    open_qs = qs.filter(status="posted", amount_residual__gt=0).exclude(kind__endswith="refund")
    filters = {
        "borradores": qs.filter(status="draft"), "abiertas": open_qs, "vencidas": open_qs.filter(due_date__lt=today),
        "pagadas": qs.filter(status="paid"), "canceladas": qs.filter(status="cancelled"),
    }
    counts = {"vencidas": filters["vencidas"].count(), "borradores": filters["borradores"].count()}
    qs = filters.get(tab, qs)
    if q:
        qs = qs.filter(Q(number__icontains=q) | Q(partner__name__icontains=q) | Q(supplier_ref__icontains=q)
                       | Q(cfdi_uuid__icontains=q))
    return render(request, "facturacion/list.html", {"page": paginate(request, qs), "tab": tab, "q": q, "side": side,
                                                     "counts": counts})


def invoice_steps(inv):
    first = "Timbrada" if inv.is_sale else "Registrada"
    if inv.status == "cancelled":
        return steps([("Borrador", True), (first, True)], cancelled="Cancelada")
    posted = inv.status in ("posted", "paid")
    when = f" · {inv.date:%d/%m/%Y}" if posted else ""
    items = [("Borrador", True), (first + when, posted)]
    if inv.is_refund:
        items.append(("Aplicada", inv.status == "paid"))
        return steps(items)
    if inv.status == "posted" and inv.amount_residual < inv.total:
        items.append((f"Pago parcial · saldo {fmt(inv.amount_residual)}", True))
    if inv.is_overdue:
        items.append((f"Vencida hace {inv.days_overdue} días", True))
    items.append(("Pagada", inv.status == "paid"))
    return steps(items)


@module_required("facturacion")
def invoice_detail(request, pk):
    inv = get_object_or_404(Invoice.objects.select_related("partner", "journal_entry", "sale_order", "purchase_order",
                                                           "origin_invoice"), pk=pk)
    if request.method == "POST":
        action, user = request.POST.get("accion"), request.user
        if handle_note(request, inv):
            pass
        elif action == "publicar":
            attempt(request, lambda: services.post_invoice(inv, user),
                    "Factura timbrada y contabilizada." if inv.is_sale else "Documento registrado y contabilizado.")
        elif action == "cancelar":
            attempt(request, lambda: services.cancel_invoice(inv, user, request.POST.get("motivo", "02")), "Documento cancelado.")
        elif action == "nota":
            nc = attempt(request, lambda: services.credit_note_from_invoice(inv, user))
            if nc:
                messages.success(request, "Nota de crédito en borrador por el total. Ajusta los conceptos y tímbrala.")
                return redirect("facturacion:edit", nc.pk)
        elif action == "eliminar":
            if attempt(request, lambda: services.delete_draft(inv) or True, "Borrador eliminado."):
                return redirect("facturacion:list" if inv.is_sale else "facturacion:suppliers")
        return redirect("facturacion:detail", inv.pk)
    entry_lines = inv.journal_entry.lines.select_related("account") if inv.journal_entry_id else []
    return render(request, "facturacion/detail.html", {
        "inv": inv, "lines": inv.lines.select_related("product").prefetch_related("taxes"), "steps": invoice_steps(inv),
        "allocations": inv.allocations.select_related("payment", "payment__bank_account"),
        "entry_lines": entry_lines, "credit_notes": inv.credit_notes.all(), "history": history(inv),
        "side": _side(inv), "is_fiscal": get_pac().is_fiscal, "cancel_reasons": sat.MOTIVO_CANCELACION,
    })


@module_required("facturacion")
def invoice_form(request, kind=None, pk=None):
    inv = get_object_or_404(Invoice, pk=pk) if pk else None
    if inv is not None:
        if inv.status != "draft":
            messages.info(request, "Un documento publicado ya no se edita. Cancélalo o emite una nota de crédito.")
            return redirect("facturacion:detail", inv.pk)
        kind = inv.kind
    if kind not in ("out_invoice", "in_invoice", "out_refund", "in_refund"):
        raise Http404
    from_order = bool(inv and (inv.sale_order_id or inv.purchase_order_id))
    initial = {"date": timezone.localdate()} if inv is None else {}
    form = InvoiceForm(request.POST or None, instance=inv, kind=kind, initial=initial)
    Lines = SaleLines if kind.startswith("out") else PurchaseLines
    formset = None if from_order else Lines(request.POST or None, instance=inv or Invoice(kind=kind))
    if request.method == "POST" and form.is_valid() and (formset is None or formset.is_valid()):
        if formset is None:
            inv = form.save()
            inv.recompute()
        else:
            def before(obj):
                if not obj.pk:
                    obj.kind, obj.created_by = kind, request.user
            inv = save_with_lines(form, formset, before)
            for l in inv.lines.select_related("product"):
                if l.product_id and l.sat_code == "01010101":
                    l.sat_code = l.product.sat_code
                    l.save(update_fields=["sat_code"])
        messages.success(request, "Borrador guardado.")
        return redirect("facturacion:detail", inv.pk)
    return render(request, "facturacion/form.html", {
        "form": form, "formset": formset, "inv": inv, "kind": kind, "side": _side(kind), "from_order": from_order,
        "lines": inv.lines.select_related("product").prefetch_related("taxes") if from_order else None,
        "line_data": line_data(), "partner_data": partner_data(kind.startswith("out")),
        "mode": "sale" if kind.startswith("out") else "purchase", "kind_label": dict(Invoice.KIND)[kind],
    })


@module_required("facturacion")
def payment_new(request, pk):
    inv = get_object_or_404(Invoice.objects.select_related("partner"), pk=pk)
    if inv.status != "posted" or inv.is_refund:
        messages.info(request, "Sólo se registran pagos sobre facturas vigentes.")
        return redirect("facturacion:detail", inv.pk)
    foreign = inv.currency != "MXN"
    initial = {"amount": inv.amount_residual, "date": timezone.localdate(),
               "forma_pago": inv.partner.forma_pago if inv.partner.forma_pago != "99" else "03",
               "bank_account": BankAccount.objects.filter(active=True, is_cash=False, currency=inv.currency).first()
               or BankAccount.objects.filter(active=True, is_cash=False).first(),
               "exchange_rate": inv.exchange_rate if foreign else None}
    form = PaymentForm(request.POST or None, initial=initial)
    if not foreign:
        form.fields.pop("exchange_rate")
    if request.method == "POST" and form.is_valid():
        d = form.cleaned_data
        payment = attempt(request, lambda: services.register_payment(
            inv, d["amount"], d["date"], d["bank_account"], d["forma_pago"], request.user,
            reference=d["reference"], exchange_rate=d.get("exchange_rate"),
        ))
        if payment:
            extra = " Se generó el complemento de recepción de pagos." if payment.cfdi_uuid else ""
            messages.success(request, f"{'Cobro' if inv.is_sale else 'Pago'} {payment.number} registrado.{extra}")
            return redirect("facturacion:detail", inv.pk)
    return render(request, "facturacion/payment_form.html", {"form": form, "inv": inv, "side": _side(inv)})


@module_required("facturacion")
def invoice_xml(request, pk):
    inv = get_object_or_404(Invoice, pk=pk)
    if not inv.is_sale or inv.status == "draft":
        raise Http404
    response = HttpResponse(cfdi.build_invoice_xml(inv), content_type="application/xml; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{Company.get().rfc}_{inv.number}.xml"'
    return response


def print_context(inv):
    sale = inv.is_sale
    fiscal = []
    if sale and inv.status != "draft":
        fiscal = [("Folio fiscal", inv.cfdi_uuid), ("Tipo de comprobante", f"{inv.tipo_comprobante} · {'Egreso' if inv.is_refund else 'Ingreso'}"),
                  ("Lugar de expedición", Company.get().zip_code), ("Exportación", "01 · No aplica")]
    return {
        "doc": inv, "partner": inv.partner, "lines": inv.lines.select_related("product").prefetch_related("taxes"),
        "title": inv.get_kind_display(), "party_label": "Receptor" if sale else "Emisor (proveedor)", "show_sat": True,
        "chips": ["CFDI 4.0"] + ([] if get_pac().is_fiscal else ["Sin validez fiscal"]) if sale else [],
        "meta": [("Fecha", inv.date.strftime("%d/%m/%Y")), ("Vencimiento", inv.due_date.strftime("%d/%m/%Y") if inv.due_date else ""),
                 ("Método de pago", inv.get_metodo_pago_display()), ("Forma de pago", inv.get_forma_pago_display()),
                 ("Uso del CFDI", inv.get_uso_cfdi_display() if sale else ""), ("Moneda", inv.currency),
                 ("Folio del proveedor", inv.supplier_ref)],
        "fiscal": fiscal,
        "legal": ("Representación impresa de un CFDI 4.0 generado en modo demostración. No está timbrado por un PAC y "
                  "no tiene validez fiscal." if sale and not get_pac().is_fiscal else
                  "Este documento es una representación impresa de un CFDI." if sale else
                  "Registro interno de un comprobante recibido."),
    }


@module_required("facturacion")
def invoice_print(request, pk):
    inv = get_object_or_404(Invoice.objects.select_related("partner"), pk=pk)
    return render(request, "print/document.html", {**print_context(inv), "back": ("facturacion:detail", inv.pk)})


# ------------------------------------------------------------ cobros y pagos
@module_required("facturacion")
def payment_list(request):
    tab = request.GET.get("tipo", "todos")
    q = request.GET.get("q", "").strip()
    qs = Payment.objects.select_related("partner", "bank_account").prefetch_related("allocations__invoice")
    if tab == "cobros":
        qs = qs.filter(kind="inbound")
    elif tab == "pagos":
        qs = qs.filter(kind="outbound")
    if q:
        qs = qs.filter(Q(number__icontains=q) | Q(partner__name__icontains=q) | Q(reference__icontains=q))
    return render(request, "facturacion/payments.html", {"page": paginate(request, qs, 30), "tab": tab, "q": q})


@module_required("facturacion")
def payment_detail(request, pk):
    payment = get_object_or_404(Payment.objects.select_related("partner", "bank_account", "journal_entry"), pk=pk)
    if request.method == "POST" and request.POST.get("accion") == "cancelar":
        attempt(request, lambda: services.cancel_payment(payment, request.user), "Pago cancelado. El saldo volvió a la factura.")
        return redirect("pagos:detail", payment.pk)
    return render(request, "facturacion/payment_detail.html", {
        "payment": payment, "allocations": payment.allocations.select_related("invoice"),
        "entry_lines": payment.journal_entry.lines.select_related("account") if payment.journal_entry_id else [],
    })


@module_required("facturacion")
def payment_xml(request, pk):
    payment = get_object_or_404(Payment, pk=pk)
    if not payment.cfdi_uuid:
        raise Http404
    response = HttpResponse(cfdi.build_payment_xml(payment), content_type="application/xml; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{Company.get().rfc}_{payment.number}.xml"'
    return response


app_name = "facturacion"
urlpatterns = [
    path("", invoice_list, {"side": "clientes"}, name="list"),
    path("proveedores/", invoice_list, {"side": "proveedores"}, name="suppliers"),
    path("nueva/<str:kind>/", invoice_form, name="new"),
    path("<int:pk>/", invoice_detail, name="detail"),
    path("<int:pk>/editar/", invoice_form, name="edit"),
    path("<int:pk>/pago/", payment_new, name="pay"),
    path("<int:pk>/xml/", invoice_xml, name="xml"),
    path("<int:pk>/imprimir/", invoice_print, name="print"),
]
