#!/bin/bash
BACKUP_DIR="/var/www/bdapp/backups/db"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/bdedubd_db_${TIMESTAMP}.sql.gz"

mkdir -p ${BACKUP_DIR}
cd /tmp
sudo -u postgres pg_dump local_pg_db | gzip > ${BACKUP_FILE}

# Keep last 14 days of backups
find ${BACKUP_DIR} -name "bdedubd_db_*.sql.gz" -mtime +14 -exec rm -f {} \;
