from django.db import migrations


def prepare_all(apps, schema_editor):
    from academics.enrollment_service import prepare_next_year_classes
    result = prepare_next_year_classes()
    print(f"\n  All-school next-year preparation: {result['classes_created']} classes, "
          f"{result['sections_created']} sections added.")


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0018_prepare_next_year_classes'),
    ]

    operations = [
        migrations.RunPython(prepare_all, noop),
    ]
