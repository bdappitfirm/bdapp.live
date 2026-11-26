import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SchoolTeacher

s = School.objects.first()
t = SchoolTeacher.objects.create(school=s, name="Test", designation="Teacher")
print("Created teacher successfully:", t)
