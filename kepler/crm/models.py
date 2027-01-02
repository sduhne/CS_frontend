from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import D0, q2


class Stage(models.Model):
    name = models.CharField("Etapa", max_length=60)
    order = models.PositiveSmallIntegerField("Orden", default=10)
    probability = models.PositiveSmallIntegerField("Probabilidad %", default=10)
    is_won = models.BooleanField("Etapa de cierre ganado", default=False)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Etapa"

    def __str__(self):
        return self.name


class Opportunity(models.Model):
    STATUS = [("open", "Abierta"), ("won", "Ganada"), ("lost", "Perdida")]
    SOURCES = [
        ("web", "Sitio web"), ("referido", "Referido"), ("llamada", "Llamada en frío"),
        ("whatsapp", "WhatsApp"), ("evento", "Evento / expo"), ("redes", "Redes sociales"), ("otro", "Otro"),
    ]
    PRIORITY = [(0, "Normal"), (1, "Media"), (2, "Alta")]

    name = models.CharField("Oportunidad", max_length=200)
    partner = models.ForeignKey(
        "contactos.Partner", verbose_name="Cliente", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="opportunities",
    )
    company_name = models.CharField("Empresa (prospecto)", max_length=200, blank=True)
    contact_name = models.CharField("Contacto", max_length=120, blank=True)
    email = models.EmailField("Correo", blank=True)
    phone = models.CharField("Teléfono / WhatsApp", max_length=40, blank=True)
    stage = models.ForeignKey(Stage, verbose_name="Etapa", on_delete=models.PROTECT, related_name="opportunities")
    status = models.CharField("Estado", max_length=5, choices=STATUS, default="open")
    expected_revenue = models.DecimalField("Monto esperado", max_digits=16, decimal_places=2, default=D0)
    probability = models.PositiveSmallIntegerField("Probabilidad %", default=10)
    expected_close = models.DateField("Cierre estimado", null=True, blank=True)
    source = models.CharField("Origen", max_length=10, choices=SOURCES, default="web")
    priority = models.PositiveSmallIntegerField("Prioridad", choices=PRIORITY, default=0)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, verbose_name="Responsable", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="opportunities",
    )
    lost_reason = models.CharField("Motivo de pérdida", max_length=200, blank=True)
    notes = models.TextField("Notas", blank=True)
    created = models.DateTimeField(default=timezone.now)
    updated = models.DateTimeField(auto_now=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-priority", "-created"]
        verbose_name = "Oportunidad"
        verbose_name_plural = "Oportunidades"

    def __str__(self):
        return self.name

    @property
    def customer_label(self):
        return self.partner.name if self.partner_id else (self.company_name or self.contact_name or "Sin empresa")

    @property
    def weighted(self):
        return q2(self.expected_revenue * self.probability / 100)

    @property
    def next_activity(self):
        return self.activities.filter(done=False).order_by("due_date").first()


class Activity(models.Model):
    KINDS = [
        ("llamada", "Llamada"), ("reunion", "Reunión"), ("correo", "Correo"),
        ("whatsapp", "WhatsApp"), ("tarea", "Tarea"),
    ]
    opportunity = models.ForeignKey(Opportunity, on_delete=models.CASCADE, related_name="activities")
    kind = models.CharField("Tipo", max_length=10, choices=KINDS, default="llamada")
    summary = models.CharField("Resumen", max_length=200)
    due_date = models.DateField("Fecha", default=timezone.localdate)
    done = models.BooleanField("Hecha", default=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["done", "due_date", "id"]
        verbose_name = "Actividad"

    def __str__(self):
        return self.summary

    @property
    def overdue(self):
        return not self.done and self.due_date < timezone.localdate()
