import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, StudentOverallResult, Examination

studs = list(StudentProfile.objects.filter(classroom_id=136).select_related('user').order_by('roll_number'))
print("total:", len(studs))
for s in studs:
    nm = s.user.first_name if s.user else ''
    print("  id=", s.id, "roll=", s.roll_number, "name=", nm)

print("\n=== name match ===")
for s in studs:
    nm = s.user.first_name if s.user else ''
    if 'সুমাইয়া' in nm or 'সুমাইয়া' in nm or 'Sumaiya' in nm or 'SUMAIYA' in nm:
        print("MATCH", s.id, s.roll_number, nm)
        res = Result.objects.filter(student=s).select_related('examination', 'subject')
        print("  results:", res.count())
        for r in res.order_by('examination_id', 'subject_id'):
            print(f"    exam={r.examination_id}({r.examination.name}) subj={r.subject_id}({r.subject.name}) w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} grade={r.grade} pass={r.is_passed}")
        for o in StudentOverallResult.objects.filter(student=s):
            print("  OVERALL:", {f.name: getattr(o, f.name) for f in o._meta.fields})
