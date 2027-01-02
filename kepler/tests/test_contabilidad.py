from datetime import date

from django.urls import reverse

from contabilidad import reports
from contabilidad.models import Account, JournalEntry
from contabilidad.services import create_entry
from contabilidad.services import line as jl
from django.core.exceptions import ValidationError

from .base import D, KeplerTestCase


class LedgerTests(KeplerTestCase):
    def acc(self, code):
        return Account.objects.get(code=code)

    def entry_payload(self, rows):
        data = {"kind": "D", "date": date.today().isoformat(), "concept": "Aportación de capital", "reference": "",
                "lines-TOTAL_FORMS": len(rows), "lines-INITIAL_FORMS": 0, "lines-MIN_NUM_FORMS": 0, "lines-MAX_NUM_FORMS": 1000}
        for i, (code, debit, credit) in enumerate(rows):
            data.update({f"lines-{i}-account": self.acc(code).pk, f"lines-{i}-description": "", f"lines-{i}-debit": debit,
                         f"lines-{i}-credit": credit})
        return data

    def test_unbalanced_entry_is_rejected(self):
        with self.assertRaises(ValidationError):
            create_entry("D", date.today(), "Mal", [jl(self.acc("102.01.01"), debit=D("100")), jl(self.acc("301.01"), credit=D("90"))])
        c = self.login()
        r = c.post(reverse("contabilidad:entry_new"), self.entry_payload([("102.01.01", "100", ""), ("301.01", "", "90")]))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(JournalEntry.objects.count(), 0)

    def test_group_accounts_take_no_movements(self):
        group = Account.objects.filter(is_group=True).first()
        with self.assertRaises(ValidationError):
            create_entry("D", date.today(), "Mal", [jl(group, debit=D("100")), jl(self.acc("301.01"), credit=D("100"))])

    def test_manual_entry_reports_and_reversal(self):
        c = self.login()
        r = c.post(reverse("contabilidad:entry_new"), self.entry_payload([("102.01.01", "250000", ""), ("301.01", "", "250000")]))
        self.assertEqual(r.status_code, 302)
        entry = JournalEntry.objects.get()
        today = date.today()
        self.assertRegex(entry.number, rf"^D-{today.year}-{today.month:02d}-\d{{3}}$")
        sheet = reports.balance_sheet(today)
        self.assertEqual(sheet["activo_total"], D("250000.00"))
        self.assertTrue(sheet["cuadra"])
        balanza = reports.trial_balance(today.replace(day=1), today)
        self.assertEqual(balanza["totals"]["debit"], balanza["totals"]["credit"])
        bank_row = next(row for row in balanza["rows"] if row["account"].code == "102.01.01")
        parent_row = next(row for row in balanza["rows"] if row["account"].code == "102.01")
        self.assertEqual(bank_row["closing"], D("250000.00"))
        self.assertEqual(parent_row["closing"], D("250000.00"))  # la cuenta de mayor acumula a la subcuenta
        for name in ("contabilidad:entries", "contabilidad:accounts", "contabilidad:banks", "reportes:index", "reportes:balanza",
                     "reportes:resultados", "reportes:balance", "reportes:iva", "reportes:diot", "reportes:ventas",
                     "reportes:electronica"):
            self.assertEqual(c.get(reverse(name)).status_code, 200, name)
        self.assertEqual(c.get(reverse("contabilidad:ledger") + f"?cuenta={self.acc('102.01.01').pk}").status_code, 200)
        period = f"?periodo={today.year}-{today.month:02d}"
        xml = c.get(reverse("reportes:electronica") + period + "&archivo=balanza").content.decode()
        self.assertIn("BCE:Balanza", xml)
        self.assertIn('NumCta="102.01.01"', xml)
        catalog = c.get(reverse("reportes:electronica") + period + "&archivo=catalogo").content.decode()
        self.assertIn("catalogocuentas:Catalogo", catalog)
        self.assertIn("text/csv", c.get(reverse("reportes:balanza") + "?formato=csv")["Content-Type"])
        c.post(reverse("contabilidad:entry", args=[entry.pk]), {"accion": "cancelar"})
        entry.refresh_from_db()
        self.assertEqual(entry.status, "cancelled")
        self.assertEqual(reports.account_balance("102.01.01"), 0)
        self.assert_books_square()
