import re

from django.db import migrations

VALID_TYPES = ('half_yearly', 'pre_test', 'annual', 'test', 'model', 'first_term', 'terminal')


def normalize_exam_type(name, current_type):
    """results.models.normalize_db_exam_type-এর একই নিয়ম (মাইগ্রেশন স্বাধীন রাখতে inline)।

    এখানে যোগ হয়েছে: 'প্রান্তিক' (প্রথম/দ্বিতীয় প্রান্তিক) = terminal, এবং সিদ্ধান্ত নেওয়া হয়
    NAME থেকে annual নিয়মের আগে — যাতে legacy ভুল type ('annual') একে ছাপিয়ে না দেয়।
    """
    n = (name or '').lower().strip()
    t = (current_type or '').lower().strip()
    combined = f"{n} {t}".strip()

    if re.search(r'pre[-_\s]?test|প্রাক[-_\s]?নির্বাচনী', combined, re.I):
        return 'pre_test'
    if re.search(r'half[-_\s]?yearly|semi|mid|অর্ধ[-_\s]?বার্ষিক', combined, re.I):
        return 'half_yearly'
    if re.search(r'প্রান্তিক|টার্মিনাল|terminal', n, re.I):
        return 'terminal'
    if re.search(r'annual|final|বার্ষিক', combined, re.I):
        return 'annual'
    if re.search(r'model|মডেল', combined, re.I):
        return 'model'
    if re.search(r'first[-_\s]?term|প্রথম[-_\s]?সাময়িক', combined, re.I):
        return 'first_term'
    if re.search(r'terminal|টার্মিনাল', combined, re.I):
        return 'terminal'
    if re.search(r'test|নির্বাচনী|টেস্ট', combined, re.I):
        return 'test'

    if t in VALID_TYPES:
        return t
    return t or 'test'


def sync_exam_types(apps, schema_editor):
    """প্রতিটি Examination.exam_type কে তার নামের সাথে মিলিয়ে ঠিক করা হয়।

    'দ্বিতীয় প্রান্তিক'-এর মতো terminal পরীক্ষাগুলো ভুলভাবে 'annual' হিসেবে সংরক্ষিত ছিল, ফলে
    Class Results पेजে annual সিলেক্ট করলে terminal পরীক্ষার নম্বরও মিশে যেত।
    """
    Examination = apps.get_model('results', 'Examination')
    to_update = []
    for ex in Examination.objects.all().only('id', 'name', 'exam_type'):
        norm = normalize_exam_type(ex.name, ex.exam_type)
        if norm and norm != ex.exam_type:
            ex.exam_type = norm
            to_update.append(ex)
    if to_update:
        Examination.objects.bulk_update(to_update, ['exam_type'])
        print(f"  exam types normalised: {len(to_update)}", flush=True)


def recalculate_overall_and_ranks(apps, schema_editor):
    """signals.calculate_student_overall_result নিয়ম পরিবর্তনের পর সব overall রো + র্যাংক নতুন করে
    হিসাব করা হয় (প্রাথমিকে আরবি/সংস্কৃত/পালি/সংস্কৃতি এখন main বিষয়, optional নয়)।"""
    from results import signals as result_signals
    from results import utils as result_utils
    from results.models import Examination, Result
    from academics.models import StudentProfile
    from backend import cache_utils

    # get_subject_maxima প্রতি কলে SubjectMarkConfig ডেটাবেজ-কোয়েরি করে; হাজারো ছাত্রে এতে
    # মাইগ্রেশন অসীম সময় নেয়, তাই প্রতি (group, subject, ...) কী-এর ফলাফল মেমোইজ করা হয়।
    real_get_subject_maxima = result_utils.get_subject_maxima
    _maxima_cache = {}

    def _cached_get_subject_maxima(group, subject_name, student_group=None, target_total=None, school_id=None):
        key = (group, subject_name, student_group, target_total, school_id)
        if key not in _maxima_cache:
            _maxima_cache[key] = real_get_subject_maxima(
                group, subject_name, student_group, target_total, school_id
            )
        return _maxima_cache[key]

    pairs = {}
    for exam_id, student_id in (
        Result.objects.values_list('examination_id', 'student_id').distinct().iterator()
    ):
        pairs.setdefault(exam_id, []).append(student_id)

    real_calculate_ranks = result_signals.calculate_ranks
    # calculate_student_overall_result প্রতি ছাত্রেই calculate_ranks() ডাকে, যা পুরো পরীক্ষার
    # সবাইকে আবার সাজায় — বড় পরীক্ষায় এতে অহেতুক ভারী হয়। তাই লুপে র্যাংক বন্ধ রেখে প্রতি
    # পরীক্ষার শেষে একবারই হিসাব করা হয়।
    result_signals.calculate_ranks = lambda examination: None
    result_utils.get_subject_maxima = _cached_get_subject_maxima

    exams = []
    try:
        for exam_id, student_ids in pairs.items():
            examination = Examination.objects.filter(pk=exam_id).first()
            if not examination:
                continue
            exams.append(examination)
            for student in StudentProfile.objects.filter(pk__in=student_ids).iterator():
                try:
                    result_signals.calculate_student_overall_result(examination, student)
                except Exception as exc:
                    print(f"  [skip] exam={exam_id} student={student.pk}: {exc}", flush=True)
    finally:
        result_utils.get_subject_maxima = real_get_subject_maxima
        result_signals.calculate_ranks = real_calculate_ranks
        for examination in exams:
            try:
                real_calculate_ranks(examination)
            except Exception as exc:
                print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)

    print(f"  overall results + ranks recalculated for {len(exams)} exams", flush=True)

    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0019_recalculate_null_ranks'),
    ]

    operations = [
        migrations.RunPython(sync_exam_types, noop),
        migrations.RunPython(recalculate_overall_and_ranks, noop),
    ]
