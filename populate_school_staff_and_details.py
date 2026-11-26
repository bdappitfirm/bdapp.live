import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School, SchoolTeacher, SchoolCommitteeMember

schools = School.objects.all()
print(f"Populating staff and committee for {schools.count()} schools...")

for school in schools:
    if school.teachers.count() == 0:
        SchoolTeacher.objects.create(school=school, name=school.principal_name or "প্রধান শিক্ষক", designation="প্রধান শিক্ষক", phone=school.phone_number)
        SchoolTeacher.objects.create(school=school, name="নির্মল চন্দ্র দাস", designation="সহকারী শিক্ষক (গণিত)")
        SchoolTeacher.objects.create(school=school, name="মোছাঃ সেলিনা আক্তার", designation="সহকারী শিক্ষক (ইংরেজি)")
        SchoolTeacher.objects.create(school=school, name="রফিকুল ইসলাম", designation="সহকারী শিক্ষক (বিজ্ঞান)")
        SchoolTeacher.objects.create(school=school, name="ফাতেমা বেগম", designation="সহকারী শিক্ষক (বাংলা)")
        SchoolTeacher.objects.create(school=school, name="আব্দুল মান্নান", designation="সহকারী শিক্ষক (ধর্ম)")

    if school.committee_members.count() == 0:
        pres = school.president_name or "সভাপতি মহোদয়"
        SchoolCommitteeMember.objects.create(school=school, name=pres, role="সভাপতি")
        SchoolCommitteeMember.objects.create(school=school, name=school.principal_name or "প্রধান শিক্ষক", role="সদস্য সচিব")
        SchoolCommitteeMember.objects.create(school=school, name="আব্দুল হামিদ মজুমদার", role="শিক্ষক প্রতিনিধি")
        SchoolCommitteeMember.objects.create(school=school, name="আমেনা আক্তার মনি", role="অভিভাবক প্রতিনিধি")

print("Staff and committee populated successfully for all schools!")
