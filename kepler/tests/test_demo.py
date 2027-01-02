"""La empresa de demostración: se carga, cuadra y todas sus pantallas abren."""
import re

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from contabilidad import reports
from contabilidad.models import JournalEntry
from core import demo
from core.models import Profile
from core.setup import load_base_data
from facturacion.models import Invoice, Payment
from ventas.models import SaleOrder

User = get_user_model()


@override_settings(DEMO_MODE=True)
class DemoCompanyTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        load_base_data()
        demo.load_demo()

    def client_for(self, username):
        c = Client()
        self.assertTrue(c.login(username=username, password="123"), username)
        return c

    def test_books_are_consistent(self):
        for check in reports.integrity(timezone.localdate()):
            self.assertEqual(check["diff"], 0, check["name"])
        self.assertGreater(JournalEntry.objects.count(), 300)
        self.assertGreater(Invoice.objects.filter(kind="out_invoice", status="posted").count(), 10)
        self.assertGreater(Payment.objects.count(), 100)

    def test_demo_accounts(self):
        self.assertEqual(Profile.objects.get(user__username="admin").role, "admin")
        portal = Profile.objects.get(user__username="cliente")
        self.assertEqual(portal.role, "portal")
        self.assertIsNotNone(portal.partner)
        for name in ("laura", "diego", "sofia"):
            self.assertFalse(User.objects.get(username=name).has_usable_password(), name)
        # Al arrancar, las contraseñas de las cuentas de demostración se restablecen
        admin = User.objects.get(username="admin")
        admin.set_password("otra")
        admin.save()
        demo.ensure_demo_users()
        self.assertTrue(User.objects.get(username="admin").check_password("123"))

    def crawl(self, client, start, limit=400):
        seen, queue, visited = set(), [start], 0
        while queue and visited < limit:
            url = queue.pop(0)
            key = re.sub(r"(pagina|cuenta)=\d+", r"\1=N", re.sub(r"/\d+/", "/N/", url))
            if key in seen or "/salir/" in url:
                continue
            seen.add(key)
            r = client.get(url)
            visited += 1
            self.assertLess(r.status_code, 400, url)
            if r.status_code in (301, 302) or "html" not in r.get("Content-Type", ""):
                continue
            html = r.content.decode()
            self.assertNotIn(' style="', html, url)
            for href in re.findall(r'href="([^"#]+)"', html):
                href = href.replace("&amp;", "&")
                if href.startswith("?"):
                    href = url.split("?")[0] + href
                if href.startswith("/") and not href.startswith("/static"):
                    queue.append(href)
        return visited

    def test_every_linked_page_opens_for_admin(self):
        self.assertGreater(self.crawl(self.client_for("admin"), "/"), 120)

    def test_every_linked_page_opens_in_the_portal(self):
        c = self.client_for("cliente")
        self.assertGreater(self.crawl(c, "/portal/"), 10)
        partner = Profile.objects.get(user__username="cliente").partner
        other = Invoice.objects.exclude(partner=partner).filter(kind="out_invoice", status="posted").first()
        self.assertEqual(c.get(reverse("portal:invoice", args=[other.pk])).status_code, 404)
        self.assertEqual(c.get(reverse("portal:order", args=[SaleOrder.objects.exclude(partner=partner).first().pk])).status_code, 404)

    def test_login_page_shows_demo_accounts_only_in_demo_mode(self):
        self.assertContains(Client().get(reverse("login")), "admin / 123")
        with override_settings(DEMO_MODE=False):
            self.assertNotContains(Client().get(reverse("login")), "admin / 123")

    def test_reset_restores_the_demo(self):
        c = self.client_for("admin")
        before = Invoice.objects.count()
        Invoice.objects.filter(status="draft").delete()
        User.objects.create_user("temporal", password="x")
        r = c.post(reverse("config:demo"))
        self.assertRedirects(r, reverse("home"), fetch_redirect_response=False)
        self.assertEqual(c.get(reverse("home")).status_code, 200)  # la sesión de quien restablece sigue abierta
        self.assertFalse(User.objects.filter(username="temporal").exists())
        self.assertEqual(Invoice.objects.count(), before)
        for check in reports.integrity(timezone.localdate()):
            self.assertEqual(check["diff"], 0, check["name"])
        self.assertTrue(Client().login(username="cliente", password="123"))
