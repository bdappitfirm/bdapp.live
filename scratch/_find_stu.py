import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult
from results.utils import _class_group

# per-paper stored sum (রেজাল্ট কার্ডের মোট) ≈ 806 খুঁজি
print('searching papsum ~ 806 ...')
found = 0
for ov in StudentOverallResult.objects.select_related('student', 'examination').all().iterator():
    exam, stu = ov.examination, ov.student
    rows = list(Result.objects.filter(examination=exam, student=stu))
    if len(rows) < 5:
        continue
    papsum = sum(float(r.total_obtained or 0) for r in rows)
    if abs(papsum - 806) > 1.0:
        continue
    rawsum = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in rows)
    grp = _class_group(getattr(exam.classroom, 'name', None))
    print(f'stu={stu.id} roll={stu.roll_number} exam={exam.id} grp={grp} {exam.classroom} '
          f'stored={float(ov.total_marks_obtained):.2f} papsum={papsum:.2f} rawsum={rawsum:.0f} n={len(rows)}')
    found += 1
    if found >= 20:
        break
print('found', found)
