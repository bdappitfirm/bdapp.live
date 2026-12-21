import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result
from academics.models import StudentProfile, School
from schools.models import SubjectMarkConfig

school = School.objects.get(id=57)
print('School:', school.id, getattr(school, 'name', None), 'annual=', getattr(school, 'enable_annual_result', None),
      'ca_max=', getattr(school, 'ca_max', None), 'hw_max=', getattr(school, 'hw_max', None))

print('\n--- SubjectMarkConfig school 57 ---')
for c in SubjectMarkConfig.objects.filter(school=school):
    print(f'  {c.subject_name!r} cat={getattr(c,"category",None)} full={getattr(c,"full_marks",None)} w={c.written_max} m={c.mcq_max} p={c.practical_max}')

exam = Examination.objects.get(id=1714)
print('\nExam', exam.id, exam.name, 'annual=', exam.exam_type)

rows = Result.objects.filter(examination=exam).select_related('student', 'subject')
print('Total result rows for exam:', rows.count())

# group by student
from collections import defaultdict
bystu = defaultdict(list)
for r in rows:
    bystu[r.student_id].append(r)

print('\nStudents in exam:', len(bystu))
for sid, lst in sorted(bystu.items(), key=lambda kv: (kv[1][0].student.roll_number or 0)):
    s = lst[0].student
    sec = getattr(s, 'section', None)
    secname = getattr(sec, 'name', None) if sec else None
    secid = getattr(sec, 'id', None) if sec else None
    print(f'\nStudent {sid} roll={s.roll_number} name={s.name} section_id={secid} section={secname} rows={len(lst)}')
    for r in sorted(lst, key=lambda x: x.subject.name):
        print(f'    {r.subject.name!r:35} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} total={r.total_obtained} grade={r.grade} passed={r.is_passed}')
