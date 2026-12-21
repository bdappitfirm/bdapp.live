import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Result, StudentOverallResult

qs = StudentProfile.objects.filter(user__first_name__icontains='SIMU') | StudentProfile.objects.filter(user__last_name__icontains='TRIPURA')
print('matched students:', qs.count())
for s in qs.select_related('user', 'classroom', 'section'):
    u = s.user
    print(f'id={s.id} name={u.get_full_name()} user={u.username} class={s.classroom.name if s.classroom else None} sec={s.section.name if s.section else None} roll={s.roll_number}')
