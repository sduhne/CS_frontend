"""Catálogos del SAT y validaciones fiscales mexicanas.

Los catálogos son un subconjunto de los publicados por el SAT para CFDI 4.0
(c_RegimenFiscal, c_UsoCFDI, c_FormaPago, ...). Antes de timbrar en
producción deben sincronizarse con la versión vigente del Anexo 20.
"""
import re
from datetime import date

REGIMEN_FISCAL = [
    ("601", "601 · General de Ley Personas Morales"),
    ("603", "603 · Personas Morales con Fines no Lucrativos"),
    ("605", "605 · Sueldos y Salarios e Ingresos Asimilados a Salarios"),
    ("606", "606 · Arrendamiento"),
    ("607", "607 · Régimen de Enajenación o Adquisición de Bienes"),
    ("608", "608 · Demás ingresos"),
    ("610", "610 · Residentes en el Extranjero sin Establecimiento Permanente en México"),
    ("611", "611 · Ingresos por Dividendos (socios y accionistas)"),
    ("612", "612 · Personas Físicas con Actividades Empresariales y Profesionales"),
    ("614", "614 · Ingresos por intereses"),
    ("615", "615 · Régimen de los ingresos por obtención de premios"),
    ("616", "616 · Sin obligaciones fiscales"),
    ("620", "620 · Sociedades Cooperativas de Producción"),
    ("621", "621 · Incorporación Fiscal"),
    ("622", "622 · Actividades Agrícolas, Ganaderas, Silvícolas y Pesqueras"),
    ("623", "623 · Opcional para Grupos de Sociedades"),
    ("624", "624 · Coordinados"),
    ("625", "625 · Actividades Empresariales con ingresos a través de Plataformas Tecnológicas"),
    ("626", "626 · Régimen Simplificado de Confianza (RESICO)"),
]
REGIMEN_MORAL = {"601", "603", "610", "620", "622", "623", "624", "626"}
REGIMEN_FISICA = {"605", "606", "607", "608", "610", "611", "612", "614", "615", "616", "621", "622", "625", "626"}

USO_CFDI = [
    ("G01", "G01 · Adquisición de mercancías"),
    ("G02", "G02 · Devoluciones, descuentos o bonificaciones"),
    ("G03", "G03 · Gastos en general"),
    ("I01", "I01 · Construcciones"),
    ("I02", "I02 · Mobiliario y equipo de oficina por inversiones"),
    ("I03", "I03 · Equipo de transporte"),
    ("I04", "I04 · Equipo de cómputo y accesorios"),
    ("I05", "I05 · Dados, troqueles, moldes, matrices y herramental"),
    ("I06", "I06 · Comunicaciones telefónicas"),
    ("I07", "I07 · Comunicaciones satelitales"),
    ("I08", "I08 · Otra maquinaria y equipo"),
    ("D01", "D01 · Honorarios médicos, dentales y gastos hospitalarios"),
    ("D04", "D04 · Donativos"),
    ("D10", "D10 · Pagos por servicios educativos (colegiaturas)"),
    ("S01", "S01 · Sin efectos fiscales"),
    ("CP01", "CP01 · Pagos"),
]

FORMA_PAGO = [
    ("01", "01 · Efectivo"),
    ("02", "02 · Cheque nominativo"),
    ("03", "03 · Transferencia electrónica de fondos"),
    ("04", "04 · Tarjeta de crédito"),
    ("05", "05 · Monedero electrónico"),
    ("06", "06 · Dinero electrónico"),
    ("08", "08 · Vales de despensa"),
    ("12", "12 · Dación en pago"),
    ("15", "15 · Condonación"),
    ("17", "17 · Compensación"),
    ("28", "28 · Tarjeta de débito"),
    ("29", "29 · Tarjeta de servicios"),
    ("30", "30 · Aplicación de anticipos"),
    ("31", "31 · Intermediario pagos"),
    ("99", "99 · Por definir"),
]

METODO_PAGO = [
    ("PUE", "PUE · Pago en una sola exhibición"),
    ("PPD", "PPD · Pago en parcialidades o diferido"),
]

TIPO_COMPROBANTE = [("I", "Ingreso"), ("E", "Egreso"), ("P", "Pago"), ("T", "Traslado"), ("N", "Nómina")]

OBJETO_IMP = [
    ("01", "01 · No objeto de impuesto"),
    ("02", "02 · Sí objeto de impuesto"),
    ("03", "03 · Sí objeto del impuesto y no obligado al desglose"),
    ("04", "04 · Sí objeto del impuesto y no causa impuesto"),
]

MOTIVO_CANCELACION = [
    ("01", "01 · Comprobante emitido con errores con relación"),
    ("02", "02 · Comprobante emitido con errores sin relación"),
    ("03", "03 · No se llevó a cabo la operación"),
    ("04", "04 · Operación nominativa relacionada en una factura global"),
]

