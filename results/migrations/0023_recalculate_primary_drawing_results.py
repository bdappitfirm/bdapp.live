import re

from django.db import migrations


DRAWING_RE = re.compile(
    r'drawing|আঁকা|অংকন|অঙ্কন|চিত্রাংকন|চিত্রাঙ্কন|চিত্রাংকণ|চিত্রাঙ্কণ',
    re.IGNORECASE,
)


def recalculate_drawing_results(apps, schema_editor):
    """Re-grade existing primary Drawing rows after recognising চিত্রাঙ্কন.

    Earlier code only recognised 'চিত্রাংকন' (without the ঙ্ক conjunct), while
    the Subject table stores 'চিত্রাঙ্কন'. Those rows were therefore graded out
    of 100 instead of 50. Re-saving with the corrected maxima repairs total,
    grade, GPA and the student's overall row.
    """
    from results import signals
    from results.models import Examination, Result
    from results.utils import _class_group

    qs = (
        Result.objects.filter(subject__name__iregex=r'drawing|আঁকা|অংকন|অঙ্কন|চিত্র')
        .select_related('subject', 'examination__classroom')
        .order_by('examination_id', 'student_id', 'subject_id')
    )
    rows = [r for r in qs if _class_group(r.examination.classroom.name) == 'primary'
            and DRAWING_RE.search(r.subject.name or '')]
    if not rows:
        return

    touched_exams = sorted({r.examination_id for r in rows})
    real_calculate_ranks = signals.calculate_ranks
    signals.calculate_ranks = lambda examination: None
    try:
        for result in rows:
            # Actual save() (not the historical model's plain save) is intentional:
            # it runs the corrected Result.save() grading and updates the student's
            # overall result through the normal signal.
            result.save()
    finally:
        signals.calculate_ranks = real_calculate_ranks

    for examination in Examination.objects.filter(pk__in=touched_exams):
        try:
            real_calculate_ranks(examination)
        except Exception:
            # One malformed exam must not prevent the remaining exams from being
            # refreshed (same tolerant pattern as migrations 0020/0022).
            pass

    try:
        from backend import cache_utils
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0022_recalculate_overall_grade_consistency'),
    ]

    operations = [
        migrations.RunPython(recalculate_drawing_results, noop),
    ]
