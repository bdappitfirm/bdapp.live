from django.db import migrations


def recalculate_overall_grade_consistency(apps, schema_editor):
    """পাশ করা শিক্ষার্থীর overall গ্রেড ভুলভাবে 'F' / CGPA ০.০০ দেখাচ্ছিল (যেমন প্রথম শ্রেণিতে
    "ইসলাম ও নৈতিক শিক্ষা" অনুপস্থিত (AB) কিন্তু "আরবি" পাশ → শিক্ষার্থী পাশ, তবুও গ্রেড 'F')।

    কারণ signals.calculate_student_overall_result()-এ CGPA/গ্রেড নির্ধারণের জন্য আলাদা একটি
    grouped-GPA-ভিত্তিক has_fail check ছিল যা পাশ/ফেলের ছাড় (waiver) নিয়ম মানত না, অথচ
    failed_subjects_count/is_passed আলাদাভাবে ঠিক হিসাব করত। ফলে is_passed=True হওয়া সত্ত্বেও
    cgpa=0, grade='F' সেভ হয়ে থাকত — Class Results / Merit List / Result Card তিন জায়গাতেই।

    এখন CGPA/গ্রেড failed_subjects_count/is_passed_overall-এর উপর ভিত্তি করে একবারই হিসাব হয়।
    সংরক্ষিত পুরনো overall সারিগুলো এখনো ভুল গ্রেড বহন করছে, তাই প্রতিটি (পরীক্ষা, শিক্ষার্থী)
    জোড়ার overall আবার হিসাব করা হয়; তারপর প্রতিটি পরীক্ষার rank/new_roll নতুন করে সাজানো হয়।
    """
    from django.db import transaction
    from results import signals as result_signals
    from results.models import Examination, Result
    from academics.models import StudentProfile
    from backend import cache_utils

    # প্রতি overall update-এ cache-invalidation receiver ভার্সন bump করে; শেষে নিজেই একবার global
    # cache বাতিল করা হয়, তাই লুপের সময় bump() no-op রাখা হয়।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None

    # প্রতি ছাত্রের overall হিসাব শেষে calculate_ranks() পুরো পরীক্ষার সবাইকে আবার সাজায়; তাই লুপের
    # ভিতরে র্যাংক বন্ধ রেখে প্রতি পরীক্ষার শেষে একবারই র্যাংক হিসাব করা হয়।
    real_calculate_ranks = result_signals.calculate_ranks
    result_signals.calculate_ranks = lambda examination: None

    pairs = {}
    for exam_id, student_id in (
        Result.objects.values_list('examination_id', 'student_id').distinct().iterator()
    ):
        pairs.setdefault(exam_id, []).append(student_id)

    exams = []
    done = 0
    try:
        for exam_id, student_ids in pairs.items():
            examination = Examination.objects.filter(pk=exam_id).first()
            if not examination:
                continue
            exams.append(examination)
            for student in StudentProfile.objects.filter(pk__in=student_ids).iterator():
                try:
                    # savepoint: একটি সারির ব্যর্থকোয়েরি বাইরের ট্রানজেকশনকে নষ্ট করবে না;
                    # নাহলে PostgreSQL-এ পরের সব কুয়েরি InFailedSqlTransaction দিয়ে ভেঙে পড়ে।
                    with transaction.atomic():
                        result_signals.calculate_student_overall_result(examination, student)
                        done += 1
                except Exception as exc:  # এক ছাত্রের কারণে ডিপ্লয় যেন না ভাঙে
                    print(f"  [skip] exam={exam_id} student={student.pk}: {exc}", flush=True)

        result_signals.calculate_ranks = real_calculate_ranks
        for examination in exams:
            try:
                with transaction.atomic():
                    real_calculate_ranks(examination)
            except Exception as exc:
                print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)
    finally:
        result_signals.calculate_ranks = real_calculate_ranks
        cache_utils.bump_cache_version = real_bump_cache_version
        cache_utils.bump_global_cache_version = real_bump_global_cache_version

    print(
        f"  overall grade/CGPA recalculated (pass/fail consistent) for {done} students across {len(exams)} exams",
        flush=True,
    )

    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0021_move_play_results_to_annual'),
    ]

    operations = [
        migrations.RunPython(recalculate_overall_grade_consistency, noop),
    ]
