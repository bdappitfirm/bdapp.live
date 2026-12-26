"""Re-rank results using the same total-first merit rule shown by every page."""

from django.db import migrations


def recalculate_ranks(apps, schema_editor):
    from results.models import Examination
    from results.signals import calculate_ranks
    from backend import cache_utils

    done = 0
    for examination in Examination.objects.all().iterator(chunk_size=50):
        try:
            calculate_ranks(examination)
            done += 1
        except Exception as exc:
            print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)
    print(f"  total-first ranking recalculated for {done} examinations", flush=True)
    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0026_recalculate_results_from_school_settings'),
    ]

    operations = [
        migrations.RunPython(recalculate_ranks, noop),
    ]
