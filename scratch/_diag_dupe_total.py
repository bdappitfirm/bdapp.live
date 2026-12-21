import os, sys, django, json
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import SubjectMarkConfig
from academics.models import StudentProfile
from results.models import Result, Examination, StudentOverallResult
from results.utils import _class_group, get_subject_maxima

SCHOOL = 57
CID = 212
SEC = 460
EXAM = 1715

print("=== School / exam ===")
e = Examination.objects.get(id=EXAM)
print("exam", e.id, e.name, e.exam_type, "year", e.year, "total_marks", e.total_marks)
sch = e.school
print("school", sch.id, sch.name, "ca_max", getattr(sch, 'ca_max', None), "hw_max", getattr(sch, 'hw_max', None),
      "annual", getattr(sch, 'enable_annual_result', None))

print("\n=== SubjectMarkConfig for school", SCHOOL, "===")
for c in SubjectMarkConfig.objects.filter(school_id=SCHOOL):
    print(f"  {c.subject_name!r:40} cat={c.category!r:12} w={c.written_max} m={c.mcq_max} p={c.practical_max} full={c.full_marks}")

print("\n=== maxima resolution (no school) vs (school) ===")
for name in ['বাংলা প্রথম পত্র','বাংলা দ্বিতীয় পত্র','ইংরেজি প্রথম পত্র','ইংরেজি দ্বিতীয় পত্র','গণিত','বিজ্ঞান','বাংলাদেশ ও বিশ্বপরিচয়','ইসলাম ও নৈতিক শিক্ষা','তথ্য ও যোগাযোগ প্রযুক্তি','আরবি','সংস্কৃতি','শারীরিক শিক্ষা ও স্বাস্থ্য']:
    g = _class_group('সপ্তম শ্রেণী')
    m1 = get_subject_maxima(g, name, None, school_id=None)
    m2 = get_subject_maxima(g, name, None, school_id=SCHOOL)
    print(f"  {name!r:36} group={g} none={m1} school={m2}")

print("\n=== stored StudentOverallResult ===")
for s in StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'):
    if str(s.roll_number) not in ('1','2','4'):
        continue
    o = StudentOverallResult.objects.filter(examination_id=EXAM, student=s).first()
    print(f"roll {s.roll_number} id={s.id} name={s.user.get_full_name()} -> " +
          (f"obtained={o.total_marks_obtained} possible={o.total_marks_possible} pct={o.percentage} cgpa={o.cgpa} grade={o.grade} rank={o.rank} passed={o.is_passed} fails={o.failed_subjects_count} {o.failed_subjects_list}" if o else "NO OVERALL ROW"))

print("\n=== literal recompute (backend logic, main subjects) ===")
from results.signals import calculate_student_overall_result
for s in StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'):
    if str(s.roll_number) not in ('1','2','4'):
        continue
    rows = Result.objects.filter(examination_id=EXAM, student=s).select_related('subject')
    raw = 0; tot = 0
    for r in rows:
        raw += float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        tot += float(r.total_obtained or 0)
    print(f"roll {s.roll_number}: sum(raw CQ+MCQ+PR)={raw}  sum(total_obtained)={tot}")
