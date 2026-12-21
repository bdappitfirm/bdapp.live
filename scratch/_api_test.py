"""Replicate the bulk-dialog subject API call as the teacher, using DRF test client."""
import os
import sys
import django

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.conf import settings
settings.ALLOWED_HOSTS = ['*']
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()
teacher = User.objects.get(id=98192)
print('teacher', teacher.username, 'school', teacher.profile.school_id)

c = APIClient()
c.force_authenticate(user=teacher)

for cid in (212, 209, 210, 211, 208):
    r = c.get('/api/academics/subjects/', {'classroom': cid, 'school': 57})
    try:
        data = r.json()
    except Exception:
        data = r.content[:200]
    if isinstance(data, dict):
        items = data.get('results', data)
    else:
        items = data
    names = [(it.get('id'), it.get('name')) for it in items] if isinstance(items, list) else items
    print('classroom', cid, '-> status', r.status_code, 'count', len(names) if isinstance(names, list) else '?', names)

# also without school param
r = c.get('/api/academics/subjects/', {'classroom': 212})
data = r.json()
items = data.get('results', data) if isinstance(data, dict) else data
print('no-school classroom 212 ->', r.status_code, [(it.get('id'), it.get('name')) for it in items])
