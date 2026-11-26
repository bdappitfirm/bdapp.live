import os

live_files = set()
with open('live_hashes.txt', 'r') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        parts = line.split('  ')
        if len(parts) == 2:
            live_files.add(parts[1])

local_files = set()
dirs_to_check = ['backend', 'schools', 'users', 'academics', 'attendance', 'results', 'fees', 'employees', 'software_accounts', 'templates']
for d in dirs_to_check:
    for root, _, files in os.walk(d):
        if '__pycache__' in root:
            continue
        for f in files:
            if f.endswith('.py') or f.endswith('.html'):
                path = os.path.join(root, f).replace(os.sep, '/')
                local_files.add(path)

extra_local = local_files - live_files
print("Extra files locally:")
for e in extra_local:
    print(e)
