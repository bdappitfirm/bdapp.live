import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result

res = Result.objects.filter(written_marks=13, mcq_marks=8).select_related('examination', 'student__user', 'student__classroom', 'subject')
print(f"Total results with Written=13 and MCQ=8: {res.count()}")
for r in res:
    cname = r.student.classroom.name if r.student and r.student.classroom else ''
    sname = r.student.user.first_name if r.student and r.student.user else ''
    print(f"ID={r.id}, School={r.examination.school_id}, Exam={r.examination.id} ({r.examination.name}, type={r.examination.exam_type}), Class={cname}, Student={sname} (Roll {r.student.roll_number}) => Subj={r.subject.name}, W={r.written_marks}, M={r.mcq_marks}")
