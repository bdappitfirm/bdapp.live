import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SubjectMarkConfig
from academics.models import ClassRoom, Section, StudentProfile
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group

school = School.objects.get(id=57)
print("=== SubjectMarkConfig for school 57 ===")
for c in SubjectMarkConfig.objects.filter(school_id=57):
    print(f"  id={c.id} cat={c.category} name={c.subject_name!r} full={c.full_marks} w={c.written_max} m={c.mcq_max} p={c.practical_max}")

exam = Examination.objects.get(id=1714)
print("=== Exam 1714 ===")
print("  name=", exam.name, "type=", exam.exam_type, "total_marks=", exam.total_marks,
      "written_max=", exam.written_max, "mcq_max=", exam.mcq_max, "practical_max=", exam.practical_max)

cls = ClassRoom.objects.get(id=208)
grp = _class_group(cls.name)
print("=== get_subject_maxima (school_id=57) vs standard ===")
for nm in ['বাংলা প্রথম পত্র','বাংলা দ্বিতীয় পত্র','ইংরেজি প্রথম পত্র','ইংরেজি দ্বিতীয় পত্র','তথ্য ও যোগাযোগ প্রযুক্তি','গণিত','ইসলাম ও নৈতিক শিক্ষা','আরবি','সংস্কৃতি']:
    with_school = get_subject_maxima(grp, nm, school_id=57)
    std = get_subject_maxima(grp, nm, school_id=None)
    print(f"  {nm:26s} school={with_school}  standard={std}")

stu = None
for cand in StudentProfile.objects.filter(section_id=197):
    if str(cand.roll_number).strip() == '1':
        stu = cand; break
print("=== Overall rows for roll1 ===")
for o in StudentOverallResult.objects.filter(student=stu):
    print(f"  exam={o.examination_id} year={o.academic_year} total={o.total_marks_obtained} possible={o.total_marks_possible} "
          f"cgpa={o.cgpa} grade={o.grade} rank={o.rank} passed={o.is_passed} fails={o.failed_subjects_count} list={o.failed_subjects_list}")

print("=== ALL marks rows for roll1 exam1714 (raw) ===")
for r in Result.objects.filter(student=stu, examination=exam).select_related('subject'):
    print(f"  {r.subject.name:26s} W={r.written_marks} M={r.mcq_marks} P={r.practical_marks} CA={r.ca_marks} HW={r.hw_marks} total={r.total_obtained} grade={r.grade} passed={r.is_passed}")
