import os, sys, django, json
from decimal import Decimal

BASE_DIR = '/var/www/bdapp'
sys.path.insert(0, BASE_DIR)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from fees.models import Payment

json_path = '/var/www/bdapp/nov_payments_export.json'
if not os.path.exists(json_path):
    print(f"Export file {json_path} not found!")
    sys.exit(1)

with open(json_path, 'r', encoding='utf-8') as f:
    payments_data = json.load(f)

created_count = 0
updated_count = 0

for item in payments_data:
    receipt = item['receipt_number']
    s_id = item['student_id']
    p_date = item['payment_date']

    pay_obj, created = Payment.objects.get_or_create(
        student_id=s_id,
        payment_date=p_date,
        receipt_number=receipt,
        defaults={
            'due_amount': Decimal(item['due_amount']),
            'sports_fee': Decimal(item['sports_fee']),
            'admission_fee': Decimal(item['admission_fee']),
            'admission_print_fee': Decimal(item['admission_print_fee']),
            'cert_reg_fee': Decimal(item['cert_reg_fee']),
            'tuition_fee': Decimal(item['tuition_fee']),
            'religion_fee': Decimal(item['religion_fee']),
            'session_fee': Decimal(item['session_fee']),
            'exam_fee': Decimal(item['exam_fee']),
            'culture_library_fee': Decimal(item['culture_library_fee']),
            'refreshment_poor_fund_fee': Decimal(item['refreshment_poor_fund_fee']),
            'misc_fee': Decimal(item['misc_fee']),
            'amount': Decimal(item['amount'])
        }
    )

    if created:
        created_count += 1
    else:
        # Update values if needed
        pay_obj.due_amount = Decimal(item['due_amount'])
        pay_obj.sports_fee = Decimal(item['sports_fee'])
        pay_obj.admission_fee = Decimal(item['admission_fee'])
        pay_obj.admission_print_fee = Decimal(item['admission_print_fee'])
        pay_obj.cert_reg_fee = Decimal(item['cert_reg_fee'])
        pay_obj.tuition_fee = Decimal(item['tuition_fee'])
        pay_obj.religion_fee = Decimal(item['religion_fee'])
        pay_obj.session_fee = Decimal(item['session_fee'])
        pay_obj.exam_fee = Decimal(item['exam_fee'])
        pay_obj.culture_library_fee = Decimal(item['culture_library_fee'])
        pay_obj.refreshment_poor_fund_fee = Decimal(item['refreshment_poor_fund_fee'])
        pay_obj.misc_fee = Decimal(item['misc_fee'])
        pay_obj.amount = Decimal(item['amount'])
        pay_obj.save()
        updated_count += 1

print(f"SUCCESS: Synchronized {len(payments_data)} payments to LIVE DB. Created: {created_count}, Updated: {updated_count}")
