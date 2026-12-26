import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Section
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group, get_canonical_subject_key
from django.db.models import Q

qs = StudentProfile.objects.select_related('user', 'classroom', 'section', 'school').filter(
    Q(user__first_name__icontains='ISRAT') | Q(user__last_name__icontains='ISRAT') |
    Q(user__username__icontains='ISRAT')
)
for stu in qs:
    full = stu.user.get_full_name() if stu.user else ''
    if 'JAHAN' not in full.upper() and 'JAHAN' not in (stu.user.username or '').upper():
        continue
    print("="*80)
    print("STUDENT", stu.id, full, "| classroom", stu.classroom_id, getattr(stu.classroom, 'name', None),
          "| section", stu.section_id, getattr(stu.section, 'name', None),
          "| school", stu.school_id, getattr(stu.school, 'name', None))
    secs = list(Section.objects.filter(classroom=stu.classroom).values_list('id', 'name'))
    print("SECTIONS in classroom:", secs)
    for exam in Examination.objects.filter(classroom=stu.classroom).order_by('id'):
        grp = _class_group(getattr(exam.classroom, 'name', None))
        rows = Result.objects.filter(examination=exam, student=stu).select_related('subject')
        print("-"*70)
        print("EXAM", exam.id, exam.name, exam.exam_type, "year", exam.year,
              "classroom", exam.classroom_id, "sec", exam.section_id, "total_marks", exam.total_marks, "GROUP", grp)
        tot = 0
        for r in rows.order_by('subject__name'):
            mx = get_subject_maxima(grp, r.subject.name, None, school_id=exam.school_id) or {}
            denom = int(mx.get('written', 0)) + int(mx.get('mcq', 0)) + int(mx.get('practical', 0))
            print("   %-30s W=%s MCQ=%s PR=%s CA=%s HW=%s tot_obt=%s denom=%s gpa=%s grade=%s pass=%s" % (
                (r.subject.name or '')[:30], r.written_marks, r.mcq_marks, r.practical_marks, r.ca_marks, r.hw_marks,
                r.total_obtained, denom, r.gpa, r.grade, r.is_passed))
            tot += float(r.total_obtained or 0)
        print("   SUM total_obtained:", tot)
        ovr = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
        if ovr:
            print("   OVERALL: total=%s possible=%s cgpa=%s grade=%s passed=%s fails=%s list=%s rank=%s new_roll=%s" % (
                ovr.total_marks_obtained, ovr.total_marks_possible, ovr.cgpa, ovr.grade, ovr.is_passed,
                ovr.failed_subjects_count, ovr.failed_subjects_list, ovr.rank, ovr.new_roll))
        else:
            print("   OVERALL: <none>")
