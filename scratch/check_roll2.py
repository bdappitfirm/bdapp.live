import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result
from academics.models import StudentProfile

s = StudentProfile.objects.filter(school_id=19, classroom_id=132, section_id=97, roll_number='2').first()
print(f"Student: {s.id}, name: {s.user.first_name if s and s.user else ''}")

res = Result.objects.filter(student=s).select_related('examination', 'subject')
for r in res:
    print(f"Exam {r.examination.id} ({r.examination.name}): {r.subject.name} => W={r.written_marks}, M={r.mcq_marks}, P={r.practical_marks}, Tot={r.total_obtained}")
