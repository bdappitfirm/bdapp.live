import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima

exam = Examination.objects.get(id=1714)
for roll in ('1', '2'):
    stu = None
    for cand in StudentProfile.objects.filter(section_id=197):
        if str(cand.roll_number).strip() == roll:
            stu = cand; break
    print(f'--- ROLL {roll} ({stu.user.get_full_name() if stu and stu.user else stu.id}) ---')
    ov = StudentOverallResult.objects.filter(student=stu, examination=exam).first()
    if ov:
        print(f'  overall: obtained={ov.total_marks_obtained} possible={ov.total_marks_possible} '
              f'pct={ov.percentage} cgpa={ov.cgpa} grade={ov.grade} rank={ov.rank} '
              f'passed={ov.is_passed} failed_count={ov.failed_subjects_count} failed_list={ov.failed_subjects_list}')
    else:
        print('  NO overall row')
    for r in Result.objects.filter(student=stu, examination=exam).select_related('subject'):
        nm = r.subject.name if r.subject else None
        mx = get_subject_maxima('six_to_eight', nm, school_id=57)
        print(f'  {str(nm):28s} W={r.written_marks} M={r.mcq_marks} P={r.practical_marks} '
              f'CA={getattr(r,"ca_marks",None)} HW={getattr(r,"hw_marks",None)} total={r.total_obtained} grade={r.grade} | {mx}')
