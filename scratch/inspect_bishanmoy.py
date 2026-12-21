import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult, Examination
from academics.models import StudentProfile
from schools.models import School, SubjectMarkConfig

s = StudentProfile.objects.get(id=6995)
print('student', s.id, s.user.get_full_name(), 'roll', s.roll_number, 'room', s.classroom_id,
      getattr(s.classroom,'name',None), 'grp', getattr(s,'student_group',None), 'school', s.school_id)
sch = s.school
print('school', sch.id, sch.name, 'annual', sch.enable_annual_result, 'ca_max', sch.ca_max, 'hw_max', sch.hw_max)
try:
    print('pass%', sch.grading_policy.pass_percentage)
except Exception as e:
    print('no policy', e)

exam = Examination.objects.get(id=1725)
print('exam', exam.id, exam.name, exam.exam_type, 'room', exam.classroom_id, 'school', exam.school_id, 'total', exam.total_marks)

print('\n=== subject configs ===')
for c in SubjectMarkConfig.objects.filter(school=sch):
    print(f"   {c.category!r:12} {c.subject_name!r:34} w={c.written_max} m={c.mcq_max} p={c.practical_max} full={c.full_marks}")

print('\n=== results ===')
for r in Result.objects.filter(examination=exam, student=s).select_related('subject').order_by('subject__name'):
    print(f"   {r.subject.name[:30]:32} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} grade={r.grade} gpa={r.gpa} passed={r.is_passed}")

print('\n=== overall ===')
for ov in StudentOverallResult.objects.filter(student=s, examination=exam):
    print('  cgpa', ov.cgpa, 'grade', ov.grade, 'passed', ov.is_passed, 'obt', ov.total_marks_obtained, 'poss', ov.total_marks_possible, 'rank', ov.rank, 'failed', ov.failed_subjects_list)
