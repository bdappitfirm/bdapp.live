import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Result

def run():
    print("Properly re-saving all results with CA/HW marks via r.save()...")
    results = Result.objects.filter(
        django.db.models.Q(ca_marks__isnull=False) | django.db.models.Q(hw_marks__isnull=False)
    ).iterator(chunk_size=1000)

    count = 0
    for r in results:
        r.save()
        count += 1
        if count % 1000 == 0:
            print(f"Re-saved {count} results...")

    print(f"[SUCCESS] Successfully re-saved {count} result records!")

if __name__ == '__main__':
    run()
