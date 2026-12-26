"""Re-apply school-specific marking rules to already stored results.

Settings can be edited after marks were entered. A Result row stores a snapshot
of total/grade/GPA/pass at the time it was last saved; changing Subject Mark
Configuration or enabling annual CA/Homework therefore did not update old rows.
This migration re-runs the authoritative Result.save() rule for schools which
have manual subject configurations or annual assessment enabled, and then
recomputes only the affected students' overall results and exam ranks.
"""

from django.db import migrations
from django.db.models import Model
from django.db.models import Q
from django.db.models.signals import post_save


def recalculate_from_school_settings(apps, schema_editor):
    from schools.models import School
    from results import models as result_models
    from results import signals
    from results.models import Result, Examination
    from academics.models import StudentProfile

    school_q = School.objects.filter(
        Q(subject_mark_configs__isnull=False) | Q(enable_annual_result=True)
    ).distinct()
    affected_school_ids = list(school_q.values_list('id', flat=True))
    if not affected_school_ids:
        return

    qs = (
        Result.objects.filter(examination__school_id__in=affected_school_ids)
        .select_related(
            'examination__school', 'examination__classroom', 'subject',
            'student__user', 'student__section', 'student__optional_subject',
            'student__classroom',
        )
        .order_by('id')
    )

    real_get_subject_maxima = result_models.get_subject_maxima
    maxima_cache = {}

    def cached_get_subject_maxima(group, subject_name, student_group=None,
                                  target_total=None, school_id=None):
        key = (group, subject_name, student_group, target_total, school_id)
        if key not in maxima_cache:
            maxima_cache[key] = real_get_subject_maxima(
                group, subject_name, student_group, target_total, school_id
            )
        return maxima_cache[key]

    real_calculate_ranks = signals.calculate_ranks
    # Save each changed subject row first; do not rebuild all ranks per row.
    signals.calculate_ranks = lambda examination: None
    post_save.disconnect(signals.calculate_overall_result_on_save, sender=Result)
    result_models.get_subject_maxima = cached_get_subject_maxima
    # Let Result.save() calculate every derived field in memory, but do not
    # issue 60k+ individual UPDATE statements. Changed rows are bulk-updated
    # once below. (super().save() is the only database write in Result.save.)
    real_model_save = Model.save
    Model.save = lambda self, *args, **kwargs: None
    changed_students = set()
    changed_exams = set()
    changed_rows = []
    update_fields = [
        'total_obtained', 'grade', 'gpa', 'is_passed',
        'written_marks', 'mcq_marks', 'practical_marks',
    ]
    checked = changed = 0
    try:
        for result in qs.iterator(chunk_size=500):
            checked += 1
            before = (
                result.total_obtained, result.grade, result.gpa, result.is_passed,
                result.written_marks, result.mcq_marks, result.practical_marks,
            )
            try:
                result.save()
            except Exception as exc:
                print(f"  [skip] result={result.pk}: {exc}", flush=True)
                continue
            after = (
                result.total_obtained, result.grade, result.gpa, result.is_passed,
                result.written_marks, result.mcq_marks, result.practical_marks,
            )
            if after != before:
                changed += 1
                changed_rows.append(result)
                changed_students.add((result.examination_id, result.student_id))
                changed_exams.add(result.examination_id)
    finally:
        Model.save = real_model_save
        result_models.get_subject_maxima = real_get_subject_maxima
        post_save.connect(signals.calculate_overall_result_on_save, sender=Result)

    if changed_rows:
        Result.objects.bulk_update(changed_rows, update_fields, batch_size=500)

    # Recompute overall rows only for students whose subject snapshots changed.
    try:
        for exam_id, student_id in sorted(changed_students):
            examination = Examination.objects.select_related('classroom', 'school').filter(pk=exam_id).first()
            student = StudentProfile.objects.filter(pk=student_id).select_related('section', 'optional_subject').first()
            if not examination or not student:
                continue
            try:
                signals.calculate_student_overall_result(examination, student)
            except Exception as exc:
                print(f"  [skip overall] exam={exam_id} student={student_id}: {exc}", flush=True)
    finally:
        signals.calculate_ranks = real_calculate_ranks

    for examination in Examination.objects.filter(pk__in=changed_exams).select_related('classroom'):
        try:
            real_calculate_ranks(examination)
        except Exception as exc:
            print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)

    print(
        f"  school-settings recalculation: checked={checked}, result rows changed={changed}, "
        f"students={len(changed_students)}, exams={len(changed_exams)}",
        flush=True,
    )
    try:
        from backend import cache_utils
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0025_clear_unrecoverable_bangla2_copies'),
    ]

    operations = [
        migrations.RunPython(recalculate_from_school_settings, noop),
    ]
