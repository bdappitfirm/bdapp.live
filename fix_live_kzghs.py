import os
import sys
import django

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

s = School.objects.filter(subdomain='kzghs').exclude(id=76).first()
if s:
    s.subdomain = 'kzghs' + str(s.ein)
    s.save()
    print(f"Fixed school ID {s.id} ({s.name}) subdomain to: {s.subdomain}")
else:
    print("No colliding school found with subdomain='kzghs'")
