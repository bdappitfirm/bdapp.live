import subprocess

def run_remote_ssh(cmd):
    full_cmd = ['ssh', 'root@103.112.62.72', cmd]
    res = subprocess.run(full_cmd, capture_output=True, text=True)
    return res.stdout, res.stderr, res.returncode

print("=== 1. TEST BACKUP RESTORE VALIDATION ===")
test_script = """
su - postgres -c "psql -c 'DROP DATABASE IF EXISTS test_restore_check;'"
su - postgres -c "psql -c 'CREATE DATABASE test_restore_check;'"
LATEST_DUMP=$(ls -t /var/www/bdapp/backups/db/*.sql.gz | head -n 1)
echo "Latest Dump: $LATEST_DUMP"
zcat $LATEST_DUMP | su - postgres -c "psql -d test_restore_check" > /tmp/restore_audit.log 2>&1
echo "Restored Schools Count:"
su - postgres -c "psql -d test_restore_check -t -c 'SELECT count(*) FROM schools_school;'"
echo "Restored Students Count:"
su - postgres -c "psql -d test_restore_check -t -c 'SELECT count(*) FROM academics_studentprofile;'"
echo "Restored Results Count:"
su - postgres -c "psql -d test_restore_check -t -c 'SELECT count(*) FROM results_result;'"
su - postgres -c "psql -c 'DROP DATABASE test_restore_check;'"
"""
out, err, code = run_remote_ssh(test_script)
print(out)

print("=== 2. CONCURRENT HTTP LOAD TEST (100 Concurrent Requests via Nginx HTTPS) ===")
load_test_script = """
python3 -c "
import urllib.request, time, concurrent.futures, ssl

url = 'https://127.0.0.1/api/schools/search_location/?division=DHAKA'
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_one(idx):
    t0 = time.time()
    try:
        req = urllib.request.Request(url, headers={'Host': 'bdedu.bd', 'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, context=ctx) as res:
            code = res.status
            t1 = time.time()
            return code, (t1 - t0)
    except Exception as e:
        return 500, time.time() - t0

t_start = time.time()
with concurrent.futures.ThreadPoolExecutor(max_workers=50) as executor:
    results = list(executor.map(fetch_one, range(100)))
t_end = time.time()

codes = [r[0] for r in results]
times = [r[1] for r in results]
ok_count = codes.count(200)

print(f'Total 100 Concurrent Requests Time: {t_end - t_start:.2f}s')
print(f'Successful 200 OK: {ok_count}/100')
print(f'Average Request Latency: {sum(times)/len(times):.4f}s ({sum(times)/len(times)*1000:.2f} ms)')
print(f'Max Request Latency: {max(times):.4f}s ({max(times)*1000:.2f} ms)')
"
"""
out2, err2, code2 = run_remote_ssh(load_test_script)
print(out2)
