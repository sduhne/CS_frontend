import csv
from datetime import date, timedelta

from django import forms
from django.contrib import messages
from django.core.exceptions import ValidationError
from django.db.models import Q
from django.forms import formset_factory
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone

from contactos.models import Partner
from core.models import Company
from core.templatetags.kepler import MESES_LARGOS
from core.ui import KForm, KPlainForm, attempt, module_required, paginate

from . import reports
from .models import Account, BankAccount, JournalEntry
from .services import create_entry, reverse_entry
from .services import line as jl


# ------------------------------------------------------------------ pólizas
class EntryForm(KPlainForm):
    kind = forms.ChoiceField(label="Tipo", choices=JournalEntry.KIND, initial="D")
    date = forms.DateField(label="Fecha")
    concept = forms.CharField(label="Concepto", max_length=300)
    reference = forms.CharField(label="Referencia", max_length=60, required=False)


class EntryLineForm(KPlainForm):
    account = forms.ModelChoiceField(label="Cuenta", queryset=Account.objects.filter(is_group=False, active=True))
    description = forms.CharField(label="Concepto", max_length=300, required=False)
    debit = forms.DecimalField(label="Debe", max_digits=16, decimal_places=2, min_value=0, required=False)
    credit = forms.DecimalField(label="Haber", max_digits=16, decimal_places=2, min_value=0, required=False)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for name, f in self.fields.items():
            f.widget.attrs["aria-label"] = f.label


EntryLines = formset_factory(EntryLineForm, extra=2, can_delete=True)


@module_required("contabilidad")
def entry_list(request):
    q = request.GET.get("q", "").strip()
    kind = request.GET.get("tipo", "")
    month = request.GET.get("mes", "")
    qs = JournalEntry.objects.all()
    if kind in ("I", "E", "D"):
        qs = qs.filter(kind=kind)
    if len(month) == 7 and month[4] == "-" and month.replace("-", "").isdigit():
        qs = qs.filter(date__year=int(month[:4]), date__month=int(month[5:]))
    if q:
        qs = qs.filter(Q(number__icontains=q) | Q(concept__icontains=q) | Q(reference__icontains=q))
    return render(request, "contabilidad/entries.html", {
        "page": paginate(request, qs, 40), "q": q, "kind": kind, "month": month, "months": month_options(), "tab": "entries",
    })


@module_required("contabilidad")
def entry_detail(request, pk):
    entry = get_object_or_404(JournalEntry, pk=pk)
    sources = list(entry.invoices.all()) + list(entry.payments.all())
    automatic = bool(sources) or entry.stock_moves.exists()
    if request.method == "POST" and request.POST.get("accion") == "cancelar":
        if automatic:
            messages.error(request, "Esta póliza la generó un documento. Cancela el documento y la póliza se revierte sola.")
        else:
            attempt(request, lambda: reverse_entry(entry, request.user), "Póliza cancelada con su póliza inversa.")
        return redirect("contabilidad:entry", entry.pk)
    lines = entry.lines.select_related("account", "partner")
    return render(request, "contabilidad/entry.html", {
        "entry": entry, "entry_lines": lines, "invoices": entry.invoices.all(), "payments": entry.payments.all(),
        "moves": entry.stock_moves.select_related("product"), "automatic": automatic,
        "reversals": entry.reversals.all(), "tab": "entries",
    })


@module_required("contabilidad")
def entry_new(request):
    form = EntryForm(request.POST or None, initial={"date": timezone.localdate()})
    formset = EntryLines(request.POST or None, prefix="lines")
    if request.method == "POST" and form.is_valid() and formset.is_valid():
        lines = [jl(d["account"], debit=d.get("debit") or 0, credit=d.get("credit") or 0, description=d.get("description", ""))
                 for d in formset.cleaned_data if d and not d.get("DELETE") and d.get("account")]
        data = form.cleaned_data
        entry = attempt(request, lambda: create_entry(data["kind"], data["date"], data["concept"], lines,
                                                      user=request.user, reference=data["reference"]))
        if entry:
            messages.success(request, f"Póliza {entry.number} registrada.")
            return redirect("contabilidad:entry", entry.pk)
    return render(request, "contabilidad/entry_form.html", {"form": form, "formset": formset, "tab": "entries"})


