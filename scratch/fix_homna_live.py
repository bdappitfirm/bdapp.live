import subprocess, base64

python_code = """import os, sys, django
sys.path.append('/var/www/bdapp')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

schools = School.objects.filter(id__in=[790, 793, 795, 796, 797, 798, 810, 816, 817])
print('Live Homna Addresses Check:')
for s in schools:
    print(f'ID: {s.id:<5} | Name: {s.name:<35} | Addr: {s.address}')
    s.address = 'হোমনা পৌরসভা (সদর), হোমনা, কুমিল্লা'
    s.save()

print('Updated all Homna school addresses to include কুমিল্লা!')
"""

b64 = base64.b64encode(python_code.encode('utf-8')).decode('utf-8')
vps_cmd = f"/var/www/bdapp/.venv/bin/python -c \"import base64; exec(base64.b64decode('{b64}').decode('utf-8'))\""

full_cmd = ['ssh', 'root@103.112.62.72', vps_cmd]
res = subprocess.run(full_cmd, capture_output=True, text=True)
print(res.stdout)
if res.stderr:
    print('STDERR:', res.stderr)
