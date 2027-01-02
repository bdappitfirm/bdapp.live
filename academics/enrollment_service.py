"""Helpers for annual enrollment snapshots.

StudentProfile is the *current* roster.  StudentEnrollment is the historical
snapshot used by results, promotion and year filters.
"""

import re
import unicodedata

from django.utils import timezone


def get_school_default_year(school_id):
    from .models import StudentEnrollment
    from results.models import Examination

    latest = (
        StudentEnrollment.objects.filter(school_id=school_id)
        .order_by('-academic_year')
        .values_list('academic_year', flat=True)
        .first()
    )
    if latest:
        return latest
    exam_year = (
        Examination.objects.filter(school_id=school_id, year__isnull=False)
        .order_by('-year')
        .values_list('year', flat=True)
        .first()
    )
    return exam_year or timezone.now().year


def snapshot_defaults(student):
    return {
        'school_id': student.school_id,
        'section_id': student.section_id,
        'roll_number': student.roll_number or '',
        'student_group': student.student_group or '',
        'optional_subject_id': student.optional_subject_id,
    }


def ensure_current_enrollment(student, year=None):
    """Keep the current-year snapshot aligned when a pupil is added/edited.

    Older-year snapshots are never touched here.  During a promotion the new
    row is created before StudentProfile is updated, so this helper only fills
    in the missing fields and does not create a duplicate.
    """
    from .models import StudentEnrollment

    if not student or not student.pk or not student.school_id or not student.classroom_id:
        return None

    target_year = year or get_school_default_year(student.school_id)
    current = StudentEnrollment.objects.filter(student=student, is_current=True).first()

    if current and current.academic_year != target_year:
        # Promotion already installed next year's row; nothing to repair here.
        return current

    same_year_same_class = StudentEnrollment.objects.filter(
        student=student, academic_year=target_year, classroom_id=student.classroom_id
    ).exclude(pk=current.pk if current else None).first()

    fields = snapshot_defaults(student)
    if current:
        if same_year_same_class:
            # A manually corrected current class should re-point "current" to
            # that row rather than changing last year's history.
            current.is_current = False
            current.save(update_fields=['is_current', 'updated_at'])
            same_year_same_class.is_current = True
            for key, val in fields.items():
                setattr(same_year_same_class, key, val)
            same_year_same_class.status = 'active'
            same_year_same_class.save()
            return same_year_same_class
        changed = False
        for key, val in fields.items():
            if getattr(current, key) != val:
                setattr(current, key, val)
                changed = True
        if current.status != 'active':
            current.status = 'active'
            changed = True
        if changed:
            current.save()
        return current

    if same_year_same_class:
        same_year_same_class.is_current = True
        same_year_same_class.status = 'active'
        for key, val in fields.items():
            setattr(same_year_same_class, key, val)
        same_year_same_class.save()
        return same_year_same_class

    return StudentEnrollment.objects.create(
        student=student,
        academic_year=target_year,
        classroom_id=student.classroom_id,
        status='active',
        is_current=True,
        **fields,
    )


_BENGALI_DIGITS = str.maketrans('0123456789', '০১২৩৪৫৬৭৮৯')
_YEAR_SUFFIX_RE = re.compile(r'\s*[-–—]?\s*(20\d{2}|২০\d{2})\s*$')


def _class_base_and_year(name):
    """Return (year-less base name, year number) for names like 'ষষ্ঠ শ্রেণি-২০২৭'."""
    raw = unicodedata.normalize('NFKC', str(name or '')).strip()
    match = _YEAR_SUFFIX_RE.search(raw)
    year = None
    if match:
        token = match.group(1)
        token = token.translate(str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789'))
        try:
            year = int(token)
        except ValueError:
            year = None
        raw = raw[:match.start()].strip()
    return raw.strip(), year


def _class_name_key(name):
    raw = unicodedata.normalize('NFKC', str(name or '')).casefold()
    raw = raw.replace('\u09af\u09bc', '\u09df')
    return re.sub(r'[^0-9a-z\u0980-\u09ff]+', '', raw)


def _section_name_key(name):
    raw = unicodedata.normalize('NFKC', str(name or '')).casefold()
    return re.sub(r'\s+', '', raw).strip('()[]{}_-–—')


def prepare_next_year_classes(target_year=None, school_id=None):
    """Idempotently clone each active class's section structure for next year.

    The original classes remain untouched.  For example school 19's current
    'ষষ্ঠ শ্রেণি' gets 'ষষ্ঠ শ্রেণি-২০২৭' with the same ক/খ/গ sections (plus
    any extra section that exists in the source class).
    """
    from .models import ClassRoom, Section, StudentEnrollment

    active_years = StudentEnrollment.objects.filter(status='active').values_list('academic_year', flat=True)
    if target_year is None:
        latest_active_year = max(active_years) if active_years.exists() else None
        target_year = (latest_active_year or timezone.now().year) + 1

    # Prepare for every school that has classrooms, including schools that are
    # set up for the new session but do not yet have admitted students.
    rooms_qs = ClassRoom.objects.all().prefetch_related('sections')
    if school_id:
        rooms_qs = rooms_qs.filter(school_id=school_id)
    rooms = list(rooms_qs)
    if not rooms:
        return {'classes_created': 0, 'sections_created': 0, 'target_year': target_year}
    rooms_by_school = {}
    for room in rooms:
        rooms_by_school.setdefault(room.school_id, []).append(room)

    classes_created = 0
    sections_created = 0
    for source in rooms:
        base, src_year = _class_base_and_year(source.name)
        if src_year == target_year:
            continue
        # Avoid treating an already future-year source as current.
        if src_year and src_year > target_year:
            continue
        target = None
        existing = rooms_by_school.get(source.school_id, [])
        for candidate in existing:
            cbase, cyear = _class_base_and_year(candidate.name)
            if cyear == target_year and _class_name_key(cbase) == _class_name_key(base):
                target = candidate
                break
        if target is None:
            target_name = f"{base}-{str(target_year).translate(_BENGALI_DIGITS)}"
            target = ClassRoom.objects.create(school_id=source.school_id, name=target_name)
            existing.append(target)
            classes_created += 1
        existing_section_keys = {_section_name_key(s.name) for s in target.sections.all()}
        for sec in source.sections.all():
            if _section_name_key(sec.name) in existing_section_keys:
                continue
            Section.objects.create(classroom=target, name=sec.name)
            existing_section_keys.add(_section_name_key(sec.name))
            sections_created += 1
    return {'classes_created': classes_created, 'sections_created': sections_created, 'target_year': target_year}
