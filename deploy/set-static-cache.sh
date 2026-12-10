#!/usr/bin/env bash
# akbw.uz: rasm, shrift va ikonkalar brauzer keshida qolsin (hozir HTML bilan birga "no-cache" — har safar qayta yuklanadi).
#  - /_next/image (siqilgan rasmlar)      → Next o'zi beradi: 30 kun (next.config minimumCacheTTL)
#  - /fonts/, /assets/, /icons/            → 7 kun (+1 kun eskisini ko'rsatib fonda yangilash)
# HTML sahifalar avvalgidek "no-cache" — yangi versiya darhol ko'rinadi.
# Ishga tushirish:  bash deploy/set-static-cache.sh   (root, ~/.ssh/akbw_vps kaliti bilan)
set -euo pipefail

HOST="root@45.138.159.81"
KEY="$HOME/.ssh/akbw_vps"

REMOTE=$(cat <<'EOS'
set -euo pipefail
CONF=/etc/nginx/sites-available/akbw.conf
if grep -q 'AKBW static-cache' "$CONF"; then
  echo "Allaqachon sozlangan."
  exit 0
fi
cp "$CONF" "$CONF.bak-static"
# "location /_next/static/ {" (faqat akbw.uz blokida bor) oldiga yangi bloklar qo'shiladi
awk '
  /location[ \t]+\/_next\/static\/[ \t]*\{/ {
    print "    # AKBW static-cache: siqilgan rasmlar — Cache-Control Next.js dan (30 kun)";
    print "    location /_next/image {";
    print "        proxy_pass http://127.0.0.1:3000;";
    print "        proxy_http_version 1.1;";
    print "        proxy_set_header Host $host;";
    print "        proxy_set_header X-Forwarded-Proto $scheme;";
    print "        add_header X-Content-Type-Options nosniff always;";
    print "    }";
    print "    # AKBW static-cache: shrift, rasm, ikonka (public/) — 7 kun";
    print "    location ~ ^/(fonts|assets|icons)/ {";
    print "        proxy_pass http://127.0.0.1:3000;";
    print "        proxy_http_version 1.1;";
    print "        proxy_set_header Host $host;";
    print "        proxy_hide_header Cache-Control;";
    print "        add_header Cache-Control \"public, max-age=604800, stale-while-revalidate=86400\" always;";
    print "        add_header X-Content-Type-Options nosniff always;";
    print "    }";
  }
  { print }
' "$CONF.bak-static" > "$CONF.new"
mv "$CONF.new" "$CONF"
if nginx -t; then
  systemctl reload nginx
  echo "Tayyor: nginx qayta yuklandi."
else
  echo "nginx tekshiruvdan o'tmadi — eski sozlama qaytarildi." >&2
  cp "$CONF.bak-static" "$CONF"
  exit 1
fi
EOS
)

printf '%s\n' "$REMOTE" | ssh -i "$KEY" "$HOST" 'bash -s'
echo "Tekshirish: curl -sI https://akbw.uz/fonts/Kenao.otf | grep -i cache-control"
