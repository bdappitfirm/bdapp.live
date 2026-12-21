import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()
from schools.models import SubjectMarkConfig
cfgs = SubjectMarkConfig.objects.filter(school_id=57)
print('total configs:', cfgs.count())
for c in cfgs:
    print(f'{c.subject_name!r:40s} cat={getattr(c,"category",None)!r:14s} W={c.written_max} M={c.mcq_max} P={c.practical_max} full={getattr(c,"full_marks",None)}')
