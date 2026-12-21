import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination
from academics.models import StudentProfile

res = Result.objects.filter(subject__name__icontains='বিজ্ঞান', student__classroom_id=132).select_related('examination', 'student__user', 'student')
print(f"Total Science results for Class 7 (132): {res.count()}")
for r in res:
    sname = r.student.user.first_name if r.student and r.student.user else ''
    roll = r.student.roll_number
    sec = r.student.section_id
    print(f"Exam {r.examination.id} ({r.examination.name}): Roll {roll} (Sec {sec}, {sname}) => Written={r.written_marks}, MCQ={r.mcq_marks}, Practical={r.practical_marks}, Total={r.total_obtained}")
