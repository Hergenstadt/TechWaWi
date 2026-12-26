#!/bin/bash
# ==============================================================================
# TechWaWi – Kommandozeile (seit 3.88)
#
#   bash wawi.sh status            Version, Prozess, Erreichbarkeit
#   bash wawi.sh start | stop | restart
#   bash wawi.sh rollback          letzte Version wiederherstellen (aus ./versions) und neu starten
#   bash wawi.sh list              gesicherte Versionen anzeigen
#   bash wawi.sh rollback <Nr|Name>  bestimmte gesicherte Version wiederherstellen
#   bash wawi.sh snapshot          aktuellen Programmcode jetzt sichern
#   bash wawi.sh update <ZIP>      Update-ZIP einspielen (mit Sicherung, ohne Weboberfläche)
#   bash wawi.sh logs              Ende der Server-Logdatei zeigen
#
# Datenbank, Uploads und node_modules werden nie angefasst.
# ==============================================================================

APP="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP" || exit 1
PORT="${PORT:-3000}"
VERS="$APP/versions"
LOG="$APP/data/server.log"
mkdir -p "$APP/data" "$VERS"

say()  { printf '%s\n' "$*"; }
fail() { printf '❌ %s\n' "$*" >&2; exit 1; }
need_py() { command -v python3 >/dev/null 2>&1 || fail "python3 wird für diesen Befehl gebraucht (sudo apt install python3)."; }
ver() { grep -m1 '"version"' "$APP/package.json" 2>/dev/null | sed -E 's/.*"version"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/'; }
stamp() { date +%Y%m%d-%H%M%S; }

# ── Prozess finden ─────────────────────────────────────────────────────────────
find_pids() {
  local p c
  if [ -d /proc/self ]; then
    for p in /proc/[0-9]*; do
      [ -r "$p/cmdline" ] || continue
      c=$(tr '\0' ' ' < "$p/cmdline" 2>/dev/null)
      case "$c" in
        *node*server.js*) [ "$(readlink "$p/cwd" 2>/dev/null)" = "$APP" ] && echo "${p#/proc/}" ;;
      esac
    done
  elif command -v lsof >/dev/null 2>&1; then
    lsof -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null
  fi
}
port_open() {
  if command -v timeout >/dev/null 2>&1; then timeout 2 bash -c "exec 3<>/dev/tcp/127.0.0.1/$PORT" 2>/dev/null
  else bash -c "exec 3<>/dev/tcp/127.0.0.1/$PORT" 2>/dev/null; fi
}

# ── PM2 / systemd erkennen ─────────────────────────────────────────────────────
pm2_name() {
  command -v pm2 >/dev/null 2>&1 || return 1
  command -v python3 >/dev/null 2>&1 || return 1
  pm2 jlist 2>/dev/null | python3 -c '
import json,sys
app=sys.argv[1]
try:
    for p in json.load(sys.stdin):
        if (p.get("pm2_env") or {}).get("pm_cwd")==app:
            print(p.get("name")); break
except Exception: pass' "$APP"
}
systemd_unit() {
  command -v systemctl >/dev/null 2>&1 || return 1
  local u
  for u in wawi wawi-tech techwawi; do
    if systemctl cat "$u.service" >/dev/null 2>&1; then echo "$u"; return 0; fi
  done
  return 1
}
sudo_cmd() { if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi; }

# ── Start / Stopp ──────────────────────────────────────────────────────────────
start_plain() {
  if [ -n "$(find_pids)" ]; then say "ℹ️  TechWaWi läuft bereits."; return 0; fi
  command -v node >/dev/null 2>&1 || fail "Node.js wurde nicht gefunden."
  [ -d "$APP/node_modules/express" ] || fail "node_modules fehlt. Bitte 'npm install --omit=dev' ausführen."
  nohup node server.js >> "$LOG" 2>&1 &
  disown 2>/dev/null
  local i
  for i in $(seq 1 30); do
    port_open && { say "✅ TechWaWi läuft: Version $(ver), Port $PORT"; return 0; }
    [ -n "$(find_pids)" ] || break
    sleep 1
  done
  say "❌ Der Server ist nicht hochgekommen. Letzte Zeilen aus dem Log:"
  tail -n 15 "$LOG" 2>/dev/null
  return 1
}
stop_plain() {
  local p i
  local pids; pids="$(find_pids)"
  [ -z "$pids" ] && { say "ℹ️  TechWaWi läuft nicht."; return 0; }
  for p in $pids; do kill "$p" 2>/dev/null; done
  for i in $(seq 1 10); do [ -z "$(find_pids)" ] && break; sleep 1; done
  for p in $(find_pids); do kill -9 "$p" 2>/dev/null; done
  say "⏹  TechWaWi gestoppt."
}
do_start() {
  local n u
  if n="$(pm2_name)" && [ -n "$n" ]; then pm2 start "$n" >/dev/null 2>&1 || pm2 restart "$n"; say "✅ PM2: $n gestartet."; return; fi
  if u="$(systemd_unit)"; then sudo_cmd systemctl start "$u" && say "✅ systemd: $u gestartet."; return; fi
  start_plain
}
do_stop() {
  local n u
  if n="$(pm2_name)" && [ -n "$n" ]; then pm2 stop "$n" >/dev/null 2>&1; say "⏹  PM2: $n gestoppt."; return; fi
  if u="$(systemd_unit)"; then sudo_cmd systemctl stop "$u" && say "⏹  systemd: $u gestoppt."; return; fi
  stop_plain
}
do_restart() {
  local n u
  if n="$(pm2_name)" && [ -n "$n" ]; then pm2 restart "$n" >/dev/null 2>&1 && say "🔄 PM2: $n neu gestartet."; return; fi
  if u="$(systemd_unit)"; then sudo_cmd systemctl restart "$u" && say "🔄 systemd: $u neu gestartet."; return; fi
  stop_plain; start_plain
}

