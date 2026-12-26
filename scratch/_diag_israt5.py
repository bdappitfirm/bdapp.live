import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import StudentOverallResult
from django.core.cache import cache
from backend.cache_utils import build_cache_key, get_cache_version

print("direct filter count:", StudentOverallResult.objects.filter(examination_id=1745, student_id=7236).count())
print("filter by school19 exam1745 stud 7236:", StudentOverallResult.objects.filter(examination__school_id=19, examination_id=1745, student_id__in=['7236']).count())
print("ALL rows exam 1745:", StudentOverallResult.objects.filter(examination_id=1745).count())

# try cache
try:
    cache.set('__probe__', 'ok', 30)
    print("cache roundtrip:", cache.get('__probe__'))
except Exception as e:
    print("cache error:", e)

key = build_cache_key('overall-results-list', 19, None, '/api/results/overall/', {'student': '7236', 'examination': '1745'})
print("cache key:", key)
print("cached value:", cache.get(key))
key2 = build_cache_key('overall-results-list', None, None, '/api/results/overall/', {'student': '7236', 'examination': '1745'})
print("cache key2:", key2, "->", cache.get(key2))
print("school19 version:", get_cache_version(19))
