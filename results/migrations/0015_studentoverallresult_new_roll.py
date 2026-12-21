from django.db import migrations, models


def backfill_new_roll(apps, schema_editor):
    """নতুন 'নতুন রোল' (new_roll) ফিল্ড পূরণ করে।

    প্রতিটি পরীক্ষার overall result সারির জন্য calculate_ranks() আবার চালানো হয়, যাতে প্রতি
    শাখায় শিক্ষার্থীদের ফেল-সংখ্যা (সব পাশ / ১ ফেল / ২ ফেল ...) অনুযায়ী আলাদা তালিকায় ভাগ করে
    শুধু সর্বোচ্চ মোট নম্বরের ভিত্তিতে (জিপিএ নয়) ১..N নতুন রোল বসানো হয়।
    """
    from results.models import Examination
    from results import signals as result_signals
    from backend import cache_utils

    # প্রতি সারির আপডেটে cache-invalidation বারবার ভার্সন bump করে (Redis নেটওয়ার্ক কল);
    # মাইগ্রেশনে লুপের সময় নিষ্ক্রিয় রেখে শেষে একবারই global cache বাতিল করা হয়।
    real_bump_cache_version = cache_utils.bump_cache_version
    real_bump_global_cache_version = cache_utils.bump_global_cache_version
    cache_utils.bump_cache_version = lambda school_id: None
    cache_utils.bump_global_cache_version = lambda: None
    try:
        count = 0
        for examination in Examination.objects.all().iterator():
            try:
                result_signals.calculate_ranks(examination)
                count += 1
            except Exception as exc:  # একটি পরীক্ষার কারণে ডিপ্লয় যেন না ভাঙে
                print(f"  [skip new_roll] exam={examination.pk}: {exc}", flush=True)
        print(f"  new_roll backfilled for {count} examinations", flush=True)
    finally:
        cache_utils.bump_cache_version = real_bump_cache_version
        cache_utils.bump_global_cache_version = real_bump_global_cache_version

    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0014_recalculate_pass_grade_min_d'),
    ]

    operations = [
        migrations.AddField(
            model_name='studentoverallresult',
            name='new_roll',
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.RunPython(backfill_new_roll, noop),
    ]
