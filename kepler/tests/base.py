"""Datos mínimos y atajos para las pruebas."""
from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from contabilidad import reports
from contabilidad.models import BankAccount
from contactos.models import Partner
from core.models import Company, Profile
from core.sat import construir_rfc
from core.setup import load_base_data
from facturacion.models import Tax
from inventario.models import Product, Warehouse

User = get_user_model()
D = Decimal


def make_user(username, role, partner=None):
    user = User.objects.create_user(username, password="123", first_name=username.title())
    Profile.objects.update_or_create(user=user, defaults={"role": role, "partner": partner})
    return user


class KeplerTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        load_base_data()
        company = Company.get()
        company.name, company.rfc, company.zip_code = "Empresa de Pruebas, S.A. de C.V.", construir_rfc("EPR", date(2015, 3, 2)), "44100"
        company.save()
        cls.iva = Tax.objects.get(code="IVA16")
        cls.ret_isr = Tax.objects.get(code="RET_ISR10")
        cls.ret_iva = Tax.objects.get(code="RET_IVA")
        cls.warehouse = Warehouse.objects.first()
        cls.bank = BankAccount.objects.filter(is_cash=False, currency="MXN").first()
        cls.customer = Partner.objects.create(
            name="Cliente Uno, S.A. de C.V.", rfc=construir_rfc("CUN", date(2012, 5, 20)), zip_code="44100",
            is_customer=True, payment_term_days=30,
        )
        cls.other_customer = Partner.objects.create(
            name="Cliente Dos, S.A. de C.V.", rfc=construir_rfc("CDO", date(2014, 8, 11)), zip_code="44100", is_customer=True,
        )
        cls.supplier = Partner.objects.create(
            name="Proveedor Uno, S.A. de C.V.", rfc=construir_rfc("PUN", date(2010, 1, 15)), zip_code="44100",
            is_customer=False, is_supplier=True, payment_term_days=30,
        )
        cls.product = Product.objects.create(sku="P-1", name="Producto almacenable", kind="storable", sat_code="43211503",
                                             sale_price=D("1000"))
        cls.product.taxes_sale.add(cls.iva)
        cls.product.taxes_purchase.add(cls.iva)
        cls.service = Product.objects.create(sku="S-1", name="Servicio", kind="service", unit="E48", sat_code="81112200",
                                             sale_price=D("500"))
        cls.service.taxes_sale.add(cls.iva)
        cls.admin = make_user("admin", "admin")
        cls.seller = make_user("vendedor", "ventas")
        cls.accountant = make_user("contador", "contador")
        cls.portal_user = make_user("cliente", "portal", cls.customer)
        cls.other_portal_user = make_user("cliente2", "portal", cls.other_customer)

    def login(self, username="admin"):
        client = Client()
        self.assertTrue(client.login(username=username, password="123"))
        return client

    def assert_books_square(self):
        for check in reports.integrity(date.today()):
            self.assertEqual(check["diff"], 0, check["name"])


def lines_payload(rows, prefix="lines"):
    """rows: [(producto, cantidad, precio, [impuestos])] -> datos POST del formset de partidas."""
    data = {f"{prefix}-TOTAL_FORMS": len(rows), f"{prefix}-INITIAL_FORMS": 0, f"{prefix}-MIN_NUM_FORMS": 0,
            f"{prefix}-MAX_NUM_FORMS": 1000}
    for i, (product, qty, price, taxes) in enumerate(rows):
        data.update({
            f"{prefix}-{i}-product": product.pk if product else "", f"{prefix}-{i}-description": product.name if product else "Concepto",
            f"{prefix}-{i}-qty": qty, f"{prefix}-{i}-unit": product.unit if product else "E48", f"{prefix}-{i}-price_unit": price,
            f"{prefix}-{i}-discount": 0, f"{prefix}-{i}-taxes": [t.pk for t in taxes],
        })
    return data
