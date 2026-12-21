import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from results.models import Examination, Result, StudentOverallResult
from results.utils import _class_group

GROUP_KW = ['physics', 'chemistry', 'biology', 'higher math', 'accounting', 'finance',
            'business', 'history', 'geography', 'civics', 'economics', 'পদার্থ', 'রসায়ন',
            'রসায়ন', 'জীব', 'উচ্চতর', 'হিসাব', 'ফিন্যান্স', 'ব্যবসায়', 'ইতিহাস', 'ভূগোল',
            'পৌরনীতি', 'অর্থনীতি']

def is_group_subject(name):
    n = (name or '').lower()
    return any(k in n for k in GROUP_KW)

found = 0
for exam in Examination.objects.filter(exam_type__in=['annual', 'test', 'pre_test', 'model']).order_by('-id')[:400]:
    grp = _class_group(getattr(exam.classroom, 'name', None))
    if grp != 'nine_ten':
        continue
    rows = Result.objects.filter(examination=exam).select_related('subject', 'student')
    for r in rows:
        if not is_group_subject(r.subject.name):
            continue
        if r.is_passed:
            continue
        ovr = StudentOverallResult.objects.filter(examination=exam, student=r.student).first()
        if not ovr:
            continue
        # Student "passed" overall even though a group subject failed?
        flag = 'WRONG' if ovr.is_passed else 'ok'
        if flag != 'WRONG':
            continue
        print(f"[{flag}] exam={exam.id} class={exam.classroom.name!r} stu={r.student.roll_number} subj={r.subject.name!r} "
              f"subjPass={r.is_passed} grade={r.grade} ovrPass={ovr.is_passed} cgpa={ovr.cgpa} fails={ovr.failed_subjects_count} list={ovr.failed_subjects_list}")
        found += 1
        if found >= 40:
            break
    if found >= 40:
        break
print('total shown', found)
