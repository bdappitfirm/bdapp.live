import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from rest_framework.test import APIRequestFactory
from rest_framework.request import Request
from django.contrib.auth import get_user_model
from results.views import StudentOverallResultViewSet
from users.permissions import get_user_school_id, is_global_admin
User = get_user_model()
su = User.objects.filter(is_superuser=True).first()

rf = APIRequestFactory(HTTP_HOST='localhost')
raw = rf.get('/api/results/overall/', {'student': '7236', 'examination': '1745'})
req = Request(raw)
req.user = su
print("school_id:", get_user_school_id(su, req), "global_admin:", is_global_admin(su))

v = StudentOverallResultViewSet()
v.request = req
v.format_kwarg = None
v.kwargs = {}
qs = v.get_queryset()
print("qs count:", qs.count())
for o in qs:
    print("  ", o.id, o.student_id, o.examination_id, o.rank, o.cgpa, o.grade, o.is_passed)

# Now full list
resp = v.list(req)
print("list status", resp.status_code)
print("data:", resp.data if not hasattr(resp.data, '__len__') or len(str(resp.data)) < 500 else str(resp.data)[:500])
