"""Every student gets a unique merit position; ties break by roll/section."""

from importlib import import_module

from django.db import migrations


def recalculate(apps, schema_editor):
    # Reuse the all-examination ranking recalculation.
    old = import_module('results.migrations.0029_recalculate_merit_gpa_first')
    old.recalculate(apps, schema_editor)


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0031_restore_class_6_8_aggregate_pass_rule'),
    ]

    operations = [
        migrations.RunPython(recalculate, noop),
    ]
