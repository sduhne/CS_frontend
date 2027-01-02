"""Datos de demostración: una comercializadora ficticia con seis meses de operación.

Todo lo que aparece aquí es inventado (empresas, personas, RFC, importes). Las
operaciones se generan con los mismos servicios que usa la aplicación, así que
inventario, cuentas por cobrar y contabilidad quedan cuadrados entre sí.
"""
import math
import random
from collections import defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal as D

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from compras import services as compras
from compras.models import PurchaseOrder, PurchaseOrderLine
from contabilidad import reports
from contabilidad.models import Account, BankAccount, JournalLine
from contabilidad.services import create_entry
from contabilidad.services import line as jl
from contactos.models import Partner
from crm.models import Activity, Opportunity, Stage
from crm.services import mark_lost
from facturacion import services as fact
from facturacion.models import Invoice, InvoiceLine, Tax
from inventario.models import Category, Product, Warehouse
from inventario.services import adjust_stock, deliver_sale_order, receive_purchase_order
from ventas import services as ventas
from ventas.models import SaleOrder, SaleOrderLine

from . import models as core_models
from . import sat
from .models import Company, Profile, q2
from .setup import ensure_account, ensure_bank, load_base_data

User = get_user_model()

DEMO_USERS = [
    # usuario, contraseña, nombre, apellido, rol
    ("admin", "123", "Administrador", "Kepler", "admin"),
    ("cliente", "123", "Compras", "San Rafael", "portal"),
    ("laura", None, "Laura", "Méndez", "ventas"),
    ("diego", None, "Diego", "Salas", "ventas"),
    ("sofia", None, "Sofía", "Treviño", "contador"),
]


def add_months(d, n):
    y, m = d.year + (d.month - 1 + n) // 12, (d.month - 1 + n) % 12 + 1
    return date(y, m, 1)


def month_end(d):
    return add_months(d, 1) - timedelta(days=1)


