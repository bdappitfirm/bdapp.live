"""Apply the board component-pass rule to existing Class 6-8 results.

CQ, MCQ and Practical must each reach their own pass mark (except the merged
two-paper Bangla/English subjects). Annual CA/Homework cannot convert a failed
written or MCQ component into a pass. Recompute changed subject rows, then the
affected students' overall pass/CGPA and ranks.
"""

from django.db import migrations
from django.db.models import Model
from django.db.models.signals import post_save


def recalculate(apps, schema_editor):
    from results import models as result_models
    from results import signals
    from results.models import Result, Examination
    from results.utils import _class_group
    from academics.models import StudentProfile

    qs = (
        Result.objects.select_related(
            'examination__school', 'examination__classroom', 'subject',
            'student__user', 'student__section', 'student__optional_subject',
            'student__classroom',
        ).order_by('id')
    )

    real_get = result_models.get_subject_maxima
    cache = {}

    def cached_get(group, name, student_group=None, target_total=None, school_id=None):
        key = (group, name, student_group, target_total, school_id)
        if key not in cache:
            cache[key] = real_get(group, name, student_group, target_total, school_id)
        return cache[key]

    real_model_save = Model.save
    real_calculate_ranks = signals.calculate_ranks
    post_save.disconnect(signals.calculate_overall_result_on_save, sender=Result)
    signals.calculate_ranks = lambda examination: None
    result_models.get_subject_maxima = cached_get
    Model.save = lambda self, *args, **kwargs: None

    changed_rows = []
    changed_students = set()
    changed_exams = set()
    checked = 0
    fields = ['total_obtained', 'grade', 'gpa', 'is_passed',
              'written_marks', 'mcq_marks', 'practical_marks']
    try:
        for result in qs.iterator(chunk_size=500):
            if _class_group(result.examination.classroom.name) != 'six_to_eight':
                continue
            checked += 1
            before = tuple(getattr(result, f) for f in fields)
            try:
                result.save()
            except Exception as exc:
                print(f"  [skip] result={result.pk}: {exc}", flush=True)
                continue
            after = tuple(getattr(result, f) for f in fields)
            if after != before:
                changed_rows.append(result)
                changed_students.add((result.examination_id, result.student_id))
                changed_exams.add(result.examination_id)
    finally:
        Model.save = real_model_save
        result_models.get_subject_maxima = real_get
        post_save.connect(signals.calculate_overall_result_on_save, sender=Result)

    if changed_rows:
        Result.objects.bulk_update(changed_rows, fields, batch_size=500)

    print(f"  Class 6-8 checked={checked}, changed subject rows={len(changed_rows)}, "
          f"students={len(changed_students)}, exams={len(changed_exams)}", flush=True)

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

    for examination in Examination.objects.filter(pk__in=changed_exams):
        try:
            real_calculate_ranks(examination)
        except Exception as exc:
            print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)

    try:
        from backend import cache_utils
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0029_recalculate_merit_gpa_first'),
    ]

    operations = [
        migrations.RunPython(recalculate, noop),
    ]
