import hashlib
import os

live_hashes = {}
with open('live_hashes.txt', 'r') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        parts = line.split('  ')
        if len(parts) == 2:
            live_hashes[parts[1]] = parts[0]

differences = []
missing_local = []

for file_path, live_hash in live_hashes.items():
    local_path = file_path.replace('/', os.sep)
    if not os.path.exists(local_path):
        missing_local.append(file_path)
        continue

    with open(local_path, 'rb') as lf:
        content = lf.read()
        # Convert CRLF to LF to match linux hashes, though some python files might be purely LF
        content_lf = content.replace(b'\r\n', b'\n')
        local_hash = hashlib.md5(content_lf).hexdigest()

        if local_hash != live_hash:
            # Let's also try original content just in case
            local_hash_orig = hashlib.md5(content).hexdigest()
            if local_hash_orig != live_hash:
                differences.append(file_path)

print("Differences found in:")
for d in differences:
    print(d)

print("\nMissing locally:")
for m in missing_local:
    print(m)
