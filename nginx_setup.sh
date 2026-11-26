#!/bin/bash
cat <<'EOF' > /etc/nginx/sites-available/bdapp.live
server {
    listen 80;
    server_name bdapp.live www.bdapp.live bdedu.bd www.bdedu.bd srhs.bdedu.bd *.bdedu.bd;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name bdapp.live www.bdapp.live bdedu.bd www.bdedu.bd srhs.bdedu.bd *.bdedu.bd;

    ssl_certificate /etc/letsencrypt/live/bdedu.bd-0001/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bdedu.bd-0001/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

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

    location /api/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
        proxy_buffering off;
    }

    location /admin/ {
        include proxy_params;
        proxy_pass http://unix:/run/gunicorn.sock;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    location / {
        root /var/www/bdapp/frontend/build;
        index index.html index.htm;
        add_header Cache-Control "no-cache, no-store, must-revalidate, max-age=0";
        add_header Expires "0";
        add_header Pragma "no-cache";
        try_files $uri $uri/ /index.html;
    }
}
EOF

ln -sf /etc/nginx/sites-available/bdapp.live /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx && echo "nginx restarted OK"
