import subprocess
import os

dirs_to_download = [
    "school_logos",
    "school_logos_thumb",
    "school_gallery",
    "notice_files",
    "principal_photos",
    "headmaster_photos",
    "president_photos",
    "hero_images",
    "about_photos",
    "teacher_photos"
]

for d in dirs_to_download:
    local_path = os.path.join("media", d).replace('/', os.sep)
    remote_path = f"/var/www/bdapp/media/{d}/"

    os.makedirs(local_path, exist_ok=True)

    print(f"Downloading {d}...")
    # Add -r for recursive directory copy, and * to copy contents
    subprocess.run(["scp", "-r", "-o", "StrictHostKeyChecking=no", f"root@103.112.62.72:{remote_path}*", local_path], check=False)

print("Download complete.")
