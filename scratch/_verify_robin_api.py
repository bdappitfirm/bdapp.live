from django.conf import settings
settings.ALLOWED_HOSTS = ['*']

from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from academics.models import Subject, TeacherAssignment
from results.models import Result

u = get_user_model().objects.get(id=98192)
print("user:", u.username)
print("assignments:", list(
    TeacherAssignment.objects.filter(teacher=u).values_list('id', 'subject_id', 'classroom_id', 'section_id')
))
print("subject 1682 still exists:", Subject.objects.filter(id=1682).exists())

client = APIClient()
client.force_authenticate(user=u)
for cid, sid in [(212, 201), (209, 198), (210, None)]:
    params = {'classroom': cid}
    if sid:
        params['section'] = sid
    r = client.get('/api/academics/subjects/', params)
    data = r.data if isinstance(r.data, list) else r.data.get('results', [])
    print(f"class={cid} section={sid} status={r.status_code} -> {[s.get('name') for s in data]}")

r1306 = Result.objects.filter(subject_id=1306, examination_id=1716)
print("subject1306 exam1716 rows:", r1306.count(),
      "with written marks:", r1306.exclude(written_marks=None).count())
