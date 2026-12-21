import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from academics.models import StudentProfile

exam = Examination.objects.get(id=1717)
print('=' * 70)
print(f"Exam {exam.id} {exam.name!r} type={exam.exam_type} class={exam.classroom.name!r} school={exam.school_id}")

for roll in ['25', '18', '4']:
    stus = StudentProfile.objects.filter(school_id=exam.school_id, classroom=exam.classroom, roll_number=roll)
    for stu in stus:
        print('-' * 70)
        print(f"Student id={stu.id} roll={stu.roll_number} group={stu.student_group!r} "
              f"optional={stu.optional_subject.name if stu.optional_subject else None!r} "
              f"section={getattr(stu.section,'name',None)!r}")
        for r in Result.objects.filter(examination=exam, student=stu).select_related('subject').order_by('subject__name'):
            print(f"   subj={r.subject.name!r:48} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} "
                  f"tot={r.total_obtained} grade={r.grade} pass={r.is_passed}")
        ovr = StudentOverallResult.objects.filter(examination=exam, student=stu).first()
        if ovr:
            print(f"   OVR pass={ovr.is_passed} cgpa={ovr.cgpa} total={ovr.total_marks_obtained}/{ovr.total_marks_possible} "
                  f"fails={ovr.failed_subjects_count} list={ovr.failed_subjects_list}")
