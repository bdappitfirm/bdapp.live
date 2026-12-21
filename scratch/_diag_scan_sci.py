import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from results.signals import calculate_student_overall_result
from results.utils import _class_group

_st = StudentOverallResult.objects
cap = {}
def fake_create(**kw):
    cap.clear(); cap.update(kw); return StudentOverallResult(**kw)
class FakeQS:
    def delete(self): return (0, {})
    def update(self, *a, **k): return 0
    def first(self): return None
    def exists(self): return False
    def __iter__(self): return iter([])
_st.create = fake_create
_st.filter = lambda *a, **k: FakeQS()

SCI = ['physics', 'chemistry', 'biology', 'পদার্থ', 'রসায়ন', 'রসায়ন', 'জীব']

shown = 0
for exam in Examination.objects.order_by('-id')[:500]:
    if _class_group(getattr(exam.classroom, 'name', None)) != 'nine_ten':
        continue
    rows = list(Result.objects.filter(examination=exam).select_related('student', 'subject'))
    by_stu = {}
    for r in rows:
        by_stu.setdefault(r.student_id, []).append(r)
    for sid, rlist in by_stu.items():
        stu = rlist[0].student
        if (stu.student_group or '').lower() != 'science':
            continue
        # a present, failed science-group subject
        bad = [r for r in rlist
               if any(k in (r.subject.name or '').lower() for k in SCI)
               and not r.is_passed and float(r.total_obtained or 0) > 0
               and (float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)) > 0]
        if not bad:
            continue
        calculate_student_overall_result(exam, stu)
        print(f"exam={exam.id} sch={exam.school_id} roll={stu.roll_number} grp={stu.student_group} "
              f"failedSci={[r.subject.name for r in bad]}")
        print(f"     => pass={cap.get('is_passed')} cgpa={cap.get('cgpa')} fails={cap.get('failed_subjects_count')} list={cap.get('failed_subjects_list')}")
        shown += 1
        if shown >= 25:
            break
    if shown >= 25:
        break
print('shown', shown)
