from django import forms
from django.conf import settings
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError

from contactos.models import Partner

from .models import Company, Profile
from .ui import KForm

User = get_user_model()


class CompanyForm(KForm):
    class Meta:
        model = Company
        fields = ["name", "trade_name", "rfc", "regimen_fiscal", "zip_code", "street", "colonia", "city", "state",
                  "phone", "email", "website"]

    def clean_rfc(self):
        from . import sat
        res = sat.validar_rfc(self.cleaned_data["rfc"])
        if not res["ok"]:
            raise ValidationError(res["error"])
        return res["rfc"]


class UserForm(KForm):
    role = forms.ChoiceField(label="Rol", choices=Profile.ROLES)
    partner = forms.ModelChoiceField(
        label="Cliente del portal", queryset=Partner.objects.filter(is_customer=True, active=True), required=False,
        help_text="Sólo para el rol Cliente (portal): la empresa cuyos documentos puede ver.",
    )
    password = forms.CharField(label="Contraseña", widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
                               required=False, help_text="Mínimo 8 caracteres. Déjala en blanco para conservar la actual.")

    class Meta:
        model = User
        fields = ["username", "first_name", "last_name", "email", "is_active"]
        labels = {"username": "Usuario", "first_name": "Nombre", "last_name": "Apellidos", "email": "Correo",
                  "is_active": "Puede iniciar sesión"}
        help_texts = {"username": "", "is_active": ""}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            profile = getattr(self.instance, "profile", None)
            if profile:
                self.fields["role"].initial = profile.role
                self.fields["partner"].initial = profile.partner_id
        else:
            self.fields["password"].required = True
            self.fields["password"].help_text = "Mínimo 8 caracteres."

    def clean_password(self):
        password = self.cleaned_data.get("password")
        if password:
            password_validation.validate_password(password, self.instance)
        return password

    def clean(self):
        data = super().clean()
        if data.get("role") == "portal" and not data.get("partner"):
            self.add_error("partner", "Elige el cliente que verá este usuario en su portal.")
        return data

    def save(self, commit=True):
        user = super().save(commit=False)
        role = self.cleaned_data["role"]
        user.is_superuser = user.is_staff = role == "admin"
        if self.cleaned_data.get("password"):
            user.set_password(self.cleaned_data["password"])
        user.save()
        Profile.objects.update_or_create(
            user=user, defaults={"role": role, "partner": self.cleaned_data["partner"] if role == "portal" else None}
        )
        return user


def is_demo_account(user):
    from .demo import DEMO_USERS
    return settings.DEMO_MODE and user.username in {u[0] for u in DEMO_USERS if u[1]}
