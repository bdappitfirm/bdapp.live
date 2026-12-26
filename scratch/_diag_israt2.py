import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Section, ClassRoom, Subject
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group, get_canonical_subject_key
from django.db.models import Q

print("### Search father_name MASUD / AIRIN")
qs = StudentProfile.objects.select_related('user', 'classroom', 'section', 'school').filter(
    Q(father_name__icontains='MASUD') | Q(father_name_en__icontains='MASUD') |
    Q(mother_name__icontains='AIRIN') | Q(mother_name_en__icontains='AIRIN')
)
for stu in qs[:80]:
    print(stu.id, stu.user.get_full_name() if stu.user else '', getattr(stu.classroom,'name',None),
          getattr(stu.section,'name',None), getattr(stu.school,'name',None),
          "father=", stu.father_name, "| mother=", stu.mother_name, "| roll=", stu.roll_number)
