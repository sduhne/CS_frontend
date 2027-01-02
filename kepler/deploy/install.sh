#!/usr/bin/env bash
# Instalación de Kepler en el servidor. Se ejecuta como root desde un checkout
# del repositorio:  sudo kepler/deploy/install.sh <paso>
#
# Sólo toca /opt/kepler, /etc/kepler y su propia unidad de systemd (que crea
# /var/lib/kepler). No modifica Caddy ni ningún otro servicio. No pide nada por
# teclado y puede repetirse: cada paso deja el mismo resultado.
#
# Pasos, en orden:  preflight  release  venv  env  static  unit  start  check
#   all       los ejecuta todos
#   rollback  regresa a la versión anterior y reinicia
#   status    estado del servicio y memoria en uso
set -euo pipefail

APP_ROOT=/opt/kepler
ENV_DIR=/etc/kepler
ENV_FILE=$ENV_DIR/kepler.env
UNIT=menlo-kepler.service
PORT=8017
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

say() { printf '== %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

release_id() {
  if [ -n "${KEPLER_RELEASE:-}" ]; then printf '%s' "$KEPLER_RELEASE"; return; fi
  git -C "$SRC" rev-parse --short=12 HEAD 2>/dev/null || date -u +%Y%m%d%H%M%S
}
REL_ID="$(release_id)"
REL="$APP_ROOT/releases/$REL_ID"

need_root() { [ "$(id -u)" -eq 0 ] || die "ejecuta como root"; }

step_preflight() {
  command -v python3 >/dev/null || die "falta python3"
  python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' || die "se requiere Python 3.10 o posterior"
  python3 -c 'import venv, ensurepip' 2>/dev/null || die "falta el paquete python3-venv"
  command -v systemctl >/dev/null || die "falta systemd"
  [ -f "$SRC/manage.py" ] || die "no encuentro manage.py en $SRC"
  if ss -ltn 2>/dev/null | grep -q "127.0.0.1:$PORT " && ! systemctl is-active --quiet "$UNIT"; then
    die "el puerto $PORT ya está en uso por otro proceso"
  fi
  say "preflight correcto: $(python3 --version), versión $REL_ID"
}

step_release() {
  need_root
  install -d -m 0755 "$APP_ROOT" "$APP_ROOT/releases"
  if [ -d "$REL" ] && [ -f "$REL/manage.py" ]; then say "la versión $REL_ID ya está copiada"; return; fi
  rm -rf "$REL.tmp"
  install -d -m 0755 "$REL.tmp"
  tar -C "$SRC" --exclude=.venv --exclude=__pycache__ --exclude='*.pyc' --exclude='db.sqlite3*' \
      --exclude=staticfiles --exclude=.env -cf - . | tar -C "$REL.tmp" -xf -
  chown -R root:root "$REL.tmp"
  chmod -R u=rwX,go=rX "$REL.tmp"
  mv "$REL.tmp" "$REL"
  say "código copiado a $REL"
}

step_venv() {
  need_root
  [ -d "$REL" ] || die "primero el paso release"
  if [ ! -x "$REL/.venv/bin/python" ]; then python3 -m venv "$REL/.venv"; fi
  "$REL/.venv/bin/pip" install --quiet --disable-pip-version-check --no-cache-dir --only-binary=:all: -r "$REL/requirements.txt"
  "$REL/.venv/bin/python" -m compileall -q "$REL" -x '/\.venv/' >/dev/null || true
  say "dependencias instaladas: $("$REL/.venv/bin/python" -m django --version)"
}

step_env() {
  need_root
  install -d -m 0750 -o root -g root "$ENV_DIR"
  if [ -f "$ENV_FILE" ]; then
    chmod 0600 "$ENV_FILE"; chown root:root "$ENV_FILE"
    say "$ENV_FILE ya existe; se conserva tal cual"
    return
  fi
  umask 077
  key="$(python3 -c 'import secrets; print(secrets.token_urlsafe(64))')"
  sed "s|^KEPLER_SECRET_KEY=.*|KEPLER_SECRET_KEY=$key|" "$SRC/deploy/kepler.env.example" | grep -v '^#' > "$ENV_FILE"
  unset key
  chmod 0600 "$ENV_FILE"; chown root:root "$ENV_FILE"
  say "$ENV_FILE creado con una llave nueva (sólo root puede leerlo)"
}

step_static() {
  need_root
  [ -x "$REL/.venv/bin/python" ] || die "primero el paso venv"
  [ -f "$ENV_FILE" ] || die "primero el paso env"
  ( set -a; . "$ENV_FILE"; set +a; cd "$REL"
    KEPLER_DATABASE_URL="sqlite:///:memory:" .venv/bin/python manage.py collectstatic --noinput --clear -v 0
    KEPLER_DATABASE_URL="sqlite:///:memory:" .venv/bin/python manage.py check --deploy --fail-level ERROR >/dev/null )
  chown -R root:root "$REL/staticfiles"; chmod -R u=rwX,go=rX "$REL/staticfiles"
  say "archivos estáticos listos en $REL/staticfiles"
}

step_unit() {
  need_root
  install -m 0644 -o root -g root "$SRC/deploy/$UNIT" "/etc/systemd/system/$UNIT"
  systemctl daemon-reload
  systemctl enable "$UNIT" >/dev/null 2>&1 || true
  say "unidad $UNIT instalada"
}

step_start() {
  need_root
  [ -f "$REL/staticfiles/staticfiles.json" ] || die "primero el paso static"
  current="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
  if [ -n "$current" ] && [ "$current" != "$REL" ]; then ln -sfn "$current" "$APP_ROOT/previous"; fi
  ln -sfn "$REL" "$APP_ROOT/current.new" && mv -T "$APP_ROOT/current.new" "$APP_ROOT/current"
  systemctl restart "$UNIT"
  say "servicio reiniciado con la versión $REL_ID (la primera vez carga los datos de demostración)"
}

probe() {
  curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H 'Host: menlo.consulting' -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$PORT$1"
}

step_check() {
  for _ in $(seq 1 60); do
    code="$(probe /entrar/ || true)"
    [ "$code" = "200" ] && break
    systemctl is-failed --quiet "$UNIT" && { journalctl -u "$UNIT" -n 30 --no-pager >&2; die "el servicio falló al arrancar"; }
    sleep 2
  done
  [ "$code" = "200" ] || { journalctl -u "$UNIT" -n 30 --no-pager >&2; die "la página de acceso respondió $code"; }
  home="$(probe / || true)"; [ "$home" = "302" ] || die "la raíz respondió $home (se esperaba 302 al acceso)"
  css="$(curl -s --max-time 10 -H 'Host: menlo.consulting' -H 'X-Forwarded-Proto: https' "http://127.0.0.1:$PORT/entrar/" \
        | grep -o '/Kepler/static/kepler/css/kepler[^"]*' | head -1)"
  [ -n "$css" ] || die "la página no enlaza su hoja de estilos bajo /Kepler/static/"
  code="$(probe "${css#/Kepler}" || true)"; [ "$code" = "200" ] || die "la hoja de estilos respondió $code"
  bad="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H 'Host: otro.example' "http://127.0.0.1:$PORT/entrar/" || true)"
  [ "$bad" = "400" ] || die "un Host ajeno respondió $bad (se esperaba 400)"
  say "comprobación correcta: acceso 200, raíz 302, estáticos 200, Host ajeno 400"
  step_status
}

step_status() {
  systemctl is-active "$UNIT" || true
  systemctl show "$UNIT" -p MemoryCurrent -p MemoryHigh -p MemoryMax -p CPUQuotaPerSecUSec --no-pager || true
  [ -L "$APP_ROOT/current" ] && say "versión activa: $(basename "$(readlink -f "$APP_ROOT/current")")"
}

step_rollback() {
  need_root
  prev="$(readlink -f "$APP_ROOT/previous" 2>/dev/null || true)"
  [ -n "$prev" ] && [ -d "$prev" ] || die "no hay versión anterior"
  ln -sfn "$prev" "$APP_ROOT/current.new" && mv -T "$APP_ROOT/current.new" "$APP_ROOT/current"
  systemctl restart "$UNIT"
  say "regresé a $(basename "$prev")"
}

case "${1:-}" in
  preflight|release|venv|env|static|unit|start|check|status|rollback) "step_$1" ;;
  all) for s in preflight release venv env static unit start check; do "step_$s"; done ;;
  *) sed -n '2,14p' "${BASH_SOURCE[0]}"; exit 2 ;;
esac
