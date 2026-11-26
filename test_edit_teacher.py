import os
import django
from django.core.files.uploadedfile import SimpleUploadedFile

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SchoolTeacher

try:
    s = School.objects.first()
    t = s.teachers.first()
    if t:
        img_file = SimpleUploadedFile("updated.jpg", b"\x47\x49\x46\x38\x39\x61", content_type="image/jpeg")
        t.name = "Updated Name"
        t.photo = img_file
        t.save()
        print("Teacher updated with photo successfully!")
    else:
        print("No teachers found.")
except Exception as e:
    import traceback
    traceback.print_exc()
