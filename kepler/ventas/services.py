from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from core.models import Sequence, log
from crm.services import mark_won
from inventario.models import Warehouse

from .models import SaleOrder


def next_number():
    return Sequence.next("venta", prefix="PV-")


@transaction.atomic
def confirm_order(order, user=None):
    if not order.is_quote:
        raise ValidationError("Sólo se confirman cotizaciones.")
    if not order.lines.exists():
        raise ValidationError("Agrega al menos una partida antes de confirmar.")
    order.recompute()
    order.status = "sale"
    order.save(update_fields=["status"])
    order.refresh_progress()
    log(order, user, "Cotización confirmada como pedido.")
    if order.opportunity_id and order.opportunity.status == "open":
        mark_won(order.opportunity, user)
    return order


def mark_sent(order, user=None):
    if order.status != "draft":
        raise ValidationError("Sólo las cotizaciones nuevas se marcan como enviadas.")
    order.status = "sent"
    order.save(update_fields=["status"])
    log(order, user, "Cotización enviada al cliente.")
    return order


@transaction.atomic
def cancel_order(order, user=None):
    if order.status == "cancel":
        raise ValidationError("El pedido ya está cancelado.")
    if order.stock_moves.exists() or order.invoices.exclude(status="cancelled").exists():
        raise ValidationError("El pedido ya tiene entregas o facturas. Cancélalas primero.")
    order.status = "cancel"
    order.save(update_fields=["status"])
    log(order, user, "Pedido cancelado.")
    return order


@transaction.atomic
def quote_from_opportunity(opp, user=None):
    if not opp.partner_id:
        raise ValidationError("Liga la oportunidad a un cliente antes de cotizar.")
    warehouse = Warehouse.objects.first()
    if warehouse is None:
        raise ValidationError("Da de alta un almacén antes de cotizar.")
    today = timezone.localdate()
    order = SaleOrder.objects.create(
        number=next_number(), partner=opp.partner, date=today, validity_date=today + timedelta(days=15),
        salesperson=opp.owner or (user if (user and user.is_authenticated) else None), opportunity=opp,
        warehouse=warehouse, payment_term_days=opp.partner.payment_term_days, currency=opp.partner.currency,
        created_by=user if (user and user.is_authenticated) else None,
    )
    log(order, user, f"Cotización creada desde la oportunidad «{opp.name}».")
    log(opp, user, f"Se creó la cotización {order.number}.")
    return order
