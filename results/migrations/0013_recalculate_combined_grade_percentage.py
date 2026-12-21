from django.db import migrations


def recalculate_combined_grade_percentage(apps, schema_editor):
    """সম্মিলিত বিষয়ে (বাংলা/ইংরেজি ১ম+২য় = ২০০) গ্রেড/জিপিএ ভুলভাবে A+ হয়ে যাচ্ছিল।

    আগের Result.save()-এ annual+CA/CC পরীক্ষায় percentage সরাসরি total_obtained ধরে নেওয়া হতো।
    সাধারণ বিষয়ে total_obtained-এর পূর্ণমান ১০০ হওয়ায় এটা ঠিক ছিল, কিন্তু সম্মিলিত বিষয়ে পূর্ণমান
    ২০০ — তাই ১৪১ (২০০-এর মধ্যে, ≈৭১%) ডেটাও ৮০+ ধরে 'A+' হয়ে যেত। এখন percentage সবসময় TOTAL-এর
    প্রকৃত পূর্ণমান (৭০% অংশ + CA cap ২০ + CC cap ১০) দিয়ে হিসাব হয় (results/models.py দেখুন)।

    পুরনো নিয়মে সেভ হওয়া সারিগুলো এখনো ভুল গ্রেড বহন করছে, তাই সব সারি আবার save() করে canonical মানে
    আনা হয়; তারপর প্রতিটি পরীক্ষার overall result ও মেধাক্রম নতুন করে হিসাব করা হয়, যাতে Class Results /
    Merit List / Result Card তিনটিই একই (সঠিক) গ্রেড দেখায়।
    """
    from django.db.models.signals import post_save
    from results import signals as result_signals
    from results.models import Examination, Result
    from academics.models import StudentProfile
    from backend import cache_utils

    # প্রতি সারির save()-এ cache-invalidation receiver বারবার ক্যাশ ভার্সন bump করে (Redis নেটওয়ার্ক
    # কল)। মাইগ্রেশন শেষে নিজেই একবার global cache বাতিল করে, তাই লুপের সময় bump() no-op রাখা হয়।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None

    # ভারী post_save হুক (প্রতি সারির save()-এ পুরো পরীক্ষার overall আবার হিসাব করে) লুপে বন্ধ;
    # overall গুলো নিচে আলাদা করে একবারে নতুন করে বানানো হয়।
    post_save.disconnect(result_signals.calculate_overall_result_on_save, sender=Result)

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

        print(f"  results re-saved with combined-subject grade scaling: {saved}", flush=True)

        # প্রতি ছাত্রের overall হিসাব শেষে calculate_ranks() পুরো পরীক্ষার সবাইকে আবার সাজায়; তাই
        # লুপের ভিতরে র‍্যাংক বন্ধ রেখে প্রতি পরীক্ষার শেষে একবারই র‍্যাংক হিসাব করা হয়।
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
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0012_recalculate_never_fail_grades'),
    ]

    operations = [
        migrations.RunPython(recalculate_combined_grade_percentage, noop),
    ]
