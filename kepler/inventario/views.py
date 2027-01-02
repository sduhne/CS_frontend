from decimal import Decimal

from django import forms
from django.contrib import messages
from django.db.models import DecimalField, F, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path

from contabilidad.models import Account
from core.ui import KForm, KPlainForm, attempt, module_required, paginate

from .models import Category, Product, StockMove, Warehouse
from .services import adjust_stock

ZERO = Value(Decimal("0"), output_field=DecimalField(max_digits=14, decimal_places=3))


class ProductForm(KForm):
    class Meta:
        model = Product
        fields = ["sku", "name", "kind", "category", "unit", "sat_code", "sale_price", "min_stock", "can_be_sold",
                  "can_be_purchased", "taxes_sale", "taxes_purchase", "income_account", "expense_account", "description",
                  "active"]
        widgets = {"taxes_sale": forms.CheckboxSelectMultiple, "taxes_purchase": forms.CheckboxSelectMultiple,
                   "sku": forms.TextInput(attrs={"class": "mono"}), "sat_code": forms.TextInput(attrs={"class": "mono"})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        leaves = Account.objects.filter(is_group=False, active=True)
        self.fields["income_account"].queryset = leaves.filter(type="ingreso")
        self.fields["expense_account"].queryset = leaves.filter(type__in=("gasto", "costo"))
        self.fields["income_account"].help_text = "Si se deja vacía se usa la cuenta de ventas por defecto."
        self.fields["expense_account"].help_text = "Para gastos y consumibles. Los almacenables usan la cuenta de inventario."
        self.fields["sat_code"].help_text = "Clave de producto o servicio del catálogo del SAT (8 dígitos)."

    def clean_sat_code(self):
        code = self.cleaned_data["sat_code"].strip()
        if not (code.isdigit() and len(code) == 8):
            raise forms.ValidationError("La clave del SAT tiene 8 dígitos.")
        return code


class AdjustForm(KPlainForm):
    warehouse = forms.ModelChoiceField(label="Almacén", queryset=Warehouse.objects.all())
    new_qty = forms.DecimalField(label="Existencia contada", min_value=0, max_digits=14, decimal_places=3)
    reason = forms.CharField(label="Motivo", max_length=100)


def _with_stock(qs):
    return qs.annotate(on_hand=Coalesce(Sum("moves__qty"), ZERO))


@module_required("inventario")
def product_list(request):
    tab = request.GET.get("vista", "todos")
    q = request.GET.get("q", "").strip()
    qs = _with_stock(Product.objects.select_related("category")).order_by("name")
    kinds = {"almacenables": "storable", "servicios": "service", "gastos": "consumable"}
    if tab in kinds:
        qs = qs.filter(kind=kinds[tab])
    elif tab == "bajas":
        qs = qs.filter(kind="storable", min_stock__gt=0, on_hand__lte=F("min_stock"))
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(sku__icontains=q) | Q(sat_code__icontains=q))
    storable = list(_with_stock(Product.objects.filter(kind="storable")))
    value = sum(((p.on_hand * p.cost).quantize(Decimal("0.01")) for p in storable), Decimal("0"))
    low = sum(1 for p in storable if p.min_stock > 0 and p.on_hand <= p.min_stock)
    return render(request, "inventario/list.html", {
        "page": paginate(request, qs), "tab": tab, "q": q, "stock_value": value, "low_count": low,
        "storable_count": len(storable), "warehouses": Warehouse.objects.count(),
    })


@module_required("inventario")
def product_detail(request, pk):
    product = get_object_or_404(Product.objects.select_related("category", "income_account", "expense_account"), pk=pk)
    per_warehouse = [{"warehouse": w, "qty": product.stock_in(w)} for w in Warehouse.objects.all()] if product.is_storable else []
    initial = {"warehouse": Warehouse.objects.first()}
    form = AdjustForm(request.POST or None, initial=initial)
    if request.method == "POST" and form.is_valid():
        data = form.cleaned_data
        done = attempt(request, lambda: adjust_stock(product, data["warehouse"], data["new_qty"], request.user, data["reason"]) or True,
                       "Existencia ajustada. La diferencia quedó registrada en contabilidad.")
        if done:
            return redirect("inventario:detail", product.pk)
    return render(request, "inventario/detail.html", {
        "product": product, "per_warehouse": per_warehouse, "form": form,
        "moves": product.moves.select_related("warehouse", "journal_entry")[:30],
    })


@module_required("inventario")
def product_form(request, pk=None):
    product = get_object_or_404(Product, pk=pk) if pk else None
    form = ProductForm(request.POST or None, instance=product)
    if request.method == "POST" and form.is_valid():
        product = form.save()
        messages.success(request, "Producto guardado.")
        return redirect("inventario:detail", product.pk)
    return render(request, "inventario/form.html", {"form": form, "product": product})


@module_required("inventario")
def move_list(request):
    q = request.GET.get("q", "").strip()
    kind = request.GET.get("tipo", "")
    qs = StockMove.objects.select_related("product", "warehouse", "journal_entry")
    if kind in ("in", "out", "adjust"):
        qs = qs.filter(kind=kind)
    if q:
        qs = qs.filter(Q(product__name__icontains=q) | Q(product__sku__icontains=q) | Q(reference__icontains=q))
    return render(request, "inventario/moves.html", {"page": paginate(request, qs, 40), "q": q, "kind": kind})


app_name = "inventario"
urlpatterns = [
    path("", product_list, name="list"),
    path("movimientos/", move_list, name="moves"),
    path("nuevo/", product_form, name="new"),
    path("<int:pk>/", product_detail, name="detail"),
    path("<int:pk>/editar/", product_form, name="edit"),
]
