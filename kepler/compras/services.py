from django.core.exceptions import ValidationError
from django.db import transaction

from core.models import Sequence, log


def next_number():
    return Sequence.next("compra", prefix="OC-")


@transaction.atomic
def confirm_purchase(po, user=None):
    if po.status != "draft":
        raise ValidationError("Sólo se confirman solicitudes de cotización.")
    if not po.lines.exists():
        raise ValidationError("Agrega al menos una partida antes de confirmar.")
    po.recompute()
    po.status = "purchase"
    po.save(update_fields=["status"])
    po.refresh_progress()
    log(po, user, "Solicitud confirmada como orden de compra.")
    return po


@transaction.atomic
def cancel_purchase(po, user=None):
    if po.status == "cancel":
        raise ValidationError("La orden ya está cancelada.")
    if po.stock_moves.exists() or po.invoices.exclude(status="cancelled").exists():
        raise ValidationError("La orden ya tiene recepciones o facturas. Cancélalas primero.")
    po.status = "cancel"
    po.save(update_fields=["status"])
    log(po, user, "Orden de compra cancelada.")
    return po
