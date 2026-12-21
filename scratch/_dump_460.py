import os, sys, django, json
sys.path.insert(0, os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import ClassRoom, StudentProfile
from results.models import Result

CID = 212
SEC = 460
SCHOOL = 57
EXAM = 1715
OUT = os.path.join(os.getcwd(), 'scratch', '_dump_460.json')

cls = ClassRoom.objects.filter(id=CID).first()
class_subjects = [
    {'id': s.id, 'name': s.name} for s in cls.subjects.all()
]

configs = []
try:
    from schools.models import SubjectMarkConfig as SMC
    for c in SMC.objects.filter(school_id=SCHOOL):
        configs.append({
            'id': c.id, 'subject_name': getattr(c, 'subject_name', None),
            'category': getattr(c, 'category', None), 'full_marks': getattr(c, 'full_marks', None),
            'written_max': getattr(c, 'written_max', None), 'mcq_max': getattr(c, 'mcq_max', None),
            'practical_max': getattr(c, 'practical_max', None),
        })
except Exception as e:
    print('config err', e)

students = []
for s in StudentProfile.objects.filter(classroom_id=CID, section_id=SEC).order_by('roll_number'):
    rows = []
    for r in Result.objects.filter(student=s, examination_id=EXAM).select_related('subject'):
        rows.append({
            'id': r.id,
            'subject_id': r.subject_id,
            'subject_name': r.subject.name if r.subject else None,
            'written_marks': str(r.written_marks) if r.written_marks is not None else '',
            'mcq_marks': str(r.mcq_marks) if r.mcq_marks is not None else '',
            'practical_marks': str(r.practical_marks) if r.practical_marks is not None else '',
            'ca_marks': str(r.ca_marks) if r.ca_marks is not None else '',
            'hw_marks': str(r.hw_marks) if r.hw_marks is not None else '',
            'total_obtained': float(r.total_obtained or 0),
        })
    students.append({'id': s.id, 'roll': s.roll_number, 'group': s.student_group or '', 'rows': rows})

data = {
    'school': SCHOOL, 'classroom': CID, 'section': SEC, 'exam': EXAM,
    'class_name': cls.name,
    'class_subjects': class_subjects,
    'configs': configs,
    'students': students,
}
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=1)
print('wrote', OUT, 'students:', len(students), 'subjects:', len(class_subjects), 'configs:', len(configs))
