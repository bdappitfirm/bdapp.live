from schools.models import School
from academics.models import StudentProfile
from results.models import Examination

print("Schools:", School.objects.count())
print("Students:", StudentProfile.objects.count())
print("Exams:", Examination.objects.count())
