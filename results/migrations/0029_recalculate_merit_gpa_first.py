"""Merit ranks are GPA-first (total marks only breaks equal GPA).

Class Results, Merit List and Result Card must show the same stored rank.
"""

from django.db import migrations


def recalculate(apps, schema_editor):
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
    print(f"  GPA-first merit recalculated for {done} examinations", flush=True)
    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0028_infer_missing_groups_and_recalculate'),
    ]

    operations = [
        migrations.RunPython(recalculate, noop),
    ]
