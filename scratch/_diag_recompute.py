import os, sys, django
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db import transaction
from django.db.models.signals import post_save
from academics.models import StudentProfile
from results.models import Result, Examination, StudentOverallResult
from results.signals import calculate_overall_result_on_save, calculate_student_overall_result

EXAM = 1715
CID = 212
SEC = 460
ROLLS = {'1', '2', '4'}

e = Examination.objects.get(id=EXAM)
studs = list(StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'))
targets = [s for s in studs if str(s.roll_number) in ROLLS]

try:
    with transaction.atomic():
        post_save.disconnect(calculate_overall_result_on_save, sender=Result)
        for s in targets:
            for r in Result.objects.filter(examination_id=EXAM, student=s):
                r.save()
        post_save.connect(calculate_overall_result_on_save, sender=Result)
        for s in targets:
            calculate_student_overall_result(e, s)

        for s in targets:
            o = StudentOverallResult.objects.filter(examination_id=EXAM, student=s).first()
            print(f"\nroll {s.roll_number} {s.user.get_full_name()}")
            ssum = 0.0
            for r in Result.objects.filter(examination_id=EXAM, student=s).select_related('subject'):
                print(f"    {str(r.subject.name):38} total={r.total_obtained} gpa={r.gpa} grade={r.grade}")
                ssum += float(r.total_obtained or 0)
            print(f"    sum(all rows)={round(ssum,2)}")
            if o:
                print(f"   total={o.total_marks_obtained} possible={o.total_marks_possible} pct={o.percentage} cgpa={o.cgpa} grade={o.grade} passed={o.is_passed} fails={o.failed_subjects_count} {o.failed_subjects_list}")
            else:
                print("   NO ROW")

        raise RuntimeError("ROLLBACK")
except RuntimeError as ex:
    print("\n(rolled back:", ex, ")")
