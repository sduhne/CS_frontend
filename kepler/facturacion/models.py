from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Sum
from django.utils import timezone

from core import sat
from core.models import D0, AbstractDocument, AbstractLine, q2


class Tax(models.Model):
    IMPUESTO = [("002", "IVA"), ("001", "ISR"), ("003", "IEPS")]
    FACTOR = [("Tasa", "Tasa"), ("Exento", "Exento")]

    code = models.CharField("Clave", max_length=20, unique=True)
    name = models.CharField("Nombre", max_length=60)
    rate = models.DecimalField("Tasa", max_digits=8, decimal_places=6)
    sat_impuesto = models.CharField("Impuesto SAT", max_length=3, choices=IMPUESTO, default="002")
    tipo_factor = models.CharField("Tipo factor", max_length=6, choices=FACTOR, default="Tasa")
    is_retention = models.BooleanField("Es retención", default=False)
    for_sales = models.BooleanField("Aplica en ventas", default=True)
    for_purchases = models.BooleanField("Aplica en compras", default=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["is_retention", "code"]
        verbose_name = "Impuesto"

    def __str__(self):
        return self.name

    @property
    def percent(self):
        return (self.rate * 100).normalize()


class Invoice(AbstractDocument):
    """Factura de cliente o de proveedor, y sus notas de crédito."""

    KIND = [
        ("out_invoice", "Factura de cliente"),
        ("in_invoice", "Factura de proveedor"),
        ("out_refund", "Nota de crédito de cliente"),
        ("in_refund", "Nota de crédito de proveedor"),
    ]
    STATUS = [("draft", "Borrador"), ("posted", "Vigente"), ("paid", "Pagada"), ("cancelled", "Cancelada")]

    kind = models.CharField("Tipo", max_length=12, choices=KIND, default="out_invoice")
    number = models.CharField("Folio", max_length=30, blank=True, db_index=True)
    partner = models.ForeignKey("contactos.Partner", verbose_name="Contacto", on_delete=models.PROTECT, related_name="invoices")
    date = models.DateField("Fecha", default=timezone.localdate)
    due_date = models.DateField("Vencimiento", null=True, blank=True)
    payment_term_days = models.PositiveSmallIntegerField("Días de crédito", default=0)
    status = models.CharField("Estado", max_length=10, choices=STATUS, default="draft")
    metodo_pago = models.CharField("Método de pago", max_length=3, choices=sat.METODO_PAGO, default="PUE")
    forma_pago = models.CharField("Forma de pago", max_length=2, choices=sat.FORMA_PAGO, default="03")
    uso_cfdi = models.CharField("Uso del CFDI", max_length=4, choices=sat.USO_CFDI, default="G03")
    supplier_ref = models.CharField("Folio del proveedor", max_length=60, blank=True)
    supplier_uuid = models.CharField("UUID del CFDI recibido", max_length=36, blank=True)
    amount_residual = models.DecimalField("Saldo", max_digits=16, decimal_places=2, default=D0)
    cfdi_uuid = models.CharField("Folio fiscal", max_length=40, blank=True)
    cfdi_stamped_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.CharField("Motivo de cancelación", max_length=2, choices=sat.MOTIVO_CANCELACION, blank=True)
    sale_order = models.ForeignKey("ventas.SaleOrder", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices")
    purchase_order = models.ForeignKey(
        "compras.PurchaseOrder", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices"
    )
    origin_invoice = models.ForeignKey(
        "self", verbose_name="Factura relacionada", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="credit_notes",
    )
    journal_entry = models.ForeignKey(
        "contabilidad.JournalEntry", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoices"
    )

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Factura"

    def __str__(self):
        return self.number or f"Borrador #{self.pk}"

    @property
    def display_number(self):
        return self.number or "Borrador"

    @property
    def is_sale(self):
        return self.kind.startswith("out")

    @property
    def is_refund(self):
        return self.kind.endswith("refund")

    @property
    def tipo_comprobante(self):
        return "E" if self.is_refund else "I"

    @property
    def paid_amount(self):
        return self.total - self.amount_residual if self.status in ("posted", "paid") else D0

    @property
    def residual_mxn(self):
        return self.mxn(self.amount_residual)

    @property
    def is_overdue(self):
        return (
            self.status == "posted" and not self.is_refund and self.amount_residual > 0
            and self.due_date is not None and self.due_date < timezone.localdate()
        )

    @property
    def days_overdue(self):
        return (timezone.localdate() - self.due_date).days if self.is_overdue else 0

    @property
    def state(self):
        """Estado que ve el usuario: combina estado del documento y del cobro."""
        if self.status in ("draft", "cancelled", "paid"):
            return self.status
        if self.is_overdue:
            return "overdue"
        if self.amount_residual < self.total:
            return "partial"
        return "posted"

    @property
    def state_label(self):
        return {
            "draft": "Borrador", "posted": "Vigente", "partial": "Pago parcial", "overdue": "Vencida",
            "paid": "Pagada" if not self.is_refund else "Aplicada", "cancelled": "Cancelada",
        }[self.state]

    def payments_applied(self):
        return self.allocations.filter(payment__status="posted").select_related("payment")

    @property
    def paid_by_payments(self):
        return self.allocations.filter(payment__status="posted").aggregate(s=Sum("amount"))["s"] or D0


class InvoiceLine(AbstractLine):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="lines")
    sat_code = models.CharField("Clave SAT", max_length=8, default="01010101")
    account = models.ForeignKey(
        "contabilidad.Account", verbose_name="Cuenta contable", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
    )
    sale_line = models.ForeignKey("ventas.SaleOrderLine", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoice_lines")
    purchase_line = models.ForeignKey(
        "compras.PurchaseOrderLine", null=True, blank=True, on_delete=models.SET_NULL, related_name="invoice_lines"
    )


class Payment(models.Model):
    KIND = [("inbound", "Cobro a cliente"), ("outbound", "Pago a proveedor")]
    STATUS = [("posted", "Aplicado"), ("cancelled", "Cancelado")]

    number = models.CharField("Folio", max_length=30, db_index=True)
    kind = models.CharField("Tipo", max_length=8, choices=KIND)
    partner = models.ForeignKey("contactos.Partner", verbose_name="Contacto", on_delete=models.PROTECT, related_name="payments")
    date = models.DateField("Fecha", default=timezone.localdate)
    amount = models.DecimalField("Importe", max_digits=16, decimal_places=2)
    currency = models.CharField("Moneda", max_length=3, choices=sat.MONEDAS, default="MXN")
    exchange_rate = models.DecimalField("Tipo de cambio", max_digits=12, decimal_places=4, default=Decimal("1"))
    forma_pago = models.CharField("Forma de pago", max_length=2, choices=sat.FORMA_PAGO, default="03")
    bank_account = models.ForeignKey(
        "contabilidad.BankAccount", verbose_name="Cuenta de banco o caja", on_delete=models.PROTECT, related_name="payments"
    )
    reference = models.CharField("Referencia", max_length=120, blank=True)
    status = models.CharField("Estado", max_length=10, choices=STATUS, default="posted")
    cfdi_uuid = models.CharField("Folio del complemento de pago", max_length=40, blank=True)
    journal_entry = models.ForeignKey(
        "contabilidad.JournalEntry", null=True, blank=True, on_delete=models.SET_NULL, related_name="payments"
    )
    notes = models.TextField("Notas", blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Pago"

    def __str__(self):
        return self.number

    @property
    def amount_mxn(self):
        return q2(self.amount * self.exchange_rate)

    @property
    def needs_rep(self):
        """Los cobros de facturas PPD requieren complemento de recepción de pagos."""
        return self.kind == "inbound" and self.allocations.filter(invoice__metodo_pago="PPD").exists()


class PaymentAllocation(models.Model):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="allocations")
    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="allocations")
    amount = models.DecimalField(max_digits=16, decimal_places=2)
    installment = models.PositiveSmallIntegerField("Parcialidad", default=1)
    previous_balance = models.DecimalField("Saldo anterior", max_digits=16, decimal_places=2, default=D0)
    new_balance = models.DecimalField("Saldo insoluto", max_digits=16, decimal_places=2, default=D0)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.payment.number} → {self.invoice.number}"
