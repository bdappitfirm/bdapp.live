from django.db import migrations
from django.db.models import Q


def recalculate_canonical_totals(apps, schema_editor):
    """বার্ষিক (annual) পরীক্ষার প্রতি-বিষয় total_obtained এখন একটাই canonical সূত্রে হিসাব হয়:
    `round((CQ+MCQ+PR) × ০.৭০) + CA(সর্বোচ্চ ২০) + CC(সর্বোচ্চ ১০)` — এবং overall ফেল-নিয়ম
    কেবল আবশ্যিক বিষয়ের ভিত্তিতে (results/models.py ও results/signals.py দেখুন)।

    আগের সূত্রে হিসাব হওয়া সারিগুলো DB-তে পুরোনো মান ধরে রেখেছে, তাই Class Results / Merit List /
    Result Card তিনটি ভিন্ন মোট ও ভিন্ন মেধাক্রম দেখাচ্ছিল। এখানে সংশ্লিষ্ট (annual + CA সক্রিয়
    স্কুলের) সারিগুলো আবার save() করে canonical মানে আনা হয়, তারপর প্রতিটি পরীক্ষার overall result
    ও মেধাক্রম নতুন করে হিসাব করা হয়।
    """
    from django.db.models.signals import post_save
    from results import signals as result_signals
    from results.models import Examination, Result
    from academics.models import StudentProfile
    from backend import cache_utils

    # প্রতি সারির save()-এ cache-invalidation receiver প্রতিবার ক্যাশ ভার্সন bump করে, যা
    # Redis-এ একটা নেটওয়ার্ক কল। Redis অনুপলব্ধ থাকলে (বা ধীর হলে) প্রতিটি bump কয়েক সেকেন্ড
    # সময় নেয় — ৩৫ হাজারের বেশি সারিতে এতে মাইগ্রেশন কার্যত অসীম সময় নেয়। মাইগ্রেশন যেহেতু শেষে
    # নিজেই একবার global cache বাতিল করে, তাই ভারী লুপগুলোর সময় bump() গুলো no-op রাখা হয়
    # (এবং শেষে আসল ফাংশন ফিরিয়ে দেওয়া হয়, যাতে final invalidation ঠিকঠাক কাজ করে)।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None

    # যে পরীক্ষাগুলোর হিসাব বদলেছে: বার্ষিক পরীক্ষা, যেসব স্কুল annual result সক্রিয় করেছে।
    exam_ids = list(
        Examination.objects.filter(
            Q(exam_type__iexact='annual')
            | Q(name__icontains='বার্ষিক')
            | Q(name__icontains='annual'),
            school__enable_annual_result=True,
        ).values_list('id', flat=True)
    )

    # ভারী post_save হুক (যা প্রতি সারির save()-এ পুরো পরীক্ষার overall আবার হিসাব করে) bulk
    # re-save-এর সময় বন্ধ রাখা হয়; overall গুলো নিচে আলাদা করে একবারে নতুন করে বানানো হয়।
    post_save.disconnect(result_signals.calculate_overall_result_on_save, sender=Result)

    # প্রতি সারির save() নিজে কয়েকটি সম্পর্ক (examination.school / classroom, student,
    # grading_policy) lazy-load করে এবং get_subject_maxima প্রতি কলে ডেটাবেসে SubjectMarkConfig
    # খোঁজে। ৩৫ হাজারের বেশি সারিতে এতে লাখো অতিরিক্ত কোয়েরি হয়ে মাইগ্রেশন মিনিটের পর মিনিট
    # ধরে চলে (এবং দীর্ঘ লক ধরে রাখে)। তাই সম্পর্কগুলো select_related-এ একবারেই এনে নেওয়া হয়
    # এবং get_subject_maxima-কে মেমোইজ করা হয় (একই school/বিষয়/গ্রুপের জন্য ফলাফল অভিন্ন)।
    from results import models as result_models

    real_get_subject_maxima = result_models.get_subject_maxima
    _maxima_cache = {}

    def _cached_get_subject_maxima(group, subject_name, student_group=None, target_total=None, school_id=None):
        key = (group, subject_name, student_group, target_total, school_id)
        if key not in _maxima_cache:
            _maxima_cache[key] = real_get_subject_maxima(
                group, subject_name, student_group, target_total, school_id
            )
        return _maxima_cache[key]

    saved = 0
    exams = []
    result_models.get_subject_maxima = _cached_get_subject_maxima
    real_calculate_ranks = result_signals.calculate_ranks
    try:
        if exam_ids:
            qs = (
                Result.objects.filter(examination_id__in=exam_ids)
                .select_related(
                    'subject',
                    'student',
                    'examination',
                    'examination__school',
                    'examination__classroom',
                    'examination__school__grading_policy',
                )
            )
            for r in qs.iterator(chunk_size=500):
                r.save()
                saved += 1

        print(f"  results re-saved with canonical totals: {saved}", flush=True)

        # প্রতি ছাত্রের overall হিসাব শেষে calculate_ranks() পুরো পরীক্ষার সবাইকে আবার সাজায়, ফলে
        # বড় পরীক্ষায় কাজটা অহেতুক ভারী হয়। তাই লুপের ভিতরে র্যাংক বন্ধ রেখে প্রতি পরীক্ষার শেষে
        # একবারই র্যাংক হিসাব করা হচ্ছে।
        result_signals.calculate_ranks = lambda examination: None

        pairs = {}
        for exam_id, student_id in (
            Result.objects.values_list('examination_id', 'student_id').distinct().iterator()
        ):
            pairs.setdefault(exam_id, []).append(student_id)

        for exam_id, student_ids in pairs.items():
            examination = Examination.objects.filter(pk=exam_id).first()
            if not examination:
                continue
            exams.append(examination)
            for student in StudentProfile.objects.filter(pk__in=student_ids).iterator():
                try:
                    result_signals.calculate_student_overall_result(examination, student)
                except Exception as exc:  # এক ছাত্রের কারণে ডিপ্লয় যেন না ভাঙে
                    print(f"  [skip] exam={exam_id} student={student.pk}: {exc}", flush=True)

        # সব overall শেষ, এখন প্রতি পরীক্ষার জন্য একবারই র্যাংক হিসাব (ওভাররাইট করা হয়নি)।
        result_signals.calculate_ranks = real_calculate_ranks
        for examination in exams:
            try:
                real_calculate_ranks(examination)
            except Exception as exc:
                print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)
    finally:
        result_models.get_subject_maxima = real_get_subject_maxima
        result_signals.calculate_ranks = real_calculate_ranks
        post_save.connect(result_signals.calculate_overall_result_on_save, sender=Result)
        cache_utils.bump_cache_version = real_bump_cache_version
        cache_utils.bump_global_cache_version = real_bump_global_cache_version

    print(f"  overall results recalculated for {len(exams)} exams", flush=True)

    try:
        # পুরোনো মোট নম্বর / মেধাক্রম ক্যাশে হয়ে থাকলে সেটাও বাতিল করতে হবে
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0009_result_ca_marks_result_hw_marks'),
    ]

    operations = [
        migrations.RunPython(recalculate_canonical_totals, noop),
    ]
