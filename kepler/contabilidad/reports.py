"""Reportes financieros y fiscales. Todos se calculan en vivo a partir de las pólizas.

Las pólizas canceladas y sus reversas se incluyen siempre: juntas suman cero,
así que el saldo es correcto y el rastro queda completo.
"""
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from xml.etree import ElementTree as ET

from django.core.exceptions import ValidationError
from django.db.models import F, Sum

from core.models import D0, Company, q2

from .models import Account, JournalLine
from .services import create_entry
from .services import line as jl

IVA_REF = "DET-IVA-"


def month_range(year, month):
    first = date(year, month, 1)
    nxt = date(year + (month == 12), month % 12 + 1, 1)
    return first, nxt - timedelta(days=1)


def money(value):
    """Dos decimales y sin cero negativo (SQLite devuelve sumas con escala larga)."""
    return q2(value or 0) + D0


def _pair(qs):
    agg = qs.aggregate(d=Sum("debit"), c=Sum("credit"))
    return money(agg["d"]), money(agg["c"])


def _sums(**filters):
    """{account_id: (debe, haber)} de los movimientos que cumplen el filtro."""
    rows = JournalLine.objects.filter(**filters).values("account_id").annotate(d=Sum("debit"), c=Sum("credit"))
    return {r["account_id"]: (money(r["d"]), money(r["c"])) for r in rows}


def account_balance(code, as_of=None, date_from=None):
    """Saldo de una cuenta de detalle con el signo de su naturaleza."""
    account = Account.objects.get(code=code)
    filters = {"account": account}
    if as_of:
        filters["entry__date__lte"] = as_of
    if date_from:
        filters["entry__date__gte"] = date_from
    return money(account.balance_of(*_pair(JournalLine.objects.filter(**filters))))


# --------------------------------------------------------------- balanza
def trial_balance(date_from, date_to, hide_empty=True):
    """Balanza de comprobación con acumulación a cuentas de mayor."""
    accounts = list(Account.objects.all())
    by_id = {a.pk: a for a in accounts}
    opening = _sums(entry__date__lt=date_from)
    period = _sums(entry__date__gte=date_from, entry__date__lte=date_to)
    data = {a.pk: {"open": D0, "debit": D0, "credit": D0} for a in accounts}
    for a in accounts:
        if a.is_group:
            continue
        od, oc = opening.get(a.pk, (D0, D0))
        pd, pc = period.get(a.pk, (D0, D0))
        node = a
        while node is not None:
            row = data[node.pk]
            row["open"] += od - oc
            row["debit"] += pd
            row["credit"] += pc
            node = by_id.get(node.parent_id)
    rows, totals = [], {"open_d": D0, "open_c": D0, "debit": D0, "credit": D0, "close_d": D0, "close_c": D0}
    for a in accounts:
        row = data[a.pk]
        close = row["open"] + row["debit"] - row["credit"]
        if hide_empty and not (row["open"] or row["debit"] or row["credit"]):
            continue
        sign = 1 if a.nature == "D" else -1
        rows.append({"account": a, "opening": row["open"] * sign, "debit": row["debit"], "credit": row["credit"],
                     "closing": close * sign, "open_raw": row["open"], "close_raw": close})
        if not a.is_group:
            totals["debit"] += row["debit"]
            totals["credit"] += row["credit"]
            totals["open_d" if row["open"] >= 0 else "open_c"] += abs(row["open"])
            totals["close_d" if close >= 0 else "close_c"] += abs(close)
    return {"rows": rows, "totals": totals, "date_from": date_from, "date_to": date_to}


# ------------------------------------------------------ estado de resultados
def _result_rows(date_from, date_to):
    """Importes de cuentas de resultados (ingresos en positivo, costos y gastos en positivo)."""
    sums = _sums(entry__date__gte=date_from, entry__date__lte=date_to,
                 account__type__in=("ingreso", "costo", "gasto"))
    out = []
    for a in Account.objects.filter(pk__in=sums.keys()):
        d, c = sums[a.pk]
        amount = (c - d) if a.type == "ingreso" else (d - c)
        if amount:
            out.append((a, amount))
    return out


