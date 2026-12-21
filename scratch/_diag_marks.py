import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result
from results.utils import _class_group, get_subject_maxima
from academics.models import StudentProfile

for exam_id, roll in [(1721, '11'), (1733, '15')]:
    exam = Examination.objects.get(id=exam_id)
    grp = _class_group(getattr(exam.classroom, 'name', None))
    print('=' * 70)
    print(f"Exam {exam.id} {exam.name!r} type={exam.exam_type} class={exam.classroom.name!r} school={exam.school_id} "
          f"total_marks={exam.total_marks} pass_marks={exam.pass_marks} group={grp}")
    for stu in StudentProfile.objects.filter(school_id=exam.school_id, classroom=exam.classroom, roll_number=roll):
        print(f"  roll={stu.roll_number} group={stu.student_group!r} optional={stu.optional_subject.name if stu.optional_subject else None!r}")
        for r in Result.objects.filter(examination=exam, student=stu).select_related('subject').order_by('subject__name'):
            mx = get_subject_maxima(grp, r.subject.name, stu.student_group if grp == 'nine_ten' else None, school_id=exam.school_id)
            print(f"     {r.subject.name!r:40} w={r.written_marks}/{mx.get('written')} m={r.mcq_marks}/{mx.get('mcq')} "
                  f"p={r.practical_marks}/{mx.get('practical')} tot={r.total_obtained} grade={r.grade} pass={r.is_passed}")
