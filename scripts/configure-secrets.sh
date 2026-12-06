#!/usr/bin/env bash
# AVENZA interactive secret setup.   Run:  bash scripts/configure-secrets.sh
# - asks for each value separately; secret input is hidden; press Enter to skip or keep the current value
# - public settings go to .env.local, server-only secrets go to .env.server (both git-ignored, mode 600)
# - never prints a secret, never sends one anywhere except (optionally) your own Supabase project or Paystack's API
set -u
cd "$(dirname "$0")/.." || exit 1
PUB=".env.local"
SRV=".env.server"
MISSING=()
CONFIGURED=()

touch "$PUB" "$SRV"
chmod 600 "$PUB" "$SRV" 2>/dev/null || true

# 1. make sure secret files can never be committed
for f in "$PUB" "$SRV" .env; do
  if command -v git >/dev/null 2>&1 && git rev-parse --git-dir >/dev/null 2>&1; then
    if ! git check-ignore -q "$f"; then
      printf '%s\n' "$f" >> .gitignore
      echo "Added $f to .gitignore"
    fi
    if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then
      echo "WARNING: $f is tracked by Git. Run:  git rm --cached $f   then commit, and rotate any key it contained."
    fi
  fi
done

has_value() { grep -q "^$2=." "$1" 2>/dev/null; }

set_value() { # file key value : rewrite without exposing the value on any command line
  local file="$1" key="$2" value="$3" tmp
  tmp="$(mktemp)"
  grep -v "^${key}=" "$file" > "$tmp" 2>/dev/null || true
  printf '%s=%s\n' "$key" "$value" >> "$tmp"
  cat "$tmp" > "$file"
  rm -f "$tmp"
  chmod 600 "$file" 2>/dev/null || true
}

# ask FILE KEY secret|plain "Label" [prefix-pattern] [hint]
ask() {
  local file="$1" key="$2" kind="$3" label="$4" pattern="${5:-}" hint="${6:-}" value="" note=""
  has_value "$file" "$key" && note=" [already set: Enter keeps it]"
  echo
  echo "$label$note"
  [ -n "$hint" ] && echo "  ($hint)"
  if [ "$kind" = "secret" ]; then
    printf '  value (hidden, Enter to skip): '
    IFS= read -rs value; echo
  else
    printf '  value (Enter to skip): '
    IFS= read -r value
  fi
  value="${value//$'\r'/}"
  if [ -z "$value" ]; then
    if has_value "$file" "$key"; then CONFIGURED+=("$key"); else MISSING+=("$key"); fi
    return
  fi
  case "$value" in *[[:space:]]*) echo "  Rejected: values must not contain spaces. Skipped."; MISSING+=("$key"); return;; esac
  if [ -n "$pattern" ] && ! [[ "$value" =~ $pattern ]]; then
    echo "  Rejected: that does not look like the right kind of value. Skipped."; MISSING+=("$key"); return
  fi
  set_value "$file" "$key" "$value"
  CONFIGURED+=("$key")
}

echo "AVENZA secret setup. Nothing you type is shown or saved anywhere except your own files here."
echo "Public values go to $PUB. Server-only secrets go to $SRV."

echo; echo "== Supabase =="
ask "$PUB" VITE_SUPABASE_URL plain "Supabase project URL" '^https://[a-z0-9-]+\.supabase\.co/?$' "Dashboard > Project Settings > API"
ask "$PUB" VITE_SUPABASE_ANON_KEY plain "Supabase publishable (anon) key" '^[A-Za-z0-9._-]{20,}$' "public key; the service_role key is NOT needed here, Edge Functions receive it automatically"

echo; echo "== Paystack =="
ask "$PUB" VITE_PAYSTACK_PUBLIC_KEY plain "Paystack PUBLIC key" '^pk_(test|live)_[A-Za-z0-9]+$' "starts with pk_test_ or pk_live_"
ask "$SRV" PAYSTACK_SECRET_KEY secret "Paystack SECRET key" '^sk_(test|live)_[A-Za-z0-9]+$' "starts with sk_test_ or sk_live_. Use test keys first"
ask "$SRV" PAYSTACK_WEBHOOK_SECRET secret "Paystack webhook signing secret, only if your dashboard shows one" '^[A-Za-z0-9_.:-]{8,}$' "optional; classic webhooks are signed with the secret key above"
ask "$SRV" SITE_URL plain "Your live site address" '^https://[A-Za-z0-9.-]+/?$' "for example https://avenzang.web.app (Paystack returns customers here)"