def income_statement(date_from, date_to):
    rows = _result_rows(date_from, date_to)

    def section(pred):
        items = sorted(((a, amt) for a, amt in rows if pred(a)), key=lambda x: x[0].code)
        return {"items": [{"account": a, "amount": amt} for a, amt in items], "total": sum((amt for _, amt in items), D0)}

    ingresos = section(lambda a: a.type == "ingreso" and a.code.startswith("4"))
    costos = section(lambda a: a.type == "costo")
    gastos = section(lambda a: a.type == "gasto" and not a.code.startswith("7"))
    fin_pos = section(lambda a: a.type == "ingreso" and a.code.startswith("7"))
    fin_neg = section(lambda a: a.type == "gasto" and a.code.startswith("7"))
    bruta = ingresos["total"] - costos["total"]
    operacion = bruta - gastos["total"]
    financiero = fin_pos["total"] - fin_neg["total"]
    neta = operacion + financiero
    base = ingresos["total"] or Decimal("1")

    def pct(value):
        return q2(value * 100 / base) if ingresos["total"] else None

    return {
        "date_from": date_from, "date_to": date_to,
        "ingresos": ingresos, "costos": costos, "gastos": gastos,
        "financieros": {"items": fin_pos["items"] + [{"account": i["account"], "amount": -i["amount"]} for i in fin_neg["items"]],
                        "total": financiero},
        "utilidad_bruta": bruta, "utilidad_operacion": operacion, "utilidad_neta": neta,
        "margen_bruto": pct(bruta), "margen_operacion": pct(operacion), "margen_neto": pct(neta),
    }


def net_income(date_from, date_to):
    total = D0
    for a, amount in _result_rows(date_from, date_to):
        total += amount if a.type == "ingreso" else -amount
    return total


# ------------------------------------------------------------ balance general
def balance_sheet(as_of):
    sums = _sums(entry__date__lte=as_of, account__type__in=("activo", "pasivo", "capital"))
    accounts = {a.pk: a for a in Account.objects.filter(pk__in=sums.keys())}

    def section(type_, prefixes=None):
        items = []
        for pk, (d, c) in sums.items():
            a = accounts[pk]
            if a.type != type_:
                continue
            if prefixes and not a.code.startswith(prefixes):
                continue
            amount = (d - c) if type_ == "activo" else (c - d)
            if amount:
                items.append({"account": a, "amount": amount})
        items.sort(key=lambda i: i["account"].code)
        return {"items": items, "total": sum((i["amount"] for i in items), D0)}

    circulante = section("activo", ("10", "11", "12", "13", "14"))
    fijo = section("activo", ("15", "16", "17", "18", "19"))
    pasivo = section("pasivo")
    capital = section("capital")
    year_start = date(as_of.year, 1, 1)
    anteriores = net_income(date(1900, 1, 1), year_start - timedelta(days=1))
    ejercicio = net_income(year_start, as_of)
    capital_total = capital["total"] + anteriores + ejercicio
    activo_total = circulante["total"] + fijo["total"]
    return {
        "as_of": as_of, "circulante": circulante, "fijo": fijo, "pasivo": pasivo, "capital": capital,
        "resultado_anteriores": anteriores, "resultado_ejercicio": ejercicio,
        "activo_total": activo_total, "pasivo_total": pasivo["total"], "capital_total": capital_total,
        "pasivo_capital_total": pasivo["total"] + capital_total,
        "cuadra": activo_total == pasivo["total"] + capital_total,
    }


# ---------------------------------------------------------------- libro mayor
def ledger(account, date_from, date_to):
    opening = money(account.balance_of(*_pair(JournalLine.objects.filter(account=account, entry__date__lt=date_from))))
    balance, rows, debit, credit = opening, [], D0, D0
    lines = (JournalLine.objects.filter(account=account, entry__date__gte=date_from, entry__date__lte=date_to)
             .select_related("entry", "partner").order_by("entry__date", "entry__id", "id"))
    for l in lines:
        balance += account.balance_of(l.debit, l.credit)
        debit += l.debit
        credit += l.credit
        rows.append({"line": l, "entry": l.entry, "balance": balance})
    return {"account": account, "opening": opening, "rows": rows, "debit": debit, "credit": credit, "closing": balance,
            "date_from": date_from, "date_to": date_to}


# ------------------------------------------------------- antigüedad de saldos
BUCKETS = [("current", "Por vencer"), ("b30", "1 a 30"), ("b60", "31 a 60"), ("b90", "61 a 90"), ("b90p", "Más de 90")]


