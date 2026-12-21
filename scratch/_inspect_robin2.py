"""Diagnostic 2: inspect subjects 375 (গণিত) and 1306 (ইংরেজি প্রথম পত্র) links for school 57."""
import os
import sys
import django

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import Subject, ClassRoom, Section, TeacherAssignment

out = []
def w(*a):
    out.append(' '.join(str(x) for x in a))

w("=== Classrooms of school 57 ===")
for c in ClassRoom.objects.filter(school_id=57).order_by('id'):
    w('  classroom id=%s name=%r' % (c.id, c.name))

w("")
w("=== Sections of school 57 (classroom_id, name) ===")
for s in Section.objects.filter(classroom__school_id=57).select_related('classroom').order_by('classroom_id', 'id'):
    w('  section id=%s classroom_id=%s classroom=%r name=%r' % (s.id, s.classroom_id, s.classroom.name if s.classroom else None, s.name))

for sid in (375, 1306):
    subj = Subject.objects.filter(id=sid).first()
    w("")
    if not subj:
        w("=== Subject %s NOT FOUND ===" % sid)
        continue
    w("=== Subject %s name=%r school_id=%s ===" % (sid, subj.name, subj.school_id))
    w("  classrooms =", list(subj.classrooms.values_list('id', 'name')))
    w("  sections   =", list(subj.sections.values_list('id', 'name')))
    w("  assignments =", list(TeacherAssignment.objects.filter(subject_id=sid).values_list('id', 'teacher_id', 'classroom_id', 'section_id')))

# Simulate the queryset for classroom = সপ্তম শ্রেণী (find its id)
from django.db.models import Q
cls7 = ClassRoom.objects.filter(school_id=57, name__contains='সপ্তম').first()
w("")
w("=== Simulate SubjectViewSet queryset for classroom=%s (%s) ===" % (cls7.id if cls7 else None, cls7.name if cls7 else None))
if cls7:
    qs = Subject.objects.filter(school_id=57)
    qs = qs.filter(Q(classrooms__id=cls7.id) | Q(sections__classroom_id=cls7.id))
    w("  after classroom filter:", sorted(set(qs.values_list('id', 'name'))))
    user_id = 98192
    qs2 = qs.filter(Q(assignments__teacher_id=user_id) | Q(id=375))
    w("  after teacher filter  :", sorted(set(qs2.values_list('id', 'name'))))

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_robin_out2.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('WROTE', len(out), 'lines')
