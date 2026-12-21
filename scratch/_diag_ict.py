import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result
from results.utils import get_subject_maxima, _class_group

seen = 0
for r in Result.objects.select_related('subject', 'examination', 'student').filter(subject__name__icontains='প্রযুক্তি')[:2000]:
    exam = r.examination
    grp = _class_group(getattr(exam.classroom, 'name', None))
    mx = get_subject_maxima(grp, r.subject.name, getattr(r.student, 'student_group', None), school_id=exam.school_id)
    w = float(r.written_marks or 0); m = float(r.mcq_marks or 0); p = float(r.practical_marks or 0)
    tot = float(r.total_obtained or 0)
    print(f"school={exam.school_id} exam={exam.id} roll={r.student.roll_number} grp={grp} grpStu={r.student.student_group!r} "
          f"max={mx} w={w} m={m} p={p} tot={tot} grade={r.grade} pass={r.is_passed}")
    seen += 1
    if seen >= 60:
        break
print('shown', seen)
