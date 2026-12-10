#!/usr/bin/env bash
# Brend kabineti (HST) uchun hamkor.akbw.uz: nginx + SSL (Let's Encrypt).
# OLDIN: Cloudflare'da A yozuv  hamkor → 45.138.159.81  ("DNS only" — kulrang bulut).
# Ishga tushirish:  bash deploy/set-hamkor.sh   (root, ~/.ssh/akbw_vps kaliti bilan)
set -euo pipefail

HOST="root@45.138.159.81"
KEY="$HOME/.ssh/akbw_vps"

REMOTE=$(cat <<'EOS'
set -euo pipefail
D=hamkor.akbw.uz
IP=45.138.159.81
CONF=/etc/nginx/sites-available/hamkor.conf

got=$(dig +short @1.1.1.1 "$D" A | tail -1)
if [ "$got" != "$IP" ]; then
  echo "XATO: $D -> ${got:-topilmadi} ($IP bo'lishi kerak). Cloudflare'da A yozuv qo'shing (DNS only)." >&2
  exit 1
fi

if [ ! -f "$CONF" ]; then
  cat > "$CONF" <<'NGX'
server {
    listen 80;
    listen [::]:80;
    server_name hamkor.akbw.uz;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    location /_next/static/ {
        proxy_pass http://127.0.0.1:3002;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGX
  ln -sf "$CONF" /etc/nginx/sites-enabled/hamkor.conf
fi

if ! nginx -t; then
  echo "nginx tekshiruvdan o'tmadi — hamkor.conf olib tashlandi." >&2
  rm -f /etc/nginx/sites-enabled/hamkor.conf "$CONF"
  exit 1
fi
systemctl reload nginx

certbot --nginx --non-interactive --agree-tos --redirect --register-unsafely-without-email -d "$D"
echo "Tayyor: https://$D"
EOS
)

printf '%s\n' "$REMOTE" | ssh -i "$KEY" "$HOST" 'bash -s'
echo "Tekshirish: curl -sI https://hamkor.akbw.uz/uz/login | head -1"
