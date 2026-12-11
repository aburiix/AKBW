#!/usr/bin/env bash
# Hamkor boti (brendlar uchun «Xabarchi») tokenini o'rnatadi: bot.env + server.env (TELEGRAM_BOT_TOKEN),
# so'ng bot va serverni qayta ishga tushiradi. Bir xil token ikkalasida bo'lishi shart:
# bot — linkni qabul qiladi, server — yangi buyurtma xabarini shu bot nomidan yuboradi.
# Root sifatida:  bash /opt/akbw/deploy/set-hst-bot.sh
# Token ekranga chiqmaydi va hech qayerga loglanmaydi.
set -euo pipefail
ENVDIR=/opt/akbw-env

read -rsp "Yangi hamkor boti tokeni (@BotFather dan, ko'rinmaydi): " TOKEN; echo
TOKEN=$(printf '%s' "$TOKEN" | tr -d "[:space:]\"'")
TOKEN=${TOKEN#bot}
[ -n "$TOKEN" ] || { echo "Bo'sh qiymat — bekor qilindi."; exit 1; }
# Format: 1234567890:AAH... (raqamlar, ikki nuqta, ~35 belgi). Tokenning o'zi ko'rsatilmaydi.
if ! printf '%s' "$TOKEN" | grep -Eq '^[0-9]{6,}:[A-Za-z0-9_-]{30,}$'; then
  echo "XATO: token formati noto'g'ri (uzunligi ${#TOKEN} belgi; to'g'risi ~46 belgi, «raqamlar:harflar» ko'rinishida)."
  echo "@BotFather → /mybots → yangi bot → API Token — «Copy» bilan nusxalab, qayta joylang. Hech narsa o'zgarmadi."
  exit 1
fi

echo "== Telegram'da tekshirilmoqda…"
ME=$(curl -s "https://api.telegram.org/bot${TOKEN}/getMe" || true)
USERNAME=$(printf '%s' "$ME" | python3 -c 'import sys,json
try:
  d=json.load(sys.stdin); print(d["result"]["username"] if d.get("ok") else "")
except Exception: print("")')
if [ -z "$USERNAME" ]; then
  echo "XATO: Telegram tokenni qabul qilmadi. Tokenni @BotFather dan qayta nusxalang. Hech narsa o'zgarmadi."
  exit 1
fi
echo "Bot: @$USERNAME"
read -rp "Shu bot yangi hamkor botimi? (ha/yo'q): " OK
[ "$OK" = "ha" ] || { echo "Bekor qilindi. Hech narsa o'zgarmadi."; exit 1; }

for f in bot.env server.env; do
  p="$ENVDIR/$f"
  cp "$p" "$p.prev-hst"
  TELEGRAM_BOT_TOKEN="$TOKEN" python3 - "$p" <<'PY'
import os, sys
p = sys.argv[1]; k = "TELEGRAM_BOT_TOKEN"; v = os.environ[k]
lines, seen = [], False
for line in open(p).read().splitlines():
    if line.split("=", 1)[0] == k:
        lines.append(f"{k}={v}"); seen = True
    else:
        lines.append(line)
if not seen: lines.append(f"{k}={v}")
open(p, "w").write("\n".join(lines) + "\n")
PY
  chmod 600 "$p" "$p.prev-hst"; chown deploy:deploy "$p" "$p.prev-hst"
done
echo "bot.env va server.env yangilandi (eski nusxa: *.prev-hst)."

echo "== Bot va server qayta ishga tushirilmoqda…"
cd /opt/akbw/deploy && docker compose up -d --force-recreate bot server >/dev/null 2>&1
sleep 12
docker compose ps bot server --format '{{.Service}}: {{.Status}}'
echo "TAYYOR. Kabinetdagi «Xabarchi» endi @$USERNAME ga link beradi."
echo "Eslatma: ilgari eski botga ulanganlar yangi botda ham Start bosib, linkni yuborishi kerak."
