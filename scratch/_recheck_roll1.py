import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, Examination, StudentOverallResult
from results.utils import get_subject_maxima
from results.utils import _class_group

stu = StudentProfile.objects.filter(section_id=197, roll_number='1').first()
exam = Examination.objects.get(id=1714)
rs = list(Result.objects.filter(examination=exam, student=stu).select_related('subject'))
group = _class_group(getattr(exam.classroom, 'name', None))
print('class group:', group, 'classroom:', exam.classroom.name)

ALT = ['arabic', 'আরবি', 'আরবী', 'sanskrit', 'সংস্কৃত', 'pali', 'পালি', 'culture', 'সংস্কৃতি']

def maxima(name):
    m = get_subject_maxima(group, name, None, school_id=exam.school_id)
    if not m:
        return (100, 0, 0)
    return (int(m.get('written', 0)), int(m.get('mcq', 0)), int(m.get('practical', 0)))

main_raw = 0
main_70 = 0
main_ca = 0
main_cc = 0
print(f'{"subject":34s} {"W":>4s} {"M":>4s} {"P":>4s} {"MW":>4s} {"MM":>4s} {"MP":>4s} {"eff":>4s} {"70":>4s} {"CA":>4s} {"CC":>4s} {"grand":>5s}')
for r in rs:
    name = r.subject.name
    is_alt = any(k in name.lower() for k in ALT)
    mw, mm, mp = maxima(name)
    w = float(r.written_marks or 0)
    m_ = float(r.mcq_marks or 0)
    p = float(r.practical_marks or 0)
    effW = w if mw > 0 else 0
    effM = m_ if mm > 0 else 0
    effP = p if mp > 0 else 0
    eff = effW + effM + effP
    s70 = round(eff * 0.70)
    ca = float(r.ca_marks) if r.ca_marks not in (None, '', '--') else None
    cc = float(r.hw_marks) if r.hw_marks not in (None, '', '--') else None
    caS = round(ca) if ca is not None else 0
    ccS = round(cc) if cc is not None else 0
    grand = round(s70 + caS + ccS)
    tag = 'ALT' if is_alt else ''
    print(f'{name[:34]:34s} {w:>4.0f} {m_:>4.0f} {p:>4.0f} {mw:>4d} {mm:>4d} {mp:>4d} {eff:>4.0f} {s70:>4d} {caS:>4d} {ccS:>4d} {grand:>5d} {tag}')
    if not is_alt:
        main_raw += eff
        main_70 += s70
        main_ca += caS
        main_cc += ccS

print()
print('MAIN (excl alt): raw=', main_raw, '70=', main_70, 'CA=', main_ca, 'CC=', main_cc, '70+CA+CC=', main_70+main_ca+main_cc)
ov = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
print('BACKEND total=', ov.total_marks_obtained, 'possible=', ov.total_marks_possible)
