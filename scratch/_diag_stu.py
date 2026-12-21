import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group

for sid in [6373, 9302, 9056]:
    print('=' * 74)
    ovs = StudentOverallResult.objects.select_related('student', 'examination').filter(student_id=sid).order_by('-total_marks_obtained')
    for ov in ovs:
        exam, stu = ov.examination, ov.student
        grp = _class_group(getattr(exam.classroom, 'name', None))
        sg = (getattr(stu, 'student_group', None) or '').lower() or None
        school_id = exam.school_id or stu.school_id
        rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
        rawsum = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in rows)
        papsum = sum(float(r.total_obtained or 0) for r in rows)
        print(f'stu={stu.id} roll={stu.roll_number} exam={exam.id} grp={grp} {exam.classroom} '
              f'stored={float(ov.total_marks_obtained):.2f} papsum={papsum:.2f} rawsum={rawsum:.0f}')
        for r in rows:
            m = get_subject_maxima(grp, r.subject.name, sg, school_id=school_id) or {}
            print(f"    {str(r.subject.name):26s} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} "
                  f"ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} max={m}")
