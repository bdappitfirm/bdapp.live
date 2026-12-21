import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School
from academics.models import ClassRoom, Section, StudentProfile
from results.models import Examination, Result
from results.utils import get_subject_maxima, _class_group

school = School.objects.get(id=57)
print("SCHOOL", school.id, school.name, "annual=", getattr(school,'enable_annual_result',None),
      "ca_max=", getattr(school,'ca_max',None), "hw_max=", getattr(school,'hw_max',None))

sec = Section.objects.filter(id=197).first()
print("SECTION 197 ->", sec)
cls = ClassRoom.objects.filter(id=208).first()
print("CLASSROOM 208 ->", cls, "name=", getattr(cls,'name',None))
grp = _class_group(getattr(cls,'name',None))
print("CLASS GROUP ->", grp)

for e in Examination.objects.filter(classroom_id=208).order_by('id'):
    print("  EXAM", e.id, e.name, "type=", getattr(e,'exam_type',None), "year=", getattr(e,'year',None))

exam = Examination.objects.filter(classroom_id=208, exam_type='annual').order_by('-id').first()
print("USING EXAM", exam.id, exam.name)

students = StudentProfile.objects.filter(section_id=197).order_by('roll_number')
print("STUDENTS in sec197:", students.count())
for s in list(students)[:5]:
    print("   ", s.id, repr(s.roll_number), s.user.get_full_name() if s.user else s.user_id)

stu = None
for cand in StudentProfile.objects.filter(section_id=197):
    if str(cand.roll_number).strip() == '1':
        stu = cand; break
print("ROLL1 STUDENT ->", (stu.id, stu.user.get_full_name() if stu and stu.user else None) if stu else None)

if stu and exam:
    rows = Result.objects.filter(student=stu, examination=exam).select_related('subject')
    print("RESULT ROWS for roll1:", rows.count())
    for r in rows:
        subj_name = r.subject.name if r.subject else None
        mx = get_subject_maxima(grp, subj_name, school_id=57)
        print(f"  {str(subj_name):32s} W={r.written_marks} M={r.mcq_marks} P={r.practical_marks} "
              f"CA={getattr(r,'ca_marks',None)} HW={getattr(r,'hw_marks',None)} total={r.total_obtained} "
              f"grade={r.grade} passed={getattr(r,'is_passed',None)} | maxima={mx}")
