"""Clear Bangla 2nd paper rows that are impossible copies of Mathematics.

School 62, Class 6 annual examination 1722: 57 Bangla 2nd-paper rows were
overwritten with the student's Mathematics marks. Those values exceed Bangla
2nd-paper maxima (35+15) and are byte-for-byte the Mathematics components.
No pre-corruption snapshot contains the original Bangla marks, so guessing
them would be worse than leaving the rows ready for the teacher to re-enter.
"""
from django.db import migrations


OVERWRITTEN_RESULT_IDS = [
    84474, 84421, 84464, 84444, 84445, 84466, 84446, 84437, 84463, 84432,
    84469, 84458, 84430, 84470, 84436, 84434, 84468, 84443, 84467, 84451,
    84423, 84425, 84454, 84426, 84465, 84431, 84456, 84447, 84449, 84438,
    84419, 84448, 84427, 84424, 84459, 84442, 84452, 84455, 84460, 84473,
    84475, 84439, 84420, 84422, 84428, 84429, 84433, 84435, 84440, 84441,
    84450, 84453, 84457, 84461, 84471, 84472, 84476,
]


def clear_unrecoverable_copies(apps, schema_editor):
    from results import signals
    from results.models import Examination, Result

    cleared = skipped = 0
    exam = Examination.objects.filter(pk=1722).first()
    if exam is None:
        return
    real_calculate_ranks = signals.calculate_ranks
    signals.calculate_ranks = lambda examination: None
    try:
        for result in Result.objects.filter(
                pk__in=OVERWRITTEN_RESULT_IDS,
                examination_id=1722, subject_id=1389
        ).select_related('subject'):
            maths = Result.objects.filter(
                examination_id=1722, student_id=result.student_id, subject_id=419
            ).first()
            if maths is None:
                skipped += 1
                continue
            same = (
                result.written_marks == maths.written_marks
                and result.mcq_marks == maths.mcq_marks
                and result.practical_marks == maths.practical_marks
            )
            if not same:
                # A teacher has already corrected this row after the copy.
                skipped += 1
                continue
            result.written_marks = None
            result.mcq_marks = None
            result.practical_marks = None
            result.save()
            cleared += 1
    finally:
        signals.calculate_ranks = real_calculate_ranks

    try:
        real_calculate_ranks(exam)
    except Exception:
        pass
    print(f"  invalid Bangla-2 copies cleared for re-entry: {cleared}; skipped: {skipped}",
          flush=True)
    try:
        from backend import cache_utils
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0024_restore_overwritten_annual_marks'),
    ]

    operations = [
        migrations.RunPython(clear_unrecoverable_copies, noop),
    ]
