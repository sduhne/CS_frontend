"""Datos base que toda empresa necesita: catálogo de cuentas, impuestos, etapas y folios.

El catálogo usa la numeración del código agrupador del SAT (Anexo 24) y agrega
un tercer nivel donde la empresa necesita detalle (bancos). Es un punto de
partida: el contador puede ampliarlo desde Contabilidad > Catálogo.
"""
from decimal import Decimal

from contabilidad.models import Account, BankAccount
from crm.models import Stage
from facturacion.models import Tax
from inventario.models import Warehouse

from .models import Sequence

# (número, nombre, código agrupador, tipo, naturaleza, acumulativa)
CHART = [
    ("101", "Caja", "101", "activo", "D", True),
    ("101.01", "Caja y efectivo", "101.01", "activo", "D", False),
    ("102", "Bancos", "102", "activo", "D", True),
    ("102.01", "Bancos nacionales", "102.01", "activo", "D", True),
    ("102.02", "Bancos extranjeros", "102.02", "activo", "D", True),
    ("105", "Clientes", "105", "activo", "D", True),
    ("105.01", "Clientes nacionales", "105.01", "activo", "D", False),
    ("105.02", "Clientes extranjeros", "105.02", "activo", "D", False),
    ("113", "Impuestos a favor", "113", "activo", "D", True),
    ("113.01", "IVA a favor", "113.01", "activo", "D", False),
    ("113.02", "ISR a favor", "113.02", "activo", "D", False),
    ("115", "Inventario", "115", "activo", "D", True),
    ("115.01", "Inventario", "115.01", "activo", "D", False),
    ("118", "Impuestos acreditables pagados", "118", "activo", "D", True),
    ("118.01", "IVA acreditable pagado", "118.01", "activo", "D", False),
    ("118.03", "IEPS acreditable pagado", "118.03", "activo", "D", False),
    ("119", "Impuestos acreditables por pagar", "119", "activo", "D", True),
    ("119.01", "IVA pendiente de pago", "119.01", "activo", "D", False),
    ("119.03", "IEPS pendiente de pago", "119.03", "activo", "D", False),
    ("155", "Mobiliario y equipo de oficina", "155", "activo", "D", True),
    ("155.01", "Mobiliario y equipo de oficina", "155.01", "activo", "D", False),
    ("156", "Equipo de cómputo", "156", "activo", "D", True),
    ("156.01", "Equipo de cómputo", "156.01", "activo", "D", False),
    ("171", "Depreciación acumulada de activos fijos", "171", "activo", "A", True),
    ("171.04", "Depreciación acumulada de mobiliario y equipo de oficina", "171.04", "activo", "A", False),
    ("171.05", "Depreciación acumulada de equipo de cómputo", "171.05", "activo", "A", False),
    ("201", "Proveedores", "201", "pasivo", "A", True),
    ("201.01", "Proveedores nacionales", "201.01", "pasivo", "A", False),
    ("201.02", "Proveedores extranjeros", "201.02", "pasivo", "A", False),
    ("205", "Acreedores diversos a corto plazo", "205", "pasivo", "A", True),
    ("205.99", "Mercancías recibidas por facturar", "205.06", "pasivo", "A", False),
    ("208", "Impuestos trasladados cobrados", "208", "pasivo", "A", True),
    ("208.01", "IVA trasladado cobrado", "208.01", "pasivo", "A", False),
    ("208.02", "IEPS trasladado cobrado", "208.02", "pasivo", "A", False),
    ("209", "Impuestos trasladados no cobrados", "209", "pasivo", "A", True),
    ("209.01", "IVA trasladado no cobrado", "209.01", "pasivo", "A", False),
    ("209.02", "IEPS trasladado no cobrado", "209.02", "pasivo", "A", False),
    ("213", "Impuestos y derechos por pagar", "213", "pasivo", "A", True),
    ("213.01", "IVA por pagar", "213.01", "pasivo", "A", False),
    ("213.03", "ISR por pagar", "213.03", "pasivo", "A", False),
    ("216", "Impuestos retenidos", "216", "pasivo", "A", True),
    ("216.01", "ISR retenido por sueldos y salarios", "216.01", "pasivo", "A", False),
    ("216.04", "ISR retenido por servicios profesionales", "216.04", "pasivo", "A", False),
    ("216.10", "IVA retenido", "216.10", "pasivo", "A", False),
    ("301", "Capital social", "301", "capital", "A", True),
    ("301.01", "Capital fijo", "301.01", "capital", "A", False),
    ("304", "Resultado de ejercicios anteriores", "304", "capital", "A", True),
    ("304.01", "Utilidad de ejercicios anteriores", "304.01", "capital", "A", False),
    ("401", "Ingresos", "401", "ingreso", "A", True),
    ("401.01", "Ventas y servicios gravados a la tasa general", "401.01", "ingreso", "A", False),
    ("401.04", "Ventas y servicios gravados al 0%", "401.04", "ingreso", "A", False),
    ("401.07", "Ventas y servicios exentos", "401.07", "ingreso", "A", False),
    ("402", "Devoluciones, descuentos o bonificaciones sobre ingresos", "402", "ingreso", "D", True),
    ("402.01", "Devoluciones, descuentos o bonificaciones sobre ventas", "402.01", "ingreso", "D", False),
    ("501", "Costo de venta y/o servicio", "501", "costo", "D", True),
    ("501.01", "Costo de venta", "501.01", "costo", "D", False),
    ("601", "Gastos generales", "601", "gasto", "D", True),
    ("601.01", "Sueldos y salarios", "601.01", "gasto", "D", False),
    ("601.34", "Honorarios a personas físicas residentes nacionales", "601.34", "gasto", "D", False),
    ("601.46", "Arrendamiento a personas morales residentes nacionales", "601.46", "gasto", "D", False),
    ("601.50", "Teléfono e internet", "601.50", "gasto", "D", False),
    ("601.52", "Energía eléctrica", "601.52", "gasto", "D", False),
    ("601.55", "Papelería y artículos de oficina", "601.55", "gasto", "D", False),
    ("601.84", "Otros gastos generales", "601.84", "gasto", "D", False),
    ("701", "Gastos financieros", "701", "gasto", "D", True),
    ("701.01", "Pérdida cambiaria", "701.01", "gasto", "D", False),
    ("701.10", "Comisiones bancarias", "701.10", "gasto", "D", False),
    ("702", "Productos financieros", "702", "ingreso", "A", True),
    ("702.01", "Utilidad cambiaria", "702.01", "ingreso", "A", False),
    ("702.04", "Intereses a favor bancarios", "702.04", "ingreso", "A", False),
]

