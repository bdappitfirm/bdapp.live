import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from academics.models import ClassRoom, StudentProfile
from collections import defaultdict

exam = Examination.objects.get(id=1714)
cls = ClassRoom.objects.filter(id=exam.classroom_id).first()
print('Exam', exam.id, exam.name, 'class=', getattr(cls, 'name', None), 'school=', exam.school_id)

# overall rows (only existing columns)
rows = list(StudentOverallResult.objects.filter(examination=exam).values(
    'student_id', 'total_marks_obtained', 'cgpa', 'rank', 'new_roll', 'failed_subjects_count'))
print('\nOverall rows:', len(rows))
secmap = {}
for s in StudentProfile.objects.filter(id__in=[r['student_id'] for r in rows]).values('id', 'roll_number', 'section_id'):
    secmap[s['id']] = (s['roll_number'], s['section_id'])
secs = defaultdict(int)
for r in rows:
    roll, sec = secmap.get(r['student_id'], ('?', '?'))
    secs[sec] += 1
print('rows per section:', dict(secs))
for r in sorted(rows, key=lambda x: (str(secmap.get(x['student_id'], ('?','?'))[1]), str(secmap.get(x['student_id'], ('',''))[0]))):
    roll, sec = secmap.get(r['student_id'], ('?', '?'))
    print(f"  sec={sec} roll={str(roll):>3} total={r['total_marks_obtained']} cgpa={r['cgpa']} rank={r['rank']} new_roll={r['new_roll']} fails={r['failed_subjects_count']}")

# new_roll অবশ্যই প্রতি শাখায় ইউনিক ১..N হতে হবে
bysec = defaultdict(list)
for r in rows:
    bysec[secmap.get(r['student_id'], ('?', '?'))[1]].append(r['new_roll'])
print('\nnew_roll uniqueness per section:')
ok = True
for sec, nrs in sorted(bysec.items(), key=lambda kv: str(kv[0])):
    dups = [n for n in set(nrs) if nrs.count(n) > 1]
    expected = list(range(1, len(nrs) + 1))
    complete = sorted(nrs) == expected
    if dups or not complete:
        ok = False
    print(f"  sec={sec} count={len(nrs)} unique={len(set(nrs))} dups={dups} covers_1..N={complete}")
print('ALL SECTIONS UNIQUE 1..N:', ok)

print('\nSubjects: with_marks / total_rows')
agg = defaultdict(lambda: [0, 0])
for r in Result.objects.filter(examination=exam).select_related('subject'):
    n = r.subject.name
    has = (r.written_marks or 0) > 0 or (r.mcq_marks or 0) > 0 or (r.practical_marks or 0) > 0
    agg[n][1] += 1
    if has:
        agg[n][0] += 1
for n, (has, tot) in sorted(agg.items()):
    flag = '' if has > 0 else '   <<< NO MARKS'
    print(f"  {n!r}: {has}/{tot}{flag}")
