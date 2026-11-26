import hashlib
import os

live_hashes = {}
with open('live_hashes.txt', 'r', encoding='utf-16') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        parts = line.split()
        if len(parts) >= 2:
            path = parts[1]
            if path.startswith('./'):
                path = path[2:]
            if '.venv' in path or '__pycache__' in path:
                continue
            live_hashes[path] = parts[0]

differences = []
missing_local = []

local_files = set()
dirs_to_check = ['backend', 'schools', 'users', 'academics', 'attendance', 'results', 'fees', 'employees', 'software_accounts', 'templates']
for d in dirs_to_check:
    for root, _, files in os.walk(d):
        if '__pycache__' in root or '.venv' in root or '.git' in root:
            continue
        for f in files:
            if f.endswith('.py') or f.endswith('.html'):
                path = os.path.join(root, f).replace(os.sep, '/')
                local_files.add(path)

for file_path, live_hash in live_hashes.items():
    if file_path not in local_files:
        missing_local.append(file_path)
        continue

    local_path = file_path.replace('/', os.sep)
    with open(local_path, 'rb') as lf:
        content = lf.read()
        content_lf = content.replace(b'\r\n', b'\n')
        local_hash = hashlib.md5(content_lf).hexdigest()
        local_hash_orig = hashlib.md5(content).hexdigest()

        if local_hash != live_hash and local_hash_orig != live_hash:
            differences.append(file_path)

extra_local = local_files - set(live_hashes.keys())

print("Differences found in:")
for d in differences:
    print(d)

print("\nMissing locally (but exist on server):")
for m in missing_local:
    print(m)

print("\nExtra locally (do not exist on server):")
for e in extra_local:
    print(e)
