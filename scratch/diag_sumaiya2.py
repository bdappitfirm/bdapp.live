import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, Examination
from results.utils import _class_group, get_subject_maxima

s = StudentProfile.objects.get(id=2695)
exam = Examination.objects.get(id=1740)
print("group:", _class_group(exam.classroom.name), "classroom:", exam.classroom.name)
sch = exam.school
print("school:", sch.id, sch.name, "annual:", getattr(sch, 'enable_annual_result', None), "ca_max:", getattr(sch, 'ca_max', None), "hw_max:", getattr(sch, 'hw_max', None))
print("exam_type:", exam.exam_type, "total_marks:", exam.total_marks)

for r in Result.objects.filter(student=s, examination=exam).select_related('subject'):
    mx = get_subject_maxima(_class_group(exam.classroom.name), r.subject.name, None, school_id=exam.school_id)
    print(f"  {r.subject.name:12s} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained} grade={r.grade} pass={r.is_passed} maxima={mx}")
