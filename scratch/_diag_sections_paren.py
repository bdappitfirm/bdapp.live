import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

import re
from academics.models import ClassRoom, Section, StudentProfile

pat = re.compile(r'[\(\（].*[\)\）]')
print('=== sections with parentheses ===')
n = 0
for s in Section.objects.select_related('classroom', 'classroom__school').all():
    if pat.search(s.name or ''):
        n += 1
        cnt = StudentProfile.objects.filter(section=s).count()
        print(f"  sec={s.id} name={s.name!r} class={s.classroom_id} {s.classroom.name!r} school={s.classroom.school_id} {s.classroom.school.name!r} students={cnt}")
print('total paren sections:', n)

print('\n=== schools with a section named exactly X and X (something) ===')
from collections import defaultdict
groups = defaultdict(list)
for s in Section.objects.select_related('classroom').all():
    base = pat.sub('', s.name or '').strip().lower()
    groups[(s.classroom_id, base)].append(s)
for (cr, base), lst in groups.items():
    if len(lst) > 1:
        print(f"  class={cr} base={base!r} -> {[(x.id, x.name) for x in lst]}")
