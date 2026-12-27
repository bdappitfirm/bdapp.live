import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db.models import Q
from academics.models import StudentProfile
from results.models import Result, StudentOverallResult

school_id = 62
stus = StudentProfile.objects.filter(school_id=school_id).filter(
    Q(user__first_name__icontains='রাফছান') | Q(user__first_name__icontains='রাফসান') | Q(user__last_name__icontains='মাহাবুব')
).select_related('user', 'classroom', 'section')
print('Matching students:')
for s in stus:
    print(f'  id={s.id} roll={s.roll_number} name={s.user.first_name} {s.user.last_name} class={s.classroom} sec={s.section} opt={getattr(s,"optional_subject",None)}')

for s in stus:
    print(f'\n==== Student {s.id} {s.user.first_name} {s.user.last_name} ====')
    res = Result.objects.filter(student=s).select_related('subject', 'examination').order_by('examination_id', 'subject__name')
    for r in res:
        print(f'  exam={r.examination_id}({r.examination.name}/{r.examination.exam_type}) subj={r.subject_id}:{r.subject.name!r} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} total={r.total_obtained} grade={r.grade} passed={r.is_passed}')
    print('  --- Overall ---')
    for o in StudentOverallResult.objects.filter(student=s).select_related('examination'):
        print(f'  exam={o.examination_id}({o.examination.name}/{o.examination.exam_type}) total={o.total_marks_obtained} cgpa={o.cgpa} grade={o.grade} passed={o.is_passed}')
