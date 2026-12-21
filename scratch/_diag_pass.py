import os, django, sys, math
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result
from schools.models import SchoolGradingPolicy, SubjectMarkConfig
from results.utils import get_subject_maxima, _class_group

print('==== Schools with pass_percentage != 33 ====')
n = 0
for p in SchoolGradingPolicy.objects.all():
    if float(p.pass_percentage) != 33.0:
        print(f'  school={p.school_id} pass={p.pass_percentage}')
        n += 1
print('  count:', n)

print('==== SubjectMarkConfig distinct combos ====')
combos = {}
for c in SubjectMarkConfig.objects.all():
    key = (c.category, c.written_max, c.mcq_max, c.practical_max, c.full_marks)
    combos[key] = combos.get(key, 0) + 1
for k, v in sorted(combos.items(), key=lambda x: -x[1]):
    print(f'  {k}  x{v}')

print('==== Scan Results for 25->8 / 10->3 cases ====')
print('  total results:', Result.objects.count())

cache = {}
def maxima_for(group, sname, sgroup, school_id):
    k = (group, sname, sgroup, school_id)
    if k not in cache:
        try:
            cache[k] = get_subject_maxima(group, sname, sgroup, school_id=school_id) or {}
        except Exception:
            cache[k] = {}
    return cache[k]

found = 0
scanned = 0
for r in Result.objects.select_related('subject', 'examination', 'examination__classroom', 'student').iterator(chunk_size=2000):
    scanned += 1
    if not r.examination:
        continue
    group = _class_group(getattr(r.examination.classroom, 'name', None))
    if not group:
        continue
    sname = r.subject.name if r.subject else ''
    sgroup = (getattr(r.student, 'student_group', None) or '').lower() or None
    school_id = r.examination.school_id
    mx = maxima_for(group, sname, sgroup, school_id)
    if not mx:
        continue
    wmax = int(mx.get('written', 0) or 0)
    mmax = int(mx.get('mcq', 0) or 0)
    pmax = int(mx.get('practical', 0) or 0)

    pass_pct = 33.0
    try:
        pol = r.examination.school.grading_policy
        pass_pct = float(pol.pass_percentage)
    except Exception:
        pass

    specs = []
    if wmax: specs.append((r.written_marks, wmax, 'w'))
    if mmax: specs.append((r.mcq_marks, mmax, 'm'))
    if pmax: specs.append((r.practical_marks, pmax, 'p'))

    for val, mxv, label in specs:
        if val is None:
            continue
        v = float(val)
        if mxv in (25, 10) and v in (8, 3):
            if (v == 8 and mxv == 25) or (v == 3 and mxv == 10):
                print(f'  [CASE] exam={r.examination_id} {group} subj={sname!r} {label}={v:.0f}/{mxv} is_passed={r.is_passed} grade={r.grade} pass_pct={pass_pct}')
                found += 1
                if found >= 60:
                    break
    if found >= 60:
        print('  ...(stopped)')
        break

print(f'scanned={scanned} found={found}')
