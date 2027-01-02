"""Proveedores de timbrado (PAC).

El timbrado real necesita el CSD de la empresa y un contrato con un PAC
autorizado por el SAT. Cada proveedor implementa esta interfaz; el proveedor
"demo" no timbra: asigna un folio interno para poder probar el flujo completo.
"""
import uuid
from dataclasses import dataclass
from datetime import datetime

from django.conf import settings
from django.utils import timezone


@dataclass
class StampResult:
    uuid: str
    stamped_at: datetime
    provider: str
    is_fiscal: bool


class DemoPAC:
    name = "demo"
    is_fiscal = False

    def stamp(self, xml):
        return StampResult(
            uuid=f"DEMO-{str(uuid.uuid4()).upper()[:23]}", stamped_at=timezone.now(),
            provider=self.name, is_fiscal=False,
        )

    def cancel(self, folio, motivo, sustitucion=""):
        return True


PROVIDERS = {"demo": DemoPAC}


def get_pac():
    try:
        return PROVIDERS[settings.PAC_PROVIDER]()
    except KeyError:
        raise RuntimeError(f"Proveedor de timbrado desconocido: {settings.PAC_PROVIDER}")
