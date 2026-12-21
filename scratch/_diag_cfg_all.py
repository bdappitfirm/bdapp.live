import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import SubjectMarkConfig
from collections import Counter

combos = Counter()
rows = []
for c in SubjectMarkConfig.objects.all():
    combos[(c.written_max, c.mcq_max, c.practical_max)] += 1
    if 25 in (c.written_max, c.mcq_max, c.practical_max) or 10 in (c.written_max, c.mcq_max, c.practical_max):
        rows.append(c)

print('--- distinct (w,m,p) combos ---')
for k, v in sorted(combos.items(), key=lambda x: -x[1]):
    print(f"  w={k[0]} m={k[1]} p={k[2]}  x{v}")

print('\n--- configs containing 25 or 10 ---')
for c in rows[:80]:
    print(f"  school={c.school_id} cat={c.category!r} name={c.subject_name!r} full={c.full_marks} w={c.written_max} m={c.mcq_max} p={c.practical_max}")
print('total such rows:', len(rows))
