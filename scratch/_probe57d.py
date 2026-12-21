import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import SubjectMarkConfig
from academics.models import Subject
from results.models import Examination, Result

print('=== SubjectMarkConfig for school 57 ===')
for c in SubjectMarkConfig.objects.filter(school_id=57).order_by('category', 'subject_name'):
    print(f'  id={c.id} cat={c.category!r} name={c.subject_name!r} w={c.written_max} m={c.mcq_max} p={c.practical_max} full={c.full_marks}')

print('\n=== Subjects used in exam 1714 (class 6 annual) ===')
exam = Examination.objects.get(id=1714)
names = {}
for r in Result.objects.filter(examination=exam).select_related('subject'):
    names.setdefault(r.subject.name, r.subject.id)
for n, i in sorted(names.items()):
    print(f'  subject_id={i} name={n!r}')
