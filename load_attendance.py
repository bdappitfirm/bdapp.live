import os
import json
from datetime import date
from django.utils.dateparse import parse_datetime
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
import django
django.setup()

from attendance.models import AttendanceRecord

json_path = 'attendance_2026_11_19.json'
with open(json_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"Total records in fixture: {len(data)}")

records = []
for item in data:
    if item['model'] != 'attendance.attendancerecord':
        continue
    fields = item['fields']
    records.append(
        AttendanceRecord(
            id=item['pk'],
            school_id=fields.get('school'),
            student_id=fields.get('student'),
            employee_id=fields.get('employee'),
            date=date.fromisoformat(fields['date']) if fields.get('date') else None,
            present=fields.get('present', True),
            note=fields.get('note', ''),
            taken_by_user_id=fields.get('taken_by_user'),
            taken_by_name=fields.get('taken_by_name', ''),
            device_id=fields.get('device_id'),
            scan_time=parse_datetime(fields['scan_time']) if fields.get('scan_time') else None,
            session=fields.get('session'),
            operator_log=fields.get('operator_log', {}),
        )
    )

print(f"Parsed {len(records)} AttendanceRecord instances. Performing bulk_create...")
AttendanceRecord.objects.bulk_create(records, ignore_conflicts=True, batch_size=500)
print(f"Successfully bulk created attendance records! Total in DB: {AttendanceRecord.objects.count()}")
