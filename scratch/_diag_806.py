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
    l = norm(n).lower()
    return ('বাংলা' in n) or ('bangla' in l)


def is_english(n):
    l = norm(n).lower()
    return ('ইংরেজি' in n) or ('ইংরেজী' in n) or ('english' in l)


qs = StudentOverallResult.objects.filter(total_marks_obtained__gte=798, total_marks_obtained__lte=814).order_by('total_marks_obtained')
print('matches', qs.count())
shown = 0
for ov in qs.select_related('student', 'examination')[:40]:
    stu = ov.student
    exam = ov.examination
    rows = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
    if len(rows) < 5:
        continue
    group = _class_group(getattr(exam.classroom, 'name', None))
    sg = (getattr(stu, 'student_group', None) or '').lower() or None
    school_id = exam.school_id or stu.school_id

    sep = 0.0
    comb = 0.0
    b = [r for r in rows if is_bangla(r.subject.name)]
    e = [r for r in rows if is_english(r.subject.name)]
    for r in rows:
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        sep += round(core / poss(r.subject.name, group, sg, school_id) * 70)
    if b:
        bc = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in b)
        bp = sum(poss(r.subject.name, group, sg, school_id) for r in b)
        comb += round(bc / bp * 70)
    if e:
        ec = sum(float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0) for r in e)
        ep = sum(poss(r.subject.name, group, sg, school_id) for r in e)
        comb += round(ec / ep * 70)
    for r in rows:
        if r in b or r in e:
            continue
        core = float(r.written_marks or 0) + float(r.mcq_marks or 0) + float(r.practical_marks or 0)
        comb += round(core / poss(r.subject.name, group, sg, school_id) * 70)

    sum_rows = sum(float(r.total_obtained or 0) for r in rows)
    print('=' * 74)
    print(f'stu={stu.id} roll={stu.roll_number} exam={exam.id} {exam.name} class={exam.classroom}')
    print(f'  stored={ov.total_marks_obtained}  sum_rows={round(sum_rows,2)}  sep70={sep}  comb70={comb}  diff={sep-comb}')
    for r in rows:
        print(f'    {norm(r.subject.name)[:38]!r:42} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained}')
    shown += 1
    if shown >= 8:
        break
