import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result
from results.utils import get_subject_maxima, _class_group, get_canonical_subject_key

exam = Examination.objects.get(id=1714)
print('Exam', exam.id, exam.name, exam.exam_type, 'classroom', exam.classroom.name)

for roll in [1, 2]:
    print(f'\n===== ROLL {roll} =====')
    rs = Result.objects.filter(examination=exam, student__roll_number=str(roll)).select_related('subject', 'student')
    rs = list(rs)
    if not rs:
        # try numeric
        rs = list(Result.objects.filter(examination=exam, student__roll_number=roll).select_related('subject', 'student'))
    print('student', rs[0].student if rs else None, 'section', rs[0].student.section_id if rs else None)
    for r in sorted(rs, key=lambda x: x.subject.name):
        name = r.subject.name
        grp = _class_group(exam.classroom.name)
        mx = get_subject_maxima(grp, name, school_id=exam.school_id)
        print(f"  {name!r:40} key={get_canonical_subject_key(name):12} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} g={r.grade} pass={r.is_passed} maxima={mx}")
