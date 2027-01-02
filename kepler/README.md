# Kepler

ERP y CRM en línea para empresas mexicanas: ventas, compras, inventario, facturación CFDI 4.0,
contabilidad con código agrupador del SAT y portal de clientes, en una sola aplicación.

Una instancia de Kepler es una empresa (una base de datos por empresa).

## Qué incluye

| Módulo | Alcance |
|---|---|
| CRM | Embudo en tablero con arrastrar y soltar, actividades, cotización desde la oportunidad |
| Contactos | Clientes y proveedores con RFC validado (estructura y dígito verificador), régimen fiscal, uso del CFDI, crédito |
| Ventas | Cotización, pedido, entrega y facturación, con avance por partida |
| Compras | Solicitud, orden, recepción y factura del proveedor |
| Inventario | Existencias por almacén, costo promedio, kardex, ajuste por conteo físico |
| Facturación | CFDI 4.0 de ingreso y egreso, PUE y PPD, complemento de recepción de pagos con parcialidades, cancelación con motivo, XML y representación impresa |
| Cobros y pagos | Aplicación a facturas, moneda extranjera con utilidad o pérdida cambiaria |
| Contabilidad | Pólizas automáticas por cada documento, pólizas manuales, catálogo con código agrupador (Anexo 24), libro mayor, bancos |
| Reportes | Estado de resultados, balance general, balanza, antigüedad de saldos, IVA en flujo de efectivo con póliza de determinación, auxiliar de DIOT, ventas por cliente y producto, XML de contabilidad electrónica 1.3, cruces de integridad |
| Portal | Cada cliente ve sus cotizaciones, pedidos, facturas (XML y PDF) y pagos, y acepta cotizaciones en línea |

Reglas fiscales que ya aplica: PPD obliga forma de pago 99 y genera complemento en cada cobro; el IVA
se registra como no cobrado y pasa a cobrado o acreditable en proporción a cada pago; retenciones de
ISR e IVA; folios de póliza por tipo y mes.

## Ejecutarlo en local

```bash
cd kepler
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
export KEPLER_DEBUG=1 KEPLER_DEMO=1
python manage.py kepler_bootstrap      # migraciones, catálogos y empresa de demostración
python manage.py runserver
```

En modo demostración (`KEPLER_DEMO=1`) se crea una empresa ficticia con seis meses de operación y
dos cuentas de prueba, que la pantalla de acceso muestra: `admin` (administrador) y `cliente`
(portal de un cliente). Configuración → Datos de demostración la regresa a su estado inicial.
Todos los nombres, RFC y bancos de esa empresa son inventados.

## Pruebas

```bash
python manage.py test tests
```

Cubren las reglas fiscales, los ciclos completos de compra y venta a través de las pantallas, los
cruces contables, permisos por rol, aislamiento del portal y la carga de la empresa de demostración.

## Configuración

Variables de entorno (o un archivo `.env` junto a `manage.py`):

| Variable | Uso |
|---|---|
| `KEPLER_SECRET_KEY` | Llave de Django. Obligatoria fuera de desarrollo |
| `KEPLER_DEBUG` | `1` sólo en desarrollo |
| `KEPLER_DEMO` | `1` carga y muestra la empresa de demostración |
| `KEPLER_ALLOWED_HOSTS` | Dominios que atiende, separados por coma |
| `KEPLER_CSRF_TRUSTED_ORIGINS` | Orígenes HTTPS de confianza |
| `KEPLER_BASE_PATH` | Ruta de publicación, por ejemplo `/Kepler` |
| `KEPLER_HTTPS` | `1` detrás de un proxy con TLS: cookies seguras y esquema reenviado |
| `KEPLER_DATABASE_URL` | Por omisión SQLite junto al código; acepta PostgreSQL |
| `KEPLER_PAC` | Proveedor de timbrado. Hoy sólo `demo` |

## Despliegue

`deploy/install.sh` instala una versión en `/opt/kepler/releases/<versión>`, crea
`/etc/kepler/kepler.env` con una llave generada en el servidor y registra la unidad
`menlo-kepler.service` (usuario dinámico, datos en `/var/lib/kepler`, un proceso de gunicorn en
`127.0.0.1:8017`). Los pasos son `preflight`, `release`, `venv`, `env`, `static`, `unit`, `start`
y `check`; `all` los ejecuta en orden y `rollback` regresa a la versión anterior.

El script no toca el proxy. La ruta pública necesita, en el servidor web, redirigir `/Kepler` a
`/Kepler/` y enviar `/Kepler/*` a `127.0.0.1:8017` quitando el prefijo. Los archivos estáticos los
sirve la propia aplicación (WhiteNoise) bajo `/Kepler/static/`.

La aplicación no llama a ningún servicio externo: tipografías incluidas, sin CDN ni analítica.

## Lo que falta para operar con validez fiscal

- **Timbrado real.** El proveedor `demo` asigna un folio interno y el XML se marca sin validez
  fiscal. Falta el sellado con el CSD de la empresa y la conexión a un PAC (`facturacion/pac.py`
  define la interfaz).
- **Catálogos del SAT.** Los catálogos, el código agrupador y las claves de producto incluidos son
  un subconjunto de trabajo. Hay que validarlos contra los Anexos 20 y 24 vigentes.
- **Envío de contabilidad electrónica.** Los XML siguen la estructura 1.3; falta sellarlos y
  comprimirlos para el buzón tributario.

## Simplificaciones conocidas

- Las retenciones se registran al facturar, no al pagar.
- Al pagar una factura con IVA retenido, el IVA completo pasa a acreditable.
- Las notas de crédito son financieras: no regresan mercancía al inventario.
- No hay devoluciones a proveedores, depreciación de activos ni nómina (la demo la registra con póliza).
- Las partidas eligen el producto de una lista, sin búsqueda.

## Siguiente

Timbrado con PAC y CSD, carga de XML de proveedores, conciliación bancaria, nómina, punto de venta,
varias empresas por instalación, PostgreSQL como base por omisión y API.
