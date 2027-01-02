from datetime import timedelta

from django import forms
from django.contrib import messages
from django.db.models import Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import path
from django.utils import timezone
from django.views.decorators.http import require_POST

from contactos.models import Partner
from core.models import history
from core.ui import KForm, attempt, handle_note, module_required, paginate
from ventas.services import quote_from_opportunity

from . import services
from .models import Activity, Opportunity, Stage


class OpportunityForm(KForm):
    class Meta:
        model = Opportunity
        fields = ["name", "partner", "company_name", "contact_name", "email", "phone", "stage", "expected_revenue",
                  "probability", "expected_close", "source", "priority", "owner", "notes"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["partner"].queryset = Partner.objects.filter(is_customer=True, active=True)
        self.fields["partner"].help_text = "Déjalo vacío si todavía es un prospecto y captura su empresa."


class ActivityForm(KForm):
    class Meta:
        model = Activity
        fields = ["kind", "summary", "due_date"]


def _mine(request, qs):
    return qs.filter(owner=request.user) if request.GET.get("de") == "mios" else qs


@module_required("crm")
def kanban(request):
    today = timezone.localdate()
    stages = list(Stage.objects.all())
    base = _mine(request, Opportunity.objects.select_related("partner", "owner", "stage").prefetch_related("activities"))
    opps = list(base.filter(status="open")) + list(base.filter(status="won", closed_at__date__gte=today - timedelta(days=30)))
    attention, worst = None, None
    for opp in opps:
        pending = [a for a in opp.activities.all() if not a.done]
        opp.next_step = min(pending, key=lambda a: a.due_date) if pending else None
        if opp.status == "open" and opp.next_step and opp.next_step.due_date < today:
            if worst is None or opp.next_step.due_date < worst:
                attention, worst = opp.pk, opp.next_step.due_date
    columns = []
    for stage in stages:
        cards = [o for o in opps if o.stage_id == stage.pk]
        columns.append({"stage": stage, "cards": cards, "total": sum(o.expected_revenue for o in cards)})
    return render(request, "crm/kanban.html", {"columns": columns, "attention": attention, "mine": request.GET.get("de") == "mios"})


@module_required("crm")
def opportunity_list(request):
    tab = request.GET.get("estado", "abiertas")
    q = request.GET.get("q", "").strip()
    qs = _mine(request, Opportunity.objects.select_related("partner", "owner", "stage"))
    status = {"abiertas": "open", "ganadas": "won", "perdidas": "lost"}.get(tab)
    if status:
        qs = qs.filter(status=status)
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(partner__name__icontains=q) | Q(company_name__icontains=q))
    return render(request, "crm/list.html", {"page": paginate(request, qs), "tab": tab, "q": q})


@module_required("crm")
def opportunity_detail(request, pk):
    opp = get_object_or_404(Opportunity.objects.select_related("partner", "stage", "owner"), pk=pk)
    activity_form = ActivityForm(prefix="act")
    if request.method == "POST":
        action = request.POST.get("accion")
        if handle_note(request, opp):
            pass
        elif action == "ganar":
            attempt(request, lambda: services.mark_won(opp, request.user), "Oportunidad marcada como ganada.")
        elif action == "perder":
            services.mark_lost(opp, request.user, request.POST.get("motivo", "").strip())
            messages.success(request, "Oportunidad marcada como perdida.")
        elif action == "reabrir":
            services.reopen(opp, request.user)
            messages.success(request, "Oportunidad reabierta.")
        elif action == "etapa":
            stage = get_object_or_404(Stage, pk=request.POST.get("stage"))
            services.move_stage(opp, stage, request.user)
        elif action == "cotizar":
            order = attempt(request, lambda: quote_from_opportunity(opp, request.user))
            if order:
                messages.success(request, f"Se creó la cotización {order.number}. Agrega las partidas.")
                return redirect("ventas:edit", order.pk)
        elif action == "actividad":
            activity_form = ActivityForm(request.POST, prefix="act")
            if activity_form.is_valid():
                activity = activity_form.save(commit=False)
                activity.opportunity, activity.user = opp, request.user
                activity.save()
                messages.success(request, "Actividad programada.")
            else:
                return render(request, "crm/detail.html", _detail_context(opp, activity_form))
        elif action == "hecha":
            Activity.objects.filter(pk=request.POST.get("activity"), opportunity=opp).update(done=True)
        return redirect("crm:detail", opp.pk)
    return render(request, "crm/detail.html", _detail_context(opp, activity_form))


def _detail_context(opp, activity_form):
    return {
        "opp": opp, "stages": Stage.objects.all(), "activity_form": activity_form,
        "activities": opp.activities.select_related("user"), "orders": opp.sale_orders.all(),
        "history": history(opp),
    }


@module_required("crm")
def opportunity_form(request, pk=None):
    opp = get_object_or_404(Opportunity, pk=pk) if pk else None
    initial = {}
    if opp is None:
        first = Stage.objects.first()
        initial = {"stage": first, "owner": request.user, "probability": first.probability if first else 10,
                   "expected_close": timezone.localdate() + timedelta(days=30)}
        partner = Partner.objects.filter(pk=request.GET.get("cliente") or 0).first()
        if partner:
            initial.update({"partner": partner, "contact_name": partner.contact_name, "email": partner.email, "phone": partner.phone})
    form = OpportunityForm(request.POST or None, instance=opp, initial=initial)
    if request.method == "POST" and form.is_valid():
        opp = form.save()
        messages.success(request, "Oportunidad guardada.")
        return redirect("crm:detail", opp.pk)
    return render(request, "crm/form.html", {"form": form, "opp": opp})


@require_POST
@module_required("crm")
def move(request, pk):
    opp = get_object_or_404(Opportunity, pk=pk)
    stage = get_object_or_404(Stage, pk=request.POST.get("stage"))
    services.move_stage(opp, stage, request.user)
    return JsonResponse({"ok": True, "status": opp.status})


app_name = "crm"
urlpatterns = [
    path("", kanban, name="kanban"),
    path("lista/", opportunity_list, name="list"),
    path("nueva/", opportunity_form, name="new"),
    path("<int:pk>/", opportunity_detail, name="detail"),
    path("<int:pk>/editar/", opportunity_form, name="edit"),
    path("<int:pk>/mover/", move, name="move"),
]
