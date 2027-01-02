"""Ciclos completos a través de las pantallas: venta, compra, notas de crédito y cancelaciones."""
from datetime import date

from django.urls import reverse

from compras.models import PurchaseOrder
from contabilidad import reports
from contabilidad.models import JournalEntry
from facturacion.models import Invoice, Payment
from inventario.models import Product
from ventas.models import SaleOrder

from .base import D, KeplerTestCase, lines_payload


class PurchaseThenSaleFlow(KeplerTestCase):
    def buy(self, c, qty=10, cost="600"):
        data = {"partner": self.supplier.pk, "date": date.today().isoformat(), "warehouse": self.warehouse.pk,
                "payment_term_days": 30, "currency": "MXN", "exchange_rate": "1", "supplier_ref": "", "notes": "",
                "expected_date": ""}
        data.update(lines_payload([(self.product, qty, cost, [self.iva])]))
        r = c.post(reverse("compras:new"), data)
        self.assertEqual(r.status_code, 302, r.content.decode()[:2000] if r.status_code == 200 else "")
        po = PurchaseOrder.objects.latest("id")
        url = reverse("compras:detail", args=[po.pk])
        c.post(url, {"accion": "confirmar"})
        c.post(url, {"accion": "recibir"})
        r = c.post(url, {"accion": "facturar"})
        bill = Invoice.objects.filter(kind="in_invoice").latest("id")
        self.assertRedirects(r, reverse("facturacion:edit", args=[bill.pk]), fetch_redirect_response=False)
        c.post(reverse("facturacion:edit", args=[bill.pk]), {
            "partner": self.supplier.pk, "supplier_ref": "F-881", "supplier_uuid": "", "date": date.today().isoformat(),
            "payment_term_days": 30, "metodo_pago": "PPD", "forma_pago": "99", "currency": "MXN", "exchange_rate": "1", "notes": "",
        })
        c.post(reverse("facturacion:detail", args=[bill.pk]), {"accion": "publicar"})
        bill.refresh_from_db()
        return po, bill

    def sell(self, c, qty=4, price="1000"):
        data = {"partner": self.customer.pk, "date": date.today().isoformat(), "validity_date": "", "salesperson": self.admin.pk,
                "warehouse": self.warehouse.pk, "payment_term_days": 30, "currency": "MXN", "exchange_rate": "1",
                "client_ref": "OC-55", "notes": ""}
        data.update(lines_payload([(self.product, qty, price, [self.iva]), (self.service, 1, "500", [self.iva])]))
        r = c.post(reverse("ventas:new"), data)
        self.assertEqual(r.status_code, 302, r.content.decode()[:2000] if r.status_code == 200 else "")
        return SaleOrder.objects.latest("id")

    def test_full_cycle_keeps_books_square(self):
        c = self.login()
        po, bill = self.buy(c)
        self.assertEqual(po.status, "draft")  # instancia previa a la confirmación
        po.refresh_from_db()
        self.assertEqual((po.status, po.receipt_status, po.invoice_status), ("purchase", "full", "full"))
        self.assertEqual(bill.status, "posted")
        self.assertEqual(bill.total, D("6960.00"))
        product = Product.objects.get(pk=self.product.pk)
        self.assertEqual(product.stock, D("10"))
        self.assertEqual(product.cost, D("600"))
        self.assertEqual(reports.account_balance("205.99"), 0)  # recibido y facturado: la cuenta puente queda en cero
        self.assert_books_square()

        order = self.sell(c)
        self.assertEqual(order.total, D("5220.00"))
        url = reverse("ventas:detail", args=[order.pk])
        c.post(url, {"accion": "confirmar"})
        c.post(url, {"accion": "entregar"})
        r = c.post(url, {"accion": "facturar"})
        inv = Invoice.objects.filter(kind="out_invoice").latest("id")
        self.assertRedirects(r, reverse("facturacion:detail", args=[inv.pk]), fetch_redirect_response=False)
        c.post(reverse("facturacion:detail", args=[inv.pk]), {"accion": "publicar"})
        inv.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual((order.status, order.delivery_status, order.invoice_status), ("sale", "full", "full"))
        self.assertEqual((inv.status, inv.metodo_pago, inv.forma_pago), ("posted", "PPD", "99"))
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, D("6"))
        self.assertEqual(reports.account_balance("501.01"), D("2400.00"))  # 4 piezas a costo promedio 600
        self.assertEqual(reports.account_balance("209.01"), D("720.00"))  # IVA trasladado todavía no cobrado
        self.assert_books_square()

        # Cobro parcial y liquidación: el IVA pasa a cobrado en proporción
        pay_url = reverse("facturacion:pay", args=[inv.pk])
        base = {"date": date.today().isoformat(), "bank_account": self.bank.pk, "forma_pago": "03", "reference": "SPEI 1"}
        self.assertEqual(c.post(pay_url, {**base, "amount": "2610.00"}).status_code, 302)
        self.assertEqual(reports.account_balance("208.01"), D("360.00"))
        self.assertEqual(reports.account_balance("209.01"), D("360.00"))
        self.assertEqual(c.post(pay_url, {**base, "amount": "9999"}).status_code, 200)  # excede el saldo: no se registra
        self.assertEqual(c.post(pay_url, {**base, "amount": "2610.00"}).status_code, 302)
        inv.refresh_from_db()
        self.assertEqual((inv.status, inv.amount_residual), ("paid", D("0.00")))
        self.assertEqual(reports.account_balance("209.01"), 0)
        self.assertEqual(reports.account_balance("208.01"), D("720.00"))
        self.assertEqual(Payment.objects.filter(kind="inbound").exclude(cfdi_uuid="").count(), 2)

        # Pago al proveedor: el IVA acreditable pasa a pagado
        r = c.post(reverse("facturacion:pay", args=[bill.pk]), {**base, "amount": "6960.00"})
        self.assertEqual(r.status_code, 302)
        self.assertEqual(reports.account_balance("118.01"), D("960.00"))
        self.assertEqual(reports.account_balance("119.01"), 0)
        self.assert_books_square()

        # Resultado: 4,500 de ingresos menos 2,400 de costo
        today = date.today()
        result = reports.income_statement(date(today.year, 1, 1), today)
        self.assertEqual(result["ingresos"]["total"], D("4500.00"))
        self.assertEqual(result["utilidad_bruta"], D("2100.00"))
        iva = reports.iva_report(today.year, today.month)
        self.assertEqual((iva["causado"], iva["acreditable"]), (D("720.00"), D("960.00")))
        self.assertEqual(iva["a_favor"], D("240.00"))

        # Las pantallas de detalle y los archivos responden
        for name, pk in (("facturacion:detail", inv.pk), ("facturacion:print", inv.pk), ("facturacion:xml", inv.pk),
                         ("ventas:detail", order.pk), ("ventas:print", order.pk), ("compras:detail", po.pk),
                         ("facturacion:detail", bill.pk), ("inventario:detail", self.product.pk)):
            self.assertEqual(c.get(reverse(name, args=[pk])).status_code, 200, name)

    def test_cannot_deliver_without_stock(self):
        c = self.login()
        order = self.sell(c, qty=3)
        url = reverse("ventas:detail", args=[order.pk])
        c.post(url, {"accion": "confirmar"})
        r = c.post(url, {"accion": "entregar"}, follow=True)
        order.refresh_from_db()
        self.assertEqual(order.delivery_status, "no")
        self.assertContains(r, "Existencias insuficientes", status_code=200)
        self.assertEqual(JournalEntry.objects.count(), 0)

    def test_payment_cancel_and_invoice_cancel_restore_everything(self):
        c = self.login()
        self.buy(c)
        order = self.sell(c)
        url = reverse("ventas:detail", args=[order.pk])
        for action in ("confirmar", "entregar", "facturar"):
            c.post(url, {"accion": action})
        inv = Invoice.objects.filter(kind="out_invoice").latest("id")
        inv_url = reverse("facturacion:detail", args=[inv.pk])
        c.post(inv_url, {"accion": "publicar"})
        c.post(reverse("facturacion:pay", args=[inv.pk]), {"date": date.today().isoformat(), "bank_account": self.bank.pk,
                                                         "forma_pago": "03", "reference": "", "amount": "1000"})
        payment = Payment.objects.latest("id")
        # Con pagos aplicados la factura no se cancela
        c.post(inv_url, {"accion": "cancelar", "motivo": "02"})
        inv.refresh_from_db()
        self.assertEqual(inv.status, "posted")
        c.post(reverse("pagos:detail", args=[payment.pk]), {"accion": "cancelar"})
        inv.refresh_from_db()
        self.assertEqual(inv.amount_residual, inv.total)
        c.post(inv_url, {"accion": "cancelar", "motivo": "02"})
        inv.refresh_from_db()
        order.refresh_from_db()
        self.assertEqual((inv.status, inv.cancel_reason), ("cancelled", "02"))
        self.assertEqual(order.invoice_status, "no")
        self.assertEqual(reports.account_balance("105.01"), 0)
        self.assertEqual(reports.account_balance("401.01"), 0)
        self.assertEqual(reports.account_balance("208.01"), 0)
        self.assertEqual(reports.account_balance("209.01"), 0)
        self.assert_books_square()

    def test_credit_note_reduces_balance(self):
        c = self.login()
        self.buy(c)
        order = self.sell(c)
        url = reverse("ventas:detail", args=[order.pk])
        for action in ("confirmar", "entregar", "facturar"):
            c.post(url, {"accion": action})
        inv = Invoice.objects.filter(kind="out_invoice").latest("id")
        c.post(reverse("facturacion:detail", args=[inv.pk]), {"accion": "publicar"})
        r = c.post(reverse("facturacion:detail", args=[inv.pk]), {"accion": "nota"})
        nc = Invoice.objects.filter(kind="out_refund").latest("id")
        self.assertRedirects(r, reverse("facturacion:edit", args=[nc.pk]), fetch_redirect_response=False)
        self.assertEqual(c.get(reverse("facturacion:edit", args=[nc.pk])).status_code, 200)
        c.post(reverse("facturacion:detail", args=[nc.pk]), {"accion": "publicar"})
        inv.refresh_from_db()
        nc.refresh_from_db()
        self.assertEqual(nc.status, "paid")
        self.assertEqual((inv.status, inv.amount_residual), ("paid", D("0.00")))
        self.assertEqual(reports.account_balance("105.01"), 0)
        self.assert_books_square()

    def test_quote_edit_and_stock_adjustment(self):
        c = self.login()
        order = self.sell(c, qty=2)
        line = order.lines.first()
        data = {"partner": self.customer.pk, "date": date.today().isoformat(), "validity_date": "", "salesperson": self.admin.pk,
                "warehouse": self.warehouse.pk, "payment_term_days": 0, "currency": "MXN", "exchange_rate": "1", "client_ref": "",
                "notes": "", "lines-TOTAL_FORMS": 2, "lines-INITIAL_FORMS": 2, "lines-MIN_NUM_FORMS": 0, "lines-MAX_NUM_FORMS": 1000}
        for i, l in enumerate(order.lines.all()):
            data.update({f"lines-{i}-id": l.pk, f"lines-{i}-product": l.product_id, f"lines-{i}-description": l.description,
                         f"lines-{i}-qty": "5" if l.pk == line.pk else l.qty, f"lines-{i}-unit": l.unit,
                         f"lines-{i}-price_unit": l.price_unit, f"lines-{i}-discount": "10" if l.pk == line.pk else "0",
                         f"lines-{i}-taxes": [self.iva.pk], f"lines-{i}-DELETE": "" if l.pk == line.pk else "on"})
        r = c.post(reverse("ventas:edit", args=[order.pk]), data)
        self.assertEqual(r.status_code, 302, r.content.decode()[:1500] if r.status_code == 200 else "")
        order.refresh_from_db()
        self.assertEqual(order.lines.count(), 1)
        self.assertEqual(order.subtotal, D("4500.00"))
        self.assertEqual(order.total, D("5220.00"))
        # Ajuste por conteo físico con costo conocido
        self.buy(c, qty=5, cost="100")
        r = c.post(reverse("inventario:detail", args=[self.product.pk]),
                   {"warehouse": self.warehouse.pk, "new_qty": "3", "reason": "Conteo"})
        self.assertEqual(r.status_code, 302)
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, D("3"))
        self.assertEqual(reports.account_balance("115.01"), D("300.00"))
        self.assert_books_square()
