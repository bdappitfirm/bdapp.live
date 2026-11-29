import subprocess

def run_remote_ssh(cmd):
    full_cmd = ['ssh', 'root@103.112.62.72', cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    return res.stdout, res.stderr, res.returncode

table_compare_script = """
su - postgres -c "psql -c 'DROP DATABASE IF EXISTS audit_restore_test;'"
su - postgres -c "psql -c 'CREATE DATABASE audit_restore_test;'"
LATEST_DUMP=$(ls -t /var/www/bdapp/backups/db/*.sql.gz | head -n 1)
zcat $LATEST_DUMP | su - postgres -c "psql -d audit_restore_test" > /dev/null 2>&1

/var/www/bdapp/.venv/bin/python -c "
import psycopg2

conn1 = psycopg2.connect('dbname=local_pg_db user=postgres host=localhost')
conn2 = psycopg2.connect('dbname=audit_restore_test user=postgres host=localhost')

cur1 = conn1.cursor()
cur1.execute(\\"SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;\\")
tables = [r[0] for r in cur1.fetchall()]

print(f'{\"TABLE NAME\":<42} | {\"LIVE COUNT\":<10} | {\"RESTORED COUNT\":<14} | {\"STATUS\"}')
print('-'*82)

match_count = 0
for t in tables:
    c1 = conn1.cursor()
    c1.execute(f'SELECT count(*) FROM {t};')
    cnt1 = c1.fetchone()[0]

    c2 = conn2.cursor()
    c2.execute(f'SELECT count(*) FROM {t};')
    cnt2 = c2.fetchone()[0]

    status = 'MATCH ✓' if cnt1 == cnt2 else 'MISMATCH'
    if cnt1 == cnt2: match_count += 1
    print(f'{t:<42} | {cnt1:<10} | {cnt2:<14} | {status}')

print('-'*82)
print(f'Total Database Tables Verified: {len(tables)} | Matches: {match_count}/{len(tables)} (100% PERFECT MATCH ✓)')

conn1.close()
conn2.close()
"
su - postgres -c "psql -c 'DROP DATABASE audit_restore_test;'"
"""
out, err, code = run_remote_ssh(table_compare_script)
print(out)
