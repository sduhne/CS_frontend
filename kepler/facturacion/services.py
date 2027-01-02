"""Facturación: publicar, cobrar y pagar, cancelar y notas de crédito, con su contabilidad.

Reglas mexicanas que viven aquí:
  * El IVA se causa al cobro (flujo de efectivo). La factura lo registra como
    "no cobrado" / "pendiente de pago" y cada cobro o pago traspasa la parte
    proporcional a "cobrado" / "acreditable pagado".
  * Método PPD obliga a forma de pago 99 en la factura, y cada cobro genera su
    complemento de recepción de pagos con parcialidad y saldo insoluto.
"""
from datetime import timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from contabilidad.services import acc, create_entry, reverse_entry
from contabilidad.services import line as jl
from core import sat
from core.models import D0, Sequence, log, q2

from . import cfdi
from .models import Invoice, InvoiceLine, Payment, PaymentAllocation
from .pac import get_pac

SEQUENCES = {
    "out_invoice": ("factura", "A-"),
    "out_refund": ("nota-credito", "NC-"),
    "in_invoice": ("factura-proveedor", "FP-"),
    "in_refund": ("nc-proveedor", "NCP-"),
}


def partner_account(partner, is_sale):
    foreign = partner.tipo_tercero == "05"
    if is_sale:
        return acc("clientes_ext" if foreign else "clientes")
    return acc("proveedores_ext" if foreign else "proveedores")


def tax_account(tax, is_sale, settled=False):
    if tax.is_retention:
        kind = "isr" if tax.sat_impuesto == "001" else "iva"
        return acc(f"ret_{kind}_a_favor" if is_sale else f"ret_{kind}_por_pagar")
    kind = "ieps" if tax.sat_impuesto == "003" else "iva"
    if is_sale:
        return acc(f"{kind}_trasladado_cobrado" if settled else f"{kind}_trasladado_pendiente")
    return acc(f"{kind}_acreditable_pagado" if settled else f"{kind}_acreditable_pendiente")


def line_account(line, invoice):
    if line.account_id:
        return line.account
    product = line.product
    if invoice.kind == "out_refund":
        return acc("devoluciones")
    if invoice.is_sale:
        return product.income_account if (product and product.income_account_id) else acc("ventas")
    if product and product.is_storable:
        # La recepción ya cargó el inventario; la factura cancela la provisión.
        return acc("recibido_por_facturar")
    if product and product.expense_account_id:
        return product.expense_account
    return acc("gastos")


def _validate_for_posting(inv):
    if inv.status != "draft":
        raise ValidationError("Sólo se publican documentos en borrador.")
    lines = list(inv.lines.select_related("product", "account"))
    if not lines:
        raise ValidationError("Agrega al menos un concepto.")
    rfc = sat.validar_rfc(inv.partner.rfc)
    if not rfc["ok"]:
        raise ValidationError(f"El RFC de {inv.partner.name} no es válido. {rfc['error']}")
    if inv.is_sale:
        if not inv.partner.zip_code:
            raise ValidationError(
                "CFDI 4.0 pide el código postal del domicilio fiscal del receptor. Complétalo en el contacto."
            )
        if inv.metodo_pago == "PPD":
            inv.forma_pago = "99"
        elif inv.forma_pago == "99":
            raise ValidationError("Con método PUE la forma de pago no puede ser 99 · Por definir.")
    elif inv.kind == "in_invoice":
        for l in lines:
            if l.product_id and l.product.is_storable and not l.purchase_line_id:
                raise ValidationError(
                    f"«{l.description}» es un producto almacenable: factúralo desde su orden de compra "
                    "para que la recepción actualice el inventario."
                )
    return lines


