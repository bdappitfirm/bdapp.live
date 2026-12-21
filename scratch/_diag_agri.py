import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result
from results.utils import get_subject_maxima, _class_group

targets = [('কৃষি শিক্ষা', 25), ('উচ্চতর গণিত', 25), ('তথ্য ও যোগাযোগ প্রযুক্তি', 25), ('পদার্থবিজ্ঞান', 25), ('রসায়ন', 25)]
shown = 0
for r in Result.objects.select_related('subject', 'examination', 'examination__classroom', 'student').iterator(chunk_size=2000):
    sn = r.subject.name if r.subject else ''
    if sn != 'কৃষি শিক্ষা':
        continue
    if r.mcq_marks is None or float(r.mcq_marks) != 8:
        continue
    ex = r.examination
    group = _class_group(getattr(ex.classroom, 'name', None))
    if group != 'nine_ten':
        continue
    mx = get_subject_maxima(group, sn, None, school_id=ex.school_id) or {}
    denom = sum(int(mx.get(k, 0) or 0) for k in ('written', 'mcq', 'practical')) or 100
    thr = round(denom * 0.33)
    comp_w = round(int(mx.get('written', 0) or 0) * 0.33)
    print(f'exam={ex.id} school={ex.school_id} subj={sn!r} mx={mx} denom={denom} thr={thr} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained} is_passed={r.is_passed} grade={r.grade} wcomp_thr={comp_w}')
    shown += 1
    if shown >= 25:
        break
print('shown', shown)
