import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db.models import Q
from academics.models import StudentProfile
from results.models import Result, StudentOverallResult

stus = StudentProfile.objects.filter(
    Q(user__first_name__icontains='বিষান') | Q(user__last_name__icontains='ত্রিপুরা')
).select_related('user', 'classroom', 'section')
print('Matching students:')
for s in stus:
    print(f'  id={s.id} school={s.school_id} roll={s.roll_number} name={s.user.first_name} {s.user.last_name} class={s.classroom} sec={s.section} grp={getattr(s,"student_group",None)} opt={getattr(s,"optional_subject",None)}')

for s in stus:
    print(f'\n==== Student {s.id} {s.user.first_name} {s.user.last_name} (school {s.school_id}) ====')
    res = Result.objects.filter(student=s).select_related('subject', 'examination').order_by('examination_id', 'id')
    for r in res:
        print(f'  id={r.id} exam={r.examination_id}({r.examination.name}/{r.examination.exam_type}) subj={r.subject_id}:{r.subject.name!r} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} total={r.total_obtained} grade={r.grade} passed={r.is_passed}')
