import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School
s = School.objects.get(pk=11)
s.subdomain = 'srhs'
s.save()
print("Updated successfully:", s.name, s.subdomain)
