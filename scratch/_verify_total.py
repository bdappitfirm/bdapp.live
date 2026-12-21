import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group

# যাচাই: ক্লাস রেজাল্ট/মেরিট লিস্টের নতুন (per-paper) মোট == ব্যাকএন্ড stored (রেজাল্ট কার্ড)
# পুরনো combined মোটের সঙ্গে পার্থক্য দেখানো হয়।


def norm(n):
    return ''.join(c for c in (n or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))


def poss(name, group, sg, school_id):
    m = get_subject_maxima(group, name, sg, school_id=school_id) or {}
    return int(m.get('written', 0)) + int(m.get('mcq', 0)) + int(m.get('practical', 0)) or 100


def is_bangla(n):
    return ('বাংলা' in n) or ('bangla' in norm(n).lower())


def is_english(n):
    l = norm(n).lower()
    return ('ইংরেজি' in n) or ('ইংরেজী' in n) or ('english' in l)


def ca_scale(v, combined):
    # ফ্রন্টএন্ড scaleCAMark-এর সরল রূপ (school ca_max=20 ধরে)
    if v is None:
        return None
    try:
        num = float(v)
    except Exception:
        return None
    target = 40 if combined else 20
    if num <= target:
        return round(num)
    exam_max = 100 if not combined else (200 if num > 100 else 100)
    return round((num / exam_max) * target)


def cc_scale(v, combined):
    if v is None:
        return None
    try:
        num = float(v)
    except Exception:
        return None
    target = 20 if combined else 10
    if num <= target:
        return round(num)
    exam_max = 50 if not combined else (100 if num > 50 else (50 if num > 20 else 20))
    return round((num / exam_max) * target)


# ক্লাস ৬-৮ (combined vs per-paper সবচেয়ে বেশি আলাদা হয়)
rows_out = 0
qs = StudentOverallResult.objects.filter(total_marks_obtained__gte=600).order_by('-total_marks_obtained')
for ov in qs.select_related('student', 'examination')[:200]:
    stu, exam = ov.student, ov.examination
    group = _class_group(getattr(exam.classroom, 'name', None))
    if group not in ('six_to_eight', 'six_eight', 'six_ten'):
        continue
    rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
    if len(rows) < 5:
        continue
    sg = (getattr(stu, 'student_group', None) or '').lower() or None
    school_id = exam.school_id or stu.school_id

    b = [r for r in rows if is_bangla(r.subject.name)]
    e = [r for r in rows if is_english(r.subject.name)]
    per = 0.0
    comb = 0.0
    for r in rows:
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        p = poss(r.subject.name, group, sg, school_id)
        ca = ca_scale(r.ca_marks, False) or 0
        hw = cc_scale(r.hw_marks, False) or 0
        per += round(core / p * 70) + ca + hw
    # combined: বাংলা/ইংরেজি দুই পত্র এক ইউনিট
    for subj in (b, e):
        if not subj:
            continue
        core = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in subj)
        pp = sum(poss(r.subject.name, group, sg, school_id) for r in subj)
        ca = sum((ca_scale(r.ca_marks, True) or 0) for r in subj)
        hw = sum((cc_scale(r.hw_marks, True) or 0) for r in subj)
        comb += round(core / pp * 70) + ca + hw
    for r in rows:
        if r in b or r in e:
            continue
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        p = poss(r.subject.name, group, sg, school_id)
        ca = ca_scale(r.ca_marks, False) or 0
        hw = cc_scale(r.hw_marks, False) or 0
        comb += round(core / p * 70) + ca + hw

    print('=' * 70)
    print(f'stu={stu.id} roll={stu.roll_number} exam={exam.id} class={exam.classroom}')
    print(f'  stored(রেজাল্ট কার্ড)={ov.total_marks_obtained}  '
          f'NEW per-paper(ক্লাস রেজাল্ট/মেরিট)={round(per,1)}  OLD combined={round(comb,1)}')
    rows_out += 1
    if rows_out >= 8:
        break
