"""Diagnostic: inspect teacher 'রবিন' teacher assignments & subject visibility."""
import os
import sys
import django

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.contrib.auth import get_user_model
from schools.models import School
from academics.models import Subject, TeacherAssignment

User = get_user_model()

out = []
def w(*a):
    out.append(' '.join(str(x) for x in a))

w("=== Users with 'রবিন' / 'robin' ===")
for u in User.objects.all():
    hay = ' '.join([str(u.username or ''), str(u.first_name or ''), str(u.last_name or ''),
                    str(getattr(u, 'first_name_en', '') or ''), str(getattr(u, 'last_name_en', '') or '')])
    if 'রবিন' in hay or 'রবীন' in hay or 'robin' in hay.lower():
        prof = getattr(u, 'profile', None)
        w('user_id=%s username=%s name=%s %s | role=%s | designation=%s | school_id=%s | assigned_subject=%s | school=%s' % (
            u.id, u.username, u.first_name, u.last_name,
            getattr(prof, 'role', None), getattr(prof, 'designation', None),
            getattr(prof, 'school_id', None), getattr(prof, 'assigned_subject_id', None),
            getattr(getattr(prof, 'school', None), 'name', None)))

w("")
w("=== Assignments for those users ===")
for u in User.objects.all():
    hay = ' '.join([str(u.username or ''), str(u.first_name or ''), str(u.last_name or ''),
                    str(getattr(u, 'first_name_en', '') or ''), str(getattr(u, 'last_name_en', '') or '')])
    if 'রবিন' in hay or 'রবীন' in hay or 'robin' in hay.lower():
        w('--- user %s %s ---' % (u.id, u.username))
        for a in TeacherAssignment.objects.filter(teacher=u).select_related('subject', 'classroom', 'section'):
            w('  assignment id=%s subject=%r subject_id=%s classroom=%r section=%r' % (
                a.id, a.subject.name if a.subject else None, a.subject_id,
                a.classroom.name if a.classroom else None,
                a.section.name if a.section else None))

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '_robin_out.txt'), 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('WROTE', len(out), 'lines')
