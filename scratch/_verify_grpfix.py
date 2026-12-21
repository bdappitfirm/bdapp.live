import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from results.signals import calculate_student_overall_result
from results.utils import _class_group

exam_id = int(sys.argv[1]) if len(sys.argv) > 1 else 1721
exam = Examination.objects.get(id=exam_id)
print(f'Exam {exam.id} {exam.name!r} class={exam.classroom.name!r} school={exam.school_id} group={_class_group(exam.classroom.name)}')

students = {}
for r in Result.objects.filter(examination=exam).select_related('student', 'subject'):
    students.setdefault(r.student_id, r.student)

before = {o.student_id: (o.is_passed, o.cgpa, o.failed_subjects_count, tuple(sorted(o.failed_subjects_list or [])))
          for o in StudentOverallResult.objects.filter(examination=exam)}

changed = 0
for sid, stu in students.items():
    calculate_student_overall_result(exam, stu)
    o = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
    b = before.get(sid)
    after = (o.is_passed, o.cgpa, o.failed_subjects_count, tuple(sorted(o.failed_subjects_list or []))) if o else None
    if b != after:
        changed += 1
        if changed <= 30:
            print(f'  roll={stu.roll_number:>4} group={stu.student_group!r}')
            print(f'      before pass={b[0] if b else None} cgpa={b[1] if b else None} fails={b[2] if b else None} list={b[3] if b else None}')
            print(f'      after  pass={after[0] if after else None} cgpa={after[1] if after else None} fails={after[2] if after else None} list={after[3] if after else None}')
print('students:', len(students), 'changed:', changed)