def aging(kind, as_of):
    """Antigüedad de cuentas por cobrar (kind='out_invoice') o por pagar ('in_invoice'), en MXN."""
    from facturacion.models import Invoice

    partners = {}
    totals = {k: D0 for k, _ in BUCKETS} | {"total": D0}
    invoices = Invoice.objects.filter(kind=kind, status="posted", amount_residual__gt=0).select_related("partner")
    for inv in invoices.order_by("due_date"):
        days = (as_of - (inv.due_date or inv.date)).days
        bucket = "current" if days <= 0 else "b30" if days <= 30 else "b60" if days <= 60 else "b90" if days <= 90 else "b90p"
        amount = inv.residual_mxn
        row = partners.setdefault(inv.partner_id, {"partner": inv.partner, "invoices": [], "total": D0, **{k: D0 for k, _ in BUCKETS}})
        row[bucket] += amount
        row["total"] += amount
        row["invoices"].append({"invoice": inv, "days": days, "bucket": bucket, "amount": amount})
        totals[bucket] += amount
        totals["total"] += amount
    rows = sorted(partners.values(), key=lambda r: -r["total"])
    overdue = totals["total"] - totals["current"]
    return {"rows": rows, "totals": totals, "overdue": overdue, "as_of": as_of, "buckets": BUCKETS, "kind": kind}


# ------------------------------------------------------ IVA, flujo de efectivo
def _movement(code, first, last, sign):
    account = Account.objects.get(code=code)
    d, c = _pair(JournalLine.objects.filter(account=account, entry__date__gte=first, entry__date__lte=last)
                 .exclude(entry__reference__startswith=IVA_REF))
    return money(sign * (d - c))


def _allocations(kind, first, last):
    from facturacion.models import PaymentAllocation

    return (PaymentAllocation.objects
            .filter(payment__kind=kind, payment__status="posted", payment__date__gte=first, payment__date__lte=last)
            .select_related("payment", "invoice", "invoice__partner").order_by("payment__date", "id"))


def _tax_detail(kind, first, last):
    """Base e impuesto efectivamente cobrado o pagado en el periodo, por tasa y por contacto."""
    by_tax, by_partner = {}, {}
    for alloc in _allocations(kind, first, last):
        inv, pay = alloc.invoice, alloc.payment
        if not inv.total:
            continue
        frac = alloc.amount / inv.total
        rate = inv.exchange_rate or Decimal("1")
        prow = by_partner.setdefault(inv.partner_id, {
            "partner": inv.partner, "base16": D0, "base8": D0, "base0": D0, "exento": D0,
            "iva": D0, "ret_iva": D0, "ret_isr": D0, "paid": D0,
        })
        prow["paid"] += q2(alloc.amount * pay.exchange_rate)
        taxed = D0
        for g in inv.tax_breakdown():
            tax = g["tax"]
            base, amount = q2(g["base"] * frac * rate), q2(g["amount"] * frac * rate)
            if tax.is_retention:
                prow["ret_isr" if tax.sat_impuesto == "001" else "ret_iva"] += amount
                continue
            if tax.sat_impuesto != "002":
                continue
            trow = by_tax.setdefault(tax.pk, {"tax": tax, "base": D0, "amount": D0})
            trow["base"] += base
            trow["amount"] += amount
            taxed += base
            if tax.tipo_factor == "Exento":
                prow["exento"] += base
            elif tax.rate == Decimal("0.16"):
                prow["base16"] += base
            elif tax.rate == Decimal("0.08"):
                prow["base8"] += base
            else:
                prow["base0"] += base
            prow["iva"] += amount
    return sorted(by_tax.values(), key=lambda r: -r["tax"].rate), sorted(by_partner.values(), key=lambda r: -r["paid"])


def iva_report(year, month):
    """IVA del mes en flujo de efectivo: lo cobrado contra lo pagado."""
    first, last = month_range(year, month)
    causado = _movement("208.01", first, last, -1)
    acreditable = _movement("118.01", first, last, 1)
    retenido = _movement("216.10", first, last, -1)
    ventas, _ = _tax_detail("inbound", first, last)
    compras, _ = _tax_detail("outbound", first, last)
    det_ventas = sum((r["amount"] for r in ventas), D0)
    det_compras = sum((r["amount"] for r in compras), D0)
    saldo = causado - acreditable
    settled = JournalLine.objects.filter(entry__reference=f"{IVA_REF}{year}{month:02d}", entry__status="posted").exists()
    return {
        "year": year, "month": month, "first": first, "last": last,
        "causado": causado, "acreditable": acreditable, "retenido": retenido, "saldo": saldo,
        "a_cargo": max(saldo, D0), "a_favor": max(-saldo, D0),
        "ventas": ventas, "compras": compras,
        "otros_causado": causado - det_ventas, "otros_acreditable": acreditable - det_compras,
        "pendiente_cobro": account_balance("209.01", last), "pendiente_pago": account_balance("119.01", last),
        "settled": settled,
    }


