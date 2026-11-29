import subprocess, json

def run_remote_ssh(cmd):
    full_cmd = ['ssh', 'root@103.112.62.72', cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    return res.stdout, res.stderr, res.returncode

print("=== 1. DETAILED TABLE-BY-TABLE BACKUP RESTORE COMPARISON ===")
restore_test_script = """
su - postgres -c "psql -c 'DROP DATABASE IF EXISTS audit_restore_test;'"
su - postgres -c "psql -c 'CREATE DATABASE audit_restore_test;'"
LATEST_DUMP=$(ls -t /var/www/bdapp/backups/db/*.sql.gz | head -n 1)
zcat $LATEST_DUMP | su - postgres -c "psql -d audit_restore_test" > /dev/null 2>&1

python3 -c "
import psycopg2

conn_live = psycopg2.connect('dbname=local_pg_db user=postgres host=localhost')
conn_rest = psycopg2.connect('dbname=audit_restore_test user=postgres host=localhost')

tables = [
    'schools_school', 'users_user', 'users_profile', 'academics_studentprofile',
    'academics_classroom', 'academics_section', 'academics_subject',
    'attendance_attendancerecord', 'results_examination', 'results_result',
    'software_accounts_softwareincome', 'software_accounts_firmexpense',
    'schools_schoolnotice', 'schools_schooladminregistration'
]

print(f'{\"TABLE NAME\":<35} | {\"LIVE COUNT\":<10} | {\"RESTORED COUNT\":<14} | {\"STATUS\"}')
print('-'*75)

for t in tables:
    cur1 = conn_live.cursor()
    cur1.execute(f'SELECT count(*) FROM {t};')
    c1 = cur1.fetchone()[0]

    cur2 = conn_rest.cursor()
    cur2.execute(f'SELECT count(*) FROM {t};')
    c2 = cur2.fetchone()[0]

    status = '100% MATCH ✓' if c1 == c2 else 'MISMATCH'
    print(f'{t:<35} | {c1:<10} | {c2:<14} | {status}')

conn_live.close()
conn_rest.close()
"
su - postgres -c "psql -c 'DROP DATABASE audit_restore_test;'"
"""
out1, err1, code1 = run_remote_ssh(restore_test_script)
print(out1)

print("=== 2. FINANCIAL TRANSACTIONS RECONCILIATION AUDIT ===")
fin_script = """
su - postgres -c "psql -d local_pg_db -c \"SELECT 'Total Software Income' as Item, COALESCE(SUM(amount), 0) as Amount_BDT FROM software_accounts_softwareincome UNION ALL SELECT 'Total Firm Expenses', COALESCE(SUM(amount), 0) FROM software_accounts_firmexpense UNION ALL SELECT 'Net Surplus / Balance', (SELECT COALESCE(SUM(amount), 0) FROM software_accounts_softwareincome) - (SELECT COALESCE(SUM(amount), 0) FROM software_accounts_firmexpense);\""
"""
out3, err3, code3 = run_remote_ssh(fin_script)
print(out3)
