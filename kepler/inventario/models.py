from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Sum
from django.utils import timezone

from core import sat
from core.models import D0


class Category(models.Model):
    name = models.CharField("Categoría", max_length=100, unique=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Categoría"

    def __str__(self):
        return self.name


class Warehouse(models.Model):
    code = models.CharField("Clave", max_length=10, unique=True)
    name = models.CharField("Almacén", max_length=100)
    address = models.CharField("Domicilio", max_length=200, blank=True)

    class Meta:
        ordering = ["code"]
        verbose_name = "Almacén"
        verbose_name_plural = "Almacenes"

    def __str__(self):
        return f"{self.code} · {self.name}"


class Product(models.Model):
    KIND = [("storable", "Producto almacenable"), ("service", "Servicio"), ("consumable", "Consumible / gasto")]

    sku = models.CharField("Clave interna", max_length=40, unique=True)
    name = models.CharField("Nombre", max_length=200)
    description = models.TextField("Descripción", blank=True)
    kind = models.CharField("Tipo", max_length=10, choices=KIND, default="storable")
    category = models.ForeignKey(Category, verbose_name="Categoría", null=True, blank=True, on_delete=models.SET_NULL)
    unit = models.CharField("Clave de unidad SAT", max_length=3, choices=sat.CLAVE_UNIDAD, default="H87")
    sat_code = models.CharField("Clave producto/servicio SAT", max_length=8, default="01010101")
    sale_price = models.DecimalField("Precio de venta", max_digits=16, decimal_places=4, default=D0)
    cost = models.DecimalField("Costo promedio", max_digits=16, decimal_places=4, default=D0)
    can_be_sold = models.BooleanField("Se vende", default=True)
    can_be_purchased = models.BooleanField("Se compra", default=True)
    taxes_sale = models.ManyToManyField("facturacion.Tax", verbose_name="Impuestos de venta", blank=True, related_name="+")
    taxes_purchase = models.ManyToManyField(
        "facturacion.Tax", verbose_name="Impuestos de compra", blank=True, related_name="+"
    )
    income_account = models.ForeignKey(
        "contabilidad.Account", verbose_name="Cuenta de ingresos", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
    )
    expense_account = models.ForeignKey(
        "contabilidad.Account", verbose_name="Cuenta de gasto / inventario", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
    )
    min_stock = models.DecimalField("Existencia mínima", max_digits=14, decimal_places=3, default=D0)
    active = models.BooleanField("Activo", default=True)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "Producto"

    def __str__(self):
        return f"[{self.sku}] {self.name}"

    @property
    def is_storable(self):
        return self.kind == "storable"

    @property
    def stock(self):
        if not self.is_storable:
            return D0
        return self.moves.aggregate(s=Sum("qty"))["s"] or D0

    def stock_in(self, warehouse):
        return self.moves.filter(warehouse=warehouse).aggregate(s=Sum("qty"))["s"] or D0

    @property
    def stock_value(self):
        return (self.stock * self.cost).quantize(Decimal("0.01"))

    @property
    def low_stock(self):
        return self.is_storable and self.min_stock > 0 and self.stock <= self.min_stock


class StockMove(models.Model):
    KIND = [("in", "Entrada"), ("out", "Salida"), ("adjust", "Ajuste")]

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="moves")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="moves")
    date = models.DateField("Fecha", default=timezone.localdate)
    kind = models.CharField("Tipo", max_length=6, choices=KIND)
    qty = models.DecimalField("Cantidad", max_digits=14, decimal_places=3, help_text="Positiva entra, negativa sale")
    unit_cost = models.DecimalField("Costo unitario", max_digits=16, decimal_places=4, default=D0)
    reference = models.CharField("Referencia", max_length=120, blank=True)
    sale_order = models.ForeignKey(
        "ventas.SaleOrder", null=True, blank=True, on_delete=models.SET_NULL, related_name="stock_moves"
    )
    purchase_order = models.ForeignKey(
        "compras.PurchaseOrder", null=True, blank=True, on_delete=models.SET_NULL, related_name="stock_moves"
    )
    journal_entry = models.ForeignKey(
        "contabilidad.JournalEntry", null=True, blank=True, on_delete=models.SET_NULL, related_name="stock_moves"
    )
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name = "Movimiento de inventario"

    def __str__(self):
        return f"{self.get_kind_display()} {self.qty} {self.product.sku}"

    @property
    def value(self):
        return (self.qty * self.unit_cost).quantize(Decimal("0.01"))
