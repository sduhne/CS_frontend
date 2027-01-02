"""Inventario perpetuo con costo promedio y su póliza contable.

Recepción:  cargo a Inventario, abono a Mercancías recibidas por facturar.
Entrega:    cargo a Costo de ventas, abono a Inventario (al costo promedio).
Así el saldo contable de Inventario siempre coincide con existencias × costo.
"""
from collections import defaultdict
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from contabilidad.services import acc, create_entry
from contabilidad.services import line as jl
from core.models import D0, log, q2

from .models import StockMove

COST = Decimal("0.0001")


def _user(user):
    return user if (user and user.is_authenticated) else None


@transaction.atomic
def receive_purchase_order(po, user=None, date=None):
    if not po.can_receive:
        raise ValidationError("La orden no tiene productos pendientes de recibir.")
    date = date or timezone.localdate()
    total, moves = D0, []
    for l in po.lines.select_related("product"):
        product = l.product
        qty = l.qty - l.qty_received
        if not (product and product.is_storable) or qty <= 0:
            continue
        line_mxn = po.mxn(l.subtotal)
        unit_cost = (line_mxn / l.qty).quantize(COST)
        before = product.stock
        if before > 0:
            product.cost = ((before * product.cost + qty * unit_cost) / (before + qty)).quantize(COST)
        else:
            product.cost = unit_cost
        product.save(update_fields=["cost"])
        moves.append(StockMove(
            product=product, warehouse=po.warehouse, date=date, kind="in", qty=qty, unit_cost=unit_cost,
            reference=f"Recepción {po.number}", purchase_order=po, created_by=_user(user),
        ))
        total += q2(line_mxn * qty / l.qty)
        l.qty_received += qty
        l.save(update_fields=["qty_received"])
    entry = create_entry(
        "D", date, f"Recepción de {po.number} · {po.partner.name}",
        [jl(acc("inventario"), debit=total, description=f"Entrada {po.number}"),
         jl(acc("recibido_por_facturar"), credit=total, partner=po.partner, description=f"Entrada {po.number}")],
        user=user, reference=po.number,
    )
    for move in moves:
        move.journal_entry = entry
    StockMove.objects.bulk_create(moves)
    po.refresh_progress()
    log(po, user, f"Mercancía recibida en {po.warehouse.name}. Póliza {entry.number}.")
    return entry


@transaction.atomic
def deliver_sale_order(order, user=None, date=None):
    if not order.can_deliver:
        raise ValidationError("El pedido no tiene productos pendientes de entregar.")
    date = date or timezone.localdate()
    pending, needed = [], defaultdict(lambda: D0)
    for l in order.lines.select_related("product"):
        qty = l.qty - l.qty_delivered
        if l.product_id and l.product.is_storable and qty > 0:
            pending.append((l, qty))
            needed[l.product] += qty
    shortages = []
    for product, qty in needed.items():
        available = product.stock_in(order.warehouse)
        if available < qty:
            shortages.append(f"{product.name} (hay {available.normalize():f}, se piden {qty.normalize():f})")
    if shortages:
        raise ValidationError(f"Existencias insuficientes en {order.warehouse.name}: " + "; ".join(shortages) + ".")
    total, moves = D0, []
    for l, qty in pending:
        product = l.product
        moves.append(StockMove(
            product=product, warehouse=order.warehouse, date=date, kind="out", qty=-qty,
            unit_cost=product.cost, reference=f"Entrega {order.number}", sale_order=order, created_by=_user(user),
        ))
        total += q2(qty * product.cost)
        l.qty_delivered += qty
        l.save(update_fields=["qty_delivered"])
    entry = None
    if total > 0:
        entry = create_entry(
            "D", date, f"Costo de ventas de {order.number} · {order.partner.name}",
            [jl(acc("costo_ventas"), debit=total, description=f"Entrega {order.number}"),
             jl(acc("inventario"), credit=total, description=f"Salida {order.number}")],
            user=user, reference=order.number,
        )
        for move in moves:
            move.journal_entry = entry
    StockMove.objects.bulk_create(moves)
    order.refresh_progress()
    log(order, user, f"Pedido entregado desde {order.warehouse.name}." + (f" Póliza {entry.number}." if entry else ""))
    return entry


@transaction.atomic
def adjust_stock(product, warehouse, new_qty, user=None, reason="", date=None):
    if not product.is_storable:
        raise ValidationError("Sólo los productos almacenables llevan existencias.")
    date = date or timezone.localdate()
    product.refresh_from_db(fields=["cost"])  # el costo promedio pudo cambiar desde que se cargó
    new_qty = Decimal(new_qty)
    if new_qty < 0:
        raise ValidationError("La existencia no puede ser negativa.")
    diff = new_qty - product.stock_in(warehouse)
    if diff == 0:
        raise ValidationError("La existencia contada es igual a la registrada.")
    value = q2(abs(diff) * product.cost)
    entry = None
    if value > 0:
        concept = f"Ajuste de inventario {product.sku}" + (f" · {reason}" if reason else "")
        up = diff > 0
        entry = create_entry(
            "D", date, concept,
            [jl(acc("inventario"), **{"debit" if up else "credit": value}, description=concept),
             jl(acc("costo_ventas"), **{"credit" if up else "debit": value}, description=concept)],
            user=user, reference=product.sku,
        )
    StockMove.objects.create(
        product=product, warehouse=warehouse, date=date, kind="adjust", qty=diff, unit_cost=product.cost,
        reference=f"Ajuste · {reason}" if reason else "Ajuste de inventario", journal_entry=entry, created_by=_user(user),
    )
    return entry
