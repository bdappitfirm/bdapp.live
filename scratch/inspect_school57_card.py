import os, django, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from academics.models import StudentProfile
from results.models import Examination, Result

exam = Examination.objects.get(id=1714)
print('Exam', exam.id, exam.name, exam.exam_type)

# All subjects present in results for this exam
subj_names = set()
rows = Result.objects.filter(examination=exam).select_related('subject', 'student')
for r in rows:
    subj_names.add(r.subject.name)
print('\nSubjects in exam 1714:')
for n in sorted(subj_names):
    print('  ', repr(n))

for target in ['ইংরেজি দ্বিতীয় পত্র', 'বাংলা দ্বিতীয় পত্র', 'ইংরেজি প্রথম পত্র', 'বাংলা প্রথম পত্র']:
    print(f'\n=== {target} ===')
    for r in Result.objects.filter(examination=exam, subject__name=target).select_related('student').order_by('student__roll_number'):
        print(f"  roll={r.student.roll_number:>3} w={r.written_marks} m={r.mcq_marks} p={r.practical_marks} ca={r.ca_marks} hw={r.hw_marks} total={r.total_obtained} grade={r.grade} passed={r.is_passed}")
