import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from results.signals import calculate_student_overall_result
from academics.models import StudentProfile

# Patch the StudentOverallResult manager so the calculation is READ-ONLY.
_st = StudentOverallResult.objects
_orig_create = _st.create
_orig_filter = _st.filter

cap = {}

def fake_create(**kw):
    cap.clear()
    cap.update(kw)
    return StudentOverallResult(**kw)

class FakeQS:
    def delete(self): return (0, {})
    def update(self, *a, **k): return 0
    def first(self): return None
    def exists(self): return False
    def __iter__(self): return iter([])

_st.create = fake_create
_st.filter = lambda *a, **k: FakeQS()

exam = Examination.objects.get(id=1717)
for roll in ['25', '4', '18']:
    for stu in StudentProfile.objects.filter(school_id=exam.school_id, classroom=exam.classroom, roll_number=roll):
        calculate_student_overall_result(exam, stu)
        print(f"roll={stu.roll_number:>3} id={stu.id} group={stu.student_group!r}")
        print(f"   -> is_passed={cap.get('is_passed')} cgpa={cap.get('cgpa')} "
              f"fails={cap.get('failed_subjects_count')} list={cap.get('failed_subjects_list')}")

_st.create = _orig_create
_st.filter = _orig_filter
