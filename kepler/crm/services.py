from django.core.exceptions import ValidationError
from django.utils import timezone

from core.models import log

from .models import Stage


def move_stage(opp, stage, user=None):
    if opp.stage_id == stage.pk:
        return opp
    old = opp.stage.name
    opp.stage, opp.probability = stage, stage.probability
    if stage.is_won:
        opp.status, opp.closed_at = "won", timezone.now()
    elif opp.status != "open":
        opp.status, opp.closed_at, opp.lost_reason = "open", None, ""
    opp.save()
    log(opp, user, f"Etapa: {old} → {stage.name}.")
    return opp


def mark_won(opp, user=None):
    stage = Stage.objects.filter(is_won=True).first()
    if stage is None:
        raise ValidationError("Define una etapa de cierre ganado.")
    opp.stage, opp.status, opp.probability, opp.closed_at = stage, "won", 100, timezone.now()
    opp.save()
    log(opp, user, "Oportunidad ganada.")
    return opp


def mark_lost(opp, user=None, reason=""):
    opp.status, opp.probability, opp.closed_at, opp.lost_reason = "lost", 0, timezone.now(), reason[:200]
    opp.save()
    log(opp, user, "Oportunidad perdida." + (f" Motivo: {reason}" if reason else ""))
    return opp


def reopen(opp, user=None):
    stage = Stage.objects.filter(is_won=False).order_by("order").first()
    opp.status, opp.closed_at, opp.lost_reason = "open", None, ""
    if opp.stage.is_won and stage:
        opp.stage = stage
    opp.probability = opp.stage.probability
    opp.save()
    log(opp, user, "Oportunidad reabierta.")
    return opp
