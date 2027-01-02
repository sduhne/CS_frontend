"""Generación del XML de CFDI 4.0 (Anexo 20) y del complemento de pagos 2.0.

Produce el comprobante sin sello ni timbre (pre-CFDI). El sellado con el CSD
y el timbrado los hace el proveedor configurado en `pac.py`.
"""
import xml.etree.ElementTree as ET
from decimal import Decimal

from core import sat
from core.models import D0, Company

NS_CFDI = "http://www.sat.gob.mx/cfd/4"
NS_PAGOS = "http://www.sat.gob.mx/Pagos20"
NS_XSI = "http://www.w3.org/2001/XMLSchema-instance"
ET.register_namespace("cfdi", NS_CFDI)
ET.register_namespace("pago20", NS_PAGOS)
ET.register_namespace("xsi", NS_XSI)


def _c(tag):
    return f"{{{NS_CFDI}}}{tag}"


def _p(tag):
    return f"{{{NS_PAGOS}}}{tag}"


def _m(value):
    return f"{Decimal(value):.2f}"


def _rate(value):
    return f"{Decimal(value):.6f}"


def _split_folio(number):
    serie, _, folio = number.rpartition("-")
    return serie, folio or number


def _emisor_receptor(root, company, partner, uso):
    ET.SubElement(root, _c("Emisor"), Rfc=company.rfc, Nombre=company.name.upper(), RegimenFiscal=company.regimen_fiscal)
    ET.SubElement(
        root, _c("Receptor"), Rfc=partner.rfc, Nombre=partner.name.upper(),
        DomicilioFiscalReceptor=partner.zip_code or company.zip_code,
        RegimenFiscalReceptor=partner.regimen_fiscal, UsoCFDI=uso,
    )


def _serialize(root, note):
    ET.indent(root, space="  ")
    body = ET.tostring(root, encoding="unicode")
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<!-- {note} -->\n{body}\n'


def build_invoice_xml(invoice):
    company = Company.get()
    serie, folio = _split_folio(invoice.number or "BORRADOR")
    root = ET.Element(_c("Comprobante"), {
        f"{{{NS_XSI}}}schemaLocation": f"{NS_CFDI} http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd",
        "Version": "4.0", "Serie": serie, "Folio": folio,
        "Fecha": f"{invoice.date:%Y-%m-%d}T12:00:00",
        "FormaPago": invoice.forma_pago, "SubTotal": _m(invoice.subtotal),
        "Moneda": invoice.currency, "Total": _m(invoice.total),
        "TipoDeComprobante": invoice.tipo_comprobante, "Exportacion": "01",
        "MetodoPago": invoice.metodo_pago, "LugarExpedicion": company.zip_code,
    })
    if invoice.currency != "MXN":
        root.set("TipoCambio", f"{invoice.exchange_rate:.4f}")
    if invoice.is_refund and invoice.origin_invoice and invoice.origin_invoice.cfdi_uuid:
        rel = ET.SubElement(root, _c("CfdiRelacionados"), TipoRelacion="01")
        ET.SubElement(rel, _c("CfdiRelacionado"), UUID=invoice.origin_invoice.cfdi_uuid)
    _emisor_receptor(root, company, invoice.partner, invoice.uso_cfdi)

    conceptos = ET.SubElement(root, _c("Conceptos"))
    for line in invoice.lines.all():
        gross = (line.qty * line.price_unit).quantize(Decimal("0.01"))
        detail = line.tax_detail()
        concepto = ET.SubElement(conceptos, _c("Concepto"), {
            "ClaveProdServ": line.sat_code, "Cantidad": f"{line.qty.normalize():f}",
            "ClaveUnidad": line.unit, "Unidad": sat.UNIDAD_NOMBRE.get(line.unit, line.unit),
            "Descripcion": line.description, "ValorUnitario": f"{line.price_unit:.4f}",
            "Importe": _m(gross), "ObjetoImp": "02" if detail else "01",
        })
        if line.product_id:
            concepto.set("NoIdentificacion", line.product.sku)
        if gross != line.subtotal:
            concepto.set("Descuento", _m(gross - line.subtotal))
        if detail:
            impuestos = ET.SubElement(concepto, _c("Impuestos"))
            tras = [d for d in detail if not d[0].is_retention]
            rets = [d for d in detail if d[0].is_retention]
            if tras:
                node = ET.SubElement(impuestos, _c("Traslados"))
                for tax, base, amount in tras:
                    attrs = {"Base": _m(base), "Impuesto": tax.sat_impuesto, "TipoFactor": tax.tipo_factor}
                    if tax.tipo_factor != "Exento":
                        attrs.update(TasaOCuota=_rate(tax.rate), Importe=_m(amount))
                    ET.SubElement(node, _c("Traslado"), attrs)
            if rets:
                node = ET.SubElement(impuestos, _c("Retenciones"))
                for tax, base, amount in rets:
                    ET.SubElement(node, _c("Retencion"), Base=_m(base), Impuesto=tax.sat_impuesto,
                                  TipoFactor="Tasa", TasaOCuota=_rate(tax.rate), Importe=_m(amount))
    discount = sum(((l.qty * l.price_unit).quantize(Decimal("0.01")) - l.subtotal for l in invoice.lines.all()), D0)
    if discount:
        root.set("SubTotal", _m(invoice.subtotal + discount))
        root.set("Descuento", _m(discount))

    groups = invoice.tax_breakdown()
    if groups:
        totals = ET.SubElement(root, _c("Impuestos"))
        rets = [g for g in groups if g["tax"].is_retention]
        tras = [g for g in groups if not g["tax"].is_retention]
        if rets:
            totals.set("TotalImpuestosRetenidos", _m(invoice.retention_total))
            node = ET.SubElement(totals, _c("Retenciones"))
            for g in rets:
                ET.SubElement(node, _c("Retencion"), Impuesto=g["tax"].sat_impuesto, Importe=_m(g["amount"]))
        if tras:
            totals.set("TotalImpuestosTrasladados", _m(invoice.tax_total))
            node = ET.SubElement(totals, _c("Traslados"))
            for g in tras:
                attrs = {"Base": _m(g["base"]), "Impuesto": g["tax"].sat_impuesto, "TipoFactor": g["tax"].tipo_factor}
                if g["tax"].tipo_factor != "Exento":
                    attrs.update(TasaOCuota=_rate(g["tax"].rate), Importe=_m(g["amount"]))
                ET.SubElement(node, _c("Traslado"), attrs)
    return _serialize(root, "Pre-CFDI generado por Kepler: sin sello ni timbre fiscal. Sin validez fiscal.")