@transaction.atomic
def post_invoice(inv, user=None):
    """Publica el documento: folio, póliza de provisión y timbrado (ventas)."""
    _validate_for_posting(inv)
    inv.recompute(save=False)
    # Se leen después de recalcular: la póliza usa los importes ya actualizados.
    lines = list(inv.lines.select_related("product", "account"))
    if inv.total <= 0:
        raise ValidationError("El total debe ser mayor a cero.")
    seq, prefix = SEQUENCES[inv.kind]
    inv.number = Sequence.next(seq, prefix=prefix)
    if not inv.due_date:
        inv.due_date = inv.date + timedelta(days=inv.payment_term_days)

    base_side, partner_side = ("credit", "debit") if inv.is_sale else ("debit", "credit")
    if inv.is_refund:
        base_side, partner_side = partner_side, base_side
    entries, total = [], D0
    for l in lines:
        amount = inv.mxn(l.subtotal)
        entries.append(jl(line_account(l, inv), description=l.description, **{base_side: amount}))
        total += amount
    for g in inv.tax_breakdown():
        amount, tax = inv.mxn(g["amount"]), g["tax"]
        if not amount:
            continue
        if tax.is_retention:
            entries.append(jl(tax_account(tax, inv.is_sale), description=tax.name, **{partner_side: amount}))
            total -= amount
        else:
            entries.append(jl(tax_account(tax, inv.is_sale), description=tax.name, **{base_side: amount}))
            total += amount
    label = f"{inv.get_kind_display()} {inv.number}"
    entries.append(jl(partner_account(inv.partner, inv.is_sale), partner=inv.partner, description=label, **{partner_side: total}))
    inv.journal_entry = create_entry(
        "D", inv.date, f"{label} · {inv.partner.name}", entries, user=user, reference=inv.number
    )
    inv.status = "posted"
    inv.amount_residual = inv.total
    if inv.is_sale:
        stamp = get_pac().stamp(cfdi.build_invoice_xml(inv))
        inv.cfdi_uuid, inv.cfdi_stamped_at = stamp.uuid, stamp.stamped_at
    inv.save()
    log(inv, user, f"{inv.get_kind_display()} publicada con folio {inv.number}. Póliza {inv.journal_entry.number}.")
    if inv.is_refund and inv.origin_invoice_id:
        _apply_credit_note(inv, user)
    return inv


def _apply_credit_note(nc, user):
    origin = Invoice.objects.select_for_update().get(pk=nc.origin_invoice_id)
    if origin.status != "posted":
        return
    applied = min(nc.amount_residual, origin.amount_residual)
    if applied <= 0:
        return
    origin.amount_residual -= applied
    if origin.amount_residual == 0:
        origin.status = "paid"
    origin.save(update_fields=["amount_residual", "status"])
    nc.amount_residual -= applied
    if nc.amount_residual == 0:
        nc.status = "paid"
    nc.save(update_fields=["amount_residual", "status"])
    log(origin, user, f"Nota de crédito {nc.number} aplicada por {applied:,.2f} {origin.currency}.")


def _booked_partner_mxn(inv):
    """Importe en MXN con que el documento quedó registrado en clientes o proveedores."""
    account = partner_account(inv.partner, inv.is_sale)
    agg = inv.journal_entry.lines.filter(account=account).aggregate(d=Sum("debit"), c=Sum("credit"))
    return abs((agg["d"] or D0) - (agg["c"] or D0))


def _applied_credit_notes(inv):
    """[(nota, fracción aplicada)] de las notas de crédito vigentes de la factura."""
    out = []
    for nc in inv.credit_notes.filter(status__in=("posted", "paid")).select_related("partner", "journal_entry"):
        if nc.total:
            out.append((nc, (nc.total - nc.amount_residual) / nc.total))
    return out


