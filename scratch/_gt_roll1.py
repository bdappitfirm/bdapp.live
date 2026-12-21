import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

import re
from academics.models import StudentProfile
from results.models import Result, Examination, StudentOverallResult
from results.utils import get_subject_maxima, _class_group

stu = StudentProfile.objects.filter(section_id=197, roll_number='1').first()
exam = Examination.objects.get(id=1714)
rs = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
group = _class_group(getattr(exam.classroom, 'name', None))
print('group:', group, '| student.optional_subject:', getattr(stu.optional_subject, 'name', None))

ALT = ['arabic', 'আরবি', 'আরবী', 'sanskrit', 'সংস্কৃত', 'pali', 'পালি', 'culture', 'সংস্কৃতি']

print(f'{"subject":32s} {"stored total":>12s} {"gpa":>5s} {"maxima(w/m/p)":>14s}')
s_main = 0.0
for r in rs:
    name = r.subject.name
    mx = get_subject_maxima(group, name, None, school_id=exam.school_id) or {}
    is_alt = any(k in name.lower() for k in ALT)
    print(f'{name[:32]:32s} {float(r.total_obtained or 0):12.2f} {float(r.gpa or 0):5.1f} {str((mx.get("written"), mx.get("mcq"), mx.get("practical"))):>14s} {"ALT" if is_alt else ""}')
    if not is_alt:
        s_main += float(r.total_obtained or 0)

print()
print('sum of NON-alt stored totals =', round(s_main, 2))
ov = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
print('BACKEND StudentOverallResult.total_marks_obtained =', ov.total_marks_obtained)
