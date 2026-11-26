import subprocess
import os

files_to_sync = [
    "backend/urls.py",
    "backend/settings.py",
    "schools/models.py",
    "schools/urls.py",
    "schools/middleware.py",
    "schools/views.py",
    "users/permissions.py",
    "users/views.py",
    "academics/views.py",
    "attendance/views.py",
    "results/models.py",
    "results/admin.py",
    "results/views.py",
    "results/serializers.py",
    "templates/index.html",
    "academics/management/commands/generate_student_custom_ids.py"
]

for f in files_to_sync:
    local_path = f.replace('/', os.sep)
    remote_path = f"/var/www/bdapp/{f}"

    # Ensure directory exists locally
    os.makedirs(os.path.dirname(local_path), exist_ok=True)

    print(f"Syncing {f}...")
    subprocess.run(["scp", "-o", "StrictHostKeyChecking=no", f"root@103.112.62.72:{remote_path}", local_path], check=True)

print("Sync complete.")