# ------------------------------------------------------------------ catálogo
class AccountForm(KForm):
    class Meta:
        model = Account
        fields = ["code", "name", "sat_code", "type", "nature", "parent", "is_group", "active"]
        widgets = {"code": forms.TextInput(attrs={"class": "mono"}), "sat_code": forms.TextInput(attrs={"class": "mono"})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["parent"].queryset = Account.objects.filter(is_group=True)
        self.fields["parent"].label = "Subcuenta de"
        self.fields["sat_code"].help_text = "Código agrupador del SAT (Anexo 24) al que se reporta esta cuenta."

    def clean(self):
        data = super().clean()
        if self.instance.pk and data.get("is_group") and self.instance.lines.exists():
            self.add_error("is_group", "La cuenta ya tiene movimientos: se queda como cuenta de detalle.")
        return data

    def save(self, commit=True):
        account = super().save(commit=False)
        account.level = (account.parent.level + 1) if account.parent_id else 1
        if commit:
            account.save()
        return account


@module_required("contabilidad")
def account_list(request):
    today = timezone.localdate()
    balanza = reports.trial_balance(date(today.year, 1, 1), today, hide_empty=False)
    return render(request, "contabilidad/accounts.html", {"rows": balanza["rows"], "tab": "accounts"})


@module_required("contabilidad")
def account_form(request, pk=None):
    account = get_object_or_404(Account, pk=pk) if pk else None
    form = AccountForm(request.POST or None, instance=account)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Cuenta guardada.")
        return redirect("contabilidad:accounts")
    return render(request, "contabilidad/account_form.html", {"form": form, "account": account, "tab": "accounts"})


@module_required("contabilidad")
def ledger(request):
    start, end = date_range(request)
    account = Account.objects.filter(pk=request.GET.get("cuenta") or 0, is_group=False).first()
    data = reports.ledger(account, start, end) if account else None
    return render(request, "contabilidad/ledger.html", {
        "accounts": Account.objects.filter(is_group=False), "account": account, "data": data, "start": start, "end": end,
        "tab": "ledger",
    })


@module_required("contabilidad")
def banks(request):
    rows = [{"bank": b, "balance": reports.account_balance(b.account.code)}
            for b in BankAccount.objects.select_related("account")]
    return render(request, "contabilidad/banks.html", {"rows": rows, "total": sum(r["balance"] for r in rows), "tab": "banks"})


# ---------------------------------------------------------- periodos y CSV
def last_closed_month(today=None):
    today = today or timezone.localdate()
    end = today.replace(day=1) - timedelta(days=1)
    return end.replace(day=1), end


def _parse(value, default):
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return default


def date_range(request, whole_year=True):
    """Periodo pedido en la URL. Por omisión, el ejercicio hasta el último mes cerrado."""
    first, last = last_closed_month()
    start = _parse(request.GET.get("desde"), date(last.year, 1, 1) if whole_year else first)
    end = _parse(request.GET.get("hasta"), last)
    if end < start:
        start, end = end, start
    return start, end


def month_options(count=14):
    first, _ = last_closed_month()
    out, y, m = [], timezone.localdate().year, timezone.localdate().month
    for _ in range(count):
        out.append({"value": f"{y}-{m:02d}", "label": f"{MESES_LARGOS[m - 1].capitalize()} {y}", "year": y, "month": m})
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return out


def selected_month(request):
    first, _ = last_closed_month()
    value = request.GET.get("periodo", "")
    try:
        year, month = int(value[:4]), int(value[5:7])
        date(year, month, 1)
    except ValueError:
        year, month = first.year, first.month
    if request.GET.get("anio") and request.GET.get("mes"):
        try:
            year, month = int(request.GET["anio"]), int(request.GET["mes"])
            date(year, month, 1)
        except ValueError:
            pass
    return year, month


def quick_ranges():
    today = timezone.localdate()
    first, last = last_closed_month(today)
    return [
        ("Mes anterior", first, last),
        (f"Ejercicio {last.year}", date(last.year, 1, 1), last),
        ("Mes en curso", today.replace(day=1), today),
        ("Últimos 12 meses", today - timedelta(days=364), today),
    ]


def csv_response(filename, header, rows):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response.write("\ufeff")
    writer = csv.writer(response)
    writer.writerow(header)
    writer.writerows(rows)
    return response


# ------------------------------------------------------------------ reportes
@module_required("reportes")
def report_index(request):
    return render(request, "reportes/index.html", {"checks": reports.integrity(timezone.localdate())})


@module_required("reportes")
def report_trial_balance(request):
    start, end = date_range(request, whole_year=False)
    data = reports.trial_balance(start, end)
    if request.GET.get("formato") == "csv":
        return csv_response(f"balanza_{start}_{end}.csv", ["Cuenta", "Nombre", "Saldo inicial", "Debe", "Haber", "Saldo final"],
                            [[r["account"].code, r["account"].name, r["opening"], r["debit"], r["credit"], r["closing"]]
                             for r in data["rows"]])
    return render(request, "reportes/balanza.html", {
        "data": data, "start": start, "end": end, "ranges": quick_ranges(), "csv": f"?desde={start}&hasta={end}&formato=csv",
    })


@module_required("reportes")
def report_income(request):
    start, end = date_range(request)
    return render(request, "reportes/resultados.html", {
        "data": reports.income_statement(start, end), "start": start, "end": end, "ranges": quick_ranges(),
    })


@module_required("reportes")
def report_balance(request):
    as_of = _parse(request.GET.get("al"), timezone.localdate())
    return render(request, "reportes/balance.html", {"data": reports.balance_sheet(as_of), "as_of": as_of})


@module_required("reportes")
def report_aging(request, side):
    kind = "out_invoice" if side == "cobrar" else "in_invoice"
    data = reports.aging(kind, timezone.localdate())
    if request.GET.get("formato") == "csv":
        rows = [[i["invoice"].partner.name, i["invoice"].number, i["invoice"].date, i["invoice"].due_date, i["days"], i["amount"]]
                for r in data["rows"] for i in r["invoices"]]
        return csv_response(f"antiguedad_{side}.csv", ["Contacto", "Folio", "Fecha", "Vence", "Días vencida", "Saldo MXN"], rows)
    return render(request, "reportes/antiguedad.html", {"data": data, "side": side, "csv": "?formato=csv"})


@module_required("reportes")
def report_iva(request):
    year, month = selected_month(request)
    if request.method == "POST":
        entry = attempt(request, lambda: reports.settle_iva(year, month, request.user))
        if entry and entry is not True:
            messages.success(request, f"IVA determinado en la póliza {entry.number}.")
        elif entry is True:
            messages.info(request, "No hay IVA cobrado ni pagado por determinar en este mes.")
        return redirect(f"{request.path}?periodo={year}-{month:02d}")
    return render(request, "reportes/iva.html", {
        "data": reports.iva_report(year, month), "months": month_options(), "current": f"{year}-{month:02d}",
        "can_settle": reports.month_range(year, month)[1] <= timezone.localdate(),
    })


@module_required("reportes")
def report_diot(request):
    year, month = selected_month(request)
    data = reports.diot(year, month)
    if request.GET.get("formato") == "csv":
        rows = [[r["partner"].tipo_tercero, r["partner"].tipo_operacion, r["partner"].rfc, r["partner"].name, r["base16"],
                 r["base8"], r["base0"], r["exento"], r["iva"], r["ret_iva"], r["ret_isr"]] for r in data["rows"]]
        return csv_response(f"diot_{year}_{month:02d}.csv",
                            ["Tipo de tercero", "Tipo de operación", "RFC", "Nombre", "Base 16%", "Base 8%", "Base 0%",
                             "Exento", "IVA pagado", "IVA retenido", "ISR retenido"], rows)
    current = f"{year}-{month:02d}"
    return render(request, "reportes/diot.html", {"data": data, "months": month_options(), "current": current,
                                                  "csv": f"?periodo={current}&formato=csv"})


@module_required("reportes")
def report_sales(request):
    start, end = date_range(request)
    return render(request, "reportes/ventas.html", {
        "customers": reports.sales_by_customer(start, end), "products": reports.sales_by_product(start, end),
        "start": start, "end": end, "ranges": quick_ranges(),
    })


@module_required("reportes")
def report_electronic(request):
    year, month = selected_month(request)
    kind = request.GET.get("archivo")
    if kind in ("catalogo", "balanza"):
        rfc = Company.get().rfc
        xml = reports.catalogo_xml(year, month) if kind == "catalogo" else reports.balanza_xml(year, month)
        suffix = "CT" if kind == "catalogo" else "BN"
        response = HttpResponse(xml, content_type="application/xml; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{rfc}{year}{month:02d}{suffix}.xml"'
        return response
    return render(request, "reportes/electronica.html", {"months": month_options(), "current": f"{year}-{month:02d}",
                                                        "year": year, "month": month})
