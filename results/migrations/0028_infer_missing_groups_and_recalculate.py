"""Fill missing Class 9-10 groups from elective subjects and redo overall result."""

import re

from django.db import migrations


def infer_groups(apps, schema_editor):
    from results import signals
    from results.models import Result, Examination, StudentOverallResult
    from results.utils import _class_group
    from academics.models import StudentProfile
    from backend import cache_utils

    def has_marks(r):
        return any(float(v or 0) > 0 for v in (
            r.written_marks, r.mcq_marks, r.practical_marks, r.total_obtained,
        ))

    def infer(rows):
        def count(pattern):
            return sum(1 for r in rows if has_marks(r)
                       and re.search(pattern, str(r.subject.name or ''), re.I))
        sci = count(r'physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব')
        com = count(r'accounting|finance|entrepreneurship|business|হিসাব|ফিন্যান্স|ব্যবসায়|ব্যবসায়')
        hum = count(r'history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি')
        if sci > 0 and sci >= com and sci >= hum:
            return 'science'
        if com > 0 and com >= hum:
            return 'commerce'
        if hum > 0:
            return 'arts'
        return ''

    candidates = list(
        StudentProfile.objects.filter(student_group__isnull=True)
        .exclude(student_group='').select_related('section', 'optional_subject')
    )
    # Some databases store the blank value as an empty string, not NULL.
    candidates += list(
        StudentProfile.objects.filter(student_group='').select_related('section', 'optional_subject')
    )
    seen = set()
    pairs = set()
    changed = 0
    for student in candidates:
        if student.pk in seen:
            continue
        seen.add(student.pk)
        rows = list(
            Result.objects.filter(student=student)
            .select_related('examination__classroom', 'subject')
        )
        rows = [r for r in rows if _class_group(r.examination.classroom.name) == 'nine_ten']
        if not rows:
            continue
        group = infer(rows)
        if not group:
            continue
        StudentProfile.objects.filter(pk=student.pk).update(student_group=group)
        changed += 1
        for r in rows:
            pairs.add((r.examination_id, student.pk))

    print(f"  inferred missing groups for {changed} Class 9-10 students", flush=True)
    real_calculate_ranks = signals.calculate_ranks
    signals.calculate_ranks = lambda examination: None
    touched_exams = set()
    try:
        for exam_id, student_id in sorted(pairs):
            examination = Examination.objects.select_related('classroom', 'school').filter(pk=exam_id).first()
            student = StudentProfile.objects.filter(pk=student_id).select_related('section', 'optional_subject').first()
            if not examination or not student:
                continue
            try:
                signals.calculate_student_overall_result(examination, student)
                touched_exams.add(exam_id)
            except Exception as exc:
                print(f"  [skip overall] exam={exam_id} student={student_id}: {exc}", flush=True)
    finally:
        signals.calculate_ranks = real_calculate_ranks
    for examination in Examination.objects.filter(pk__in=touched_exams):
        try:
            real_calculate_ranks(examination)
        except Exception as exc:
            print(f"  [skip ranks] exam={examination.pk}: {exc}", flush=True)
    try:
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0027_recalculate_merit_total_first'),
    ]

    operations = [
        migrations.RunPython(infer_groups, noop),
    ]
