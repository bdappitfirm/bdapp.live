import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import ClassRoom, Section, StudentProfile
from results.models import Examination, Result
from schools.models import School

sch = School.objects.filter(id=57).first()
print('School 57:', sch)
print('enable_annual_result=', getattr(sch, 'enable_annual_result', None), 'ca_max=', getattr(sch, 'ca_max', None), 'hw_max=', getattr(sch, 'hw_max', None))

crs = ClassRoom.objects.filter(school_id=57)
for cr in crs:
    print('Classroom:', cr.id, repr(cr.name))
secs = Section.objects.filter(classroom__school_id=57)
for s in secs:
    print('Section:', s.id, repr(s.name), 'classroom_id', s.classroom_id, 'classroom', repr(s.classroom.name))

print('--- classroom 208 / section 197 ---')
c208 = ClassRoom.objects.filter(id=208).first()
print('classroom 208:', c208, c208.school_id if c208 else None, repr(c208.name) if c208 else None)
s197 = Section.objects.filter(id=197).first()
print('section 197:', s197, s197.classroom_id if s197 else None, repr(s197.classroom.name) if s197 else None)

print('--- examinations for school 57 ---')
for e in Examination.objects.filter(school_id=57).order_by('-id'):
    print('Exam', e.id, repr(e.name), e.exam_type, 'classroom', e.classroom_id, repr(e.classroom.name), 'section', e.section_id, 'year', e.year)
