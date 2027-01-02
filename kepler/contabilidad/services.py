"""Motor contable: pólizas cuadradas, reversas y cuentas por defecto."""
from django.core.exceptions import ValidationError
from django.db import transaction

from core.models import D0, Sequence, q2

from .models import Account, JournalEntry, JournalLine

# Cuenta (número en el catálogo de la empresa) que usa cada operación automática.
DEFAULTS = {
    "clientes": "105.01",
    "clientes_ext": "105.02",
    "proveedores": "201.01",
    "proveedores_ext": "201.02",
    "inventario": "115.01",
    "recibido_por_facturar": "205.99",
    "ventas": "401.01",
    "devoluciones": "402.01",
    "costo_ventas": "501.01",
    "gastos": "601.84",
    "iva_trasladado_pendiente": "209.01",
    "iva_trasladado_cobrado": "208.01",
    "ieps_trasladado_pendiente": "209.02",
    "ieps_trasladado_cobrado": "208.02",
    "iva_acreditable_pendiente": "119.01",
    "iva_acreditable_pagado": "118.01",
    "ieps_acreditable_pendiente": "119.03",
    "ieps_acreditable_pagado": "118.03",
    "ret_isr_por_pagar": "216.04",
    "ret_iva_por_pagar": "216.10",
    "ret_isr_a_favor": "113.02",
    "ret_iva_a_favor": "113.01",
    "utilidad_cambiaria": "702.01",
    "perdida_cambiaria": "701.01",
    "capital": "301.01",
}


def acc(key):
    code = DEFAULTS[key]
    try:
        return Account.objects.get(code=code)
    except Account.DoesNotExist:
        raise ValidationError(
            f"Falta la cuenta {code} ({key}) en el catálogo. Ejecuta la configuración inicial."
        )


def next_entry_number(kind, date):
    return Sequence.next(f"poliza-{kind}-{date:%Y%m}", prefix=f"{kind}-{date:%Y-%m}-", padding=3)


def line(account, debit=D0, credit=D0, partner=None, description=""):
    return {"account": account, "debit": debit, "credit": credit, "partner": partner, "description": description}


@transaction.atomic
def create_entry(kind, date, concept, lines, user=None, reference="", reversal_of=None):
    """Crea una póliza. `lines` es una lista de dicts (ver `line`). Debe cuadrar."""
    clean = []
    total_debit = total_credit = D0
    for item in lines:
        debit, credit = q2(item.get("debit") or 0), q2(item.get("credit") or 0)
        # Un importe negativo se registra del lado contrario.
        if debit < 0:
            debit, credit = D0, credit - debit
        if credit < 0:
            debit, credit = debit - credit, D0
        if debit == 0 and credit == 0:
            continue
        account = item["account"]
        if account.is_group:
            raise ValidationError(f"La cuenta {account} es acumulativa y no recibe movimientos.")
        clean.append((account, debit, credit, item.get("partner"), (item.get("description") or "")[:300]))
        total_debit += debit
        total_credit += credit
    if not clean:
        raise ValidationError("La póliza no tiene movimientos.")
    if total_debit != total_credit:
        raise ValidationError(f"La póliza no cuadra: debe {total_debit} y haber {total_credit}.")
    entry = JournalEntry.objects.create(
        number=next_entry_number(kind, date), kind=kind, date=date, concept=concept[:300],
        reference=reference[:60], total=total_debit, reversal_of=reversal_of,
        created_by=user if (user and user.is_authenticated) else None,
    )
    JournalLine.objects.bulk_create(
        JournalLine(entry=entry, account=a, debit=d, credit=c, partner=p, description=desc)
        for a, d, c, p, desc in clean
    )
    return entry


@transaction.atomic
def reverse_entry(entry, user=None, date=None, concept=None):
    """Póliza inversa. La original se conserva como rastro y se marca cancelada."""
    if entry.status == "cancelled":
        raise ValidationError("La póliza ya está cancelada.")
    lines = [
        line(l.account, debit=l.credit, credit=l.debit, partner=l.partner, description=l.description)
        for l in entry.lines.select_related("account", "partner")
    ]
    reversal = create_entry(
        entry.kind, date or entry.date, concept or f"Cancelación de {entry.number}: {entry.concept}",
        lines, user=user, reference=entry.reference, reversal_of=entry,
    )
    entry.status = "cancelled"
    entry.save(update_fields=["status"])
    return reversal
