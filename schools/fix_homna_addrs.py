import os, sys, django

sys.path.append('/var/www/bdapp')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

schools = School.objects.filter(id__in=[790, 793, 795, 796, 797, 798, 810, 816, 817])
for s in schools:
    if 'কুমিল্লা' not in s.address and 'COMILLA' not in s.address and 'CUMILLA' not in s.address:
        s.address = s.address.rstrip('।') + ', হোমনা, কুমিল্লা'
        s.save()
        print('Live Updated Homna Address:', s.id, s.name, '|', s.address)

print('Homna School Addresses Update Completed Successfully!')
