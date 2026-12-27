import os, django, sys, json
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.test import Client
from users.models import User

# find a superuser / global admin
admin = User.objects.filter(is_superuser=True).first()
print('admin:', admin, getattr(admin, 'username', None))

c = Client(HTTP_HOST='localhost')
c.force_login(admin)

# Direct Result rows via ORM for exam 1725 student 7002
from results.models import Result
rows = Result.objects.filter(examination_id=1725, student_id=7002).select_related('subject')
print('\n--- ORM rows (exam 1725, student 7002) ---')
for r in rows:
    print(f'  resId={r.id} subjId={r.subject_id} name={r.subject.name!r} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} tot={r.total_obtained}')

# API call as the card page would do
url = '/api/results/results/'
params = {'examination': 1725, 'student': 7002, 'school': 62, 'page_size': 300}
resp = c.get(url, params)
print('\n--- API status ---', resp.status_code)
try:
    data = resp.json()
except Exception as e:
    print('non-json', resp.content[:500]); raise
rows_api = data.get('results', data) if isinstance(data, dict) else data
print('count:', len(rows_api))
for r in rows_api:
    subj = r.get('subject')
    nm = (subj.get('name') if isinstance(subj, dict) else subj) or r.get('subject_name')
    print(f'  id={r.get("id")} subjId={(subj.get("id") if isinstance(subj,dict) else r.get("subject"))} name={nm!r} w={r.get("written_marks")} m={r.get("mcq_marks")} p={r.get("practical_marks")} tot={r.get("total_obtained")} passed={r.get("is_passed")}')
