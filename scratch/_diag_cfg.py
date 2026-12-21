import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SubjectMarkConfig, SchoolGradingPolicy as GradingPolicy

for sid in [12, 57]:
    sch = School.objects.filter(id=sid).first()
    print('=' * 60)
    print('School', sid, sch.name if sch else None, 'annual=', getattr(sch, 'enable_annual_result', None),
          'ca_max=', getattr(sch, 'ca_max', None), 'hw_max=', getattr(sch, 'hw_max', None))
    pol = GradingPolicy.objects.filter(school_id=sid).first()
    print('  GradingPolicy:', pol, 'pass_percentage=', getattr(pol, 'pass_percentage', None))
    for c in SubjectMarkConfig.objects.filter(school_id=sid):
        print(f"   cfg cat={c.category!r:15} name={c.subject_name!r:35} full={c.full_marks} w={c.written_max} m={c.mcq_max} p={c.practical_max}")