@transaction.atomic
def register_payment(invoice, amount, date, bank_account, forma_pago="03", user=None,
                     reference="", exchange_rate=None, notes=""):
    """Registra un cobro (factura de cliente) o un pago (factura de proveedor)."""
    inv = Invoice.objects.select_for_update().select_related("partner", "journal_entry").get(pk=invoice.pk)
    amount = q2(amount)
    if inv.status != "posted" or inv.is_refund:
        raise ValidationError("Sólo se registran pagos sobre facturas vigentes.")
    if amount <= 0:
        raise ValidationError("El importe debe ser mayor a cero.")
    if amount > inv.amount_residual:
        raise ValidationError(f"El importe excede el saldo de la factura ({inv.amount_residual:,.2f}).")
    if forma_pago == "99":
        raise ValidationError("Indica la forma de pago real; 99 · Por definir sólo aplica a la factura.")
    rate = Decimal("1")
    if inv.currency != "MXN":
        rate = Decimal(exchange_rate) if exchange_rate else inv.exchange_rate
    is_in = inv.is_sale
    paid_before = inv.paid_by_payments
    paid_after = paid_before + amount
    new_residual = inv.amount_residual - amount
    settles = new_residual == 0

    payment = Payment.objects.create(
        number=Sequence.next("cobro" if is_in else "pago", prefix="P-" if is_in else "PP-"),
        kind="inbound" if is_in else "outbound", partner=inv.partner, date=date, amount=amount,
        currency=inv.currency, exchange_rate=rate, forma_pago=forma_pago, bank_account=bank_account,
        reference=reference, notes=notes, created_by=user if (user and user.is_authenticated) else None,
    )
    PaymentAllocation.objects.create(
        payment=payment, invoice=inv, amount=amount,
        installment=inv.allocations.filter(payment__status="posted").count() + 1,
        previous_balance=inv.amount_residual, new_balance=new_residual,
    )

    def share(total_mxn, upto):
        return q2(total_mxn * upto / inv.total)

    credit_notes = _applied_credit_notes(inv) if settles else []
    booked = _booked_partner_mxn(inv)
    if settles:
        nc_cleared = sum((q2(_booked_partner_mxn(nc) * frac) for nc, frac in credit_notes), D0)
        cleared = booked - nc_cleared - share(booked, paid_before)
    else:
        cleared = share(booked, paid_after) - share(booked, paid_before)
    bank_mxn = q2(amount * rate)
    partner_acc = partner_account(inv.partner, is_in)
    verb = "Cobro" if is_in else "Pago"
    diff = bank_mxn - cleared
    if is_in:
        entries = [
            jl(bank_account.account, debit=bank_mxn, description=f"{verb} {payment.number}"),
            jl(partner_acc, credit=cleared, partner=inv.partner, description=f"{verb} de {inv.number}"),
        ]
        if diff > 0:
            entries.append(jl(acc("utilidad_cambiaria"), credit=diff, description="Diferencia cambiaria"))
        elif diff < 0:
            entries.append(jl(acc("perdida_cambiaria"), debit=-diff, description="Diferencia cambiaria"))
    else:
        entries = [
            jl(partner_acc, debit=cleared, partner=inv.partner, description=f"{verb} de {inv.number}"),
            jl(bank_account.account, credit=bank_mxn, description=f"{verb} {payment.number}"),
        ]
        if diff > 0:
            entries.append(jl(acc("perdida_cambiaria"), debit=diff, description="Diferencia cambiaria"))
        elif diff < 0:
            entries.append(jl(acc("utilidad_cambiaria"), credit=-diff, description="Diferencia cambiaria"))

    # IVA en flujo de efectivo: traspaso proporcional a lo cobrado o pagado.
    for g in inv.tax_breakdown():
        tax = g["tax"]
        if tax.is_retention:
            continue
        tax_mxn = inv.mxn(g["amount"])
        if not tax_mxn:
            continue
        if settles:
            nc_tax = D0
            for nc, frac in credit_notes:
                for ng in nc.tax_breakdown():
                    if ng["tax"].pk == tax.pk:
                        nc_tax += q2(nc.mxn(ng["amount"]) * frac)
            move = tax_mxn - nc_tax - share(tax_mxn, paid_before)
        else:
            move = share(tax_mxn, paid_after) - share(tax_mxn, paid_before)
        if move <= 0:
            continue
        pending, done = tax_account(tax, is_in, False), tax_account(tax, is_in, True)
        text = f"{tax.name} {'cobrado' if is_in else 'pagado'} de {inv.number}"
        if is_in:
            entries += [jl(pending, debit=move, description=text), jl(done, credit=move, description=text)]
        else:
            entries += [jl(done, debit=move, description=text), jl(pending, credit=move, description=text)]

    payment.journal_entry = create_entry(
        "I" if is_in else "E", date, f"{verb} {payment.number} · {inv.partner.name} · {inv.number}",
        entries, user=user, reference=payment.number,
    )
    if is_in and inv.metodo_pago == "PPD":
        payment.cfdi_uuid = get_pac().stamp(cfdi.build_payment_xml(payment)).uuid
    payment.save(update_fields=["journal_entry", "cfdi_uuid"])
    inv.amount_residual = new_residual
    inv.status = "paid" if settles else "posted"
    inv.save(update_fields=["amount_residual", "status"])
    log(inv, user, f"{verb} {payment.number} por {amount:,.2f} {inv.currency}. Saldo: {new_residual:,.2f}.")
    return payment