# ── ZIP entpacken (Python, ohne node_modules) ──────────────────────────────────
# Ausgabe: "<alte Version> <neue Version> <Abhängigkeiten geändert: 0|1>"
extract_zip() {
  need_py
  python3 - "$1" "$APP" <<'PY'
import json, os, re, sys, zipfile
zpath, app = sys.argv[1], sys.argv[2]
SKIP = [r'^data/', r'^node_modules/', r'^versions/', r'^public/uploads/', r'^\.git/', r'^\.env$', r'\.db(-journal|-wal|-shm)?$', r'\.DS_Store$', r'^wawi-update.*\.zip$', r'^__MACOSX/']
skip = lambda r: any(re.search(p, r) for p in SKIP)
try:
    z = zipfile.ZipFile(zpath)
except Exception as e:
    sys.stderr.write('Keine gültige ZIP-Datei: %s\n' % e); sys.exit(2)
names = [n for n in z.namelist() if not n.startswith('__MACOSX/') and not os.path.basename(n.rstrip('/')).startswith('._')]
prefix = ''
top = names[0].split('/')[0] if names else ''
if top and all(n == top or n.startswith(top + '/') for n in names) and (top + '/package.json') in names:
    prefix = top + '/'
if prefix + 'package.json' not in names or prefix + 'server.js' not in names:
    sys.stderr.write('Das ist kein TechWaWi-Paket (package.json oder server.js fehlt).\n'); sys.exit(3)
new = json.loads(z.read(prefix + 'package.json').decode('utf-8'))
if new.get('name') != 'wawi-tech':
    sys.stderr.write('Falscher Paketname: %s\n' % new.get('name')); sys.exit(3)
try:
    old = json.load(open(os.path.join(app, 'package.json'), encoding='utf-8'))
except Exception:
    old = {}
count = 0
for n in names:
    if n.endswith('/'): continue
    rel = n[len(prefix):] if prefix and n.startswith(prefix) else n
    if not rel or skip(rel): continue
    dest = os.path.realpath(os.path.join(app, rel))
    if not dest.startswith(os.path.realpath(app) + os.sep): continue
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    tmp = dest + '.wawi-tmp'
    with open(tmp, 'wb') as f: f.write(z.read(n))
    if rel.endswith('.sh'): os.chmod(tmp, 0o755)
    os.replace(tmp, dest)   # neue Datei statt überschreiben: ein laufendes Skript bleibt heil
    count += 1
changed = 1 if json.dumps(old.get('dependencies', {}), sort_keys=True) != json.dumps(new.get('dependencies', {}), sort_keys=True) else 0
print(old.get('version', '?'), new.get('version', '?'), changed, count)
PY
}

deps_install() {
  say "📦 Abhängigkeiten haben sich geändert – npm install läuft ..."
  (cd "$APP" && npm install --omit=dev --no-audit --no-fund) || say "⚠️  npm install meldete einen Fehler. Bitte die Ausgabe prüfen."
}

