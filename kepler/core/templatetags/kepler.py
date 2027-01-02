from datetime import date, datetime
from decimal import Decimal

from django import template
from django.utils import timezone
from django.utils.html import format_html
from django.utils.safestring import mark_safe

register = template.Library()

MINUS = "\u2212"
MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
                "octubre", "noviembre", "diciembre"]


def _dec(value):
    if value in (None, ""):
        return None
    try:
        return Decimal(str(value))
    except Exception:
        return None


def fmt(value, places=2):
    number = _dec(value)
    if number is None:
        return ""
    text = f"{abs(number):,.{places}f}"
    if number < 0 and Decimal(text.replace(",", "")) != 0:
        return MINUS + text
    return text


@register.filter
def money(value):
    """1,234.50 con signo menos tipográfico."""
    return fmt(value, 2)


@register.filter
def money0(value):
    return fmt(value, 0)


@register.filter
def num(value):
    """Cantidades: sin ceros de relleno (8, 2.5)."""
    number = _dec(value)
    if number is None:
        return ""
    text = f"{abs(number):,.3f}".rstrip("0").rstrip(".")
    return (MINUS if number < 0 else "") + text


@register.filter
def pct(value):
    number = _dec(value)
    if number is None:
        return "n/d"
    return fmt(number, 1) + "%"


@register.filter
def fecha(value):
    if not value:
        return ""
    if isinstance(value, datetime):
        value = timezone.localtime(value) if timezone.is_aware(value) else value
    return value.strftime("%d/%m/%Y")


@register.filter
def fecha_hora(value):
    if not value:
        return ""
    value = timezone.localtime(value) if timezone.is_aware(value) else value
    return value.strftime("%d/%m/%Y %H:%M")


@register.filter
def fecha_texto(value):
    if not value:
        return ""
    return f"{value.day} {MESES[value.month - 1]} {value.year}"


@register.filter
def mes(value):
    return f"{MESES_LARGOS[value.month - 1]} de {value.year}" if value else ""


@register.filter
def mes_corto(value):
    return MESES[value.month - 1] if value else ""


@register.filter
def get(mapping, key):
    try:
        return mapping.get(key)
    except AttributeError:
        return None


STATE_CLASS = {
    "overdue": "down", "cancelled": "muted", "cancel": "muted", "lost": "muted", "paid": "up", "won": "up",
    "full": "up", "draft": "muted",
}


@register.simple_tag
def state(code, label):
    """Estado en versalitas mono; el color sólo distingue lo vencido y lo concluido."""
    css = STATE_CLASS.get(code, "")
    mark = "\u25bc " if code == "overdue" else ""
    return format_html('<span class="state {}">{}{}</span>', css, mark, label)


@register.simple_tag
def delta(value, suffix="%"):
    """Variación con triángulo, signo y color."""
    number = _dec(value)
    if number is None:
        return mark_safe('<span class="delta">sin comparación</span>')
    if number > 0:
        return format_html('<span class="delta up">\u25b2 +{}{}</span>', fmt(number, 1), suffix)
    if number < 0:
        return format_html('<span class="delta down">\u25bc {}{}</span>', fmt(number, 1), suffix)
    return format_html('<span class="delta">0.0{}</span>', suffix)


@register.simple_tag(takes_context=True)
def qs(context, **changes):
    """Querystring actual con los parámetros indicados cambiados (None los quita)."""
    params = context["request"].GET.copy()
    for key, value in changes.items():
        if value is None or value == "":
            params.pop(key, None)
        else:
            params[key] = value
    if "pagina" not in changes:
        params.pop("pagina", None)
    encoded = params.urlencode()
    return f"?{encoded}" if encoded else "?"


@register.inclusion_tag("partials/field.html")
def field(bound, css="", label=None, help=None):
    widget = bound.field.widget
    kind = widget.__class__.__name__
    return {
        "f": bound, "css": css, "label": label if label is not None else bound.label,
        "help": help if help is not None else bound.help_text,
        "is_check": kind == "CheckboxInput", "is_multi": kind == "CheckboxSelectMultiple",
    }


@register.filter
def days_label(value):
    if value is None:
        return ""
    if value == 0:
        return "hoy"
    return f"hace {value} d" if value > 0 else f"en {-value} d"


@register.filter
def can(profile, module):
    return profile.can(module) if profile else False


@register.filter
def neg(value):
    number = _dec(value)
    return -number if number is not None else None


@register.filter
def unlocalize_num(value):
    """Número con punto decimal, para atributos (SVG, entradas numéricas)."""
    number = _dec(value)
    return "" if number is None else f"{number:f}"


@register.filter
def add(value, arg):
    """Suma numérica que conserva decimales (reemplaza al filtro entero de Django)."""
    a, b = _dec(value), _dec(arg)
    if a is None or b is None:
        return value
    return a + b
