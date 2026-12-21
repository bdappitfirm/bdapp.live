import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination
from academics.models import StudentProfile

s = StudentProfile.objects.get(id=2521)
print(f"Student: ID={s.id}, Roll={s.roll_number}, Name={s.user.first_name if s.user else ''}, Class={s.classroom_id}, Sec={s.section_id}")

res = Result.objects.filter(student=s).select_related('examination', 'subject')
print(f"Total results for Somaiya: {res.count()}")
for r in res:
    print(f"Result ID={r.id}, Exam ID={r.examination.id} ('{r.examination.name}', type='{r.examination.exam_type}'), Subj ID={r.subject.id} ('{r.subject.name}') => Written={r.written_marks}, MCQ={r.mcq_marks}, Practical={r.practical_marks}, Total={r.total_obtained}")
