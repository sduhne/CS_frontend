"""Datos del tablero: cifras del periodo, gráfica de ventas, embudo y pendientes."""
from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, Sum

from contabilidad import reports
from contabilidad.models import BankAccount
from crm.models import Opportunity, Stage
from facturacion.models import Invoice

from .models import D0, q2
from .templatetags.kepler import MESES, fmt

PERIODS = {"30d": ("30 días", 30), "90d": ("90 días", 90), "12m": ("12 meses", 365)}


def _nice_ceiling(value):
    """Tope de escala redondo (1, 2, 2.5, 5 × 10^n) por encima del valor."""
    value = float(value)
    if value <= 0:
        return 1.0
    power = 10 ** (len(str(int(value))) - 1)
    for step in (1, 2, 2.5, 5, 10):
        if value <= step * power:
            return step * power
    return 10 * power


def sales_chart(today, months=6):
    """Geometría de la gráfica de columnas (meses cerrados), lista para dibujar en SVG."""
    data = [m for m in reports.sales_by_month(months + 1, today) if not m["partial"]][-months:]
    if not data:
        return None
    left, right, top, base = 52, 548, 28, 180
    peak = max((m["amount"] for m in data), default=D0)
    ceiling = _nice_ceiling(peak / 1000) * 1000
    slot = (right - left) / len(data)
    width = 24
    bars = []
    for i, m in enumerate(data):
        height = float(m["amount"]) / ceiling * (base - top) if ceiling else 0
        x = left + slot * i + slot / 2 - width / 2
        y = base - height
        if height >= 8:
            path = f"M{x:.1f} {base}V{y + 4:.1f}q0 -4 4 -4h{width - 8}q4 0 4 4V{base}Z"
        else:
            path = f"M{x:.1f} {base}V{y:.1f}h{width}V{base}Z"
        label = f"{MESES[m['first'].month - 1]} {m['first'].year}"
        bars.append({
            "path": path, "cx": f"{x + width / 2:.1f}", "label_y": f"{y - 8:.1f}", "slot_x": f"{left + slot * i:.1f}",
            "slot_w": f"{slot:.1f}", "month": MESES[m["first"].month - 1], "label": label,
            "amount": m["amount"], "thousands": fmt(m["amount"] / 1000, 0),
        })
    ticks = [{"y": f"{base - (base - top) * f:.1f}", "text_y": f"{base - (base - top) * f + 4:.1f}",
              "label": fmt(Decimal(str(ceiling * f / 1000)), 0)} for f in (0, 0.5, 1)]
    summary = ", ".join(f"{b['label']}: {b['thousands']}" for b in bars)
    return {"bars": bars, "ticks": ticks, "last": bars[-1], "left": left, "right": right, "top": top, "base": base,
            "summary": summary}


def funnel():
    rows = []
    stages = Stage.objects.filter(is_won=False)
    data = {r["stage_id"]: r for r in Opportunity.objects.filter(status="open").values("stage_id")
            .annotate(n=Count("id"), total=Sum("expected_revenue"))}
    peak = max((r["total"] or D0 for r in data.values()), default=D0)
    for stage in stages:
        r = data.get(stage.pk, {"n": 0, "total": D0})
        total = r["total"] or D0
        rows.append({"stage": stage, "count": r["n"], "total": total,
                     "width": round(float(total / peak * 100), 1) if peak else 0})
    return {"rows": rows, "total": sum((r["total"] for r in rows), D0), "count": sum(r["count"] for r in rows)}


def build(profile, period_key, today):
    label, days = PERIODS.get(period_key, PERIODS["30d"])
    start = today - timedelta(days=days - 1)
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=days - 1)
    ctx = {"period": period_key if period_key in PERIODS else "30d", "period_label": label,
           "periods": [(k, v[0]) for k, v in PERIODS.items()], "start": start}
    money = profile.can("facturacion")
    if money:
        sales = reports.invoiced_total(start, today)
        before = reports.invoiced_total(prev_start, prev_end)
        ctx["sales"] = sales
        ctx["sales_delta"] = q2((sales - before) * 100 / before) if before else None
        ar = reports.aging("out_invoice", today)
        ap = reports.aging("in_invoice", today)
        overdue = [i for r in ar["rows"] for i in r["invoices"] if i["days"] > 0]
        week = today + timedelta(days=7)
        ap_week = sum((i["amount"] for r in ap["rows"] for i in r["invoices"]
                       if i["invoice"].due_date and i["invoice"].due_date <= week), D0)
        ctx.update({"ar_total": ar["totals"]["total"], "ar_overdue": ar["overdue"], "ar_overdue_count": len(overdue),
                    "ap_total": ap["totals"]["total"], "ap_week": ap_week})
        open_invoices = list(Invoice.objects.filter(kind="out_invoice", status="posted", amount_residual__gt=0)
                             .select_related("partner").order_by("due_date", "id")[:6])
        ctx["receivables"] = open_invoices
        ctx["chart"] = sales_chart(today)
    if profile.can("contabilidad"):
        banks = list(BankAccount.objects.filter(active=True).select_related("account"))
        ctx["bank_total"] = sum((reports.account_balance(b.account.code) for b in banks), D0)
        ctx["bank_count"] = len(banks)
        last_month_end = today.replace(day=1) - timedelta(days=1)
        ctx["iva"] = reports.iva_report(last_month_end.year, last_month_end.month)
    if profile.can("crm"):
        ctx["funnel"] = funnel()
    return ctx
