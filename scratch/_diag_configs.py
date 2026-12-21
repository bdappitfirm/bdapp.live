import os, sys, django
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import ClassRoom, StudentProfile, Subject
from results.models import Result, Examination, StudentOverallResult

CID = 212
SEC = 460
SCHOOL = 57
EXAM = 1715

print('=== SubjectMarkConfig for school', SCHOOL, '===')
try:
    from schools.models import SubjectMarkConfig as SMC1
    for c in SMC1.objects.filter(school_id=SCHOOL):
        print(' ', c.id, getattr(c, 'subject_name', None), 'cat=', getattr(c, 'category', None),
              'full=', getattr(c, 'full_marks', None), 'w=', getattr(c, 'written_max', None),
              'm=', getattr(c, 'mcq_max', None), 'p=', getattr(c, 'practical_max', None))
except Exception as e:
    print('  schools.SubjectMarkConfig err:', e)
try:
    from live_schools_models import SubjectMarkConfig as SMC2
    for c in SMC2.objects.filter(school_id=SCHOOL):
        print('  LIVE', c.id, getattr(c, 'subject_name', None), 'cat=', getattr(c, 'category', None),
              'full=', getattr(c, 'full_marks', None), 'w=', getattr(c, 'written_max', None),
              'm=', getattr(c, 'mcq_max', None), 'p=', getattr(c, 'practical_max', None))
except Exception as e:
    print('  live err:', e)

cls = ClassRoom.objects.filter(id=CID).first()
print('\n=== ClassRoom ===', cls.id, cls.name, 'school', cls.school_id)
print('subjects field:', getattr(cls, 'subjects', None))
try:
    subs = list(cls.subjects.all())
    print('class subjects:')
    for s in subs:
        print('   ', s.id, s.name)
except Exception as e:
    print('subjects m2m err:', e)

print('\n=== Overall results (exam %s) roll1/2/4 ===' % EXAM)
studs = StudentProfile.objects.filter(classroom_id=CID, section_id=SEC, roll_number__in=['1','2','4'])
for s in studs:
    so = StudentOverallResult.objects.filter(student=s, examination_id=EXAM).first()
    print(' roll', s.roll_number, s.id, 'overall=', None if not so else {
        'total': getattr(so, 'total_marks', None) or getattr(so, 'total_obtained', None),
        'gpa': getattr(so, 'gpa', None), 'rank': getattr(so, 'rank', None),
        'pass': getattr(so, 'is_passed', None)})
    if so:
        print('     fields:', [f.name for f in so._meta.fields])
        for f in so._meta.fields:
            print('      ', f.name, '=', getattr(so, f.name))

print('\n=== Section info ===')
from academics.models import Section
sec = Section.objects.filter(id=SEC).first()
print(' section:', sec.id if sec else None, getattr(sec, 'name', None))

print('\n=== All 55 students group/roll ===')
for s in StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'):
    print('  roll', s.roll_number, 'id', s.id, 'group=', repr(s.student_group), 'opt=', getattr(s.optional_subject, 'name', None))
