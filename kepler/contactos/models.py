from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import F, Sum

from core import sat
from core.models import D0


class Partner(models.Model):
    """Cliente y/o proveedor, con sus datos fiscales."""

    KIND = [("moral", "Persona moral"), ("fisica", "Persona física")]

    name = models.CharField("Nombre o razón social", max_length=200)
    trade_name = models.CharField("Nombre comercial", max_length=200, blank=True)
    kind = models.CharField("Tipo de persona", max_length=6, choices=KIND, default="moral")
    is_customer = models.BooleanField("Es cliente", default=True)
    is_supplier = models.BooleanField("Es proveedor", default=False)
    rfc = models.CharField("RFC", max_length=13, default=sat.RFC_GENERICO_NACIONAL)
    regimen_fiscal = models.CharField("Régimen fiscal", max_length=3, choices=sat.REGIMEN_FISCAL, default="601")
    uso_cfdi = models.CharField("Uso del CFDI", max_length=4, choices=sat.USO_CFDI, default="G03")
    zip_code = models.CharField("C.P. del domicilio fiscal", max_length=5, blank=True)
    street = models.CharField("Calle y número", max_length=200, blank=True)
    colonia = models.CharField("Colonia", max_length=120, blank=True)
    city = models.CharField("Ciudad / municipio", max_length=120, blank=True)
    state = models.CharField("Estado", max_length=3, choices=sat.ESTADOS, blank=True)
    contact_name = models.CharField("Contacto", max_length=120, blank=True)
    email = models.EmailField("Correo", blank=True)
    phone = models.CharField("Teléfono / WhatsApp", max_length=40, blank=True)
    payment_term_days = models.PositiveSmallIntegerField("Días de crédito", default=0)
    credit_limit = models.DecimalField("Límite de crédito", max_digits=16, decimal_places=2, default=D0)
    forma_pago = models.CharField("Forma de pago habitual", max_length=2, choices=sat.FORMA_PAGO, default="03")
    currency = models.CharField("Moneda", max_length=3, choices=sat.MONEDAS, default="MXN")
    tipo_tercero = models.CharField("Tipo de tercero (DIOT)", max_length=2, choices=sat.TIPO_TERCERO, default="04")
    tipo_operacion = models.CharField("Tipo de operación (DIOT)", max_length=2, choices=sat.TIPO_OPERACION, default="85")
    salesperson = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="Vendedor", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="partners",
    )
    notes = models.TextField("Notas", blank=True)
    active = models.BooleanField("Activo", default=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Contacto"

    def __str__(self):
        return self.name

    def clean(self):
        res = sat.validar_rfc(self.rfc)
        if not res["ok"]:
            raise ValidationError({"rfc": res["error"]})
        self.rfc = res["rfc"]
        if res["tipo"] in ("moral", "fisica"):
            self.kind = res["tipo"]
        validos = sat.REGIMEN_MORAL if self.kind == "moral" else sat.REGIMEN_FISICA
        if res["tipo"] != "generico" and self.regimen_fiscal not in validos:
            raise ValidationError(
                {"regimen_fiscal": f"Este régimen no aplica a una {self.get_kind_display().lower()}."}
            )
        if self.zip_code and not (self.zip_code.isdigit() and len(self.zip_code) == 5):
            raise ValidationError({"zip_code": "El código postal debe tener 5 dígitos."})

    @property
    def rfc_aviso(self):
        return sat.validar_rfc(self.rfc)["aviso"]

    @property
    def address(self):
        parts = [self.street, self.colonia, f"C.P. {self.zip_code}" if self.zip_code else "", self.city,
                 self.get_state_display() if self.state else ""]
        return ", ".join(p for p in parts if p)

    @property
    def whatsapp_url(self):
        digits = "".join(ch for ch in self.phone if ch.isdigit())
        if len(digits) == 10:
            digits = "52" + digits
        return f"https://wa.me/{digits}" if len(digits) >= 11 else ""

    def _open_balance(self, kind):
        agg = self.invoices.filter(kind=kind, status="posted").aggregate(
            s=Sum(F("amount_residual") * F("exchange_rate"))
        )
        return Decimal(agg["s"] or 0).quantize(Decimal("0.01"))

    @property
    def receivable(self):
        return self._open_balance("out_invoice")

    @property
    def payable(self):
        return self._open_balance("in_invoice")
