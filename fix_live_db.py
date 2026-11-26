import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School
s = School.objects.get(pk=63)
s.name = 'হযরত শাহজালাল উচ্চ বিদ্যালয়'
s.name_en = 'HAZRAT SHAHJALAL HIGH SCHOOL'
s.address = 'পিংড়া, মাস্টার বাজার, মতলব দক্ষিণ, চাঁদপুর।'
s.principal_name = 'মোঃ নাসির উদ্দিন তপদার'
s.save()
print('Live VPS School 63 fixed successfully!')
