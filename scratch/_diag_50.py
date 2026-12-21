import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result
from results.utils import _class_group, get_subject_maxima
from collections import Counter

for e in Examination.objects.filter(total_marks=50).order_by('-id')[:6]:
    grp = _class_group(getattr(e.classroom, 'name', None))
    print(f"exam={e.id} {e.name!r} class={e.classroom.name!r} total={e.total_marks} pass={e.pass_marks} group={grp} school={e.school_id}")
    # collect maxima seen
    seen = {}
    for r in Result.objects.filter(examination=e).select_related('subject')[:400]:
        mx = get_subject_maxima(grp, r.subject.name, None, school_id=e.school_id)
        key = (r.subject.name, mx.get('written'), mx.get('mcq'), mx.get('practical'))
        seen[key] = seen.get(key, 0) + 1
    for k, v in sorted(seen.items())[:12]:
        print(f"     {k[0]!r:38} w_max={k[1]} m_max={k[2]} p_max={k[3]}  rows={v}")
    print()
