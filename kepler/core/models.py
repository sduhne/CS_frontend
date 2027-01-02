from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models, transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

from . import sat

D0 = Decimal("0")
CENT = Decimal("0.01")


def q2(value):
    """Redondeo fiscal: 2 decimales, mitad hacia arriba."""
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


class Company(models.Model):
    """Empresa emisora. Una instancia de Kepler = una empresa (una base de datos por empresa)."""

    name = models.CharField("Razón social", max_length=200)
    trade_name = models.CharField("Nombre comercial", max_length=200, blank=True)
    rfc = models.CharField("RFC", max_length=13)
    regimen_fiscal = models.CharField("Régimen fiscal", max_length=3, choices=sat.REGIMEN_FISCAL, default="601")
    zip_code = models.CharField("C.P. (lugar de expedición)", max_length=5, default="06600")
    street = models.CharField("Calle y número", max_length=200, blank=True)
    colonia = models.CharField("Colonia", max_length=120, blank=True)
    city = models.CharField("Ciudad / municipio", max_length=120, blank=True)
    state = models.CharField("Estado", max_length=3, choices=sat.ESTADOS, default="CMX")
    phone = models.CharField("Teléfono", max_length=40, blank=True)
    email = models.EmailField("Correo", blank=True)
    website = models.CharField("Sitio web", max_length=200, blank=True)
    currency = models.CharField("Moneda base", max_length=3, choices=sat.MONEDAS, default="MXN")

    class Meta:
        verbose_name = "Empresa"

    def __str__(self):
        return self.name

    @classmethod
    def get(cls):
        obj = cls.objects.first()
        if obj is None:
            obj = cls.objects.create(name="Mi empresa", rfc=sat.RFC_GENERICO_NACIONAL)
        return obj

    @property
    def address(self):
        parts = [self.street, self.colonia, f"C.P. {self.zip_code}" if self.zip_code else "", self.city,
                 self.get_state_display() if self.state else ""]
        return ", ".join(p for p in parts if p)

    @property
    def display_name(self):
        return self.trade_name or self.name

    @property
    def address(self):
        parts = [self.street, self.colonia, f"C.P. {self.zip_code}", self.city, self.get_state_display()]
        return ", ".join(p for p in parts if p)


MODULES = [
    ("tablero", "Tablero"),
    ("crm", "CRM"),
    ("contactos", "Contactos"),
    ("ventas", "Ventas"),
    ("compras", "Compras"),
    ("inventario", "Inventario"),
    ("facturacion", "Facturación"),
    ("contabilidad", "Contabilidad"),
    ("reportes", "Reportes"),
    ("config", "Configuración"),
]
ALL_MODULES = {m for m, _ in MODULES}
ROLE_MODULES = {
    "admin": ALL_MODULES,
    "ventas": {"tablero", "crm", "contactos", "ventas", "inventario", "facturacion"},
    "compras": {"tablero", "contactos", "compras", "inventario", "facturacion"},
    "almacen": {"tablero", "inventario"},
    "contador": {"tablero", "contactos", "facturacion", "contabilidad", "reportes"},
    "portal": set(),
}


class Profile(models.Model):
    ROLES = [
        ("admin", "Administrador"),
        ("ventas", "Ventas"),
        ("compras", "Compras"),
        ("almacen", "Almacén"),
        ("contador", "Contabilidad"),
        ("portal", "Cliente (portal)"),
    ]
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField("Rol", max_length=12, choices=ROLES, default="ventas")
    partner = models.ForeignKey(
        "contactos.Partner", verbose_name="Cliente del portal", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="portal_users",
    )

    class Meta:
        verbose_name = "Perfil"

    def __str__(self):
        return f"{self.user.username} ({self.get_role_display()})"

    @property
    def is_portal(self):
        return self.role == "portal"

    def can(self, module):
        if self.user.is_superuser:
            return True
        return module in ROLE_MODULES.get(self.role, set())


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def _ensure_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.get_or_create(user=instance, defaults={"role": "admin" if instance.is_superuser else "ventas"})


def profile_of(user):
    try:
        return user.profile
    except Profile.DoesNotExist:
        return Profile.objects.create(user=user, role="admin" if user.is_superuser else "ventas")


class Sequence(models.Model):
    """Folios consecutivos por tipo de documento."""

    code = models.CharField(max_length=40, unique=True)
    prefix = models.CharField(max_length=20, blank=True)
    padding = models.PositiveSmallIntegerField(default=4)
    next_number = models.PositiveIntegerField(default=1)

    def __str__(self):
        return self.code

    @classmethod
    def next(cls, code, prefix=None, padding=4):
        with transaction.atomic():
            seq, _ = cls.objects.select_for_update().get_or_create(
                code=code, defaults={"prefix": prefix if prefix is not None else f"{code}-", "padding": padding}
            )
            number = seq.next_number
            seq.next_number = number + 1
            seq.save(update_fields=["next_number"])
        return f"{seq.prefix}{number:0{seq.padding}d}"


