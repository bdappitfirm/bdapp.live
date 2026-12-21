from django.db import migrations


def recalculate_pass_grade_min_d(apps, schema_editor):
    """পাস করা বিষয়ে গ্রেড ভুলভাবে 'F'/GPA ০.০০ দেখাচ্ছিল (যেমন ২৫-এর মধ্যে ৮, ৫০-এর মধ্যে ১৬ = ৩২%)।

    pass_threshold = round(max × 33%) (২৫ → ৮, ১০ → ৩, ৫০ → ১৬) — তাই ৮/২৫, ৩/১০ পাস। কিন্তু গ্রেড
    শতকরা (৩২% < ৩৩%) দিয়ে হিসাব হওয়ায় is_passed=True হলেও grade='F', gpa=0.00 সেভ হয়ে থাকত।
    এর ফলে Result Card / Merit List / Class Results-এ পাস করা শিক্ষার্থীও 'F' এবং মোট GPA ০.০০
    দেখাত, আর গ্রুপ-বিষয়ে (পদার্থ/রসায়ন/জীববিজ্ঞান) ফেল ঠিকভাবে গণনা হচ্ছিল না।

    এখন Result.save()-এ পাস মানেই সর্বনিম্ন গ্রেড 'D' (GPA ১.০০)। পুরনো সারিগুলো এখনো ভুল গ্রেড বহন
    করছে, তাই সব সারি আবার save() করে canonical মানে আনা হয়; তারপর প্রতিটি পরীক্ষার overall result ও
    মেধাক্রম নতুন করে হিসাব করা হয় — যাতে পাস করা শিক্ষার্থী সর্বত্র পাশ, ফেল করা শিক্ষার্থী GPA ০.০০
    নিয়ে সঠিক মেধাক্রমে দেখায়।
    """
    from django.db import transaction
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

    def _new_roll_column_exists():
        # 0015-এ new_roll ফিল্ড যোগ হওয়ার আগে ওই কলামটি DB-তে থাকে না; তখন StudentOverallResult-এর
        # যেকোনো কুয়েরি ব্যর্থ হয়। savepoint দিয়ে ভেঙে পড়া ঠেকানো গেলেও লগ ভরে যেত ও ধীর হতো, তাই
        # কলাম না থাকলে overall/র্যাংক পুনঃহিসাব এড়িয়ে যাই — 0015 নিজে new_roll backfill করে এবং
        # 0016 পুরো overall আবার হিসাব করে দেয়।
        try:
            with transaction.atomic():
                result_models.StudentOverallResult.objects.values_list('new_roll', flat=True).first()
            return True
        except Exception:
            return False

    saved = 0
    fixed = 0
    exams = []
    result_models.get_subject_maxima = _cached_get_subject_maxima
    real_calculate_ranks = result_signals.calculate_ranks
    has_new_roll = _new_roll_column_exists()
    if not has_new_roll:
        print("  [info] new_roll column not present yet; overall/rank recalc deferred to migration 0016", flush=True)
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
            was_bad = (r.is_passed and r.grade == 'F')
            r.save()
            saved += 1
            if was_bad and r.grade != 'F':
                fixed += 1

        print(f"  results re-saved with pass->min-D grade: {saved} (fixed {fixed} pass-but-F rows)", flush=True)

        # প্রতি ছাত্রের overall হিসাব শেষে calculate_ranks() পুরো পরীক্ষার সবাইকে আবার সাজায়; তাই
        # লুপের ভিতরে র্যাংক বন্ধ রেখে প্রতি পরীক্ষার শেষে একবারই র্যাংক হিসাব করা হয়।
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
            if not has_new_roll:
                continue
            for student in StudentProfile.objects.filter(pk__in=student_ids).iterator():
                try:
                    # savepoint: একটি সারির ব্যর্থকোয়েরি বাইরের ট্রানজেকশনকে নষ্ট করবে না;
                    # নাহলে PostgreSQL-এ পরের সব কুয়েরি InFailedSqlTransaction দিয়ে ভেঙে পড়ে।
                    with transaction.atomic():
                        result_signals.calculate_student_overall_result(examination, student)
                except Exception as exc:  # এক ছাত্রের কারণে ডিপ্লয় যেন না ভাঙে
                    print(f"  [skip] exam={exam_id} student={student.pk}: {exc}", flush=True)

        result_signals.calculate_ranks = real_calculate_ranks
        for examination in (exams if has_new_roll else []):
            try:
                # savepoint: যেকোনো কুয়েরি ব্যর্থ হলেও rollback হয়ে মাইগ্রেশন commit হতে পারে।
                with transaction.atomic():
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
        ('results', '0013_recalculate_combined_grade_percentage'),
    ]

    operations = [
        migrations.RunPython(recalculate_pass_grade_min_d, noop),
    ]