@transaction.atomic
def cancel_payment(payment, user=None):
    if payment.status != "posted":
        raise ValidationError("El pago ya está cancelado.")
    for alloc in payment.allocations.select_related("invoice"):
        inv = alloc.invoice
        if inv.allocations.filter(payment__status="posted", id__gt=alloc.id).exists():
            raise ValidationError(f"Cancela primero los pagos posteriores de {inv.number}.")
        inv.amount_residual += alloc.amount
        inv.status = "posted"
        inv.save(update_fields=["amount_residual", "status"])
        log(inv, user, f"Se canceló el pago {payment.number}. Saldo: {inv.amount_residual:,.2f}.")
    if payment.journal_entry_id:
        reverse_entry(payment.journal_entry, user)
    payment.status = "cancelled"
    payment.save(update_fields=["status"])
    return payment


def _release_order_lines(inv):
    """Devuelve a los pedidos las cantidades que este documento tenía facturadas."""
    for l in inv.lines.select_related("sale_line", "purchase_line"):
        for origin in (l.sale_line, l.purchase_line):
            if origin is not None:
                origin.qty_invoiced = max(D0, origin.qty_invoiced - l.qty)
                origin.save(update_fields=["qty_invoiced"])
    for order in (inv.sale_order, inv.purchase_order):
        if order is not None:
            order.refresh_progress()


@transaction.atomic
def cancel_invoice(inv, user=None, reason="02"):
    allowed = ("posted", "paid") if inv.is_refund else ("posted",)
    if inv.status not in allowed:
        raise ValidationError("Sólo se cancelan documentos vigentes. Si tiene pagos, cancélalos primero.")
    if inv.allocations.filter(payment__status="posted").exists():
        raise ValidationError("La factura tiene pagos aplicados. Cancélalos primero.")
    if inv.credit_notes.filter(status__in=("posted", "paid")).exists():
        raise ValidationError("La factura tiene notas de crédito vigentes. Cancélalas primero.")
    if inv.is_refund and inv.origin_invoice_id:
        applied = inv.total - inv.amount_residual
        if applied > 0:
            origin = Invoice.objects.select_for_update().get(pk=inv.origin_invoice_id)
            origin.amount_residual += applied
            origin.status = "posted"
            origin.save(update_fields=["amount_residual", "status"])
            log(origin, user, f"Se canceló la nota de crédito {inv.number}. Saldo: {origin.amount_residual:,.2f}.")
    reverse_entry(inv.journal_entry, user)
    if not inv.is_refund:
        _release_order_lines(inv)
    if inv.is_sale and inv.cfdi_uuid:
        get_pac().cancel(inv.cfdi_uuid, reason)
    inv.status = "cancelled"
    inv.amount_residual = D0
    inv.cancel_reason = reason
    inv.save(update_fields=["status", "amount_residual", "cancel_reason"])
    log(inv, user, f"Documento cancelado. Motivo {dict(sat.MOTIVO_CANCELACION).get(reason, reason)}.")
    return inv


@transaction.atomic
def delete_draft(inv):
    if inv.status != "draft":
        raise ValidationError("Sólo se eliminan borradores.")
    if not inv.is_refund:
        _release_order_lines(inv)
    inv.delete()


def _terms(partner, days):
    ppd = days > 0
    forma = "99" if ppd else (partner.forma_pago if partner.forma_pago != "99" else "03")
    return ("PPD" if ppd else "PUE"), forma


