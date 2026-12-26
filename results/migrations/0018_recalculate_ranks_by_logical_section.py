from django.db import migrations


def recalculate_ranks_by_logical_section(apps, schema_editor):
    """একই base-name-এর শাখা (যেমন 'গ' + 'গ (ছাত্র)') এখন একসাথে একটি logical section ধরে
    rank/new_roll হিসাব হয়। rank/new_roll DB-তে সংরক্ষিত থাকায় পুরনো সারিগুলো এখনো আলাদা
    শাখা-ভিত্তিক ক্রম বহন করছে। তাই সব পরীক্ষার rank/new_roll আবার হিসাব করা হয়, যাতে
    মেরিট লিস্ট ও রেজাল্ট কার্ড অভিন্ন মেধা দেখায়।
    """
    from django.db import transaction
    from results import signals as result_signals
    from results.models import Examination
    from backend import cache_utils

    # প্রতিটি update()-এ cache-invalidation receiver ভার্সন bump করে; শেষে নিজেই একবার
    # global cache বাতিল করা হয়, তাই লুপের সময় bump() no-op রাখা হয়।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None

    exams = list(Examination.objects.all())
    done = 0
    try:
        for examination in exams:
            try:
                # savepoint: যেকোনো কুয়েরি ব্যর্থ হলেও rollback হয়ে মাইগ্রেশন commit হতে পারে।
                with transaction.atomic():
                    result_signals.calculate_ranks(examination)
                    done += 1
            except Exception as exc:  # একটি পরীক্ষার কারণে যেন ডিপ্লয় না ভাঙে
                print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)
    finally:
        cache_utils.bump_cache_version = real_bump_cache_version
        cache_utils.bump_global_cache_version = real_bump_global_cache_version

    print(f"  merit (rank/new_roll) recalculated by logical section for {done}/{len(exams)} exams", flush=True)

    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0017_recalculate_merit_by_total'),
    ]

    operations = [
        migrations.RunPython(recalculate_ranks_by_logical_section, noop),
    ]
