import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result

rows = Result.objects.filter(ca_marks='30', hw_marks='14').select_related('subject', 'student__user', 'student__school', 'examination')
print('count', rows.count())
for r in rows[:40]:
    print(r.examination_id, r.examination.name, '|', getattr(r.student.school,"name",None), '|', r.student.user.get_full_name(), 'cls', getattr(r.student.classroom,'name',None), 'roll', r.student.roll_number, '|', r.subject.name, 'w', r.written_marks, 'm', r.mcq_marks, 'tot', r.total_obtained, r.grade)
