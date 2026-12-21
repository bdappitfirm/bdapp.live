import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result

results = Result.objects.filter(examination__school_id=63).filter(
    django.db.models.Q(ca_marks__isnull=False) | django.db.models.Q(hw_marks__isnull=False)
)
print("School 63 CA/HW results count:", results.count())
for r in results:
    r.save()
print("School 63 results recalculated via r.save()!")
