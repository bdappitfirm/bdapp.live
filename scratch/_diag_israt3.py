import os, sys, django
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile, Section
from results.models import Examination, Result, StudentOverallResult
from results.utils import get_subject_maxima, _class_group, get_canonical_subject_key

stu_id = 7236
stu = StudentProfile.objects.select_related('user', 'classroom', 'section', 'school', 'optional_subject').get(id=stu_id)
print("STUDENT", stu.id, stu.user.get_full_name() if stu.user else '',
      "| classroom", stu.classroom_id, getattr(stu.classroom, 'name', None),
      "| section", stu.section_id, getattr(stu.section, 'name', None),
      "| school", stu.school_id, getattr(stu.school, 'name', None),
      "| optional_subject", getattr(stu.optional_subject, 'name', None),
      "| group", getattr(stu, 'student_group', None))

print("SECTIONS in classroom:", list(Section.objects.filter(classroom=stu.classroom).values_list('id', 'name')))
print("Classroom group:", _class_group(getattr(stu.classroom, 'name', None)))

for exam in Examination.objects.filter(classroom=stu.classroom).order_by('id'):
    grp = _class_group(getattr(exam.classroom, 'name', None))
    own_rows = Result.objects.filter(examination=exam, student=stu).select_related('subject')
    exam_rows = Result.objects.filter(examination=exam).select_related('subject')
    print("\n" + "="*90)
    print("EXAM", exam.id, exam.name, exam.exam_type, "year", exam.year,
          "classroom", exam.classroom_id, "sec", exam.section_id, "total_marks", exam.total_marks, "GROUP", grp)
    print("  #rows for student:", own_rows.count(), " | #rows in exam:", exam_rows.count())
    for r in own_rows.order_by('subject__name'):
        mx = get_subject_maxima(grp, r.subject.name, None, school_id=exam.school_id) or {}
        denom = int(mx.get('written', 0)) + int(mx.get('mcq', 0)) + int(mx.get('practical', 0))
        print("   %-30s W=%s MCQ=%s PR=%s CA=%s HW=%s tot_obt=%s denom=%s gpa=%s grade=%s pass=%s" % (
            (r.subject.name or '')[:30], r.written_marks, r.mcq_marks, r.practical_marks, r.ca_marks, r.hw_marks,
            r.total_obtained, denom, r.gpa, r.grade, r.is_passed))
    ovr = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
    if ovr:
        print("   OVERALL: total=%s possible=%s cgpa=%s grade=%s passed=%s fails=%s list=%s rank=%s new_roll=%s" % (
            ovr.total_marks_obtained, ovr.total_marks_possible, ovr.cgpa, ovr.grade, ovr.is_passed,
            ovr.failed_subjects_count, ovr.failed_subjects_list, ovr.rank, ovr.new_roll))
    else:
        print("   OVERALL: <none>")
    # all overall rows for exam
    oall = list(StudentOverallResult.objects.filter(examination=exam).select_related('student', 'student__section'))
    print("   #overall rows in exam:", len(oall))
    for o in sorted(oall, key=lambda x: (x.rank if x.rank is not None else 9999))[:15]:
        print("      rank=%s new_roll=%s cgpa=%s grade=%s pass=%s fails=%s roll=%s sec=%s %s" % (
            o.rank, o.new_roll, o.cgpa, o.grade, o.is_passed, o.failed_subjects_count,
            o.student.roll_number, getattr(o.student.section, 'name', None), o.student.user.get_full_name() if o.student.user else ''))
