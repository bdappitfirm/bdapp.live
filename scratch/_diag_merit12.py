import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, StudentOverallResult
from results.signals import calculate_ranks

exam = Examination.objects.get(id=1718)
calculate_ranks(exam)
print('recalculated exam', exam.id, exam.name)

rows = list(StudentOverallResult.objects.filter(examination=exam).select_related('student__user', 'student__section'))

def base(n):
    import re
    return re.sub(r'\s*[\(\（][^\)\）]*[\)\）]\s*', '', str(n or '')).strip().lower()

groups = {}
for r in rows:
    groups.setdefault(base(r.student.section.name if r.student.section_id else ''), []).append(r)

for g in ('গ',):
    lst = sorted(groups[g], key=lambda x: (x.rank or 0, x.new_roll or 0))
    print(f'\n########## logical section {g!r}  count={len(lst)}')
    for r in lst:
        u = r.student.user
        nm = f"{getattr(u,'first_name','')} {getattr(u,'last_name','')}".strip()
        print(f"  sec={r.student.section.name!r:>12} roll={str(r.student.roll_number):>4} total={r.total_marks_obtained:>7} rank={r.rank:>4} new_roll={r.new_roll:>4} fails={r.failed_subjects_count}  {nm}")

# uniqueness check: new_roll unique within logical group?
for g, lst in groups.items():
    nrs = [r.new_roll for r in lst]
    assert len(nrs) == len(set(nrs)), f'DUPLICATE new_roll in {g}: {sorted(nrs)}'
print('\nnew_roll uniqueness per logical section: OK')