CLAVE_UNIDAD = [
    ("H87", "H87 · Pieza"),
    ("E48", "E48 · Unidad de servicio"),
    ("ACT", "ACT · Actividad"),
    ("HUR", "HUR · Hora"),
    ("DAY", "DAY · Día"),
    ("MON", "MON · Mes"),
    ("KGM", "KGM · Kilogramo"),
    ("TNE", "TNE · Tonelada"),
    ("LTR", "LTR · Litro"),
    ("MTR", "MTR · Metro"),
    ("MTK", "MTK · Metro cuadrado"),
    ("XBX", "XBX · Caja"),
    ("XPK", "XPK · Paquete"),
    ("SET", "SET · Conjunto"),
    ("E51", "E51 · Trabajo"),
]
UNIDAD_NOMBRE = {k: v.split(" · ", 1)[1] for k, v in CLAVE_UNIDAD}

MONEDAS = [("MXN", "MXN · Peso mexicano"), ("USD", "USD · Dólar americano"), ("EUR", "EUR · Euro")]

ESTADOS = [
    ("AGU", "Aguascalientes"), ("BCN", "Baja California"), ("BCS", "Baja California Sur"),
    ("CAM", "Campeche"), ("CHP", "Chiapas"), ("CHH", "Chihuahua"), ("CMX", "Ciudad de México"),
    ("COA", "Coahuila"), ("COL", "Colima"), ("DUR", "Durango"), ("GUA", "Guanajuato"),
    ("GRO", "Guerrero"), ("HID", "Hidalgo"), ("JAL", "Jalisco"), ("MEX", "Estado de México"),
    ("MIC", "Michoacán"), ("MOR", "Morelos"), ("NAY", "Nayarit"), ("NLE", "Nuevo León"),
    ("OAX", "Oaxaca"), ("PUE", "Puebla"), ("QUE", "Querétaro"), ("ROO", "Quintana Roo"),
    ("SLP", "San Luis Potosí"), ("SIN", "Sinaloa"), ("SON", "Sonora"), ("TAB", "Tabasco"),
    ("TAM", "Tamaulipas"), ("TLA", "Tlaxcala"), ("VER", "Veracruz"), ("YUC", "Yucatán"),
    ("ZAC", "Zacatecas"), ("EXT", "Extranjero"),
]

# DIOT
TIPO_TERCERO = [("04", "04 · Proveedor nacional"), ("05", "05 · Proveedor extranjero"), ("15", "15 · Proveedor global")]
TIPO_OPERACION = [
    ("02", "02 · Enajenación de bienes"),
    ("03", "03 · Prestación de servicios profesionales"),
    ("06", "06 · Uso o goce temporal de bienes"),
    ("07", "07 · Importación de bienes o servicios"),
    ("85", "85 · Otros"),
]

RFC_GENERICO_NACIONAL = "XAXX010101000"
RFC_GENERICO_EXTRANJERO = "XEXX010101000"

_RFC_RE = re.compile(r"^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2})([A\d])$")
_RFC_CHARS = "0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ"


def rfc_digito_verificador(base):
    """Dígito verificador de un RFC sin su último carácter (11 o 12 chars)."""
    base = base.rjust(12)
    total = sum(_RFC_CHARS.index(ch) * (13 - i) for i, ch in enumerate(base))
    resto = total % 11
    if resto == 0:
        return "0"
    dv = 11 - resto
    return "A" if dv == 10 else str(dv)


def validar_rfc(rfc):
    """Valida un RFC. Devuelve un dict con:

    ok       -> la estructura es válida (bloqueante si es False)
    tipo     -> "moral" | "fisica" | "generico"
    aviso    -> texto no bloqueante (p. ej. dígito verificador distinto)
    error    -> texto bloqueante
    """
    rfc = (rfc or "").strip().upper().replace("-", "").replace(" ", "")
    out = {"ok": False, "rfc": rfc, "tipo": None, "aviso": "", "error": ""}
    if rfc in (RFC_GENERICO_NACIONAL, RFC_GENERICO_EXTRANJERO):
        out.update(ok=True, tipo="generico")
        return out
    m = _RFC_RE.match(rfc)
    if not m:
        out["error"] = "El RFC debe tener 12 caracteres (persona moral) o 13 (persona física)."
        return out
    yy, mm, dd = int(m.group(2)), int(m.group(3)), int(m.group(4))
    try:
        date(2000 + yy if yy < 50 else 1900 + yy, mm, dd)
    except ValueError:
        out["error"] = "La fecha contenida en el RFC no es válida."
        return out
    out.update(ok=True, tipo="moral" if len(rfc) == 12 else "fisica")
    # El SAT ha emitido RFC cuyo dígito no coincide con el algoritmo, así que
    # la diferencia sólo se avisa; la validación definitiva es contra la LCO.
    if rfc_digito_verificador(rfc[:-1]) != rfc[-1]:
        out["aviso"] = "El dígito verificador no coincide; confirma el RFC con la Constancia de Situación Fiscal."
    return out


def construir_rfc(letras, fecha, homoclave="AB"):
    """Genera un RFC ficticio con dígito verificador correcto (para datos demo)."""
    base = f"{letras.upper()}{fecha:%y%m%d}{homoclave.upper()}"
    return base + rfc_digito_verificador(base)
