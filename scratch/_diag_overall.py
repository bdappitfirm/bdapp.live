import os, sys, django
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Subject
from results.models import Result, StudentOverallResult, Examination

CID, SEC = 212, 460
for roll in ('1', '2', '4'):
    s = StudentProfile.objects.filter(classroom_id=CID, section_id=SEC, roll_number=roll).first()
    if not s:
        print('no student roll', roll); continue
    print('\n== roll', roll, s.id, '==')
    for o in StudentOverallResult.objects.filter(student=s, examination_id=1715):
        print('   OVERALL: total=%s cgpa=%s grade=%s passed=%s failed=%s rank=%s/%s' % (
            o.total_marks_obtained, o.cgpa, o.grade, o.is_passed,
            getattr(o, 'failed_subjects_list', None),
            getattr(o, 'rank', None), getattr(o, 'section_rank', None)))
