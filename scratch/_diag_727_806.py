import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult, Examination

print("results:", Result.objects.count())
print("overall:", StudentOverallResult.objects.count())
print("exams:", Examination.objects.count())

TARGETS = []

qs = StudentOverallResult.objects.filter(total_marks_obtained__gte=700, total_marks_obtained__lte=850).order_by('total_marks_obtained')
print("range 700-850 matches:", qs.count())
for ov in qs.select_related('student', 'examination')[:15]:
    stu = ov.student
    exam = ov.examination
    print("=" * 70)
    print(f"student={stu.id} {stu.user.first_name} {stu.user.last_name} roll={stu.roll_number} exam={exam.id} {exam.name} class={exam.classroom}")
    print(f"  stored total_marks_obtained={ov.total_marks_obtained} possible={ov.total_marks_possible} cgpa={ov.cgpa}")
    rs = Result.objects.filter(student=stu, examination=exam).select_related('subject')
    s_all = 0.0
    for r in rs:
        print(f"    - {r.subject.name!r:45} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained} passed={r.is_passed}")
        s_all += float(r.total_obtained or 0)
    print(f"  sum(all Result.total_obtained)={s_all}")
    print(f"  optional_subject={stu.optional_subject}")
