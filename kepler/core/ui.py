"""Piezas compartidas por las vistas: permisos, paginación, acciones y formularios."""
from decimal import Decimal
from functools import wraps

from django import forms
from django.contrib import messages
from django.contrib.auth import get_user_model
from django.contrib.auth.views import redirect_to_login
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.paginator import Paginator
from django.db import transaction
from django.shortcuts import redirect

from .models import log, profile_of


def module_required(module):
    """Exige sesión iniciada y permiso sobre el módulo. Los clientes van a su portal."""
    def decorator(view):
        @wraps(view)
        def wrapper(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return redirect_to_login(request.get_full_path())
            profile = profile_of(request.user)
            if profile.is_portal:
                return redirect("portal:home")
            if not profile.can(module):
                raise PermissionDenied
            request.profile = profile
            return view(request, *args, **kwargs)
        return wrapper
    return decorator


def paginate(request, queryset, per_page=25):
    page = Paginator(queryset, per_page).get_page(request.GET.get("pagina"))
    return page


def attempt(request, fn, success=None):
    """Ejecuta una operación de negocio y convierte sus errores en avisos para el usuario."""
    try:
        with transaction.atomic():
            result = fn()
    except ValidationError as exc:
        messages.error(request, " ".join(exc.messages))
        return None
    if success:
        messages.success(request, success)
    return result if result is not None else True


def handle_note(request, obj):
    """Guarda una nota del historial si el formulario de notas fue el que se envió."""
    if request.method == "POST" and "_note" in request.POST:
        text = request.POST.get("_note", "").strip()
        if text:
            log(obj, request.user, text, is_note=True)
        return True
    return False


class TrimNumberInput(forms.NumberInput):
    """Muestra 18500.0000 como 18500.00 y 8.000 como 8."""

    def __init__(self, attrs=None, places=2):
        super().__init__(attrs)
        self.places = places

    def format_value(self, value):
        if value in (None, ""):
            return None
        try:
            number = Decimal(str(value))
        except Exception:
            return value
        text = f"{number:f}"
        if "." in text:
            whole, frac = text.split(".")
            frac = frac.rstrip("0")
            if len(frac) < self.places:
                frac = frac.ljust(self.places, "0")
            text = f"{whole}.{frac}" if frac else whole
        return text


class KForm(forms.ModelForm):
    """ModelForm con los controles que usa la interfaz (fecha nativa, números limpios)."""

    qty_fields = ("qty", "min_stock", "new_qty", "discount")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        style_fields(self)


class KPlainForm(forms.Form):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        style_fields(self)


def style_fields(form):
    qty_fields = getattr(form, "qty_fields", ("qty", "min_stock", "new_qty", "discount"))
    for name, field in form.fields.items():
        widget = field.widget
        if isinstance(field, forms.DateField):
            widget.input_type = "date"
            widget.format = "%Y-%m-%d"
        elif isinstance(field, forms.DecimalField):
            new = TrimNumberInput(attrs={**widget.attrs, "step": "any", "inputmode": "decimal"},
                                  places=0 if name in qty_fields else 2)
            new.is_required = widget.is_required
            field.widget = new
        elif isinstance(widget, forms.Textarea):
            widget.attrs["rows"] = 3
        elif isinstance(field, forms.ModelChoiceField) and field.queryset.model is get_user_model():
            field.label_from_instance = lambda u: u.get_full_name() or u.username


def save_with_lines(form, formset, before_save=None):
    """Guarda encabezado y partidas, y recalcula los totales del documento."""
    obj = form.save(commit=False)
    if before_save:
        before_save(obj)
    obj.save()
    form.save_m2m()
    formset.instance = obj
    for line in formset.save(commit=False):
        if not line.description and line.product_id:
            line.description = line.product.name
        line.save()
    for line in formset.deleted_objects:
        line.delete()
    formset.save_m2m()
    obj.recompute()
    return obj


class BaseLineFormSet(forms.BaseInlineFormSet):
    def clean(self):
        super().clean()
        alive = [f for f in self.forms if f.cleaned_data and not f.cleaned_data.get("DELETE")]
        if not alive:
            raise ValidationError("Agrega al menos una partida.")
