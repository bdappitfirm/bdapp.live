import os, django, sys
from collections import Counter
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination

c = Counter()
for e in Examination.objects.all().only('total_marks', 'pass_marks'):
    c[(str(e.total_marks), str(e.pass_marks))] += 1
for k, v in sorted(c.items(), key=lambda x: -x[1])[:40]:
    print(f"total={k[0]:>8} pass={k[1]:>8}  count={v}")
print('exams:', sum(c.values()))
