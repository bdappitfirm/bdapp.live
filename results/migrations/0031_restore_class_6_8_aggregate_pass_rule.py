"""Restore the Class 6-8 aggregate pass rule (33% of CQ+MCQ together).

Separate CQ/MCQ/Practical pass marks apply only to Class 9-10. Reuse the same
bulk recalculation routine to restore affected stored results and rerank.
"""

from importlib import import_module

from django.db import migrations


def recalculate(apps, schema_editor):
    module = import_module(
        'results.migrations.0030_apply_component_pass_rule_to_class_6_8'
    )
    module.recalculate(apps, schema_editor)


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0030_apply_component_pass_rule_to_class_6_8'),
    ]

    operations = [
        migrations.RunPython(recalculate, noop),
    ]
