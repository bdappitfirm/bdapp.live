import os, django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from fees.models import Payment

count = Payment.objects.filter(student__school_id=19, payment_date='2026-11-25').count()
payments = Payment.objects.filter(student__school_id=19, payment_date='2026-11-25')
total = sum(p.amount for p in payments)

print(f"LIVE VPS DB 2026-11-25: count={count}, total={total}")
