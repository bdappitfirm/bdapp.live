import re

from django.db import migrations

# প্রথম শ্রেণির পাঠ্যক্রমে 'চিত্রাঙ্কন' একটি বাধ্যতামূলক বিষয়, কিন্তু কিছু স্কুলে এই বিষয়টি
# প্রথম শ্রেণির ClassRoom-এর সাথে লিঙ্ক করা ছিল না (মার্কস ইনপুট ও Class Results-এ দেখা যেত না)।
# এই ডেটা-মাইগ্রেশন ক্যানোনিক্যাল অঙ্কন বিষয়গুলো প্রথম শ্রেণির সাথে যুক্ত করে (idempotent)।
_DRAWING_RE = re.compile(r'চিত্রাঙ্কন|চিত্রাংকন|drawing', re.I)
_FIRST_GRADE_RE = re.compile(r'প্রথম')


def _is_drawing(name):
    return bool(_DRAWING_RE.search(str(name or '')))


def link_drawing_subject(apps, schema_editor):
    ClassRoom = apps.get_model('academics', 'ClassRoom')
    Subject = apps.get_model('academics', 'Subject')

    first_grade_rooms = [
        c for c in ClassRoom.objects.all()
        if _FIRST_GRADE_RE.search(str(c.name or ''))
    ]
    if not first_grade_rooms:
        return

    touched_schools = set()
    for room in first_grade_rooms:
        drawing_subjects = [
            s for s in Subject.objects.filter(school_id=room.school_id)
            if _is_drawing(s.name)
        ]
        for subject in drawing_subjects:
            if not subject.classrooms.filter(id=room.id).exists():
                subject.classrooms.add(room)
                touched_schools.add(room.school_id)

    # M2M পরিবর্তনে post_save সিগন্যাল চলে না, তাই স্কুল-ক্যাশ ম্যানুয়ালি invalidate করা হয়।
    if touched_schools:
        try:
            from backend import cache_utils
            for school_id in touched_schools:
                cache_utils.bump_cache_version(school_id)
        except Exception:
            pass


def unlink_drawing_subject(apps, schema_editor):
    # ডেটা-মাইগ্রেশন — রিভার্স করার দরকার নেই।
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0013_alter_section_unique_together'),
    ]

    operations = [
        migrations.RunPython(link_drawing_subject, unlink_drawing_subject),
    ]
