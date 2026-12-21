import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, StudentOverallResult, Examination

# find student roll 1 in section 197
from academics.models import Section
sec = Section.objects.filter(id=197).first()
print('section', sec, getattr(sec, 'name', None), getattr(getattr(sec, 'classroom', None), 'name', None))

stu = StudentProfile.objects.filter(section_id=197, roll_number='1').first()
print('student', stu, stu.id, stu.roll_number)

exams = Examination.objects.filter(results__student=stu).distinct()
for ex in exams:
    print('exam', ex.id, ex.name, getattr(ex, 'classroom', None), ex.year)
    rs = Result.objects.filter(examination=ex, student=stu).order_by('subject__name')
    print(f'{"subject":40s} {"W":>6s} {"M":>6s} {"P":>6s} {"TO":>6s} {"CA":>6s} {"CC":>6s} {"gpa":>5s} {"passed"}')
    tot = 0
    for r in rs:
        print(f'{str(r.subject.name)[:40]:40s} {r.written_marks!s:>6s} {r.mcq_marks!s:>6s} {r.practical_marks!s:>6s} {r.total_obtained!s:>6s} {r.ca_marks!s:>6s} {r.hw_marks!s:>6s} {r.gpa!s:>5s} {r.is_passed}')
        try:
            tot += float(r.total_obtained or 0)
        except Exception:
            pass
    print('sum of DB total_obtained =', tot)
    ov = StudentOverallResult.objects.filter(examination=ex, student=stu).first()
    if ov:
        print('OVERALL total_obtained=', ov.total_marks_obtained, 'possible=', ov.total_marks_possible,
              'cgpa=', ov.cgpa, 'grade=', ov.grade, 'pct=', ov.percentage, 'rank=', getattr(ov, 'rank', None))
