from django.core.management.base import BaseCommand

from academics.enrollment_service import prepare_next_year_classes


class Command(BaseCommand):
    help = 'Create next-year copies of active classes and their sections (old classes remain).'

    def add_arguments(self, parser):
        parser.add_argument('--year', type=int, default=None, help='Target academic year, e.g. 2027')
        parser.add_argument('--school', type=int, default=None, help='Only this school id')

    def handle(self, *args, **options):
        result = prepare_next_year_classes(target_year=options.get('year'), school_id=options.get('school'))
        self.stdout.write(self.style.SUCCESS(
            f"Prepared {result['target_year']}: {result['classes_created']} classes, "
            f"{result['sections_created']} sections created (existing classes kept)."
        ))
