import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group, get_canonical_subject_key

stu_id = 6369
exam_id = 1713
exam = Examination.objects.get(id=exam_id)
stu = StudentProfile.objects.select_related('user', 'classroom', 'section', 'school').get(id=stu_id)
school = exam.school
print("EXAM", exam.id, exam.name, exam.exam_type, "year", exam.year, "classroom", exam.classroom_id, "sec", exam.section_id, "total_marks", exam.total_marks)
print("STUDENT", stu.id, stu.user.get_full_name() if stu.user else '', "classroom", stu.classroom_id, "section", stu.section_id, "group", getattr(stu, 'student_group', None))
print("SCHOOL", school.id, school.name, "ca_max", getattr(school, 'ca_max', None), "hw_max", getattr(school, 'hw_max', None), "enable_annual", getattr(school, 'enable_annual_result', None))
try:
    cfgs = list(school.subject_mark_configs.values('subject_name', 'category', 'full_marks', 'written_max', 'mcq_max', 'practical_max'))
    print("SUBJECT_MARK_CONFIGS:", cfgs)
except Exception as e:
    print("no subject_mark_configs", e)

group = _class_group(getattr(exam.classroom, 'name', None))
print("CLASS_GROUP", group)
sg = (getattr(stu, 'student_group', None) or '').lower() or None

rows = Result.objects.filter(examination=exam, student=stu).select_related('subject').order_by('subject__name')
print("\n%-32s %7s %7s %7s %7s %7s %9s %9s %5s %6s %6s %6s" % ("SUBJECT", "W", "MCQ", "PR", "CA", "HW", "total_obt", "denom", "gpa", "grade", "pass", "maxkey"))
tot_raw = 0
for r in rows:
    maxima = get_subject_maxima(group, r.subject.name, sg, school_id=school.id) or {}
    denom = int(maxima.get('written', 0)) + int(maxima.get('mcq', 0)) + int(maxima.get('practical', 0))
    print("%-32s %7s %7s %7s %7s %7s %9s %9s %5s %6s %6s %6s" % (
        r.subject.name[:32], r.written_marks, r.mcq_marks, r.practical_marks, r.ca_marks, r.hw_marks,
        r.total_obtained, denom, r.gpa, r.grade, r.is_passed, get_canonical_subject_key(r.subject.name)))
    tot_raw += float(r.total_obtained or 0)
print("SUM total_obtained(all rows) =", tot_raw)
