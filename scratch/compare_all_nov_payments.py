import os, sys, django, json

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from fees.models import Payment

payments = Payment.objects.filter(student__school_id=19, payment_date__startswith='2026-11')

data = []
for p in payments:
    data.append({
        'id': p.id,
        'student_id': p.student_id,
        'payment_date': str(p.payment_date),
        'receipt_number': p.receipt_number,
        'due_amount': str(p.due_amount or 0),
        'sports_fee': str(p.sports_fee or 0),
        'admission_fee': str(p.admission_fee or 0),
        'admission_print_fee': str(p.admission_print_fee or 0),
        'cert_reg_fee': str(p.cert_reg_fee or 0),
        'tuition_fee': str(p.tuition_fee or 0),
        'religion_fee': str(p.religion_fee or 0),
        'session_fee': str(p.session_fee or 0),
        'exam_fee': str(p.exam_fee or 0),
        'culture_library_fee': str(p.culture_library_fee or 0),
        'refreshment_poor_fund_fee': str(p.refreshment_poor_fund_fee or 0),
        'misc_fee': str(p.misc_fee or 0),
        'amount': str(p.amount or 0),
        'remarks': getattr(p, 'remarks', '') or ''
    })

out_path = os.path.join(BASE_DIR, 'nov_payments_export.json')
with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print(f"Exported {len(data)} payments for Nov 2026 from local DB to {out_path}")
