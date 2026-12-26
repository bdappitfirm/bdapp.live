import re

from django.db import migrations


DRAWING_RE = re.compile(
    r'drawing|আঁকা|অংকন|অঙ্কন|চিত্রাংকন|চিত্রাঙ্কন|চিত্রাংকণ|চিত্রাঙ্কণ',
    re.IGNORECASE,
)
# Secondary classes use group-based optional subjects, where Subject.sections is
# deliberately restrictive. Drawing is a compulsory subject in pre-primary and
# primary classes, so for those classes it must be linked to every section.
NON_PRIMARY_RE = re.compile(
    r'ষষ্ঠ|সপ্তম|অষ্টম|নবম|দশম|six|seven|eight|nine|ten|ssc|\b(?:6|7|8|9|10)\b',
    re.IGNORECASE,
)


def repair_subject_section_links(apps, schema_editor):
    """Repair links that hid valid subjects from section-filtered marks entry.

    Two evidence-backed repairs:
    1. Drawing is compulsory in pre-primary/primary classes. Its Subject row is
       linked to the classroom but some sections of that classroom were missing
       from Subject.sections. The class-level subject list still returned it,
       but the section-filtered subject list (used by bulk marks input) hid it.
    2. If results already exist for a subject in a section, that section must
       be among the subject's sections; otherwise the marks entry screen hides
       the subject for that section and teachers can enter its marks in the
       neighbouring subject by mistake.
    """
    ClassRoom = apps.get_model('academics', 'ClassRoom')
    Subject = apps.get_model('academics', 'Subject')
    Section = apps.get_model('academics', 'Section')
    Result = apps.get_model('results', 'Result')

    touched_schools = set()
    subjects = list(Subject.objects.prefetch_related('classrooms', 'sections'))

    # 1. Drawing must cover every section of its linked non-secondary classrooms.
    for subject in subjects:
        if not DRAWING_RE.search(subject.name or ''):
            continue
        linked_sections = {s.id for s in subject.sections.all()}
        for classroom in subject.classrooms.all():
            if NON_PRIMARY_RE.search(classroom.name or ''):
                continue
            section_ids = list(
                Section.objects.filter(classroom_id=classroom.id)
                .exclude(id__in=linked_sections).values_list('id', flat=True)
            )
            if section_ids:
                subject.sections.add(*section_ids)
                linked_sections.update(section_ids)
                touched_schools.add(subject.school_id)

    # 2. A subject with marks for a section must be selectable for that section.
    subject_by_id = {s.id: s for s in subjects}
    pairs = (
        Result.objects.filter(student__section__isnull=False)
        .values_list('subject_id', 'student__section_id').distinct()
    )
    for subject_id, section_id in pairs.iterator():
        subject = subject_by_id.get(subject_id)
        if subject is None:
            continue
        linked_sections = {s.id for s in subject.sections.all()}
        # An empty sections list means "the whole classroom" already (the API
        # includes those subjects for every section). Only repair explicit,
        # partial lists here.
        if not linked_sections or section_id in linked_sections:
            continue
        section = Section.objects.filter(pk=section_id).only('id', 'classroom_id').first()
        if section is None:
            continue
        # Never link a subject to a section of a classroom it does not teach.
        if not subject.classrooms.filter(pk=section.classroom_id).exists():
            continue
        subject.sections.add(section_id)
        touched_schools.add(subject.school_id)

    if touched_schools:
        try:
            from backend import cache_utils
            for school_id in touched_schools:
                cache_utils.bump_cache_version(school_id)
        except Exception:
            pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('academics', '0014_link_drawing_subject_to_first_grade'),
        ('results', '0022_recalculate_overall_grade_consistency'),
    ]

    operations = [
        migrations.RunPython(repair_subject_section_links, noop),
    ]