# ── Sicherungen ────────────────────────────────────────────────────────────────
do_snapshot() {
  command -v node >/dev/null 2>&1 || fail "Node.js wurde nicht gefunden."
  local f; f="$(node -e "console.log(require('./snapshot').createSnapshot())" 2>&1)" || fail "Sicherung fehlgeschlagen: $f"
  say "💾 Gesichert: $(basename "$f")"
}
# Wiederherstellbare Sicherungen: neueste zuerst (ohne bereits benutzte und Rückgängig-Sicherungen)
snaps() { ls -1 "$VERS"/wawi-*.zip 2>/dev/null | sort -r; }
all_snaps() { ls -1 "$VERS"/*.zip 2>/dev/null | sort -r; }
snap_version() { basename "$1" .zip | sed -E 's/^(undo|used)-//; s/^wawi-//; s/-[0-9]{8}-[0-9]{6}$//'; }

do_list() {
  local i=0 f
  if [ -z "$(all_snaps)" ]; then say "Noch keine Sicherungen. Sie entstehen bei jedem Update (oder mit: bash wawi.sh snapshot)."; return; fi
  say "Aktuell: Version $(ver)"
  say ""
  say " Nr  Version   Sicherung"
  for f in $(all_snaps); do
    i=$((i+1))
    local b; b="$(basename "$f")"
    local mark=""
    case "$b" in used-*) mark="(schon wiederhergestellt)";; undo-*) mark="(Stand vor einem Rollback)";; esac
    printf ' %2d  %-8s  %s %s\n' "$i" "$(snap_version "$f")" "$b" "$mark"
  done
  say ""
  say "Wiederherstellen: bash wawi.sh rollback        (neueste)"
  say "                  bash wawi.sh rollback <Nr>   (aus der Liste)"
}

do_rollback() {
  local sel="$1" target=""
  if [ -z "$sel" ]; then
    target="$(snaps | head -n 1)"
  elif [[ "$sel" =~ ^[0-9]+$ ]]; then
    target="$(all_snaps | sed -n "${sel}p")"
  else
    target="$VERS/$(basename "$sel")"; [ -f "$target" ] || target="$(all_snaps | grep -F "$sel" | head -n 1)"
  fi
  [ -n "$target" ] && [ -f "$target" ] || fail "Keine Sicherung gefunden. 'bash wawi.sh list' zeigt, was vorhanden ist. Notfalls: bash wawi.sh update <alte-Update-ZIP>"
  local cur; cur="$(ver)"
  say "↩️  Stelle $(basename "$target") (Version $(snap_version "$target")) wieder her; aktuell: $cur"
  # Stand vor dem Rollback sichern, damit sich auch das rückgängig machen lässt
  if command -v node >/dev/null 2>&1; then
    local u; u="$(node -e "console.log(require('./snapshot').createSnapshot())" 2>/dev/null)"
    if [ -n "$u" ] && [ -f "$u" ]; then mv "$u" "$VERS/undo-$(basename "$u" | sed 's/^wawi-//')"; fi
  fi
  local out; out="$(extract_zip "$target")" || fail "Wiederherstellen fehlgeschlagen."
  local o n c
  read -r o n c _ <<< "$out"
  # benutzte Sicherung markieren, damit der nächste Rollback eine Version weiter zurückgeht
  case "$(basename "$target")" in wawi-*) mv "$target" "$VERS/used-$(basename "$target")";; esac
  ls -1t "$VERS"/undo-*.zip 2>/dev/null | tail -n +4 | while read -r x; do rm -f "$x"; done
  ls -1t "$VERS"/used-*.zip 2>/dev/null | tail -n +4 | while read -r x; do rm -f "$x"; done
  [ "$c" = "1" ] && deps_install
  say "✅ Version $o → $n"
  do_restart
  say "ℹ️  Rückgängig machen: bash wawi.sh list  und dann  bash wawi.sh rollback <Nr der undo-Sicherung>"
}

do_update() {
  local zip="$1"
  [ -n "$zip" ] && [ -f "$zip" ] || fail "Aufruf: bash wawi.sh update <Update-ZIP>"
  say "💾 Sichere den aktuellen Stand (Version $(ver)) ..."
  do_snapshot
  local out; out="$(extract_zip "$zip")" || fail "Update fehlgeschlagen."
  local o n c k
  read -r o n c k _ <<< "$out"
  [ "$c" = "1" ] && deps_install
  say "✅ Update $o → $n ($k Dateien)"
  do_restart
}

# Start mit Wächter: kommt der Server nicht hoch, wird die vorige Version wiederhergestellt
do_guard() {
  if start_plain; then return 0; fi
  say "⚠️  $(date '+%F %T') Start nach Update fehlgeschlagen – stelle die vorige Version wieder her."
  stop_plain
  if do_rollback ""; then return 0; fi
  return 1
}

do_status() {
  say "TechWaWi Version $(ver)"
  say "Ordner:  $APP"
  local n u pids
  n="$(pm2_name)"; u="$(systemd_unit)"
  [ -n "$n" ] && say "Aufpasser: PM2 ($n)"
  [ -z "$n" ] && [ -n "$u" ] && say "Aufpasser: systemd ($u)"
  [ -z "$n" ] && [ -z "$u" ] && say "Aufpasser: keiner (Start per wawi.sh)"
  pids="$(find_pids | tr '\n' ' ')"
  if port_open; then say "Status:   läuft auf Port $PORT ${pids:+(PID $pids)}"; else say "Status:   nicht erreichbar auf Port $PORT"; fi
  say "Sicherungen: $(snaps | wc -l | tr -d ' ') wiederherstellbar (bash wawi.sh list)"
}

case "${1:-}" in
  status)   do_status ;;
  start)    do_start ;;
  stop)     do_stop ;;
  restart)  do_restart ;;
  list|ls)  do_list ;;
  snapshot) do_snapshot ;;
  rollback|zurueck|zurück) do_rollback "${2:-}" ;;
  update)   do_update "${2:-}" ;;
  guard)    do_guard ;;
  logs|log) tail -n "${2:-60}" "$LOG" 2>/dev/null || say "Noch kein Log." ;;
  *)
    sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
    ;;
esac
