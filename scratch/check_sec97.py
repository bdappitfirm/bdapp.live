import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result

res1707 = Result.objects.filter(examination_id=1707).select_related('student__section', 'subject', 'student__user')
print("Exam 1707 results breakdown by section and subject:")
secs = set(r.student.section_id for r in res1707)
for sec_id in secs:
    subjs = set(r.subject.name for r in res1707.filter(student__section_id=sec_id))
    print(f"  Section ID {sec_id}: {len(res1707.filter(student__section_id=sec_id))} results. Subjects: {sorted(list(subjs))}")
