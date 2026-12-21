import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from academics.models import StudentProfile

exam = Examination.objects.get(id=1717)
for roll in ['1', '5', '8', '3', '7', '16']:
    for stu in StudentProfile.objects.filter(school_id=exam.school_id, classroom=exam.classroom, roll_number=roll):
        ovr = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
        print(f"roll={roll} sid={stu.id} group={stu.student_group!r} sec={getattr(stu.section,'name',None)!r} "
              f"ovrPass={getattr(ovr,'is_passed',None)} fails={getattr(ovr,'failed_subjects_count',None)} list={getattr(ovr,'failed_subjects_list',None)}")
