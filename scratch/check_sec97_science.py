import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination
from academics.models import StudentProfile

students = StudentProfile.objects.filter(school_id=19, classroom_id=132, section_id=97)
print(f"Total students in Class 7, Sec Kh (97): {students.count()}")

results_1707_science = Result.objects.filter(examination_id=1707, subject_id=194, student__in=students)
print(f"Science (194) results in Exam 1707 for Sec 97: {results_1707_science.count()}")

results_1538_science = Result.objects.filter(examination_id=1538, subject_id=194, student__in=students)
print(f"Science (194) results in Exam 1538 for Sec 97: {results_1538_science.count()}")
for r in results_1538_science[:5]:
    print(f"  Roll {r.student.roll_number} ({r.student.user.first_name if r.student.user else ''}): W={r.written_marks}, M={r.mcq_marks}")
