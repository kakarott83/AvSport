#!/usr/bin/env bash
#
# deploy-legal.sh — lädt Impressum, Datenschutz und Nutzungsbedingungen nach
# https://milan-muc.de/avorasport/ (Store-URLs für App Store Connect / Play Console).
#
#   node scripts/build-legal-pages.js && scripts/deploy-legal.sh
#
# Gleiche Zugangsdaten/Host-Prüfung wie scripts/deploy-admin.sh (netrc + SSH_ASKPASS).

set -euo pipefail

SFTP_HOST="${ADMIN_SFTP_HOST:-5019726313.ssh.w2.strato.hosting}"
REMOTE_DIR="htdocs/avorasport"
LIVE_URL="https://milan-muc.de/avorasport"
FILES="${LEGAL_FILES:-impressum.html datenschutz.html nutzungsbedingungen.html konto-loeschen.html}"

ROOT="$(git rev-parse --show-toplevel)"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
KNOWN_HOSTS="$SCRIPT_DIR/admin-deploy.known_hosts"
NETRC="${ADMIN_SFTP_NETRC:-$HOME/.avora-sftp.netrc}"

die() { echo "FEHLER: $*" >&2; exit 1; }
[ -f "$NETRC" ] || die "Zugangsdaten fehlen: $NETRC"
for f in $FILES; do [ -f "$ROOT/docs/$f" ] || die "docs/$f fehlt — erst node scripts/build-legal-pages.js"; done
if grep -q '\[Name des Anbieters\]\|example\.com' "$ROOT"/docs/impressum.html "$ROOT"/docs/datenschutz.html; then
  die "Platzhalter in den Rechtstexten — nicht ausliefern."
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

USER_NAME="$(awk '{for(i=1;i<NF;i++) if($i=="login") {print $(i+1); exit}}' "$NETRC")"
cat > "$WORK/askpass.sh" <<EOF
#!/bin/sh
awk '{for(i=1;i<NF;i++) if(\$i=="password") {print \$(i+1); exit}}' "$NETRC"
EOF
chmod 700 "$WORK/askpass.sh"

{
  echo "-mkdir $REMOTE_DIR"
  echo "cd $REMOTE_DIR"
  for f in $FILES; do echo "put \"$ROOT/docs/$f\" \"$f\""; done
} > "$WORK/batch.txt"

SSH_ASKPASS="$WORK/askpass.sh" SSH_ASKPASS_REQUIRE=force DISPLAY=:0 sftp \
  -o BatchMode=no -o PubkeyAuthentication=no -o NumberOfPasswordPrompts=1 \
  -o UserKnownHostsFile="$KNOWN_HOSTS" -o StrictHostKeyChecking=yes \
  -b "$WORK/batch.txt" "$USER_NAME@$SFTP_HOST" < /dev/null > "$WORK/sftp.log" 2>&1 \
  || { cat "$WORK/sftp.log" >&2; die "SFTP-Upload fehlgeschlagen."; }

FAILED=0
for f in $FILES; do
  want="$(sha256sum < "$ROOT/docs/$f" | cut -d' ' -f1)"
  got="$(curl -fsS "$LIVE_URL/$f?nocache=$(date +%s)" | sha256sum | cut -d' ' -f1 || true)"
  if [ "$want" = "$got" ]; then echo "  ok      $LIVE_URL/$f"; else echo "  ABWEICH $LIVE_URL/$f"; FAILED=1; fi
done
[ "$FAILED" = 0 ] || die "Live-Stand weicht ab."
echo "Fertig."