# (clave, nombre, tasa, impuesto SAT, factor, es retención)
TAXES = [
    ("IVA16", "IVA 16%", "0.160000", "002", "Tasa", False),
    ("IVA8", "IVA 8% frontera", "0.080000", "002", "Tasa", False),
    ("IVA0", "IVA 0%", "0.000000", "002", "Tasa", False),
    ("EXENTO", "IVA exento", "0.000000", "002", "Exento", False),
    ("IEPS8", "IEPS 8%", "0.080000", "003", "Tasa", False),
    ("RET_ISR10", "Ret. ISR 10%", "0.100000", "001", "Tasa", True),
    ("RET_ISR125", "Ret. ISR 1.25% RESICO", "0.012500", "001", "Tasa", True),
    ("RET_IVA", "Ret. IVA 10.6667%", "0.106667", "002", "Tasa", True),
]

STAGES = [("Nuevo", 10, 10, False), ("Calificado", 20, 25, False), ("Propuesta", 30, 50, False),
          ("Negociación", 40, 75, False), ("Ganado", 50, 100, True)]

SEQUENCES = [("venta", "PV-"), ("compra", "OC-"), ("factura", "A-"), ("nota-credito", "NC-"),
             ("factura-proveedor", "FP-"), ("nc-proveedor", "NCP-"), ("cobro", "P-"), ("pago", "PP-")]


def ensure_account(code, name, sat_code, type_, nature, is_group=False):
    parent_code = code.rpartition(".")[0]
    parent = Account.objects.filter(code=parent_code).first() if parent_code else None
    # get_or_create: nunca pisa los cambios que el contador haya hecho al catálogo.
    account, _ = Account.objects.get_or_create(
        code=code,
        defaults={"name": name, "sat_code": sat_code, "type": type_, "nature": nature,
                  "is_group": is_group, "parent": parent, "level": code.count(".") + 1},
    )
    return account


def ensure_bank(name, bank, number, currency, code, is_cash=False):
    sat = code.rsplit(".", 1)[0] if code.count(".") == 2 else code
    account = ensure_account(code, name, sat, "activo", "D")
    obj, _ = BankAccount.objects.update_or_create(
        name=name, defaults={"bank": bank, "number": number, "currency": currency, "account": account, "is_cash": is_cash}
    )
    return obj


def load_base_data():
    """Idempotente: se puede ejecutar en cada despliegue."""
    for row in CHART:
        ensure_account(*row)
    for code, name, rate, impuesto, factor, ret in TAXES:
        Tax.objects.get_or_create(
            code=code, defaults={"name": name, "rate": Decimal(rate), "sat_impuesto": impuesto,
                                 "tipo_factor": factor, "is_retention": ret},
        )
    if not Stage.objects.exists():
        for name, order, prob, won in STAGES:
            Stage.objects.create(name=name, order=order, probability=prob, is_won=won)
    for code, prefix in SEQUENCES:
        Sequence.objects.get_or_create(code=code, defaults={"prefix": prefix})
    if not Warehouse.objects.exists():
        Warehouse.objects.create(code="PRAL", name="Almacén principal")
    if not BankAccount.objects.exists():
        ensure_bank("Caja chica", "", "", "MXN", "101.01", is_cash=True)
        ensure_bank("Banco principal MXN", "", "", "MXN", "102.01.01")