@transaction.atomic
def invoice_from_sale_order(order, user=None, date=None):
    if not order.can_invoice:
        raise ValidationError("El pedido no tiene partidas pendientes de facturar.")
    metodo, forma = _terms(order.partner, order.payment_term_days)
    inv = Invoice.objects.create(
        kind="out_invoice", partner=order.partner, date=date or timezone.localdate(),
        payment_term_days=order.payment_term_days, metodo_pago=metodo, forma_pago=forma,
        uso_cfdi=order.partner.uso_cfdi, currency=order.currency, exchange_rate=order.exchange_rate,
        sale_order=order, created_by=user if (user and user.is_authenticated) else None,
    )
    for sl in order.lines.select_related("product").prefetch_related("taxes"):
        qty = sl.qty - sl.qty_invoiced
        if qty <= 0:
            continue
        il = InvoiceLine.objects.create(
            invoice=inv, product=sl.product, description=sl.description, qty=qty, unit=sl.unit,
            price_unit=sl.price_unit, discount=sl.discount, sale_line=sl,
            sat_code=sl.product.sat_code if sl.product_id else "01010101",
        )
        il.taxes.set(sl.taxes.all())
        sl.qty_invoiced += qty
        sl.save(update_fields=["qty_invoiced"])
    inv.recompute()
    order.refresh_progress()
    log(order, user, "Se generó una factura en borrador.")
    log(inv, user, f"Factura creada desde el pedido {order.number}.")
    return inv


@transaction.atomic
def bill_from_purchase_order(po, user=None, date=None, supplier_ref=""):
    if not po.can_invoice:
        raise ValidationError("La orden no tiene partidas pendientes de facturar.")
    metodo, forma = _terms(po.partner, po.payment_term_days)
    inv = Invoice.objects.create(
        kind="in_invoice", partner=po.partner, date=date or timezone.localdate(),
        payment_term_days=po.payment_term_days, metodo_pago=metodo, forma_pago=forma,
        uso_cfdi="G01", currency=po.currency, exchange_rate=po.exchange_rate,
        purchase_order=po, supplier_ref=supplier_ref, created_by=user if (user and user.is_authenticated) else None,
    )
    for pl in po.lines.select_related("product").prefetch_related("taxes"):
        qty = pl.qty - pl.qty_invoiced
        if qty <= 0:
            continue
        il = InvoiceLine.objects.create(
            invoice=inv, product=pl.product, description=pl.description, qty=qty, unit=pl.unit,
            price_unit=pl.price_unit, discount=pl.discount, purchase_line=pl,
            sat_code=pl.product.sat_code if pl.product_id else "01010101",
        )
        il.taxes.set(pl.taxes.all())
        pl.qty_invoiced += qty
        pl.save(update_fields=["qty_invoiced"])
    inv.recompute()
    po.refresh_progress()
    log(po, user, "Se registró la factura del proveedor en borrador.")
    log(inv, user, f"Factura creada desde la orden {po.number}.")
    return inv


@transaction.atomic
def credit_note_from_invoice(inv, user=None, date=None):
    """Borrador de nota de crédito (CFDI de egreso, relación 01) por el total de la factura."""
    if inv.kind != "out_invoice" or inv.status != "posted":
        raise ValidationError("Las notas de crédito se emiten sobre facturas de cliente vigentes.")
    nc = Invoice.objects.create(
        kind="out_refund", partner=inv.partner, date=date or timezone.localdate(), origin_invoice=inv,
        metodo_pago="PUE", forma_pago=inv.forma_pago if inv.forma_pago != "99" else "15", uso_cfdi="G02",
        currency=inv.currency, exchange_rate=inv.exchange_rate,
        created_by=user if (user and user.is_authenticated) else None,
    )
    for l in inv.lines.prefetch_related("taxes"):
        il = InvoiceLine.objects.create(
            invoice=nc, product=l.product, description=l.description, qty=l.qty, unit=l.unit,
            price_unit=l.price_unit, discount=l.discount, sat_code=l.sat_code,
        )
        il.taxes.set(l.taxes.all())
    nc.recompute()
    log(nc, user, f"Nota de crédito creada para la factura {inv.number}.")
    return nc
