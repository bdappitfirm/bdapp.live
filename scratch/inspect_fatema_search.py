import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from django.db.models import Q

print('== by full name FATEMA + JAHAN ==')
for s in StudentProfile.objects.select_related('user', 'school').filter(
        Q(user__first_name__icontains='fatema') | Q(user__last_name__icontains='jahan')):
    n = s.user.get_full_name()
    if 'jahan' in n.lower() or 'fatema' in n.lower():
        print(s.id, repr(n), 'school', s.school_id, getattr(s.school,'name',None), 'cls', getattr(s.classroom,'name',None), 'roll', s.roll_number, 'grp', s.student_group)

print('\n== by father name contains NASIR ==')
for s in StudentProfile.objects.select_related('user', 'school'):
    if any('nasir' in str(getattr(s, f, '') or '').lower() for f in ['father_name','fathers_name','guardian_name']):
        print(s.id, repr(s.user.get_full_name()), 'school', s.school_id, 'cls', getattr(s.classroom,'name',None), 'roll', s.roll_number)
