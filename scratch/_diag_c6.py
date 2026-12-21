import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from academics.models import StudentProfile, Section
from schools.models import SubjectMarkConfig, School
from results.utils import get_subject_maxima

school_id = 57
sch = School.objects.get(id=school_id)
print('School:', sch.id, getattr(sch, 'name', ''), 'enable_annual=', getattr(sch, 'enable_annual_result', None), 'ca_max=', getattr(sch, 'ca_max', None), 'hw_max=', getattr(sch, 'hw_max', None))

print('\n--- SubjectMarkConfig for school 57 ---')
for c in SubjectMarkConfig.objects.filter(school_id=school_id).order_by('category', 'subject_name'):
    print(f'  id={c.id} cat={c.category!r} name={c.subject_name!r} full={c.full_marks} w={c.written_max} m={c.mcq_max} p={c.practical_max}')

exam = Examination.objects.get(id=1714)
print('\nExam', exam.id, exam.name, exam.exam_type, 'classroom=', exam.classroom_id, getattr(exam.classroom, "name", None), 'school=', exam.school_id)

print('\n--- get_subject_maxima (school 57) six_to_eight ---')
for nm in ['বাংলা প্রথম পত্র', 'বাংলা দ্বিতীয় পত্র', 'ইংরেজি প্রথম পত্র', 'ইংরেজি দ্বিতীয় পত্র', 'গণিত', 'ধর্ম', 'তথ্য ও যোগাযোগ প্রযুক্তি', 'বাংলাদেশ ও বিশ্বপরিচয়', 'বিজ্ঞান', 'কৃষি শিক্ষা', 'আরবি', 'সংস্কৃতি']:
    print(f'  {nm!r:34} -> {get_subject_maxima("six_to_eight", nm, None, school_id=school_id)}')

# roll 1 in section 197
sec = Section.objects.get(id=197)
print('\nSection:', sec.id, sec.name, 'classroom=', sec.classroom_id, sec.classroom.name)
print('students in sec 197:', StudentProfile.objects.filter(section=sec).count())
stu = StudentProfile.objects.filter(section=sec, roll_number='1').first()
print('\nRoll 1 student:', stu.id, stu.user.get_full_name())
rows = Result.objects.filter(examination=exam, student=stu).select_related('subject')
for r in rows.order_by('subject__name'):
    print(f'    {r.subject.name!r:34} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} tot={r.total_obtained} grade={r.grade} gpa={r.gpa} passed={r.is_passed}')
tot = sum(float(r.total_obtained or 0) for r in rows)
print('  SUM total_obtained =', tot)

ov = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
if ov:
    print('  Overall: total=', ov.total_marks_obtained, 'possible=', ov.total_marks_possible, 'pct=', ov.percentage, 'cgpa=', ov.cgpa, 'grade=', ov.grade, 'rank=', ov.rank, 'passed=', ov.is_passed, 'fails=', ov.failed_subjects_count, ov.failed_subjects_list)
else:
    print('  Overall: NONE')

# count overall rows for exam
print('\nOverall rows for exam 1714:', StudentOverallResult.objects.filter(examination=exam).count())
