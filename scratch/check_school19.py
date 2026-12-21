import os, sys, django
sys.path.insert(0, '.')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination

exams = Examination.objects.filter(school_id=19, classroom_id=132)
for ex in exams:
    print(f"Exam ID: {ex.id}, Name: '{ex.name}', type: '{ex.exam_type}', year: {ex.year}")
    res = Result.objects.filter(examination=ex).select_related('subject')
    subj_names = set(r.subject.name for r in res)
    print(f"  Count: {res.count()}")
    for sname in sorted(list(subj_names)):
        cnt = res.filter(subject__name=sname).count()
        print(f"    - {sname}: {cnt} results")
