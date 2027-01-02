from rest_framework import serializers
from .models import Examination, Result, StudentOverallResult, ExamSlot
from academics.serializers import StudentProfileSerializer, SubjectSerializer


def _enrollment_for_exam(student, examination):
    """Return the pupil's roster snapshot for that exam's year and class."""
    if not student or not examination:
        return None
    year = getattr(examination, 'year', None)
    if not year and getattr(examination, 'exam_date', None):
        year = examination.exam_date.year
    if not year or not getattr(examination, 'classroom_id', None):
        return None
    cached = getattr(student, '_prefetched_objects_cache', {}).get('enrollments')
    if cached is not None:
        for e in cached:
            if e.academic_year == year and e.classroom_id == examination.classroom_id:
                return e
        return None
    from academics.models import StudentEnrollment
    return (
        StudentEnrollment.objects.filter(
            student_id=student.pk, academic_year=year,
            classroom_id=examination.classroom_id,
        ).select_related('classroom', 'section', 'optional_subject').first()
    )


def _put_enrollment_snapshot(data, obj):
    """Use historical class/section/roll when serialising an old result."""
    examination = getattr(obj, 'examination', None)
    student = getattr(obj, 'student', None)
    enrollment = _enrollment_for_exam(student, examination)
    if not enrollment:
        return data
    student_data = data.get('student')
    if not isinstance(student_data, dict):
        return data
    try:
        student_data['classroom'] = {
            'id': enrollment.classroom_id,
            'name': enrollment.classroom.name if enrollment.classroom_id else '',
        }
    except Exception:
        pass
    try:
        student_data['section'] = (
            {'id': enrollment.section_id, 'name': enrollment.section.name}
            if enrollment.section_id and enrollment.section else None
        )
    except Exception:
        student_data['section'] = None
    student_data['roll_number'] = enrollment.roll_number or ''
    student_data['student_group'] = enrollment.student_group or student_data.get('student_group') or ''
    student_data['optional_subject'] = (
        {'id': enrollment.optional_subject_id, 'name': enrollment.optional_subject.name}
        if enrollment.optional_subject_id and enrollment.optional_subject else student_data.get('optional_subject')
    )
    return data


class ExamSlotSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    classroom_name = serializers.CharField(source='classroom.name', read_only=True)
    section_name = serializers.CharField(source='section.name', read_only=True)
    
    class Meta:
        model = ExamSlot
        fields = ['id', 'school', 'examination', 'classroom', 'classroom_name', 'section', 'section_name', 'subject', 'subject_name', 'exam_date', 'start_time', 'end_time', 'room']


class ExaminationSerializer(serializers.ModelSerializer):
    classroom_name = serializers.CharField(source='classroom.name', read_only=True)
    section_name = serializers.CharField(source='section.name', read_only=True)
    slots = serializers.SerializerMethodField()
    academic_year = serializers.ReadOnlyField(source='year')

    def get_slots(self, obj):
        request = self.context.get('request')
        slots = list(obj.slots.all())
        if request and request.user and request.user.is_authenticated:
            user = request.user
            from users.permissions import is_effective_admin
            if not is_effective_admin(user, request):
                role = str(getattr(getattr(user, 'profile', None), 'role', '')).lower().strip()
                designation = str(getattr(getattr(user, 'profile', None), 'designation', '') or '').lower().strip()
                is_teacher = 'teacher' in role or role in ('teacher', 'assistant_teacher', 'staff') or 'শিক্ষক' in designation or 'teacher' in designation
                assigned_only = request.query_params.get('assigned_only', '').lower() == 'true' if request else False
                if is_teacher and assigned_only:
                    profile = getattr(user, 'profile', None)
                    from academics.models import TeacherAssignment
                    assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                    if profile and profile.assigned_subject_id:
                        assigned_subj_ids.add(profile.assigned_subject_id)
                    slots = [s for s in slots if s.subject_id in assigned_subj_ids]

        return ExamSlotSerializer(slots, many=True, context=self.context).data

    class Meta:
        model = Examination
        fields = ['id', 'school', 'name', 'exam_type', 'classroom', 'classroom_name', 'section', 'section_name', 'exam_date', 'start_time', 'end_time', 'total_marks', 'pass_marks', 'written_max', 'mcq_max', 'practical_max', 'slots', 'year', 'academic_year']


class ResultSerializer(serializers.ModelSerializer):
    student = StudentProfileSerializer(read_only=True)
    subject = SubjectSerializer(read_only=True)
    examination = ExaminationSerializer(read_only=True)
    student_roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    written_marks = serializers.DecimalField(max_digits=5, decimal_places=2, allow_null=True, required=False)
    mcq_marks = serializers.DecimalField(max_digits=5, decimal_places=2, allow_null=True, required=False)
    practical_marks = serializers.DecimalField(max_digits=5, decimal_places=2, allow_null=True, required=False)
    ca_marks = serializers.DecimalField(max_digits=5, decimal_places=2, allow_null=True, required=False)
    hw_marks = serializers.DecimalField(max_digits=5, decimal_places=2, allow_null=True, required=False)
    total_obtained = serializers.DecimalField(max_digits=5, decimal_places=2, read_only=True)
    gpa = serializers.DecimalField(max_digits=3, decimal_places=2, read_only=True)
    grade = serializers.CharField(read_only=True)
    is_passed = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = Result
        fields = ['id', 'examination', 'student', 'student_roll_number', 'subject', 'written_marks', 'mcq_marks', 'practical_marks', 'ca_marks', 'hw_marks', 'total_obtained', 'grade', 'gpa', 'is_passed', 'remarks']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        return _put_enrollment_snapshot(data, instance)


class StudentOverallResultSerializer(serializers.ModelSerializer):
    student = StudentProfileSerializer(read_only=True)
    examination = ExaminationSerializer(read_only=True)
    student_roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    
    class Meta:
        model = StudentOverallResult
        fields = ['id', 'examination', 'student', 'student_roll_number', 'total_marks_obtained', 'total_marks_possible', 'percentage', 'cgpa', 'grade', 'rank', 'new_roll', 'is_passed', 'failed_subjects_count', 'failed_subjects_list']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        return _put_enrollment_snapshot(data, instance)
