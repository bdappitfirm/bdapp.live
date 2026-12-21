import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group


def norm(n):
    return ''.join(c for c in (n or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))


def poss(name, group, sg, school_id):
    m = get_subject_maxima(group, name, sg, school_id=school_id) or {}
    return int(m.get('written', 0)) + int(m.get('mcq', 0)) + int(m.get('practical', 0)) or 100


def is_bangla(n):
    return 'বাংলা' in n


def is_english(n):
    l = norm(n).lower()
    return 'ইংরেজি' in n or 'ইংরেজী' in n or 'english' in l


def is_opt(n):
    l = norm(n).lower()
    return 'higher' in l or 'উচ্চতর' in n or 'agriculture' in l or 'কৃষি' in n or 'home' in l or 'গার্হস্থ্য' in n


def ca_scale(v, combined):
    try:
        num = float(v)
    except Exception:
        return 0
    target = 40 if combined else 20
    if num <= target:
        return round(num)
    exam_max = 200 if combined and num > 100 else 100
    return round((num / exam_max) * target)


def cc_scale(v, combined):
    try:
        num = float(v)
    except Exception:
        return 0
    target = 20 if combined else 10
    if num <= target:
        return round(num)
    exam_max = 100 if combined else 50
    return round((num / exam_max) * target)


rows_out = []
for ov in StudentOverallResult.objects.select_related('student', 'examination',
                                                      'examination__classroom').all().iterator():
    exam, stu = ov.examination, ov.student
    group = _class_group(getattr(exam.classroom, 'name', None))
    if group != 'six_to_eight':
        continue
    rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
    if len(rows) < 5:
        continue
    sg = (getattr(stu, 'student_group', None) or '').lower() or None
    school_id = exam.school_id or stu.school_id

    b = [r for r in rows if is_bangla(r.subject.name)]
    e = [r for r in rows if is_english(r.subject.name)]

    per = 0.0
    cellsum = 0.0
    for r in rows:
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        p = poss(r.subject.name, group, sg, school_id)
        per += round(core / p * 70) + ca_scale(r.ca_marks, False) + cc_scale(r.hw_marks, False)
        cellsum += float(r.total_obtained or 0)

    comb = 0.0
    for subj in (b, e):
        if not subj:
            continue
        core = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in subj)
        pp = sum(poss(r.subject.name, group, sg, school_id) for r in subj)
        combined = pp >= 200
        comb += (round(core / pp * 70) + ca_scale(sum(float(r.ca_marks or 0) for r in subj), combined)
                 + cc_scale(sum(float(r.hw_marks or 0) for r in subj), combined))
    for r in rows:
        if r in b or r in e:
            continue
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        p = poss(r.subject.name, group, sg, school_id)
        contrib = round(core / p * 70) + ca_scale(r.ca_marks, False) + cc_scale(r.hw_marks, False)
        if is_opt(r.subject.name):
            contrib = max(0, contrib - 0.4 * p)
        comb += contrib

    stored = float(ov.total_marks_obtained or 0)
    rows_out.append((stu.id, stu.roll_number, exam.id, str(exam.classroom), stored, per, comb, cellsum))

# closest to 806 (new) / 726 (old)
by_new = sorted(rows_out, key=lambda x: abs(x[5] - 806))[:6]
by_old = sorted(rows_out, key=lambda x: abs(x[6] - 726))[:6]
by_stored = sorted(rows_out, key=lambda x: abs(x[4] - 806))[:6]

print('=== six_to_eight total rows:', len(rows_out))
print('--- closest NEW per-paper to 806 ---')
for x in by_new:
    print(f'  stu={x[0]} roll={x[1]} exam={x[2]} stored={x[4]:.1f} NEWper={x[5]:.1f} OLDcomb={x[6]:.1f} cellsum={x[7]:.1f}')
print('--- closest OLD combined to 726 ---')
for x in by_old:
    print(f'  stu={x[0]} roll={x[1]} exam={x[2]} stored={x[4]:.1f} NEWper={x[5]:.1f} OLDcomb={x[6]:.1f} cellsum={x[7]:.1f}')
print('--- closest STORED to 806 ---')
for x in by_stored:
    print(f'  stu={x[0]} roll={x[1]} exam={x[2]} stored={x[4]:.1f} NEWper={x[5]:.1f} OLDcomb={x[6]:.1f} cellsum={x[7]:.1f}')
