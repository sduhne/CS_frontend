from datetime import date

from django.core.exceptions import ValidationError
from django.test import SimpleTestCase

from core import sat
from core.templatetags.kepler import fmt

from .base import D, KeplerTestCase
from contactos.models import Partner
from facturacion import cfdi, services
from facturacion.models import Invoice, InvoiceLine


class RfcTests(SimpleTestCase):
    def test_generated_rfc_passes_check_digit(self):
        rfc = sat.construir_rfc("ABC", date(2010, 1, 15))
        res = sat.validar_rfc(rfc)
        self.assertTrue(res["ok"])
        self.assertEqual(res["tipo"], "moral")
        self.assertEqual(res["aviso"], "")

    def test_person_rfc_has_13_chars(self):
        res = sat.validar_rfc(sat.construir_rfc("GOLA", date(1985, 7, 3)))
        self.assertEqual(res["tipo"], "fisica")

    def test_wrong_check_digit_only_warns(self):
        rfc = sat.construir_rfc("ABC", date(2010, 1, 15))
        wrong = rfc[:-1] + ("1" if rfc[-1] != "1" else "2")
        res = sat.validar_rfc(wrong)
        self.assertTrue(res["ok"])
        self.assertTrue(res["aviso"])

    def test_bad_structure_and_bad_date_block(self):
        self.assertFalse(sat.validar_rfc("ABC123")["ok"])
        self.assertFalse(sat.validar_rfc("ABC101345AB1")["ok"])  # mes 13

    def test_generic_rfcs(self):
        self.assertEqual(sat.validar_rfc("XAXX010101000")["tipo"], "generico")
        self.assertEqual(sat.validar_rfc("xexx010101000")["tipo"], "generico")

    def test_true_minus_and_no_negative_zero(self):
        self.assertEqual(fmt(D("-1234.5")), "\u22121,234.50")
        self.assertEqual(fmt(D("-0.001")), "0.00")


class CfdiRulesTests(KeplerTestCase):
    def _invoice(self, **kwargs):
        inv = Invoice.objects.create(kind="out_invoice", partner=self.customer, **kwargs)
        line = InvoiceLine.objects.create(invoice=inv, product=self.service, description="Servicio", qty=2, unit="E48",
                                          price_unit=D("500"), sat_code="81112200")
        line.taxes.add(self.iva)
        inv.recompute()
        return inv

    def test_regimen_must_match_person_type(self):
        partner = Partner(name="X", rfc=sat.construir_rfc("ABC", date(2010, 1, 15)), regimen_fiscal="605", zip_code="44100")
        with self.assertRaises(ValidationError):
            partner.full_clean()

    def test_ppd_forces_forma_99_and_pue_forbids_it(self):
        inv = self._invoice(metodo_pago="PPD", forma_pago="03")
        services.post_invoice(inv, self.admin)
        inv.refresh_from_db()
        self.assertEqual(inv.forma_pago, "99")
        with self.assertRaises(ValidationError):
            services.post_invoice(self._invoice(metodo_pago="PUE", forma_pago="99"), self.admin)

    def test_posted_invoice_xml_and_payment_complement(self):
        inv = self._invoice(metodo_pago="PPD", forma_pago="99", payment_term_days=30)
        services.post_invoice(inv, self.admin)
        inv.refresh_from_db()
        self.assertEqual(inv.total, D("1160.00"))
        self.assertTrue(inv.cfdi_uuid.startswith("DEMO-"))
        xml = cfdi.build_invoice_xml(inv)
        for piece in ('Version="4.0"', 'MetodoPago="PPD"', 'FormaPago="99"', 'Total="1160.00"', self.customer.rfc, "81112200"):
            self.assertIn(piece, xml)
        first = services.register_payment(inv, D("400"), date.today(), self.bank, "03", self.admin)
        second = services.register_payment(inv, D("760"), date.today(), self.bank, "03", self.admin)
        inv.refresh_from_db()
        self.assertEqual(inv.status, "paid")
        self.assertTrue(first.cfdi_uuid)
        rep = cfdi.build_payment_xml(second)
        for piece in ('NumParcialidad="2"', 'ImpSaldoAnt="760.00"', 'ImpSaldoInsoluto="0.00"', 'ImpPagado="760.00"'):
            self.assertIn(piece, rep)
        self.assert_books_square()

    def test_payment_cannot_exceed_balance_or_use_forma_99(self):
        inv = self._invoice(metodo_pago="PPD", forma_pago="99")
        services.post_invoice(inv, self.admin)
        with self.assertRaises(ValidationError):
            services.register_payment(inv, D("2000"), date.today(), self.bank, "03", self.admin)
        with self.assertRaises(ValidationError):
            services.register_payment(inv, D("100"), date.today(), self.bank, "99", self.admin)
