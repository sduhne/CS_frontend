"""Partidas de documentos (cotizaciones, órdenes de compra, facturas): formularios y datos para la página."""
from django import forms
from django.forms import inlineformset_factory

from contactos.models import Partner
from facturacion.models import Tax
from inventario.models import Product

from .ui import BaseLineFormSet, KForm


def line_formset(parent_model, line_model, mode):
    """mode: 'sale' usa precio e impuestos de venta; 'purchase', costo e impuestos de compra."""
    selling = mode == "sale"

    class LineForm(KForm):
        class Meta:
            model = line_model
            fields = ["product", "description", "qty", "unit", "price_unit", "discount", "taxes"]
            widgets = {"taxes": forms.CheckboxSelectMultiple}

        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            products = Product.objects.filter(active=True)
            products = products.filter(can_be_sold=True) if selling else products.filter(can_be_purchased=True)
            self.fields["product"].queryset = products
            self.fields["product"].empty_label = "Sin producto"
            taxes = Tax.objects.filter(active=True)
            self.fields["taxes"].queryset = taxes.filter(for_sales=True) if selling else taxes.filter(for_purchases=True)
            self.fields["description"].required = False
            for name in ("product", "description", "qty", "unit", "price_unit", "discount"):
                self.fields[name].widget.attrs["aria-label"] = self.fields[name].label

        def clean(self):
            data = super().clean()
            if not data.get("description"):
                if data.get("product"):
                    data["description"] = data["product"].name
                else:
                    self.add_error("description", "Describe la partida o elige un producto.")
            if data.get("qty") is not None and data["qty"] <= 0:
                self.add_error("qty", "Mayor a cero.")
            if data.get("price_unit") is not None and data["price_unit"] < 0:
                self.add_error("price_unit", "No puede ser negativo.")
            if data.get("discount") is not None and not (0 <= data["discount"] <= 100):
                self.add_error("discount", "Entre 0 y 100.")
            return data

    return inlineformset_factory(parent_model, line_model, form=LineForm, formset=BaseLineFormSet, extra=0, can_delete=True)


def line_data():
    """Catálogo mínimo que usa la página para autollenar partidas y calcular totales al vuelo."""
    def trim(value):
        return f"{value:.2f}"

    products = {}
    for p in Product.objects.filter(active=True).prefetch_related("taxes_sale", "taxes_purchase"):
        products[str(p.pk)] = {
            "name": p.name, "unit": p.unit, "price": trim(p.sale_price), "cost": trim(p.cost),
            "taxes_sale": [t.pk for t in p.taxes_sale.all()], "taxes_purchase": [t.pk for t in p.taxes_purchase.all()],
        }
    taxes = {str(t.pk): {"rate": float(t.rate), "ret": t.is_retention} for t in Tax.objects.all()}
    return {"products": products, "taxes": taxes}


def partner_data(customers=True):
    qs = Partner.objects.filter(active=True)
    qs = qs.filter(is_customer=True) if customers else qs.filter(is_supplier=True)
    return {str(p.pk): {"days": p.payment_term_days, "currency": p.currency, "uso": p.uso_cfdi, "forma": p.forma_pago}
            for p in qs}


def steps(items, cancelled=None):
    """items: [(etiqueta, hecho)]. El último hecho es el estado actual."""
    if cancelled:
        return [{"label": label, "css": "off"} for label, _ in items] + [{"label": cancelled, "current": True}]
    last_done = max((i for i, (_, done) in enumerate(items) if done), default=0)
    return [{"label": label, "css": "done" if done and i != last_done else "", "current": i == last_done}
            for i, (label, done) in enumerate(items)]