class Demo:
    def __init__(self, stdout=None):
        self.rng = random.Random(2027)
        self.today = timezone.localdate()
        # Seis meses cerrados más el mes en curso (sólo hasta hoy).
        self.months = [add_months(self.today.replace(day=1), -i) for i in range(6, -1, -1)]
        self.out = stdout

    def say(self, text):
        if self.out:
            self.out.write(text)

    def clock(self, d):
        core_models.LOG_CLOCK = timezone.make_aware(datetime.combine(d, time(10, 0)))

    def day(self, month, n):
        return min(month + timedelta(days=n - 1), month_end(month), self.today)

    def on(self, month, n):
        """Día n del mes, o None si todavía no llega."""
        d = min(month + timedelta(days=n - 1), month_end(month))
        return d if d <= self.today else None

    # ------------------------------------------------------------------ base
    def users(self):
        self.u = {}
        for username, password, first, last, role in DEMO_USERS:
            user, _ = User.objects.get_or_create(username=username)
            user.first_name, user.last_name = first, last
            user.is_superuser = user.is_staff = role == "admin"
            # Sólo se toca la contraseña si cambió: así las sesiones abiertas siguen siendo válidas.
            if password and not user.check_password(password):
                user.set_password(password)
            elif not password and user.has_usable_password():
                user.set_unusable_password()
            user.save()
            Profile.objects.update_or_create(user=user, defaults={"role": role})
            self.u[username] = user
        self.admin = self.u["admin"]

    def company(self):
        c = Company.get()
        c.name, c.trade_name = "Comercializadora Orión, S.A. de C.V.", "Comercializadora Orión"
        c.rfc = sat.construir_rfc("COR", date(2015, 3, 17), "7K")
        c.regimen_fiscal, c.zip_code = "601", "44100"
        c.street, c.colonia, c.city, c.state = "Av. Vallarta 1450, piso 3", "Americana", "Guadalajara", "JAL"
        c.phone, c.email, c.website = "33 5550 0142", "contacto@orion.example", "orion.example"
        c.save()

    def catalogs(self):
        Warehouse.objects.update_or_create(code="PRAL", defaults={"name": "Almacén Guadalajara", "address": "Periférico Sur 7800, Tlaquepaque"})
        self.wh = Warehouse.objects.get(code="PRAL")
        Warehouse.objects.get_or_create(code="MTY", defaults={"name": "Bodega Monterrey", "address": "Av. Ruiz Cortines 2300, Monterrey"})
        BankAccount.objects.filter(name="Banco principal MXN").update(name="Banco Continental MXN", bank="Banco Continental", number="0123")
        Account.objects.filter(code="102.01.01").update(name="Banco Continental MXN")
        self.bank = BankAccount.objects.get(account__code="102.01.01")
        self.bank2 = ensure_bank("Banco del Pacífico MXN", "Banco del Pacífico", "4567", "MXN", "102.01.02")
        self.bank_usd = ensure_bank("Banco Continental USD", "Banco Continental", "8890", "USD", "102.02.01")
        self.cash = BankAccount.objects.get(is_cash=True)
        self.iva16, self.iva0 = Tax.objects.get(code="IVA16"), Tax.objects.get(code="IVA0")
        self.ret_isr, self.ret_iva = Tax.objects.get(code="RET_ISR10"), Tax.objects.get(code="RET_IVA")

    def partners(self):
        def mk(name, letters, born, homo, regimen="601", **kw):
            rfc = kw.pop("rfc", None) or sat.construir_rfc(letters, born, homo)
            defaults = {"rfc": rfc, "regimen_fiscal": regimen, "kind": "moral" if len(rfc) == 12 else "fisica"}
            defaults.update(kw)
            return Partner.objects.update_or_create(name=name, defaults=defaults)[0]

        L, G = self.u["laura"], self.u["diego"]
        c = self.c = {}
        c["bajio"] = mk("Grupo Industrial del Bajío, S.A. de C.V.", "GIB", date(2008, 5, 12), "3A", uso_cfdi="I04", zip_code="37000", city="León", state="GUA", street="Blvd. Aeropuerto 1020", contact_name="Ing. Raúl Ibarra", email="compras@gibajio.example", phone="477 555 0118", payment_term_days=30, credit_limit=D("900000"), salesperson=L)
        c["altavista"] = mk("Constructora Altavista, S.A. de C.V.", "CAL", date(2011, 9, 2), "B4", uso_cfdi="G03", zip_code="64000", city="Monterrey", state="NLE", street="Av. Constitución 455", contact_name="Arq. Mónica Garza", email="pagos@altavista.example", phone="81 5550 0171", payment_term_days=30, credit_limit=D("600000"), salesperson=G)
        c["rafael"] = mk("Farmacias San Rafael, S.A. de C.V.", "FSR", date(2010, 3, 15), "KX", uso_cfdi="I04", zip_code="44100", city="Guadalajara", state="JAL", street="Av. Juárez 233", contact_name="Lic. Patricia Núñez", email="compras@sanrafael.example", phone="33 5550 0199", payment_term_days=30, credit_limit=D("750000"), salesperson=L)
        c["riviera"] = mk("Hotelera Riviera Azul, S.A. de C.V.", "HRA", date(2013, 11, 28), "M2", uso_cfdi="I02", zip_code="77500", city="Cancún", state="ROO", street="Blvd. Kukulcán km 12", contact_name="C.P. Andrés Pech", email="cxp@rivieraazul.example", phone="998 555 0133", payment_term_days=45, credit_limit=D("1200000"), salesperson=G)
        c["anahuac"] = mk("Tecnología Anáhuac, S.A.P.I. de C.V.", "TAN", date(2017, 6, 6), "Q8", uso_cfdi="G01", zip_code="76000", city="Querétaro", state="QUE", street="Av. 5 de Febrero 1303", contact_name="Ing. Daniela Rojas", email="daniela.rojas@anahuac.example", phone="442 555 0150", payment_term_days=15, credit_limit=D("500000"), salesperson=L)
        c["valle"] = mk("Agroexportadora del Valle, S.P.R. de R.L.", "AVA", date(2006, 1, 20), "T5", regimen="622", uso_cfdi="G03", zip_code="80000", city="Culiacán", state="SIN", street="Carr. a Navolato km 8", contact_name="Sr. Ernesto Félix", email="admin@agrovalle.example", phone="667 555 0164", payment_term_days=30, credit_limit=D("400000"), salesperson=G)
        c["casona"] = mk("Restaurantes La Casona, S.A. de C.V.", "RLC", date(2014, 8, 9), "H7", uso_cfdi="G03", zip_code="72000", city="Puebla", state="PUE", street="Calle 5 Oriente 210", contact_name="Chef Irene Mora", email="irene@lacasona.example", phone="222 555 0127", payment_term_days=0, forma_pago="04", salesperson=L)
        c["maria"] = mk("María Fernanda López Hernández", "LOHF", date(1986, 4, 23), "D3", regimen="612", uso_cfdi="G03", zip_code="97000", city="Mérida", state="YUC", street="Calle 60 núm. 491", email="mflopez@correo.example", phone="999 555 0186", payment_term_days=0, forma_pago="03", salesperson=G)
        c["colegio"] = mk("Colegio Nuevo Horizonte, A.C.", "CNH", date(1998, 8, 17), "J1", regimen="603", uso_cfdi="I04", zip_code="50000", city="Toluca", state="MEX", street="Paseo Tollocan 880", contact_name="Mtra. Silvia Arce", email="direccion@nuevohorizonte.example", phone="722 555 0140", payment_term_days=30, credit_limit=D("350000"), salesperson=L)
        c["publico"] = mk("Público en general", "", None, "", regimen="616", rfc=sat.RFC_GENERICO_NACIONAL, uso_cfdi="S01", zip_code="44100", city="Guadalajara", state="JAL", payment_term_days=0, forma_pago="01")
        c["pacific"] = mk("Pacific Trading LLC", "", None, "", regimen="616", rfc=sat.RFC_GENERICO_EXTRANJERO, kind="moral", uso_cfdi="S01", zip_code="44100", city="San Diego, CA", state="EXT", contact_name="Mr. Alan Reyes", email="ap@pacifictrading.example", payment_term_days=30, currency="USD", tipo_tercero="05", salesperson=G)
        self.behaviour = {"bajio": "good", "altavista": "slow", "rafael": "mixed", "riviera": "good", "anahuac": "good",
                          "valle": "slow", "casona": "cash", "maria": "cash", "colegio": "good", "publico": "cash"}

        s = self.s = {}
        sup = {"is_customer": False, "is_supplier": True}
        s["computo"] = mk("Mayorista de Cómputo del Norte, S.A. de C.V.", "MCN", date(2004, 2, 11), "P6", zip_code="64000", city="Monterrey", state="NLE", contact_name="Lic. Óscar Leal", email="ventas@mcnorte.example", phone="81 5550 0102", payment_term_days=30, tipo_operacion="02", **sup)
        s["redes"] = mk("Redes y Cableado Industrial, S.A. de C.V.", "RCI", date(2009, 10, 5), "W9", zip_code="45050", city="Zapopan", state="JAL", contact_name="Ing. Tomás Ruelas", email="pedidos@rcindustrial.example", phone="33 5550 0155", payment_term_days=30, tipo_operacion="02", **sup)
        s["muebles"] = mk("Muebles y Oficinas Modernas, S.A. de C.V.", "MOM", date(2012, 7, 30), "E2", zip_code="45500", city="Tlaquepaque", state="JAL", contact_name="Sra. Lucía Barajas", email="ventas@mom.example", phone="33 5550 0177", payment_term_days=15, tipo_operacion="02", **sup)
        s["renta"] = mk("Inmobiliaria Plaza Central, S.A. de C.V.", "IPC", date(2001, 12, 3), "N4", zip_code="44100", city="Guadalajara", state="JAL", email="cobranza@plazacentral.example", payment_term_days=0, tipo_operacion="06", **sup)
        s["luz"] = mk("Energía y Servicios del Valle, S.A. de C.V.", "ESV", date(1999, 6, 21), "R8", zip_code="44100", city="Guadalajara", state="JAL", payment_term_days=10, **sup)
        s["internet"] = mk("Telecomunicaciones del Pacífico, S.A. de C.V.", "TPA", date(2003, 4, 14), "C5", zip_code="44100", city="Guadalajara", state="JAL", payment_term_days=0, forma_pago="04", **sup)
        s["contador"] = mk("Jorge Ramírez Ortega", "RAOJ", date(1979, 11, 8), "F6", regimen="612", zip_code="44600", city="Guadalajara", state="JAL", email="jorge@ramirezortega.example", phone="33 5550 0108", payment_term_days=0, tipo_operacion="03", **sup)
        s["hosting"] = mk("Northwind Cloud Services Inc.", "", None, "", regimen="616", rfc=sat.RFC_GENERICO_EXTRANJERO, kind="moral", zip_code="", city="Austin, TX", state="EXT", email="billing@northwindcloud.example", payment_term_days=0, currency="USD", tipo_tercero="05", tipo_operacion="07", **sup)
        portal = Profile.objects.get(user=self.u["cliente"])
        portal.partner = c["rafael"]
        portal.save()

    def products(self):
        cats = {n: Category.objects.get_or_create(name=n)[0] for n in ("Cómputo", "Redes y energía", "Mobiliario", "Servicios", "Gastos")}
        acc = lambda code: Account.objects.get(code=code)
        p = self.p = {}
        self.cost, self.supplier_of = {}, {}

        def good(key, sku, name, cat, sat_code, price, cost, supplier, rng, min_stock):
            obj, _ = Product.objects.update_or_create(sku=sku, defaults={"name": name, "kind": "storable", "category": cats[cat], "unit": "H87", "sat_code": sat_code, "sale_price": D(price), "min_stock": D(min_stock)})
            obj.taxes_sale.set([self.iva16]); obj.taxes_purchase.set([self.iva16])
            p[key], self.cost[key], self.supplier_of[key] = obj, D(cost), supplier
            self.qty_range[key] = rng

        def service(key, sku, name, unit, sat_code, price, rng):
            obj, _ = Product.objects.update_or_create(sku=sku, defaults={"name": name, "kind": "service", "category": cats["Servicios"], "unit": unit, "sat_code": sat_code, "sale_price": D(price), "can_be_purchased": False})
            obj.taxes_sale.set([self.iva16])
            p[key] = obj
            self.qty_range[key] = rng

        def expense(key, sku, name, sat_code, account, taxes):
            obj, _ = Product.objects.update_or_create(sku=sku, defaults={"name": name, "kind": "consumable", "category": cats["Gastos"], "unit": "E48", "sat_code": sat_code, "can_be_sold": False, "expense_account": acc(account)})
            obj.taxes_purchase.set(taxes)
            p[key] = obj

        self.qty_range = {}
        good("lap", "LAP-14", 'Laptop empresarial 14"', "Cómputo", "43211503", 18500, 14200, "computo", (1, 5), 8)
        good("mon", "MON-27", 'Monitor 27" QHD', "Cómputo", "43211902", 6200, 4450, "computo", (2, 8), 6)
        good("imp", "IMP-LSR", "Impresora láser monocromática", "Cómputo", "43212105", 5400, 3900, "computo", (1, 3), 3)
        good("ton", "TON-LSR", "Tóner para impresora láser", "Cómputo", "44103103", 1450, 890, "computo", (4, 14), 12)
        good("sw", "SW-24", "Switch administrable 24 puertos", "Redes y energía", "43222612", 6450, 4600, "redes", (1, 4), 4)
        good("utp", "UTP-C6", "Cable UTP Cat 6, bobina 305 m", "Redes y energía", "26121609", 2950, 2050, "redes", (2, 8), 5)
        good("ups", "UPS-15", "No-break 1500 VA", "Redes y energía", "39121011", 3800, 2700, "redes", (1, 5), 4)
        good("sil", "SIL-ERG", "Silla ergonómica", "Mobiliario", "56112102", 4200, 2850, "muebles", (3, 12), 8)
        good("esc", "ESC-160", "Escritorio ejecutivo 160 cm", "Mobiliario", "56101703", 7900, 5300, "muebles", (1, 5), 3)
        service("ins", "SRV-INS", "Servicio de instalación y configuración", "E48", "81111500", 3500, (1, 4))
        service("pol", "SRV-POL", "Póliza de soporte mensual", "E48", "81112200", 8900, (1, 2))
        service("con", "SRV-CON", "Consultoría de TI, por hora", "HUR", "80101507", 1200, (6, 30))
        expense("renta", "GTO-REN", "Renta de oficina y bodega", "80131500", "601.46", [self.iva16])
        expense("luz", "GTO-LUZ", "Energía eléctrica", "83101800", "601.52", [self.iva16])
        expense("internet", "GTO-INT", "Internet y telefonía", "81161700", "601.50", [self.iva16])
        expense("honorarios", "GTO-HON", "Honorarios contables", "84111500", "601.34", [self.iva16, self.ret_isr, self.ret_iva])
        expense("hosting", "GTO-HOS", "Hospedaje en la nube", "81112100", "601.84", [self.iva0])
        self.goods = ["lap", "mon", "imp", "ton", "sw", "utp", "ups", "sil", "esc"]
        self.services = ["ins", "pol", "con"]

    # ------------------------------------------------------------- operación
    def pay(self, inv, amount, when, bank=None, forma="03", rate=None):
        inv.refresh_from_db()
        if when > self.today or inv.status != "posted":
            return None
        self.clock(when)
        ref = f"SPEI {self.rng.randint(100000, 999999)}" if forma == "03" else ""
        return fact.register_payment(inv, min(q2(amount), inv.amount_residual), when, bank or self.bank, forma, self.admin, reference=ref, exchange_rate=rate)

    def bill(self, supplier, when, items, pay_on=None, forma="03", currency="MXN", rate=D("1"), bank=None):
        """Factura de proveedor directa (gastos). items: [(producto, cantidad, precio)]."""
        self.clock(when)
        inv = Invoice.objects.create(kind="in_invoice", partner=supplier, date=when, payment_term_days=supplier.payment_term_days,
                                     metodo_pago="PUE", forma_pago=forma, uso_cfdi="G03", currency=currency, exchange_rate=rate,
                                     supplier_ref=f"F {self.rng.randint(1000, 99999)}", created_by=self.admin)
        for product, qty, price in items:
            il = InvoiceLine.objects.create(invoice=inv, product=product, description=product.name, qty=D(qty), unit=product.unit, price_unit=D(price), sat_code=product.sat_code)
            il.taxes.set(product.taxes_purchase.all())
        fact.post_invoice(inv, self.admin)
        if pay_on:
            self.pay(inv, inv.total, pay_on, bank=bank, forma=forma, rate=rate)
        return inv

    def purchase(self, supplier, when, items, receive=True, bill=True, status="purchase"):
        self.clock(when)
        po = PurchaseOrder.objects.create(number=compras.next_number(), partner=supplier, date=when, expected_date=when + timedelta(days=4),
                                          warehouse=self.wh, payment_term_days=supplier.payment_term_days, created_by=self.admin,
                                          supplier_ref=f"COT-{self.rng.randint(100, 999)}")
        for key, qty in items:
            product = self.p[key]
            pl = PurchaseOrderLine.objects.create(order=po, product=product, description=product.name, qty=D(qty), unit=product.unit, price_unit=self.cost[key])
            pl.taxes.set(product.taxes_purchase.all())
        po.recompute()
        if status == "draft":
            return po
        compras.confirm_purchase(po, self.admin)
        if not receive:
            return po
        arrived = min(when + timedelta(days=self.rng.randint(2, 4)), self.today)
        self.clock(arrived)
        receive_purchase_order(po, self.admin, date=arrived)
        if bill:
            inv = fact.bill_from_purchase_order(po, self.admin, date=arrived, supplier_ref=f"F {self.rng.randint(1000, 99999)}")
            fact.post_invoice(inv, self.admin)
            late = 12 if supplier == self.s["muebles"] else -self.rng.randint(0, 2)
            self.pay(inv, inv.total, inv.due_date + timedelta(days=late))
        return po

    def sale(self, ckey, when, items, stage="invoiced", opportunity=None):
        """stage: draft | sent | order | delivered | invoiced."""
        customer = self.c[ckey]
        self.clock(when)
        order = SaleOrder.objects.create(number=ventas.next_number(), partner=customer, date=when, validity_date=when + timedelta(days=15),
                                         salesperson=customer.salesperson, warehouse=self.wh, payment_term_days=customer.payment_term_days,
                                         currency=customer.currency, exchange_rate=self.usd(when) if customer.currency == "USD" else D("1"),
                                         opportunity=opportunity, created_by=customer.salesperson or self.admin)
        for key, qty, price, taxes in items:
            product = self.p[key]
            sl = SaleOrderLine.objects.create(order=order, product=product, description=product.name, qty=D(qty), unit=product.unit, price_unit=D(price))
            sl.taxes.set(taxes)
        order.recompute()
        if stage == "draft":
            return order, None
        ventas.mark_sent(order, order.salesperson)
        if stage == "sent":
            return order, None
        confirmed = min(when + timedelta(days=self.rng.randint(0, 2)), self.today)
        self.clock(confirmed)
        ventas.confirm_order(order, order.salesperson)
        if opportunity is not None:
            Opportunity.objects.filter(pk=opportunity.pk).update(closed_at=core_models.LOG_CLOCK)
        if stage == "order":
            return order, None
        shipped = min(confirmed + timedelta(days=self.rng.randint(0, 3)), self.today)
        self.clock(shipped)
        if order.can_deliver:
            deliver_sale_order(order, self.admin, date=shipped)
        if stage == "delivered":
            return order, None
        inv = fact.invoice_from_sale_order(order, self.admin, date=shipped)
        fact.post_invoice(inv, self.admin)
        Invoice.objects.filter(pk=inv.pk).update(cfdi_stamped_at=core_models.LOG_CLOCK)
        return order, inv

    def collect(self, ckey, inv):
        kind, due, r = self.behaviour.get(ckey, "good"), inv.due_date, self.rng
        bank = self.bank if r.random() < 0.75 else self.bank2
        if kind == "cash":
            forma = inv.forma_pago
            self.pay(inv, inv.total, inv.date, bank=self.cash if forma == "01" else bank, forma=forma)
        elif kind == "good":
            self.pay(inv, inv.total, due - timedelta(days=r.randint(0, 4)), bank=bank)
        elif kind == "mixed":
            self.pay(inv, inv.total * D("0.5"), due - timedelta(days=r.randint(0, 3)), bank=bank)
            self.pay(inv, inv.total, due + timedelta(days=r.randint(12, 30)), bank=bank)
        else:  # slow
            self.pay(inv, inv.total * D("0.6"), due + timedelta(days=r.randint(6, 18)), bank=bank)
            if r.random() < 0.55:  # el resto se queda en cartera vencida
                self.pay(inv, inv.total, due + timedelta(days=r.randint(28, 50)), bank=bank)

    def usd(self, when):
        return D("18.20") + D(self.rng.randint(0, 60)) / 100

    def plan_sales(self, index, month):
        """Pedidos del mes: [(día, cliente, partidas)] con tendencia creciente."""
        r, plan = self.rng, []
        weights = [("bajio", 5), ("altavista", 3), ("rafael", 5), ("riviera", 3), ("anahuac", 4), ("valle", 2),
                   ("casona", 2), ("maria", 1), ("colegio", 2), ("publico", 2)]
        pool = [k for k, w in weights for _ in range(w)]
        for _ in range(10 + index):
            ckey = r.choice(pool)
            small = ckey in ("maria", "publico", "casona")
            keys = r.sample(self.goods, 1 if small else r.randint(1, 3))
            if not small and r.random() < 0.45:
                keys.append(r.choice(self.services))
            items = []
            for key in keys:
                lo, hi = self.qty_range[key]
                qty = r.randint(1, 2) if small else r.randint(lo, hi)
                items.append((key, qty, self.p[key].sale_price, [self.iva16]))
            plan.append((r.randint(8, 27), ckey, items))
        # Las ventas empiezan el día 8: para entonces ya llegó la mercancía del mes.
        return sorted((x for x in plan if self.on(month, x[0])), key=lambda x: x[0])

    def run_month(self, index, month):
        r, s, p = self.rng, self.s, self.p
        last = month_end(month)
        if d := self.on(month, 1):
            self.bill(s["renta"], d, [(p["renta"], 1, 45000)], pay_on=d)
        if d := self.on(month, 8):
            self.bill(s["internet"], d, [(p["internet"], 1, 2490)], pay_on=d, forma="04")
        if d := self.on(month, 12):
            luz = self.bill(s["luz"], d, [(p["luz"], 1, r.randint(5800, 7400))])
            self.pay(luz, luz.total, d + timedelta(days=9))
        if d := self.on(month, 15):
            self.bill(s["hosting"], d, [(p["hosting"], 1, 320)], pay_on=d, currency="USD", rate=self.usd(d))
        if d := self.on(month, 27):
            self.bill(s["contador"], d, [(p["honorarios"], 1, 12000)], pay_on=d + timedelta(days=1))
        if last <= self.today:
            self.clock(last)
            create_entry("E", last, f"Nómina de {last:%m/%Y}", [
                jl(Account.objects.get(code="601.01"), debit=D("148000"), description="Sueldos y salarios"),
                jl(Account.objects.get(code="216.01"), credit=D("16900"), description="ISR retenido a trabajadores"),
                jl(self.bank.account, credit=D("131100"), description="Dispersión de nómina"),
            ], user=self.admin, reference=f"NOM-{last:%Y%m}")

        plan = self.plan_sales(index, month)
        need = defaultdict(int)
        for _, _, items in plan:
            for key, qty, _, _ in items:
                if key in self.goods:
                    need[key] += qty
        by_supplier = defaultdict(list)
        closing = index >= len(self.months) - 2
        for key in self.goods:
            # Se compra lo del mes más un colchón; laptops y tóner se dejan bajos al final
            # para que el demo muestre alertas de existencia mínima.
            safety = 0 if (closing and key in ("lap", "ton")) else math.ceil(float(p[key].min_stock) * 1.6)
            short = need[key] + safety - int(p[key].stock)
            if short > 0 and (need[key] or index == 0):
                by_supplier[self.supplier_of[key]].append((key, short))
        for n, (skey, items) in enumerate(sorted(by_supplier.items())):
            self.purchase(s[skey], self.day(month, 1 + n), items)
        for n, (dom, ckey, items) in enumerate(plan):
            when = self.day(month, dom)
            order, inv = self.sale(ckey, when, items, opportunity=self.won_opportunity(ckey, when, items) if n % 3 == 0 else None)
            if inv:
                self.collect(ckey, inv)
                self.last_invoices[ckey] = inv

    # ------------------------------------------------------------------ CRM
    def won_opportunity(self, ckey, when, items):
        customer = self.c[ckey]
        amount = sum(D(q) * D(pr) for _, q, pr, _ in items)
        first = self.p[items[0][0]].name.split(",")[0].lower()
        opp = Opportunity.objects.create(
            name=f"Suministro de {first}", partner=customer, contact_name=customer.contact_name, email=customer.email,
            phone=customer.phone, stage=Stage.objects.get(name="Propuesta"), expected_revenue=amount, probability=50,
            expected_close=when, source=self.rng.choice(["referido", "web", "llamada", "whatsapp"]), owner=customer.salesperson,
            created=timezone.make_aware(datetime.combine(when - timedelta(days=self.rng.randint(8, 20)), time(9, 30))),
        )
        Activity.objects.create(opportunity=opp, kind="reunion", summary="Levantamiento de requerimientos", due_date=when - timedelta(days=6), done=True, user=customer.salesperson)
        return opp

    def pipeline(self):
        r, t = self.rng, self.today
        st = {s.name: s for s in Stage.objects.all()}
        L, G = self.u["laura"], self.u["diego"]
        rows = [
            ("Renovación de laptops para oficinas regionales", "bajio", None, "Negociación", 486000, "referido", L, 9, 2),
            ("Cableado estructurado de nueva torre", "altavista", None, "Propuesta", 312000, "llamada", G, 18, 1),
            ("Equipamiento de 6 sucursales nuevas", "rafael", None, "Negociación", 655000, "web", L, 12, 2),
            ("Mobiliario para centro de convenciones", "riviera", None, "Calificado", 890000, "evento", G, 35, 1),
            ("Póliza anual de soporte", "anahuac", None, "Propuesta", 106800, "whatsapp", L, 14, 0),
            ("Red inalámbrica para empacadora", "valle", None, "Nuevo", 148000, "llamada", G, 40, 0),
            ("Laboratorio de cómputo para secundaria", "colegio", None, "Propuesta", 428500, "referido", L, 21, 1),
            ("Puntos de venta para dos restaurantes", "casona", None, "Calificado", 96400, "redes", L, 25, 0),
            ("Oficinas corporativas, 40 estaciones", None, "Seguros del Centro", "Nuevo", 720000, "web", G, 50, 2),
            ("Renta de equipo de impresión", None, "Notaría 14 de Zapopan", "Nuevo", 64000, "whatsapp", L, 30, 0),
            ("Migración de servidores y respaldo", None, "Clínica Santa Elena", "Calificado", 235000, "referido", G, 28, 1),
            ("Salas de juntas con videoconferencia", None, "Grupo Logístico Occidente", "Propuesta", 184000, "evento", L, 16, 1),
        ]
        contacts = ["Lic. Fernanda Ochoa", "Ing. Mateo Cervantes", "C.P. Rebeca Lomelí", "Dr. Iván Saucedo"]
        for name, ckey, company, stage, amount, source, owner, days, prio in rows:
            partner = self.c[ckey] if ckey else None
            opp = Opportunity.objects.create(
                name=name, partner=partner, company_name=company or "", stage=st[stage], probability=st[stage].probability,
                contact_name=partner.contact_name if partner else r.choice(contacts),
                email=partner.email if partner else "contacto@prospecto.example", phone=partner.phone if partner else "33 5550 01" + str(r.randint(10, 99)),
                expected_revenue=D(amount), expected_close=t + timedelta(days=days), source=source, owner=owner, priority=prio,
                created=timezone.now() - timedelta(days=r.randint(3, 40)),
            )
            kind, text = r.choice([("llamada", "Llamada de seguimiento"), ("reunion", "Presentar propuesta económica"),
                                   ("whatsapp", "Confirmar visita por WhatsApp"), ("correo", "Enviar ficha técnica")])
            Activity.objects.create(opportunity=opp, kind=kind, summary=text, due_date=t + timedelta(days=r.randint(-3, 9)), user=owner)
        for name, company, amount, reason in [("Equipo para call center", "Contacto Total del Norte", 540000, "Eligieron a un proveedor con financiamiento"),
                                              ("Sillas para auditorio", "Universidad del Lago", 212000, "Proyecto pospuesto al siguiente ciclo")]:
            opp = Opportunity.objects.create(name=name, company_name=company, contact_name=r.choice(contacts), stage=st["Propuesta"],
                                             expected_revenue=D(amount), source="llamada", owner=G, created=timezone.now() - timedelta(days=60))
            mark_lost(opp, G, reason)

    # ------------------------------------------------------- cierre y extras
    def extras(self):
        r, p, c = self.rng, self.p, self.c
        m3, m4, m5 = self.months[3], self.months[4], self.months[5]
        # Exportación de servicios en dólares, cobrada a otro tipo de cambio.
        when = self.day(m4, 10)
        order, inv = self.sale("pacific", when, [("con", 40, 120, [self.iva0])])
        self.pay(inv, inv.total, self.day(m5, 12), bank=self.bank_usd, rate=inv.exchange_rate + D("0.27"))
        # Nota de crédito por bonificación del 5 %.
        target = Invoice.objects.filter(kind="out_invoice", status="posted", partner=c["bajio"]).order_by("-date").first()
        if target:
            when = min(target.date + timedelta(days=5), self.today)
            self.clock(when)
            nc = fact.credit_note_from_invoice(target, self.admin, date=when)
            nc.lines.all().delete()
            line = InvoiceLine.objects.create(invoice=nc, description=f"Bonificación comercial del 5% sobre la factura {target.number}",
                                              qty=D("1"), unit="ACT", price_unit=q2(target.subtotal * D("0.05")), sat_code="84111506")
            line.taxes.set([self.iva16])
            fact.post_invoice(nc, self.admin)
        # Factura cancelada (operación que no se llevó a cabo).
        when = self.day(m3, 19)
        order, inv = self.sale("valle", when, [("ups", 2, p["ups"].sale_price, [self.iva16])], stage="order")
        inv = fact.invoice_from_sale_order(order, self.admin, date=when)
        fact.post_invoice(inv, self.admin)
        self.clock(when + timedelta(days=1))
        fact.cancel_invoice(inv, self.admin, reason="03")
        ventas.cancel_order(order, self.admin)
        # Traspaso entre cuentas propias: la cobranza entra por un banco y los pagos salen por otro.
        when = self.day(m5, 16)
        self.clock(when)
        create_entry("D", when, "Traspaso entre cuentas propias", [
            jl(self.bank.account, debit=D("600000"), description="Traspaso recibido"),
            jl(self.bank2.account, credit=D("600000"), description="Traspaso enviado"),
        ], user=self.admin, reference="TRASPASO-01")
        # Merma detectada en conteo físico.
        self.clock(self.day(m4, 22))
        if p["mon"].stock >= 1:
            adjust_stock(p["mon"], self.wh, p["mon"].stock_in(self.wh) - 1, self.admin, reason="Equipo dañado en almacén", date=self.day(m4, 22))

    def open_documents(self):
        """Documentos en proceso, para que cada bandeja tenga algo que atender."""
        t, p, c = self.today, self.p, self.c
        self.sale("bajio", t, [("lap", 6, p["lap"].sale_price, [self.iva16]), ("ins", 2, p["ins"].sale_price, [self.iva16])], stage="draft")
        self.sale("rafael", t - timedelta(days=1), [("mon", 8, p["mon"].sale_price, [self.iva16]), ("ups", 4, p["ups"].sale_price, [self.iva16])], stage="sent")
        self.sale("colegio", t - timedelta(days=1), [("sil", 12, p["sil"].sale_price, [self.iva16])], stage="sent")
        self.sale("anahuac", t, [("pol", 1, p["pol"].sale_price, [self.iva16]), ("con", 10, p["con"].sale_price, [self.iva16])], stage="order")
        self.purchase(self.s["computo"], t, [("lap", 12), ("ton", 20)], receive=False)
        self.purchase(self.s["muebles"], t, [("sil", 15)], status="draft")
        order, _ = self.sale("riviera", t, [("con", 16, p["con"].sale_price, [self.iva16])], stage="order")
        fact.invoice_from_sale_order(order, self.admin, date=t)

    def close_periods(self):
        """Determinación mensual de IVA y entero de impuestos de los meses cerrados."""
        for month in self.months:
            last = month_end(month)
            if last > self.today:
                continue
            self.clock(last)
            reports.settle_iva(month.year, month.month, self.admin)
            pay_day = add_months(month, 1) + timedelta(days=16)
            if pay_day > self.today:
                continue
            lines, total = [], D("0")
            for code in ("213.01", "216.01", "216.04", "216.10"):
                account = Account.objects.get(code=code)
                agg = JournalLine.objects.filter(account=account, entry__date__lte=last).aggregate(d=Sum("debit"), c=Sum("credit"))
                balance = (agg["c"] or 0) - (agg["d"] or 0)
                if balance > 0:
                    lines.append(jl(account, debit=balance, description=f"Entero de {account.name}"))
                    total += balance
            if total:
                self.clock(pay_day)
                lines.append(jl(self.bank.account, credit=total, description="Pago de impuestos"))
                create_entry("E", pay_day, f"Pago de impuestos de {last:%m/%Y}", lines, user=self.admin, reference=f"IMP-{last:%Y%m}")

    @transaction.atomic
    def run(self):
        load_base_data()
        self.users(); self.company(); self.catalogs(); self.partners(); self.products()
        self.last_invoices = {}
        first = self.months[0]
        self.clock(first)
        create_entry("D", first, "Aportación inicial de los socios", [
            jl(self.bank.account, debit=D("2500000"), description="Depósito de capital"),
            jl(Account.objects.get(code="301.01"), credit=D("2500000"), description="Capital social"),
        ], user=self.admin, reference="ACTA-01")
        create_entry("E", self.day(first, 2), "Compra de equipo de cómputo y mobiliario para oficina", [
            jl(Account.objects.get(code="156.01"), debit=D("180000"), description="Equipo de cómputo"),
            jl(Account.objects.get(code="155.01"), debit=D("95000"), description="Mobiliario"),
            jl(Account.objects.get(code="118.01"), debit=D("44000"), description="IVA acreditable pagado"),
            jl(self.bank.account, credit=D("319000"), description="Transferencia"),
        ], user=self.admin, reference="ACT-FIJO")
        for index, month in enumerate(self.months):
            self.say(f"  {month:%m/%Y}…")
            self.run_month(index, month)
        self.extras()
        self.close_periods()
        self.pipeline()
        self.open_documents()
        core_models.LOG_CLOCK = None


def ensure_demo_users():
    """Restituye las cuentas de prueba (por si alguien les cambió la contraseña)."""
    for username, password, *_ in DEMO_USERS:
        user = User.objects.filter(username=username).first()
        if user is not None and password and not user.check_password(password):
            user.set_password(password)
            user.save(update_fields=["password"])


def has_demo_data():
    return Partner.objects.exists()


def wipe():
    """Borra operaciones, catálogos y cuentas ajenas al demo para recargarlo desde cero."""
    from django.apps import apps
    from django.db import connection

    keep = {"auth", "contenttypes", "sessions"}
    with connection.constraint_checks_disabled(), connection.cursor() as cursor:
        for model in apps.get_models():
            if model._meta.app_label in keep or not model._meta.managed:
                continue
            cursor.execute(f'DELETE FROM "{model._meta.db_table}"')
            for field in model._meta.local_many_to_many:
                cursor.execute(f'DELETE FROM "{field.m2m_db_table()}"')
    # Las cuentas creadas durante las pruebas también se van; las de demostración se conservan.
    User.objects.exclude(username__in=[u[0] for u in DEMO_USERS]).delete()


def load_demo(stdout=None, reset=False):
    if reset:
        wipe()
    Demo(stdout).run()
