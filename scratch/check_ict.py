import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination

results = Result.objects.filter(subject__name__icontains='তথ্য').select_related('examination', 'student__user', 'student__classroom')
print(f"Total ICT results matching 'তথ্য': {results.count()}")
for r in results[:20]:
    cname = r.student.classroom.name if r.student and r.student.classroom else 'No class'
    sname = r.student.user.first_name if r.student and r.student.user else ''
    print(f"ID={r.id}, Exam={r.examination.id} ({r.examination.name}), Class={cname}, Student={sname} => Written={r.written_marks}, MCQ={r.mcq_marks}, Practical={r.practical_marks}, CA={r.ca_marks}, HW={r.hw_marks}, Total={r.total_obtained}")