def settle_iva(year, month, user=None):
    """Póliza de determinación mensual: cancela IVA cobrado contra acreditable pagado."""
    first, last = month_range(year, month)
    ref = f"{IVA_REF}{year}{month:02d}"
    if JournalLine.objects.filter(entry__reference=ref, entry__status="posted").exists():
        raise ValidationError("El IVA de este mes ya se determinó. Cancela la póliza para repetirlo.")
    causado = account_balance("208.01", last)
    acreditable = account_balance("118.01", last)
    if not causado and not acreditable:
        return None
    get = lambda code: Account.objects.get(code=code)
    lines = [jl(get("208.01"), debit=causado, description="IVA trasladado cobrado del periodo"),
             jl(get("118.01"), credit=acreditable, description="IVA acreditable pagado del periodo")]
    diff = causado - acreditable
    if diff > 0:
        favor = min(diff, max(account_balance("113.01", last), D0))
        lines.append(jl(get("113.01"), credit=favor, description="Acreditamiento de saldo a favor"))
        lines.append(jl(get("213.01"), credit=diff - favor, description="IVA a cargo del periodo"))
    elif diff < 0:
        lines.append(jl(get("113.01"), debit=-diff, description="Saldo a favor del periodo"))
    return create_entry("D", last, f"Determinación de IVA de {month:02d}/{year}", lines, user=user, reference=ref)


def diot(year, month):
    """Auxiliar de la DIOT: operaciones con proveedores efectivamente pagadas en el mes."""
    first, last = month_range(year, month)
    _, rows = _tax_detail("outbound", first, last)
    keys = ("base16", "base8", "base0", "exento", "iva", "ret_iva", "ret_isr", "paid")
    totals = {k: sum((r[k] for r in rows), D0) for k in keys}
    return {"rows": rows, "totals": totals, "year": year, "month": month, "first": first, "last": last}


# ------------------------------------------------------------------- ventas
def _posted_lines(date_from, date_to):
    from facturacion.models import InvoiceLine

    return InvoiceLine.objects.filter(
        invoice__kind__in=("out_invoice", "out_refund"), invoice__status__in=("posted", "paid"),
        invoice__date__gte=date_from, invoice__date__lte=date_to,
    )


def sales_by_customer(date_from, date_to):
    rows = defaultdict(lambda: {"amount": D0, "count": set()})
    for l in _posted_lines(date_from, date_to).select_related("invoice", "invoice__partner"):
        inv = l.invoice
        sign = -1 if inv.is_refund else 1
        row = rows[inv.partner]
        row["amount"] += sign * inv.mxn(l.subtotal)
        if not inv.is_refund:
            row["count"].add(inv.pk)
    total = sum((r["amount"] for r in rows.values()), D0)
    out = [{"partner": p, "amount": r["amount"], "count": len(r["count"]),
            "share": q2(r["amount"] * 100 / total) if total else D0} for p, r in rows.items()]
    return {"rows": sorted(out, key=lambda r: -r["amount"]), "total": total}


def sales_by_product(date_from, date_to):
    rows = defaultdict(lambda: {"amount": D0, "qty": D0, "cost": D0})
    for l in _posted_lines(date_from, date_to).filter(invoice__kind="out_invoice").select_related("invoice", "product"):
        key = l.product if l.product_id else None
        row = rows[key]
        row["amount"] += l.invoice.mxn(l.subtotal)
        row["qty"] += l.qty
        if l.product_id and l.product.is_storable:
            row["cost"] += q2(l.qty * l.product.cost)
    total = sum((r["amount"] for r in rows.values()), D0)
    out = []
    for product, r in rows.items():
        margin = r["amount"] - r["cost"] if (product and product.is_storable) else None
        out.append({"product": product, "amount": r["amount"], "qty": r["qty"], "margin": margin,
                    "margin_pct": q2(margin * 100 / r["amount"]) if (margin is not None and r["amount"]) else None,
                    "share": q2(r["amount"] * 100 / total) if total else D0})
    return {"rows": sorted(out, key=lambda r: -r["amount"]), "total": total}


