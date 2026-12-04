import os
import sys

sys.path.insert(0, 'F:/bdedubd')
sys.path.insert(0, 'F:/bdedubd/backend')

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'settings')
try:
    import django
    django.setup()
    from schools.models import School

    s = School.objects.filter(id=35848).first()
    if s:
        print("ID:", s.id)
        print("Name:", s.name)
        print("--- All School Fields ---")
        for f in s._meta.fields:
            print(f"{f.name}: {getattr(s, f.name)}")
    else:
        print("School not found with ID 35848")
except Exception as e:
    print("Error:", e)
    # Let's fallback to checking sqlite database directly if django setup has environment/venerable issues
