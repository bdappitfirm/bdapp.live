import os, sys, django
os.path.append('/var/www/bdapp')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School
s = School.objects.filter(ein='107063').first()
if s:
    print("Found:", s.name, s.subdomain)
    s.subdomain = 'phs107063'
    s.save()
    print("Updated to:", s.subdomain)
else:
    print("Not found")
