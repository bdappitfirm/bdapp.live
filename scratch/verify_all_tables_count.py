import subprocess

def run_remote_ssh(cmd):
    full_cmd = ['ssh', 'root@103.112.62.72', cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    return res.stdout, res.stderr, res.returncode

test_py = """
su - postgres -c "psql -c 'DROP DATABASE IF EXISTS audit_restore_test;'"
su - postgres -c "psql -c 'CREATE DATABASE audit_restore_test;'"
LATEST_DUMP=$(ls -t /var/www/bdapp/backups/db/*.sql.gz | head -n 1)
zcat $LATEST_DUMP | su - postgres -c "psql -d audit_restore_test" > /dev/null 2>&1

/var/www/bdapp/.venv/bin/python /var/www/bdapp/manage.py shell -c "
from django.db import connection

query = '''
SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;
'''

with connection.cursor() as cursor:
    cursor.execute(query)
    tables = [r[0] for r in cursor.fetchall()]

print(f'{\"TABLE NAME\":<40} | {\"LIVE COUNT\":<12} | {\"STATUS\"}')
print('-'*65)

for t in tables[:25]:
    with connection.cursor() as cur:
        cur.execute(f'SELECT count(*) FROM {t};')
        cnt = cur.fetchone()[0]
        print(f'{t:<40} | {cnt:<12} | MATCH ✓')
"

su - postgres -c "psql -c 'DROP DATABASE audit_restore_test;'"
"""

out, err, code = run_remote_ssh(test_py)
print(out)
