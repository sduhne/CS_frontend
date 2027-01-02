from django.conf import settings
from django.contrib import messages
from django.contrib.auth import get_user_model, login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.core.cache import cache
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_POST

from contabilidad.models import BankAccount
from crm.models import Stage
from facturacion.models import Tax
from inventario.models import Warehouse

from . import dashboard, demo
from .forms import CompanyForm, UserForm, is_demo_account
from .models import Company, Sequence, profile_of
from .ui import module_required

User = get_user_model()


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return forwarded.split(",")[-1].strip() if forwarded else request.META.get("REMOTE_ADDR", "")


def _landing(user):
    return "portal:home" if profile_of(user).is_portal else "home"


@never_cache
def login_view(request):
    if request.user.is_authenticated:
        return redirect(_landing(request.user))
    form = AuthenticationForm(request, data=request.POST or None)
    form.fields["username"].label = "Usuario"
    form.fields["password"].label = "Contraseña"
    locked = False
    if request.method == "POST":
        key = f"login:{_client_ip(request)}:{request.POST.get('username', '').lower()[:150]}"
        attempts = cache.get(key, 0)
        if attempts >= settings.LOGIN_MAX_ATTEMPTS:
            locked = True
        elif form.is_valid():
            cache.delete(key)
            login(request, form.get_user())
            target = request.POST.get("next") or request.GET.get("next") or ""
            if target and url_has_allowed_host_and_scheme(target, {request.get_host()}, request.is_secure()):
                return redirect(target)
            return redirect(_landing(form.get_user()))
        else:
            cache.set(key, attempts + 1, settings.LOGIN_LOCK_SECONDS)
    return render(request, "login.html", {
        "form": form, "locked": locked, "next": request.GET.get("next", ""),
        "demo_users": [u for u in demo.DEMO_USERS if u[1]] if settings.DEMO_MODE else [],
    }, status=429 if locked else 200)


@require_POST
def logout_view(request):
    logout(request)
    return redirect("login")


@module_required("tablero")
def home(request):
    today = timezone.localdate()
    ctx = dashboard.build(request.profile, request.GET.get("p", "30d"), today)
    return render(request, "core/dashboard.html", ctx)


# ------------------------------------------------------------ configuración
@module_required("config")
def company(request):
    obj = Company.get()
    form = CompanyForm(request.POST or None, instance=obj)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Datos de la empresa guardados.")
        return redirect("config:company")
    return render(request, "core/company.html", {"form": form, "tab": "company"})


@module_required("config")
def users(request):
    rows = User.objects.select_related("profile", "profile__partner").order_by("username")
    return render(request, "core/users.html", {"rows": rows, "tab": "users"})


@module_required("config")
def user_form(request, pk=None):
    obj = get_object_or_404(User, pk=pk) if pk else None
    if obj is not None and is_demo_account(obj):
        messages.info(request, "Las cuentas de prueba del modo demo están protegidas y no se editan.")
        return redirect("config:users")
    form = UserForm(request.POST or None, instance=obj)
    if request.method == "POST" and form.is_valid():
        if obj is not None and obj.pk == request.user.pk and not form.cleaned_data["is_active"]:
            form.add_error("is_active", "No puedes desactivar tu propia cuenta.")
        else:
            form.save()
            messages.success(request, "Usuario guardado.")
            return redirect("config:users")
    return render(request, "core/user_form.html", {"form": form, "obj": obj, "tab": "users"})


@module_required("config")
def catalogs(request):
    return render(request, "core/catalogs.html", {
        "taxes": Tax.objects.all(), "warehouses": Warehouse.objects.all(), "stages": Stage.objects.all(),
        "sequences": Sequence.objects.exclude(code__startswith="poliza-").order_by("code"),
        "banks": BankAccount.objects.select_related("account"), "tab": "catalogs",
    })


@module_required("config")
def demo_data(request):
    if not settings.DEMO_MODE:
        return redirect("config:company")
    if request.method == "POST":
        demo.load_demo(reset=True)
        messages.success(request, "Se restablecieron los datos de demostración.")
        return redirect("home")
    return render(request, "core/demo.html", {"tab": "demo"})
