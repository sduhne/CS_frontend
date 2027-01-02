from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import D0, AbstractDocument, AbstractLine


class SaleOrder(AbstractDocument):
    STATUS = [("draft", "Cotización"), ("sent", "Cotización enviada"), ("sale", "Pedido"), ("cancel", "Cancelado")]
    PROGRESS = [("no", "Pendiente"), ("partial", "Parcial"), ("full", "Completo")]

    number = models.CharField("Folio", max_length=30, db_index=True)
    partner = models.ForeignKey("contactos.Partner", verbose_name="Cliente", on_delete=models.PROTECT, related_name="sale_orders")
    date = models.DateField("Fecha", default=timezone.localdate)
    validity_date = models.DateField("Vigencia", null=True, blank=True)
    status = models.CharField("Estado", max_length=6, choices=STATUS, default="draft")
    salesperson = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="Vendedor", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="sale_orders",
    )
    opportunity = models.ForeignKey(
        "crm.Opportunity", verbose_name="Oportunidad", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="sale_orders",
    )
    warehouse = models.ForeignKey("inventario.Warehouse", verbose_name="Almacén", on_delete=models.PROTECT, related_name="+")
    payment_term_days = models.PositiveSmallIntegerField("Días de crédito", default=0)
    client_ref = models.CharField("Orden de compra del cliente", max_length=60, blank=True)
    delivery_status = models.CharField("Entrega", max_length=7, choices=PROGRESS, default="no")
    invoice_status = models.CharField("Facturación", max_length=7, choices=PROGRESS, default="no")

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Pedido de venta"

    def __str__(self):
        return self.number

    @property
    def is_quote(self):
        return self.status in ("draft", "sent")

    @property
    def has_storable(self):
        return any(l.product_id and l.product.is_storable for l in self.lines.all())

    @property
    def can_deliver(self):
        return self.status == "sale" and self.delivery_status != "full" and self.has_storable

    @property
    def can_invoice(self):
        return self.status == "sale" and self.invoice_status != "full"

    def refresh_progress(self, save=True):
        lines = list(self.lines.select_related("product"))
        storable = [l for l in lines if l.product_id and l.product.is_storable]
        if not storable:
            self.delivery_status = "full" if self.status == "sale" else "no"
        elif all(l.qty_delivered >= l.qty for l in storable):
            self.delivery_status = "full"
        elif any(l.qty_delivered > 0 for l in storable):
            self.delivery_status = "partial"
        else:
            self.delivery_status = "no"
        if lines and all(l.qty_invoiced >= l.qty for l in lines):
            self.invoice_status = "full"
        elif any(l.qty_invoiced > 0 for l in lines):
            self.invoice_status = "partial"
        else:
            self.invoice_status = "no"
        if save:
            self.save(update_fields=["delivery_status", "invoice_status"])


class SaleOrderLine(AbstractLine):
    order = models.ForeignKey(SaleOrder, on_delete=models.CASCADE, related_name="lines")
    qty_delivered = models.DecimalField(max_digits=14, decimal_places=3, default=D0)
    qty_invoiced = models.DecimalField(max_digits=14, decimal_places=3, default=D0)
