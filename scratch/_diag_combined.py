import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult, Examination
from results.utils import get_subject_maxima

def is_bangla(n):
    l = n.lower()
    return ('বাংলা' in l) or ('bangla' in l)
def is_english(n):
    l = n.lower()
    return ('ইংরেজি' in l) or ('english' in l) or ('ইংরেজী' in l)

def poss(name, group, school_id):
    m = get_subject_maxima(group, name, None, school_id=school_id) or {}
    return int(m.get('written', 0)) + int(m.get('mcq', 0)) + int(m.get('practical', 0)) or 100

group = 'six_to_eight'
exam_ids = list(Examination.objects.filter(classroom__name__icontains='ষষ্ঠ').values_list('id', flat=True)) \
         + list(Examination.objects.filter(classroom__name__icontains='সপ্তম').values_list('id', flat=True)) \
         + list(Examination.objects.filter(classroom__name__icontains='অষ্টম').values_list('id', flat=True))
print('exam_ids:', exam_ids[:10], '...')

count = 0
for exam in Examination.objects.filter(id__in=exam_ids)[:8]:
    sid_school = exam.school_id
    for ov in StudentOverallResult.objects.filter(examination=exam)[:6]:
        stu = ov.student
        rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
        if not rows:
            continue
        school_id = sid_school or stu.school_id
        b = [r for r in rows if is_bangla(r.subject.name)]
        e = [r for r in rows if is_english(r.subject.name)]
        if not (b and e):
            continue

        def sep(mode):
            tot = 0.0
            for r in rows:
                core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
                p = poss(r.subject.name, group, school_id)
                tot += round(core / p * 70)
            return tot

        def comb():
            tot = 0.0
            used = set()
            # bangla combined
            bc = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in b)
            bp = sum(poss(r.subject.name, group, school_id) for r in b)
            tot += round(bc / bp * 70)
            ec = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in e)
            ep = sum(poss(r.subject.name, group, school_id) for r in e)
            tot += round(ec / ep * 70)
            for r in rows:
                if r in b or r in e:
                    continue
                core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
                p = poss(r.subject.name, group, school_id)
                tot += round(core / p * 70)
            return tot

        print('=' * 60)
        print(f'{stu.user.first_name} roll={stu.roll_number} exam={exam.id} {exam.name} class={exam.classroom}')
        print(f'  stored={ov.total_marks_obtained}  sum_rows={sum(float(r.total_obtained or 0) for r in rows)}')
        print(f'  score70_separate={sep("s")}  score70_combined={comb()}  diff={sep("s")-comb()}')
        count += 1
        if count >= 12:
            break
    if count >= 12:
        break