echo; echo "== VTU supplier =="
ask "$SRV" VTU_API_BASE_URL plain "VTU supplier API base URL" '^https://[^[:space:]]+$' "from the supplier's documentation"
ask "$SRV" VTU_API_KEY secret "VTU supplier API key" '^[^[:space:]]{8,}$' "the credentials your supplier's docs actually require"
ask "$SRV" VTU_SECRET_KEY secret "VTU supplier secret key, only if the supplier uses one" '^[^[:space:]]{8,}$' ""

# optional: verify the Paystack secret without putting it on a command line
echo
if has_value "$SRV" PAYSTACK_SECRET_KEY && command -v curl >/dev/null 2>&1; then
  printf 'Check the Paystack secret key with Paystack now? (y/N) '; read -r yn
  if [ "$yn" = "y" ] || [ "$yn" = "Y" ]; then
    key="$(grep '^PAYSTACK_SECRET_KEY=' "$SRV" | head -1 | cut -d= -f2-)"
    code="$(printf 'header = "Authorization: Bearer %s"\n' "$key" | curl -s -o /dev/null -w '%{http_code}' -K - 'https://api.paystack.co/bank?perPage=1')"
    unset key
    if [ "$code" = "200" ]; then echo "  Paystack accepted the key (connection works)."; else echo "  Paystack answered HTTP $code: the key may be wrong, or the network is blocked."; fi
  fi
fi

# optional: push server secrets to Supabase Edge Functions
if [ -s "$SRV" ]; then
  url="$(grep '^VITE_SUPABASE_URL=' "$PUB" 2>/dev/null | head -1 | cut -d= -f2-)"
  ref="$(printf '%s' "$url" | sed -n 's#^https://\([a-z0-9-]*\)\.supabase\.co.*#\1#p')"
  echo
  if command -v supabase >/dev/null 2>&1 && [ -n "$ref" ]; then
    printf 'Send server secrets to Supabase project %s now? (y/N) ' "$ref"; read -r yn
    if [ "$yn" = "y" ] || [ "$yn" = "Y" ]; then
      supabase secrets set --env-file "$SRV" --project-ref "$ref" && echo "  Secrets stored in Supabase." || echo "  Supabase CLI failed. Are you logged in (supabase login)?"
    fi
  else
    echo "To use the server secrets in production, add each name in $SRV under"
    echo "Supabase Dashboard > Edge Functions > Secrets (or install the Supabase CLI and run this script again)."
    echo "Local files do NOT reach production by themselves."
  fi
fi

echo; echo "================ STATUS (values are never shown) ================"
status() { # label key file
  if has_value "$3" "$2"; then printf '  %-28s %s\n' "$1" "SET (not yet tested)"; else printf '  %-28s %s\n' "$1" "MISSING"; fi
}
status "Supabase URL" VITE_SUPABASE_URL "$PUB"
status "Supabase publishable key" VITE_SUPABASE_ANON_KEY "$PUB"
status "Paystack public key" VITE_PAYSTACK_PUBLIC_KEY "$PUB"
status "Paystack secret key" PAYSTACK_SECRET_KEY "$SRV"
status "Paystack webhook secret" PAYSTACK_WEBHOOK_SECRET "$SRV"
status "Site URL" SITE_URL "$SRV"
status "VTU API base URL" VTU_API_BASE_URL "$SRV"
status "VTU API key" VTU_API_KEY "$SRV"
status "VTU secret key" VTU_SECRET_KEY "$SRV"
for k in PAYSTACK_SECRET_KEY VITE_PAYSTACK_PUBLIC_KEY; do
  f="$SRV"; [ "$k" = VITE_PAYSTACK_PUBLIC_KEY ] && f="$PUB"
  if grep -q "^$k=.*_live_" "$f" 2>/dev/null; then echo "  NOTE: $k is a LIVE key. Real money moves. Test with test keys first."; fi
done
echo
echo "Integrations:"
if has_value "$SRV" PAYSTACK_SECRET_KEY && has_value "$SRV" SITE_URL; then echo "  Paystack ......... ready for TEST (deploy functions, set webhook URL, make a test payment)"; else echo "  Paystack ......... NOT READY (missing values above)"; fi
if has_value "$SRV" VTU_API_BASE_URL && has_value "$SRV" VTU_API_KEY; then echo "  VTU supplier ..... values present, but no supplier adapter is connected yet"; else echo "  VTU supplier ..... NOT READY (missing values above)"; fi
echo
echo "Run this script again any time to add missing values. Existing values are kept."
