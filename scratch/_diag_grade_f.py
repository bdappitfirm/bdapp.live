import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult

print('==== Result rows where is_passed=True but grade=F (inconsistent) ====')
qs = Result.objects.filter(is_passed=True, grade='F').select_related('subject', 'examination', 'examination__classroom')
print('  count:', qs.count())
for r in qs[:40]:
    cls = getattr(r.examination.classroom, 'name', '') if r.examination else ''
    print(f'  exam={r.examination_id} cls={cls!r} subj={r.subject.name if r.subject else ""!r} '
          f'w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained} '
          f'grade={r.grade} gpa={r.gpa} passed={r.is_passed}')

print()
print('==== Overall rows where is_passed=True but cgpa==0 ====')
q2 = StudentOverallResult.objects.filter(is_passed=True, cgpa=0)
print('  count:', q2.count())
for o in q2[:20]:
    print(f'  exam={o.examination_id} stu={o.student_id} cgpa={o.cgpa} fails={o.failed_subjects_count} tot={o.total_marks_obtained}')
