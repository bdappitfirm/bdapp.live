import os
import django
from django.core.files.uploadedfile import SimpleUploadedFile

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SchoolTeacher

try:
    s = School.objects.first()
    img_file = SimpleUploadedFile("test.jpg", b"\x47\x49\x46\x38\x39\x61", content_type="image/jpeg")
    t = SchoolTeacher.objects.create(school=s, name="Test Photo Teacher", designation="সহকারী শিক্ষক", photo=img_file)
    print("Created with photo successfully:", t.photo.url)
except Exception as e:
    import traceback
    traceback.print_exc()