def invoiced_total(date_from, date_to):
    """Ventas facturadas netas de notas de crédito, sin impuestos, en MXN."""
    from facturacion.models import Invoice

    total = D0
    qs = Invoice.objects.filter(kind__in=("out_invoice", "out_refund"), status__in=("posted", "paid"),
                                date__gte=date_from, date__lte=date_to)
    for row in qs.values("kind").annotate(s=Sum(F("subtotal") * F("exchange_rate"))):
        total += q2(row["s"] or 0) * (-1 if row["kind"] == "out_refund" else 1)
    return total


def sales_by_month(months, today):
    """Ventas facturadas de los últimos `months` meses cerrados más el mes en curso."""
    out = []
    y, m = today.year, today.month
    for i in range(months - 1, -1, -1):
        yy, mm = y + (m - 1 - i) // 12, (m - 1 - i) % 12 + 1
        first, last = month_range(yy, mm)
        out.append({"first": first, "last": min(last, today), "partial": last > today,
                    "amount": invoiced_total(first, min(last, today))})
    return out


# -------------------------------------------------- contabilidad electrónica
NS_CATALOGO = "http://www.sat.gob.mx/esquemas/ContabilidadE/1_3/CatalogoCuentas"
NS_BALANZA = "http://www.sat.gob.mx/esquemas/ContabilidadE/1_3/BalanzaComprobacion"


def _xml(root):
    ET.indent(root, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(root, encoding="unicode")


def catalogo_xml(year, month):
    company = Company.get()
    ET.register_namespace("catalogocuentas", NS_CATALOGO)
    root = ET.Element(f"{{{NS_CATALOGO}}}Catalogo", {"Version": "1.3", "RFC": company.rfc, "Mes": f"{month:02d}", "Anio": str(year)})
    for a in Account.objects.filter(active=True).select_related("parent"):
        attrs = {"CodAgrup": a.sat_code, "NumCta": a.code, "Desc": a.name[:400], "Nivel": str(a.level), "Natur": a.nature}
        if a.parent_id:
            attrs["SubCtaDe"] = a.parent.code
        ET.SubElement(root, f"{{{NS_CATALOGO}}}Ctas", attrs)
    return _xml(root)


def balanza_xml(year, month):
    company = Company.get()
    first, last = month_range(year, month)
    ET.register_namespace("BCE", NS_BALANZA)
    root = ET.Element(f"{{{NS_BALANZA}}}Balanza", {"Version": "1.3", "RFC": company.rfc, "Mes": f"{month:02d}",
                                                  "Anio": str(year), "TipoEnvio": "N"})
    for row in trial_balance(first, last)["rows"]:
        ET.SubElement(root, f"{{{NS_BALANZA}}}Ctas", {
            "NumCta": row["account"].code, "SaldoIni": f"{row['opening']:.2f}", "Debe": f"{row['debit']:.2f}",
            "Haber": f"{row['credit']:.2f}", "SaldoFin": f"{row['closing']:.2f}",
        })
    return _xml(root)


# ---------------------------------------------------------------- integridad
def integrity(as_of):
    """Cruces entre auxiliares y contabilidad. Cada renglón debe dar diferencia cero."""
    from django.db.models import Count

    from facturacion.models import Invoice
    from inventario.models import Product

    from .models import JournalEntry

    def residual(kind):
        agg = Invoice.objects.filter(kind=kind, status="posted").aggregate(s=Sum(F("amount_residual") * F("exchange_rate")))
        return q2(agg["s"] or 0)

    unbalanced = 0
    for e in JournalEntry.objects.annotate(d=Sum("lines__debit"), c=Sum("lines__credit"), n=Count("lines")):
        if money(e.d) != money(e.c):
            unbalanced += 1
    stock_value = sum((p.stock_value for p in Product.objects.filter(kind="storable")), D0)
    bs = balance_sheet(as_of)
    ar = account_balance("105.01") + account_balance("105.02")
    ap = account_balance("201.01") + account_balance("201.02")
    checks = [
        ("Pólizas descuadradas", Decimal(unbalanced), D0),
        ("Clientes: contabilidad vs. saldos de facturas", ar, residual("out_invoice") - residual("out_refund")),
        ("Proveedores: contabilidad vs. saldos de facturas", ap, residual("in_invoice") - residual("in_refund")),
        ("Inventario: contabilidad vs. existencias × costo", account_balance("115.01"), stock_value),
        ("Activo vs. pasivo + capital", bs["activo_total"], bs["pasivo_capital_total"]),
    ]
    return [{"name": n, "books": a, "expected": b, "diff": a - b} for n, a, b in checks]
