from django.db import models
from django.utils import timezone

from core.models import D0, AbstractDocument, AbstractLine


class PurchaseOrder(AbstractDocument):
    STATUS = [("draft", "Solicitud de cotización"), ("purchase", "Orden de compra"), ("cancel", "Cancelada")]
    PROGRESS = [("no", "Pendiente"), ("partial", "Parcial"), ("full", "Completo")]

    number = models.CharField("Folio", max_length=30, db_index=True)
    partner = models.ForeignKey(
        "contactos.Partner", verbose_name="Proveedor", on_delete=models.PROTECT, related_name="purchase_orders"
    )
    date = models.DateField("Fecha", default=timezone.localdate)
    expected_date = models.DateField("Entrega esperada", null=True, blank=True)
    status = models.CharField("Estado", max_length=8, choices=STATUS, default="draft")
    warehouse = models.ForeignKey("inventario.Warehouse", verbose_name="Almacén", on_delete=models.PROTECT, related_name="+")
    payment_term_days = models.PositiveSmallIntegerField("Días de crédito", default=0)
    supplier_ref = models.CharField("Cotización del proveedor", max_length=60, blank=True)
    receipt_status = models.CharField("Recepción", max_length=7, choices=PROGRESS, default="no")
    invoice_status = models.CharField("Facturación", max_length=7, choices=PROGRESS, default="no")

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Orden de compra"

    def __str__(self):
        return self.number

    @property
    def has_storable(self):
        return any(l.product_id and l.product.is_storable for l in self.lines.all())

    @property
    def can_receive(self):
        return self.status == "purchase" and self.receipt_status != "full" and self.has_storable

    @property
    def can_invoice(self):
        return self.status == "purchase" and self.invoice_status != "full"

    def refresh_progress(self, save=True):
        lines = list(self.lines.select_related("product"))
        storable = [l for l in lines if l.product_id and l.product.is_storable]
        if not storable:
            self.receipt_status = "full" if self.status == "purchase" else "no"
        elif all(l.qty_received >= l.qty for l in storable):
            self.receipt_status = "full"
        elif any(l.qty_received > 0 for l in storable):
            self.receipt_status = "partial"
        else:
            self.receipt_status = "no"
        if lines and all(l.qty_invoiced >= l.qty for l in lines):
            self.invoice_status = "full"
        elif any(l.qty_invoiced > 0 for l in lines):
            self.invoice_status = "partial"
        else:
            self.invoice_status = "no"
        if save:
            self.save(update_fields=["receipt_status", "invoice_status"])


class PurchaseOrderLine(AbstractLine):
    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    qty_received = models.DecimalField(max_digits=14, decimal_places=3, default=D0)
    qty_invoiced = models.DecimalField(max_digits=14, decimal_places=3, default=D0)
