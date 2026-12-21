import os
import django
from django.db.models import Q

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result, Examination
from results.signals import calculate_ranks
from schools.models import School

def run():
    print("Recalculating 2026 results with CA or HW marks...")
    schools = School.objects.filter(Q(name__icontains='Shahjalal') | Q(name__icontains='শাহজালাল') | Q(name_en__icontains='Shahjalal'))
    exam_ids = set()
    count = 0
    for sch in schools:
        results = Result.objects.filter(examination__school=sch, examination__year=2026).filter(
            Q(ca_marks__isnull=False) | Q(hw_marks__isnull=False)
        )
        for r in results:
            r.save()
            exam_ids.add(r.examination_id)
            count += 1

    print(f"Successfully re-saved {count} result records.")

    for eid in exam_ids:
        try:
            exam = Examination.objects.get(pk=eid)
            calculate_ranks(exam)
        except Exception as e:
            print(f"Error calculating ranks for exam {eid}: {e}")

    print("[SUCCESS] Fast recalculation complete!")

if __name__ == '__main__':
    run()
