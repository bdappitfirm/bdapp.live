from django.db import migrations


def prepare(apps, schema_editor):
    from academics.enrollment_service import prepare_next_year_classes
    result = prepare_next_year_classes()
    print(f"\n  Next-year classes prepared: {result['target_year']} — "
          f"{result['classes_created']} classes, {result['sections_created']} sections created.")


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0017_backfill_student_enrollments'),
    ]

    operations = [
        migrations.RunPython(prepare, noop),
    ]
