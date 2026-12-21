import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group


def norm(n):
    return ''.join(c for c in (n or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))


for sid in [8263, 9048]:
    ov = StudentOverallResult.objects.select_related('student', 'examination').filter(student_id=sid).order_by('-total_marks_obtained')[0]
    stu, exam = ov.student, ov.examination
    group = _class_group(getattr(exam.classroom, 'name', None))
    sg = (getattr(stu, 'student_group', None) or '').lower() or None
    school_id = exam.school_id or stu.school_id
    print('=' * 70)
    print(f'stu={stu.id} exam={exam.id} group={group} sg={sg} school_id={school_id}')
    rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
    for r in rows:
        m = get_subject_maxima(group, r.subject.name, sg, school_id=school_id) or {}
        print(f"  {str(r.subject.name):20s} maxima={m} stored_tot={r.total_obtained}")
