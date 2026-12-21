from django.db import migrations


def recalculate_component_aware_totals(apps, schema_editor):
    """প্রতি-বিষয় total_obtained এখন কনফিগ-সচেতন: যে কম্পোনেন্টের (CQ/MCQ/PR) সর্বোচ্চ নম্বর ০
    (অর্থাৎ সেই অংশটি পরীক্ষায় নেই), তার নম্বর মোটে ধরা হয় না — results/models.py Result.save()
    দেখুন।

    আগের সূত্রে হিসাব হওয়া সারিগুলো DB-তে `CQ+MCQ+PR` কাঁচা যোগফল ধরে রেখেছিল, তাই স্কুল-কনফিগে
    ইংরেজি ২য় পত্র লিখিত ১০০ / MCQ ০ থাকলেও ডেটার MCQ নম্বর মোটে যুক্ত হয়ে ১২১ দেখাত (সর্বোচ্চ
    ১০০-এর বেশি)। এখানে সব সারি আবার save() করে canonical মানে আনা হয়, তারপর প্রতিটি পরীক্ষার
    overall result ও মেধাক্রম নতুন করে হিসাব করা হয়, যাতে Class Results / Merit List / Result Card
    তিনটিই একই মোট দেখায়।
    """
    from django.db.models.signals import post_save
    from results import signals as result_signals
    from results.models import Examination, Result
    from academics.models import StudentProfile
    from backend import cache_utils

    # প্রতি সারির save()-এ cache-invalidation receiver প্রতিবার ক্যাশ ভার্সন bump করে, যা
    # Redis-এ একটা নেটওয়ার্ক কল। লাগামহীন সংখ্যক সারিতে এতে মাইগ্রেশন কার্যত অসীম সময় নেয়।
    # মাইগ্রেশন যেহেতু শেষে নিজেই একবার global cache বাতিল করে, তাই লুপের সময় bump() no-op রাখা হয়।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None

    # ভারী post_save হুক (যা প্রতি সারির save()-এ পুরো পরীক্ষার overall আবার হিসাব করে) bulk
    # re-save-এর সময় বন্ধ রাখা হয়; overall গুলো নিচে আলাদা করে একবারে নতুন করে বানানো হয়।
    post_save.disconnect(result_signals.calculate_overall_result_on_save, sender=Result)

    # save() নিজে কয়েকটি সম্পর্ক lazy-load করে এবং get_subject_maxima প্রতি কলে DB-তে
    # SubjectMarkConfig খোঁজে; তাই সম্পর্ক select_related-এ একবারে আনা হয় ও maxima মেমোইজ করা হয়।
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
        qs = Result.objects.all().select_related(
            'subject',
            'student',
            'examination',
            'examination__school',
            'examination__classroom',
            'examination__school__grading_policy',
        )
        for r in qs.iterator(chunk_size=500):
            r.save()
            saved += 1

        print(f"  results re-saved with component-aware totals: {saved}", flush=True)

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
        ('results', '0010_recalculate_canonical_totals'),
    ]

    operations = [
        migrations.RunPython(recalculate_component_aware_totals, noop),
    ]
