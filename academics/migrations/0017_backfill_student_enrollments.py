from django.db import migrations
from django.utils import timezone


def backfill(apps, schema_editor):
    StudentEnrollment = apps.get_model('academics', 'StudentEnrollment')
    StudentProfile = apps.get_model('academics', 'StudentProfile')
    Examination = apps.get_model('results', 'Examination')
    Result = apps.get_model('results', 'Result')
    StudentOverallResult = apps.get_model('results', 'StudentOverallResult')

    if StudentEnrollment.objects.exists():
        return

    students = {
        s.id: s for s in StudentProfile.objects.all().only(
            'id', 'school_id', 'classroom_id', 'section_id', 'roll_number',
            'student_group', 'optional_subject_id',
        )
    }

    school_year = {}
    for sid, year in Examination.objects.exclude(year__isnull=True).values_list('school_id', 'year'):
        if year and year > school_year.get(sid, 0):
            school_year[sid] = year

    pairs = set()
    pairs.update(Result.objects.exclude(examination__year__isnull=True).values_list(
        'student_id', 'examination__year', 'examination__classroom_id'
    ).distinct())
    pairs.update(StudentOverallResult.objects.exclude(examination__year__isnull=True).values_list(
        'student_id', 'examination__year', 'examination__classroom_id'
    ).distinct())

    # Every currently enrolled pupil must exist in the current-year roster even
    # if no mark has been entered yet.
    current_triplets = set()
    for student in students.values():
        if not student.classroom_id:
            continue
        year = school_year.get(student.school_id) or timezone.now().year
        current_triplets.add((student.id, year, student.classroom_id))
    pairs.update(current_triplets)

    rows = []
    for student_id, year, classroom_id in sorted(pairs, key=lambda x: (x[0], x[1], x[2])):
        student = students.get(student_id)
        if not student or not year or not classroom_id:
            continue
        matches_current_class = student.classroom_id == classroom_id
        is_current = (student_id, year, classroom_id) in current_triplets and matches_current_class
        rows.append(StudentEnrollment(
            student_id=student_id,
            school_id=student.school_id,
            academic_year=year,
            classroom_id=classroom_id,
            section_id=student.section_id if matches_current_class else None,
            roll_number=(student.roll_number or '') if matches_current_class else '',
            student_group=(student.student_group or '') if matches_current_class else '',
            optional_subject_id=student.optional_subject_id if matches_current_class else None,
            status='active' if is_current else 'archived',
            is_current=is_current,
        ))

    StudentEnrollment.objects.bulk_create(rows, batch_size=1000)
    print(f"\n  Enrollment archive backfilled: {len(rows)} snapshots "
          f"({len(current_triplets)} current pupils).")


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0016_student_enrollment_history'),
        ('results', '0032_unique_merit_tiebreak'),
    ]

    operations = [
        migrations.RunPython(backfill, noop),
    ]
