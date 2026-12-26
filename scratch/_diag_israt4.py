import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from rest_framework.test import APIClient
from django.contrib.auth import get_user_model
from academics.models import StudentProfile
from results.models import Examination
User = get_user_model()

su = User.objects.filter(is_superuser=True).first()
print("superuser:", su, getattr(su, 'username', None))

stu = StudentProfile.objects.get(id=7236)
exam = Examination.objects.get(id=1745)
print("student:", stu.user.get_full_name(), "classroom", stu.classroom_id, "section", stu.section_id, "school", stu.school_id)
print("exam:", exam.id, exam.exam_type, exam.year, exam.classroom_id)

c = APIClient()
c.force_authenticate(user=su)
c.defaults['HTTP_HOST'] = 'localhost'

print("\n--- combined_rank_list_by_exam_type (section='') ---")
r = c.get('/api/results/overall/combined_rank_list_by_exam_type/', {
    'exam_type': 'annual', 'classroom': stu.classroom_id, 'section': '', 'school': stu.school_id, 'year': exam.year, 'page_size': 2000})
print("status", r.status_code)
print("CT", r['Content-Type'])
print(r.content[:800])
import json as _json
try:
    data = r.json()
except Exception:
    data = None
lst = data if isinstance(data, list) else (data.get('results', []) if isinstance(data, dict) else [])
print("count", len(lst))
for o in lst[:5]:
    print("   ", o.get('student', {}).get('id'), "rank=", o.get('rank'), "new_roll=", o.get('new_roll'), "cgpa=", o.get('cgpa'), "grade=", o.get('grade'),
          "exam=", (o.get('examination') or {}).get('id'), (o.get('examination') or {}).get('exam_type'), "sec=", (o.get('student') or {}).get('section'))

print("\n--- combined with section=696 ---")
r = c.get('/api/results/overall/combined_rank_list_by_exam_type/', {
    'exam_type': 'annual', 'classroom': stu.classroom_id, 'section': 696, 'school': stu.school_id, 'year': exam.year, 'page_size': 2000})
print("status", r.status_code, "count", len(r.json() if isinstance(r.json(), list) else r.json().get('results', [])))

print("\n--- /api/results/overall/?student=7236&examination=1745 ---")
r = c.get('/api/results/overall/', {'student': stu.id, 'examination': exam.id})
print("status", r.status_code)
print("CT", r['Content-Type'])
print(r.content[:600])
d = r.json() if r['Content-Type'].startswith('application/json') else None
lst = d if isinstance(d, list) else (d.get('results', []) if isinstance(d, dict) else [])
print("total:", len(lst))
for row in lst:
    print("   ", row.get('student', {}).get('id'), "rank=", row.get('rank'), "cgpa=", row.get('cgpa'), "grade=", row.get('grade'))
