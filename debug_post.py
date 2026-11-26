import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SchoolTeacher

try:
    s = School.objects.first()
    t = SchoolTeacher.objects.create(school=s, name="Test Teacher", designation="সহকারী শিক্ষক", phone="01700000000")
    print("Success:", t)
except Exception as e:
    import traceback
    traceback.print_exc()