def build_payment_xml(payment):
    """Comprobante tipo P con complemento de recepción de pagos 2.0."""
    company = Company.get()
    serie, folio = _split_folio(payment.number)
    root = ET.Element(_c("Comprobante"), {
        "Version": "4.0", "Serie": serie, "Folio": folio, "Fecha": f"{payment.date:%Y-%m-%d}T12:00:00",
        "SubTotal": "0", "Moneda": "XXX", "Total": "0", "TipoDeComprobante": "P",
        "Exportacion": "01", "LugarExpedicion": company.zip_code,
    })
    _emisor_receptor(root, company, payment.partner, "CP01")
    conceptos = ET.SubElement(root, _c("Conceptos"))
    ET.SubElement(conceptos, _c("Concepto"), ClaveProdServ="84111506", Cantidad="1", ClaveUnidad="ACT",
                  Descripcion="Pago", ValorUnitario="0", Importe="0", ObjetoImp="01")
    complemento = ET.SubElement(root, _c("Complemento"))
    pagos = ET.SubElement(complemento, _p("Pagos"), Version="2.0")
    ET.SubElement(pagos, _p("Totales"), MontoTotalPagos=_m(payment.amount_mxn))
    pago = ET.SubElement(pagos, _p("Pago"), FechaPago=f"{payment.date:%Y-%m-%d}T12:00:00",
                         FormaDePagoP=payment.forma_pago, MonedaP=payment.currency,
                         TipoCambioP="1" if payment.currency == "MXN" else f"{payment.exchange_rate:.4f}",
                         Monto=_m(payment.amount))
    for alloc in payment.allocations.select_related("invoice"):
        inv = alloc.invoice
        s, f = _split_folio(inv.number)
        ET.SubElement(pago, _p("DoctoRelacionado"), IdDocumento=inv.cfdi_uuid or "SIN-TIMBRAR", Serie=s, Folio=f,
                      MonedaDR=inv.currency, EquivalenciaDR="1", NumParcialidad=str(alloc.installment),
                      ImpSaldoAnt=_m(alloc.previous_balance), ImpPagado=_m(alloc.amount),
                      ImpSaldoInsoluto=_m(alloc.new_balance), ObjetoImpDR="02" if inv.tax_total else "01")
    return _serialize(root, "Pre-CFDI de pago generado por Kepler: sin sello ni timbre fiscal. Sin validez fiscal.")
