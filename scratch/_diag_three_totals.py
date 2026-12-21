import os, sys, django, json
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Subject
from results.models import Result, Examination

CID = 212
SEC = 460

from academics.models import ClassRoom
cls = ClassRoom.objects.filter(id=CID).first()
print('classroom:', CID, getattr(cls, 'name', None), 'school=', getattr(cls, 'school_id', None))

studs = list(StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'))
print('students in section:', len(studs))

# find examinations used by these students
exam_ids = set()
for s in studs:
    for eid in Result.objects.filter(student=s).values_list('examination_id', flat=True):
        exam_ids.add(eid)
print('exam ids:', sorted(exam_ids))
for eid in sorted(exam_ids):
    e = Examination.objects.filter(id=eid).first()
    print('  exam', eid, getattr(e, 'name', None), getattr(e, 'exam_type', None), 'class=', getattr(getattr(e,'classroom',None),'name',None))

def full(s):
    u = s.user
    return f"{getattr(u,'first_name','')} {getattr(u,'last_name','')}".strip()

for s in studs:
    if str(s.roll_number) not in ('1', '2', '4'):
        continue
    print('\n================ student ================')
    print('id=', s.id, 'roll=', s.roll_number, 'name=', full(s), 'group=', s.student_group,
          'optional=', getattr(s.optional_subject, 'name', None))
    rows = Result.objects.filter(student=s).select_related('subject', 'examination')
    for r in rows:
        print('  exam=%s subj=%-38s w=%-6s m=%-6s p=%-6s ca=%-6s hw=%-6s total=%s grade=%s gpa=%s passed=%s' % (
            r.examination_id,
            (r.subject.name if r.subject else None),
            r.written_marks, r.mcq_marks, r.practical_marks, r.ca_marks, r.hw_marks,
            r.total_obtained, r.grade, r.gpa, r.is_passed))
