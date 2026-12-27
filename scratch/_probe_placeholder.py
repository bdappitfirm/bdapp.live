import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Subject
from results.models import Result

st = StudentProfile.objects.get(id=6995)
print('student class=', st.classroom_id, st.classroom, 'group=', getattr(st, 'student_group', None), 'opt=', getattr(st, 'optional_subject', None))

# subjects linked to the classroom (classAssignedSubjectNames)
try:
    subs = Subject.objects.filter(school_id=st.school_id)
    linked = [s.name for s in subs if any(str(getattr(c, 'id', c)) == str(st.classroom_id) for c in (s.classrooms.all() if hasattr(s, 'classrooms') else []))]
    print('\nSubjects linked to classroom', st.classroom_id, ':')
    for n in sorted(set(linked)):
        print('   ', n)
except Exception as e:
    print('link query failed:', e)

# section results for exam 1725 -> distinct subject names present in section
sec = st.section
print('\nSection:', sec.id, sec.name)
sec_res = Result.objects.filter(examination_id=1725, student__classroom_id=st.classroom_id, student__section=sec).select_related('subject')
names = {}
for r in sec_res:
    nm = r.subject.name if r.subject else '?'
    w = float(r.written_marks or 0); m = float(r.mcq_marks or 0); p = float(r.practical_marks or 0)
    if w > 0 or m > 0 or p > 0:
        names[nm] = names.get(nm, 0) + 1
print('Section subjects WITH data in exam 1725:')
for n, c in sorted(names.items()):
    print(f'   {n}  (students with marks: {c})')

# student's own exam 1725 subject names
stu_res = Result.objects.filter(examination_id=1725, student=st).select_related('subject')
print('\nStudent subjects in exam 1725:')
for r in stu_res:
    print('   ', r.subject.name if r.subject else '?')
