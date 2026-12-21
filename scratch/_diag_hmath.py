import os, sys, django
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db.models import Q
from academics.models import StudentProfile
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group

qs = StudentProfile.objects.filter(
    Q(user__first_name__icontains='TASFIYATUL') |
    Q(user__last_name__icontains='TASFIYATUL') |
    Q(user__username__icontains='TASFIYATUL')
).select_related('user', 'classroom', 'section', 'school', 'optional_subject')

print("MATCHES:", qs.count())
for s in qs:
    print("STU", s.id, repr(s.user.get_full_name()), "school", s.school_id, s.school.name,
          "class", s.classroom_id, getattr(s.classroom, 'name', None),
          "section", s.section_id, "roll", s.roll_number,
          "group", s.student_group,
          "optional", getattr(s.optional_subject, 'id', None), getattr(s.optional_subject, 'name', None))

    exams = Examination.objects.filter(school_id=s.school_id, results__student=s).distinct()
    for exam in exams:
        print("  EXAM", exam.id, exam.name, exam.exam_type, "year", exam.year,
              "classroom", exam.classroom_id, getattr(exam.classroom, 'name', None),
              "sec", exam.section_id)
        group = _class_group(getattr(exam.classroom, 'name', None))
        sg = (s.student_group or '').lower() or None
        rows = Result.objects.filter(examination=exam, student=s).select_related('subject').order_by('subject__name')
        print("    %-34s %6s %6s %6s %6s %6s %8s %6s %5s %5s %5s" % (
            "SUBJECT", "W", "MCQ", "PR", "CA", "HW", "tot", "denom", "gpa", "grd", "pass"))
        for r in rows:
            maxima = get_subject_maxima(group, r.subject.name, sg, school_id=s.school_id) or {}
            denom = int(maxima.get('written', 0)) + int(maxima.get('mcq', 0)) + int(maxima.get('practical', 0))
            print("    %-34s %6s %6s %6s %6s %6s %8s %6s %5s %5s %5s" % (
                r.subject.name[:34], r.written_marks, r.mcq_marks, r.practical_marks,
                r.ca_marks, r.hw_marks, r.total_obtained, denom, r.gpa, r.grade, r.is_passed))
        ov = StudentOverallResult.objects.filter(examination=exam, student=s).first()
        if ov:
            print("    OVERALL: obtained=%s possible=%s cgpa=%s grade=%s passed=%s fails=%s list=%s" % (
                ov.total_marks_obtained, ov.total_marks_possible, ov.cgpa, ov.grade,
                ov.is_passed, ov.failed_subjects_count, ov.failed_subjects_list))
        else:
            print("    OVERALL: <none>")
