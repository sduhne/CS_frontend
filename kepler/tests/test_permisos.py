from datetime import date

from django.core.cache import cache
from django.test import Client, override_settings
from django.urls import reverse

from facturacion import services
from facturacion.models import Invoice, InvoiceLine
from ventas.models import SaleOrder, SaleOrderLine

from .base import D, KeplerTestCase


class AccessTests(KeplerTestCase):
    def _invoice(self, partner, post=True):
        inv = Invoice.objects.create(kind="out_invoice", partner=partner, metodo_pago="PPD", forma_pago="99")
        line = InvoiceLine.objects.create(invoice=inv, product=self.service, description="Servicio", qty=1, unit="E48",
                                          price_unit=D("500"), sat_code="81112200")
        line.taxes.add(self.iva)
        inv.recompute()
        if post:
            services.post_invoice(inv, self.admin)
        return inv

    def _quote(self, partner, status):
        order = SaleOrder.objects.create(number=f"PV-{partner.pk}-{status}", partner=partner, warehouse=self.warehouse,
                                         status=status, salesperson=self.seller)
        line = SaleOrderLine.objects.create(order=order, product=self.service, description="Servicio", qty=1, unit="E48",
                                            price_unit=D("500"))
        line.taxes.add(self.iva)
        order.recompute()
        return order

    def test_anonymous_is_sent_to_login(self):
        c = Client()
        for name in ("home", "ventas:list", "facturacion:list", "reportes:index", "portal:home", "config:users"):
            r = c.get(reverse(name))
            self.assertEqual(r.status_code, 302, name)
            self.assertIn(reverse("login"), r["Location"])

    def test_roles_limit_modules(self):
        seller = self.login("vendedor")
        self.assertEqual(seller.get(reverse("ventas:list")).status_code, 200)
        self.assertEqual(seller.get(reverse("home")).status_code, 200)
        for name in ("contabilidad:entries", "reportes:index", "config:users", "compras:list"):
            self.assertEqual(seller.get(reverse(name)).status_code, 403, name)
        accountant = self.login("contador")
        self.assertEqual(accountant.get(reverse("reportes:balanza")).status_code, 200)
        self.assertEqual(accountant.get(reverse("ventas:list")).status_code, 403)
        self.assertEqual(accountant.get(reverse("config:users")).status_code, 403)

    def test_portal_user_only_sees_own_documents(self):
        mine, theirs, draft = self._invoice(self.customer), self._invoice(self.other_customer), self._invoice(self.customer, post=False)
        my_quote, my_draft = self._quote(self.customer, "sent"), self._quote(self.customer, "draft")
        their_quote = self._quote(self.other_customer, "sent")
        c = self.login("cliente")
        # El ERP interno lo regresa a su portal
        for name in ("home", "ventas:list", "facturacion:list", "contabilidad:entries", "config:users"):
            self.assertRedirects(c.get(reverse(name)), reverse("portal:home"), fetch_redirect_response=False)
        self.assertRedirects(c.get(reverse("facturacion:detail", args=[mine.pk])), reverse("portal:home"), fetch_redirect_response=False)
        home = c.get(reverse("portal:home"))
        self.assertContains(home, mine.number)
        self.assertNotContains(home, theirs.number)
        listing = c.get(reverse("portal:invoices")).content.decode()
        self.assertIn(mine.number, listing)
        self.assertNotIn(theirs.number, listing)
        for name in ("portal:invoice", "portal:invoice_xml", "portal:invoice_print"):
            self.assertEqual(c.get(reverse(name, args=[mine.pk])).status_code, 200, name)
            self.assertEqual(c.get(reverse(name, args=[theirs.pk])).status_code, 404, name)
            self.assertEqual(c.get(reverse(name, args=[draft.pk])).status_code, 404, name)
        self.assertEqual(c.get(reverse("portal:order", args=[my_quote.pk])).status_code, 200)
        self.assertEqual(c.get(reverse("portal:order", args=[my_draft.pk])).status_code, 404)
        self.assertEqual(c.get(reverse("portal:order", args=[their_quote.pk])).status_code, 404)
        # No puede aceptar la cotización de otro cliente; la suya sí
        c.post(reverse("portal:order", args=[their_quote.pk]), {"accion": "aceptar"})
        their_quote.refresh_from_db()
        self.assertEqual(their_quote.status, "sent")
        c.post(reverse("portal:order", args=[my_quote.pk]), {"accion": "aceptar"})
        my_quote.refresh_from_db()
        self.assertEqual(my_quote.status, "sale")

    def test_staff_is_kept_out_of_the_portal(self):
        r = self.login("admin").get(reverse("portal:home"))
        self.assertRedirects(r, reverse("home"), fetch_redirect_response=False)

    def test_logout_needs_post_and_csrf_is_enforced(self):
        c = Client(enforce_csrf_checks=True)
        c.login(username="admin", password="123")
        self.assertEqual(c.get(reverse("logout")).status_code, 405)
        self.assertEqual(c.post(reverse("logout")).status_code, 403)
        self.assertEqual(c.post(reverse("ventas:new"), {}).status_code, 403)

    @override_settings(LOGIN_MAX_ATTEMPTS=3)
    def test_login_pauses_after_repeated_failures(self):
        cache.clear()
        c = Client()
        for _ in range(3):
            self.assertEqual(c.post(reverse("login"), {"username": "admin", "password": "mala"}).status_code, 200)
        self.assertEqual(c.post(reverse("login"), {"username": "admin", "password": "123"}).status_code, 429)
        cache.clear()
        self.assertEqual(c.post(reverse("login"), {"username": "admin", "password": "123"}).status_code, 302)

    def test_login_ignores_external_next(self):
        cache.clear()
        r = Client().post(reverse("login") + "?next=https://example.com/x", {"username": "admin", "password": "123"})
        self.assertRedirects(r, reverse("home"), fetch_redirect_response=False)

    def test_security_headers(self):
        r = self.login().get(reverse("home"))
        self.assertIn("default-src 'self'", r["Content-Security-Policy"])
        self.assertIn("frame-ancestors 'none'", r["Content-Security-Policy"])
        self.assertEqual(r["X-Frame-Options"], "DENY")
        self.assertEqual(r["X-Robots-Tag"], "noindex, nofollow")
        self.assertIn("no-store", r["Cache-Control"])
        html = r.content.decode()
        self.assertNotIn(' style="', html)
        self.assertNotIn("http://", html.replace("http://www.w3.org", ""))
