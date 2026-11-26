from django.core.management.base import BaseCommand
from academics.models import StudentProfile


class Command(BaseCommand):
    help = 'Generate student_custom_id for all students who are missing it'

    def handle(self, *args, **options):
        print('Starting student custom ID generation...')

        # Get all student profiles without custom ID
        students = StudentProfile.objects.filter(student_custom_id__isnull=True)
        print(f'Found {students.count()} students without custom ID.')

        updated_count = 0

        for student in students:
            # Try to generate custom ID
            new_id = student.generate_custom_id()

            # Fallback if standard ID fails (missing gender/class/roll)
            if not new_id:
                s_id = str(student.school.id)
                # Create a temporary unique ID using school ID and student primary key
                new_id = f"TEMP{s_id}X{student.id}"

            # Check if this ID already exists
            if StudentProfile.objects.filter(student_custom_id=new_id).exclude(pk=student.pk).exists():
                new_id = f"{new_id}S{student.id}" # Make it even more unique

            student.student_custom_id = new_id
            student.save(update_fields=['student_custom_id'])
            updated_count += 1
            print(f'Ensured ID for student {student.id}: {new_id}')

        print(f'Success! Generated custom IDs for {updated_count} students.')
