import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result
from academics.models import StudentProfile, Section, ClassRoom
from schools.models import SubjectMarkConfig
from collections import defaultdict

school_id = 57
sec = Section.objects.get(id=197)
print('Section:', sec.id, sec.name, 'classroom=', sec.classroom_id, sec.classroom.name)

exam = Examination.objects.get(id=1714)
print('Exam', exam.id, exam.name, exam.exam_type, 'classroom=', getattr(exam,'classroom_id',None), 'school=', getattr(exam,'school_id',None))

studs = StudentProfile.objects.filter(school_id=school_id, section=sec)
print('Students in section 197:', studs.count())

# results in this exam for these students
rows = Result.objects.filter(examination=exam, student__in=studs).select_related('student', 'subject')
print('Result rows for section 197:', rows.count())

bystu = defaultdict(list)
for r in rows:
    bystu[r.student_id].append(r)

# check duplicates (same student + same subject name)
print('\n--- duplicate (student, subject) check ---')
dupcnt = 0
for sid, lst in bystu.items():
    seen = defaultdict(int)
    for r in lst:
        seen[r.subject.name] += 1
    dups = {k:v for k,v in seen.items() if v > 1}
    if dups:
        dupcnt += 1
        print('  student', sid, dups)
print('students with duplicate subject rows:', dupcnt)

# print rolls 1,2,4 detail
for sid, lst in sorted(bystu.items(), key=lambda kv: kv[1][0].student.roll_number):
    s = lst[0].student
    if str(s.roll_number) not in ('1','2','4','7'):
        continue
    uname = s.user.get_full_name() or s.user.username
    print(f'\nStudent {sid} roll={s.roll_number} {uname}')
    for r in sorted(lst, key=lambda x: x.subject.name):
        print(f'    {r.subject.name!r:34} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} grade={r.grade} passed={r.is_passed}')
