import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, StudentOverallResult, normalize_db_exam_type
from results.views import auto_fix_examination_types

auto_fix_examination_types()

print("=== exams for classroom 136 ===")
for ex in Examination.objects.filter(classroom_id=136).order_by('id'):
    print(f"  id={ex.id} name={ex.name!r} exam_type={ex.exam_type!r} year={ex.year} date={ex.exam_date} total_marks={ex.total_marks} norm={normalize_db_exam_type(ex.name, ex.exam_type)!r}")

print("\n=== overall rows for student 2695 ===")
for o in StudentOverallResult.objects.filter(student_id=2695).select_related('examination'):
    print(f"  exam={o.examination_id} name={o.examination.name!r} type={o.examination.exam_type!r} total={o.total_marks_obtained} poss={o.total_marks_possible} cgpa={o.cgpa} grade={o.grade} passed={o.is_passed} fails={o.failed_subjects_count} rank={o.rank} new_roll={o.new_roll} list={o.failed_subjects_list}")
