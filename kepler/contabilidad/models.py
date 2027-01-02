from django.conf import settings
from django.db import models
from django.utils import timezone

from core import sat
from core.models import D0


class Account(models.Model):
    """Cuenta del catálogo de la empresa, ligada a su código agrupador del SAT (Anexo 24)."""

    TYPES = [
        ("activo", "Activo"), ("pasivo", "Pasivo"), ("capital", "Capital"),
        ("ingreso", "Ingresos"), ("costo", "Costos"), ("gasto", "Gastos"),
    ]
    NATURE = [("D", "Deudora"), ("A", "Acreedora")]

    code = models.CharField("Número de cuenta", max_length=20, unique=True)
    name = models.CharField("Nombre", max_length=200)
    sat_code = models.CharField("Código agrupador SAT", max_length=10)
    type = models.CharField("Tipo", max_length=8, choices=TYPES)
    nature = models.CharField("Naturaleza", max_length=1, choices=NATURE)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT, related_name="children")
    level = models.PositiveSmallIntegerField("Nivel", default=1)
    is_group = models.BooleanField("Acumulativa", default=False, help_text="Las cuentas acumulativas no reciben movimientos")
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["code"]
        verbose_name = "Cuenta contable"

    def __str__(self):
        return f"{self.code} · {self.name}"

    def balance_of(self, debit, credit):
        """Saldo con el signo de la naturaleza de la cuenta."""
        return (debit - credit) if self.nature == "D" else (credit - debit)


class JournalEntry(models.Model):
    """Póliza contable."""

    KIND = [("I", "Ingresos"), ("E", "Egresos"), ("D", "Diario")]
    STATUS = [("posted", "Aplicada"), ("cancelled", "Cancelada")]

    number = models.CharField("Número", max_length=30, unique=True)
    kind = models.CharField("Tipo", max_length=1, choices=KIND, default="D")
    date = models.DateField("Fecha", default=timezone.localdate)
    concept = models.CharField("Concepto", max_length=300)
    reference = models.CharField("Referencia", max_length=60, blank=True)
    status = models.CharField("Estado", max_length=10, choices=STATUS, default="posted")
    total = models.DecimalField(max_digits=16, decimal_places=2, default=D0)
    reversal_of = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="reversals")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Póliza"

    def __str__(self):
        return self.number


class JournalLine(models.Model):
    entry = models.ForeignKey(JournalEntry, on_delete=models.CASCADE, related_name="lines")
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="lines")
    partner = models.ForeignKey("contactos.Partner", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    description = models.CharField(max_length=300, blank=True)
    debit = models.DecimalField("Debe", max_digits=16, decimal_places=2, default=D0)
    credit = models.DecimalField("Haber", max_digits=16, decimal_places=2, default=D0)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.account.code} {self.debit}/{self.credit}"


class BankAccount(models.Model):
    name = models.CharField("Nombre", max_length=100)
    bank = models.CharField("Banco", max_length=100, blank=True)
    number = models.CharField("Cuenta / CLABE (últimos dígitos)", max_length=20, blank=True)
    currency = models.CharField("Moneda", max_length=3, choices=sat.MONEDAS, default="MXN")
    account = models.ForeignKey(Account, verbose_name="Cuenta contable", on_delete=models.PROTECT, related_name="bank_accounts")
    is_cash = models.BooleanField("Es caja", default=False)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Cuenta de banco o caja"

    def __str__(self):
        return self.name
