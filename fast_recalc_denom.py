import os, django
from decimal import Decimal
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()
from results.models import Result
from results.utils import get_subject_maxima
from results.signals import calculate_student_overall_result, calculate_ranks

print("Running fast batch recalculation with correct denominator scaling...")
results = Result.objects.filter(examination__school_id=63).filter(
    django.db.models.Q(ca_marks__isnull=False) | django.db.models.Q(hw_marks__isnull=False)
).select_related('examination', 'subject', 'student')

to_update = []
exams_students = set()

for r in results:
    wm = r.written_marks or Decimal('0')
    mm = r.mcq_marks or Decimal('0')
    pm = r.practical_marks or Decimal('0')
    ca_val = Decimal(str(r.ca_marks)) if r.ca_marks is not None and str(r.ca_marks).strip() != '' else Decimal('0')
    hw_val = Decimal(str(r.hw_marks)) if r.hw_marks is not None and str(r.hw_marks).strip() != '' else Decimal('0')

    s_cmp = wm + mm + pm

    group = 'six_to_eight'
    try:
        cname = r.examination.classroom.name if r.examination and r.examination.classroom else ''
        if 'six' in cname.lower() or 'seven' in cname.lower() or 'eight' in cname.lower() or 'ষষ্ঠ' in cname or 'সপ্তম' in cname or 'অষ্টম' in cname:
            group = 'six_to_eight'
        elif 'nine' in cname.lower() or 'ten' in cname.lower() or 'নবম' in cname or 'দশম' in cname:
            group = 'nine_ten'
        elif 'primary' in cname.lower() or 'first' in cname.lower() or 'second' in cname.lower() or 'third' in cname.lower() or 'fourth' in cname.lower() or 'fifth' in cname.lower():
            group = 'primary'
    except Exception:
        pass

    school_id = r.examination.school_id if r.examination else None
    sname = r.subject.name if r.subject else ''
    maxima = get_subject_maxima(group, sname, school_id=school_id) or {}
    wm_max = int(maxima.get("written", 0))
    mm_max = int(maxima.get("mcq", 0))
    pm_max = int(maxima.get("practical", 0))

    denom = Decimal(wm_max + mm_max + pm_max) if (wm_max or mm_max or pm_max) else Decimal(r.examination.total_marks if r.examination and r.examination.total_marks else 100)

    exam_denom = float(denom) if denom and denom > 0 else 100.0
    score70 = Decimal(str(round((float(s_cmp) / exam_denom) * 70)))
    r.total_obtained = Decimal(str(round(float(score70 + ca_val + hw_val), 2)))
    percentage = float(r.total_obtained)

    pass_pct = 33.00
    try:
        if r.examination and r.examination.school and getattr(r.examination.school, 'grading_policy', None):
            pass_pct = float(r.examination.school.grading_policy.pass_percentage)
    except Exception:
        pass_pct = 33.00

    if percentage >= 80: r.grade = 'A+'; r.gpa = Decimal('5.00')
    elif percentage >= 70: r.grade = 'A'; r.gpa = Decimal('4.00')
    elif percentage >= 60: r.grade = 'A-'; r.gpa = Decimal('3.50')
    elif percentage >= 50: r.grade = 'B'; r.gpa = Decimal('3.00')
    elif percentage >= 40: r.grade = 'C'; r.gpa = Decimal('2.00')
    elif percentage >= pass_pct: r.grade = 'D'; r.gpa = Decimal('1.00')
    else: r.grade = 'F'; r.gpa = Decimal('0.00')

    pass_threshold = Decimal(str(round(float(denom) * (pass_pct / 100.0))))
    r.is_passed = r.total_obtained >= pass_threshold
    if not r.is_passed:
        r.grade = 'F'
        r.gpa = Decimal('0.00')

    to_update.append(r)
    exams_students.add((r.examination_id, r.student_id))

    if len(to_update) >= 2000:
        Result.objects.bulk_update(to_update, ['total_obtained', 'grade', 'gpa', 'is_passed'])
        to_update = []

if to_update:
    Result.objects.bulk_update(to_update, ['total_obtained', 'grade', 'gpa', 'is_passed'])

print("Recalculating overall results...")
for exam_id, student_id in exams_students:
    try:
        from results.models import Examination
        from academics.models import StudentProfile
        calculate_student_overall_result(Examination.objects.get(pk=exam_id), StudentProfile.objects.get(pk=student_id))
    except Exception:
        pass

print("Recalculating ranks...")
for exam_id in set(e for e, s in exams_students):
    try:
        calculate_ranks(Examination.objects.get(pk=exam_id))
    except Exception:
        pass

print("[SUCCESS] Fast batch recalculation with denom scaling complete!")
