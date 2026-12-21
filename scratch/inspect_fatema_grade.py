import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, Examination
from results.models import get_subject_maxima

qs = StudentProfile.objects.filter(user__first_name__icontains='FATEMA').select_related('user', 'school')
for s in qs:
    print('STUDENT', s.id, s.user.get_full_name(), 'school', s.school_id, getattr(s.school, 'name', None), 'group', s.student_group)
    rows = Result.objects.filter(student=s).select_related('subject', 'examination')
    exams = {}
    for r in rows:
        exams.setdefault(r.examination_id, r.examination)
    for eid, e in exams.items():
        print('  EXAM', eid, e.name, e.exam_type, 'school', e.school_id)
        for r in rows.filter(examination=e).select_related('subject').order_by('subject__name'):
            print(f"    {r.subject.name!r:40} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} grade={r.grade} gpa={r.gpa} passed={r.is_passed}")
            mx = get_subject_maxima('nine_ten', r.subject.name, (s.student_group or '').lower() or None, school_id=e.school_id)
            print(f"        maxima={mx}")
