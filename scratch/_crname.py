import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import ClassRoom, StudentProfile

cr = ClassRoom.objects.get(id=240)
print('classroom id', cr.id, 'repr(name)=', repr(cr.name))
print('codes:', [hex(ord(c)) for c in cr.name])

s = StudentProfile.objects.get(id=6995)
print('student.classroom repr', repr(getattr(s.classroom, 'name', None)))
print('student.classroom_id', s.classroom_id)
print('display_name', getattr(s.classroom, 'display_name', None))
