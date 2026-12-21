#!/bin/bash

BACKEND_DIR="/var/www/bdapp"

# Find available SSL certificate
SSL_CERT=""
SSL_KEY=""

if [ -f "/etc/letsencrypt/live/bdedu.bd/fullchain.pem" ]; then
    SSL_CERT="/etc/letsencrypt/live/bdedu.bd/fullchain.pem"
    SSL_KEY="/etc/letsencrypt/live/bdedu.bd/privkey.pem"
else
    FOUND_CERT=$(find /etc/letsencrypt/live/ -name "fullchain.pem" 2>/dev/null | head -n 1)
    if [ -n "$FOUND_CERT" ]; then
        SSL_CERT="$FOUND_CERT"
        SSL_KEY="$(dirname $FOUND_CERT)/privkey.pem"
    fi
fi

NGINX_SERVER_NAMES="bdedu.bd www.bdedu.bd *.bdedu.bd"

if [ -n "$SSL_CERT" ] && [ -f "$SSL_CERT" ]; then
cat <<EOF > /etc/nginx/sites-available/bdapp.live
# Port 80: HTTP -> HTTPS Automatic 301 Redirect
server {
    listen 80;
    listen [::]:80;
    server_name $NGINX_SERVER_NAMES;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        if (\$host ~* ^www\.(.+\.bdedu\.bd)$) {
            return 301 https://\$1\$request_uri;
        }
        return 301 https://\$host\$request_uri;
    }
}

# Port 443: SSL HTTPS Server
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    ssl_certificate $SSL_CERT;
    ssl_certificate_key $SSL_KEY;
    server_name $NGINX_SERVER_NAMES;

    if (\$host ~* ^www\.(.+\.bdedu\.bd)$) {
        return 301 https://\$1\$request_uri;
    }

    client_max_body_size 200M;
    client_body_timeout 300s;
    client_header_timeout 300s;
    keepalive_timeout 300s;
    send_timeout 300s;

    location = /favicon.ico {
        alias /var/www/bdapp/frontend/build/logo192.png;
        access_log off;
        log_not_found off;
    }

    location = /service-worker.js {
        alias /var/www/bdapp/frontend/build/service-worker.js;
        add_header Cache-Control "no-cache, no-store, must-revalidate, max-age=0";
        add_header Expires "0";
        add_header Pragma "no-cache";
    }

    location /static/ {
        alias /var/www/bdapp/staticfiles/;
        expires 0;
        add_header Cache-Control "no-cache, no-store, must-revalidate, max-age=0";
        add_header Expires "0";
        add_header Pragma "no-cache";
    }

    location /backend-static/ {
        alias /var/www/bdapp/staticfiles/;
        expires 0;
        add_header Cache-Control "no-cache, no-store, must-revalidate, max-age=0";
        add_header Expires "0";
        add_header Pragma "no-cache";
    }

    location /media/ {
        alias /var/www/bdapp/media/;
        expires 30d;
        add_header Cache-Control "public";
    }

    # Font files handling with correct MIME types and CORS
    location ~* \.(eot|ttf|woff|woff2|otf)$ {
        add_header Access-Control-Allow-Origin "*";
        expires 30d;
        add_header Cache-Control "public, no-transform";
        types {
            font/ttf ttf;
            font/otf otf;
            application/font-woff woff;
            application/font-woff2 woff2;
            application/x-font-ttf ttf;
            application/x-font-opentype otf;
        }
    }

    # Django Server-Rendered Endpoints:
    location = / {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location /website/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location /school-admin {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location /portal-admin/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location /api/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location /admin/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    # React SPA Fallback:
    location / {
        root /var/www/bdapp/frontend/build;
        index index.html index.htm;
        add_header Cache-Control "no-cache, no-store, must-revalidate, max-age=0";
        add_header Expires "0";
        add_header Pragma "no-cache";
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
else
cat <<EOF > /etc/nginx/sites-available/bdapp.live
server {
    listen 80;
    server_name $NGINX_SERVER_NAMES;

    client_max_body_size 200M;

    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location = / {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
    }

    location /website {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
    }

    location /school-admin {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
    }

    location / {
        root /var/www/bdapp/frontend/build;
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
fi

rm -rf /etc/nginx/sites-enabled/*
ln -sf /etc/nginx/sites-available/bdapp.live /etc/nginx/sites-enabled/bdapp.live
nginx -t && systemctl restart nginx && echo "nginx restarted OK"
