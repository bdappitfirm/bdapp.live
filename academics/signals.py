from django.db.models.signals import post_save
from django.dispatch import receiver
from schools.models import School
from .models import StudentProfile

@receiver(post_save, sender=School)
def school_post_save(sender, instance, created, **kwargs):
    # Stopped auto-creating 50+ subjects to avoid "ghost subjects" in database.
    # Schools will now add their own subjects as needed.
    pass


@receiver(post_save, sender=StudentProfile)
def student_profile_enrollment_sync(sender, instance, created, **kwargs):
    """Every active pupil must have a current-year roster snapshot.

    The helper is idempotent.  It never edits historical years, so promotion
    cannot rewrite old Result Cards / merit lists.
    """
    try:
        from .enrollment_service import ensure_current_enrollment
        ensure_current_enrollment(instance)
    except Exception as exc:
        # Never block normal student admission/edit because of a secondary
        # history row; the management command / promotion page can repair it.
        import logging
        logging.getLogger(__name__).exception('Enrollment snapshot failed for student %s: %s', instance.pk, exc)