class LogEntry(models.Model):
    """Historial de cada documento (quién hizo qué y cuándo)."""

    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveBigIntegerField()
    target = GenericForeignKey("content_type", "object_id")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    message = models.CharField(max_length=500)
    is_note = models.BooleanField(default=False)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created", "-id"]
        indexes = [models.Index(fields=["content_type", "object_id"])]

    def __str__(self):
        return self.message


# La carga de datos demo fija aquí la fecha de cada operación para que el
# historial no quede todo con la fecha de instalación.
LOG_CLOCK = None


def log(obj, user, message, is_note=False, when=None):
    when = when or LOG_CLOCK
    entry = LogEntry.objects.create(
        content_type=ContentType.objects.get_for_model(obj), object_id=obj.pk,
        user=user if (user and user.is_authenticated) else None, message=message[:500], is_note=is_note,
    )
    if when is not None:
        LogEntry.objects.filter(pk=entry.pk).update(created=when)
    return entry


def history(obj):
    return LogEntry.objects.filter(
        content_type=ContentType.objects.get_for_model(obj), object_id=obj.pk
    ).select_related("user")


class AbstractDocument(models.Model):
    """Campos comunes de cotizaciones, órdenes de compra y facturas."""

    currency = models.CharField("Moneda", max_length=3, choices=sat.MONEDAS, default="MXN")
    exchange_rate = models.DecimalField("Tipo de cambio", max_digits=12, decimal_places=4, default=Decimal("1"))
    subtotal = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    tax_total = models.DecimalField("Impuestos trasladados", max_digits=16, decimal_places=2, default=D0)
    retention_total = models.DecimalField("Impuestos retenidos", max_digits=16, decimal_places=2, default=D0)
    total = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    notes = models.TextField("Notas", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True

    def recompute(self, save=True):
        sub = tax = ret = D0
        for line in self.lines.all():
            line.recompute()
            line.save(update_fields=["subtotal", "tax_amount", "retention_amount", "total"])
            sub += line.subtotal
            tax += line.tax_amount
            ret += line.retention_amount
        self.subtotal, self.tax_total, self.retention_total = sub, tax, ret
        self.total = sub + tax - ret
        if save:
            self.save(update_fields=["subtotal", "tax_total", "retention_total", "total"])
        return self

    def mxn(self, amount):
        """Convierte un importe del documento a moneda base."""
        return q2(Decimal(amount) * (self.exchange_rate or Decimal("1")))

    @property
    def total_mxn(self):
        return self.mxn(self.total)

    @property
    def subtotal_mxn(self):
        return self.mxn(self.subtotal)

    def tax_breakdown(self):
        """Impuestos agrupados: [{tax, base, amount}] sumando todas las partidas."""
        groups = {}
        for line in self.lines.all():
            for tax, base, amount in line.tax_detail():
                g = groups.setdefault(tax.pk, {"tax": tax, "base": D0, "amount": D0})
                g["base"] += base
                g["amount"] += amount
        return sorted(groups.values(), key=lambda g: (g["tax"].is_retention, g["tax"].code))


class AbstractLine(models.Model):
    product = models.ForeignKey(
        "inventario.Product", verbose_name="Producto", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    description = models.CharField("Descripción", max_length=300)
    qty = models.DecimalField("Cantidad", max_digits=14, decimal_places=3, default=Decimal("1"))
    unit = models.CharField("Unidad", max_length=3, choices=sat.CLAVE_UNIDAD, default="H87")
    price_unit = models.DecimalField("Precio unitario", max_digits=16, decimal_places=4, default=D0)
    discount = models.DecimalField("Desc. %", max_digits=5, decimal_places=2, default=D0)
    taxes = models.ManyToManyField("facturacion.Tax", verbose_name="Impuestos", blank=True, related_name="+")
    subtotal = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    tax_amount = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    retention_amount = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    total = models.DecimalField(max_digits=16, decimal_places=2, default=D0)

    class Meta:
        abstract = True
        ordering = ["id"]

    def __str__(self):
        return self.description

    def base_amount(self):
        return q2(self.qty * self.price_unit * (Decimal("100") - self.discount) / Decimal("100"))

    def tax_detail(self):
        """[(tax, base, importe)] por impuesto, redondeado por partida como pide el CFDI."""
        if not self.pk:
            return []
        base = self.base_amount()
        return [(tax, base, q2(base * tax.rate)) for tax in self.taxes.all()]

    def recompute(self):
        base = self.base_amount()
        tras = ret = D0
        for tax, _, amount in self.tax_detail():
            if tax.is_retention:
                ret += amount
            else:
                tras += amount
        self.subtotal, self.tax_amount, self.retention_amount = base, tras, ret
        self.total = base + tras - ret
        return self

    @property
    def tax_names(self):
        return ", ".join(t.name for t in self.taxes.all())
