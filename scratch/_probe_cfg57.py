import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()
from schools.models import SubjectMarkConfig
qs = SubjectMarkConfig.objects.filter(school_id=57)
print('count', qs.count())
for c in qs:
    print(f'{c.id:4d} cat={c.category!r:14s} name={c.subject_name!r:30s} W={c.written_max} M={c.mcq_max} P={c.practical_max} full={c.full_marks}')
