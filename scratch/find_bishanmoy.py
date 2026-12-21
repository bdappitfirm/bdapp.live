import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from schools.models import School, SubjectMarkConfig
from results.models import Result, Examination

for sid in (57, 62):
    sch = School.objects.get(id=sid)
    print(f"\n######## school {sid} {sch.name!r} annual={sch.enable_annual_result} ca_max={sch.ca_max} hw_max={sch.hw_max}")
    cfgs = SubjectMarkConfig.objects.filter(school=sch)
    print('  configs:')
    for c in cfgs:
        print(f"     {c.category!r:12} {c.subject_name!r:34} w={c.written_max} m={c.mcq_max} p={c.practical_max} full={c.full_marks}")

# students in class 9 (নবম/9) with roll 1, group science
print("\n==== class-9 students roll~01 ====")
for s in StudentProfile.objects.select_related('user','classroom','school').filter(roll_number__in=['1','01','1.0']):
    room = getattr(s.classroom, 'name', '') or ''
    if 'নবম' in room or room.strip() in ('9','Nine','nine'):
        print(f"  school {s.school_id} {s.school.name!r:34} id={s.id} {s.user.get_full_name()!r} roll={s.roll_number} grp={getattr(s,'student_group',None)} room={room!r}")
