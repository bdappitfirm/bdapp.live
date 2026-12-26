#!/bin/bash
cat <<EOF > /etc/systemd/system/gunicorn.socket
[Unit]
Description=gunicorn socket

[Socket]
ListenStream=/run/gunicorn.sock
SocketUser=www-data
SocketGroup=www-data
SocketMode=0660

[Install]
WantedBy=sockets.target
EOF

# Create log files and set permissions
touch /var/log/gunicorn-access.log /var/log/gunicorn-error.log
chown www-data:www-data /var/log/gunicorn-access.log /var/log/gunicorn-error.log
chmod 644 /var/log/gunicorn-access.log /var/log/gunicorn-error.log

cat <<EOF > /etc/systemd/system/gunicorn.service
[Unit]
Description=gunicorn daemon
Requires=gunicorn.socket
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/bdapp
# gthread: প্রতি worker-এ একাধিক request সমান্তরালে চলে (sync worker-এ একসাথে মাত্র ১টা)।
# ৮ vCPU / ৮GB RAM ধরে ৫ worker × ৪ thread = ২০ concurrent request; DB ও লম্বা রিপোর্ট
# request আর worker ব্লক করে রাখে না। --max-requests দিয়ে worker সময়ে-অসময়ে recycle হয়।
ExecStart=/var/www/bdapp/.venv/bin/gunicorn \
          --access-logfile /var/log/gunicorn-access.log \
          --error-logfile /var/log/gunicorn-error.log \
          --worker-class gthread \
          --workers 5 \
          --threads 4 \
          --keep-alive 15 \
          --timeout 120 \
          --graceful-timeout 30 \
          --max-requests 1000 \
          --max-requests-jitter 200 \
          --bind unix:/run/gunicorn.sock \
          backend.wsgi:application

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl stop gunicorn.service || true
systemctl stop gunicorn.socket || true
systemctl start gunicorn.socket
systemctl enable gunicorn.socket
sleep 2
systemctl start gunicorn
systemctl status gunicorn.service --no-pager
