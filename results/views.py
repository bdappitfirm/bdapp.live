from rest_framework import viewsets, filters, status, pagination
from rest_framework.exceptions import ValidationError
from rest_framework.decorators import action
from rest_framework.response import Response
from users.permissions import (
    AdminOrReadOnly, RolePermission, SubjectResultWritePermission,
    IsSchoolMember, TeacherSubjectResultPermission, is_effective_admin,
    is_global_admin, get_user_school_id
)
from rest_framework.permissions import IsAuthenticated
from .models import Examination, Result, StudentOverallResult, ExamSlot, _is_never_fail_subject
from .serializers import ExaminationSerializer, ResultSerializer, StudentOverallResultSerializer, ExamSlotSerializer
from django.db.models import F, Prefetch, Q
from datetime import datetime
import math
from backend.cache_utils import (
    CachedListMixin, DEFAULT_CACHE_TIMEOUT, make_cache_key,
    safe_cache_get, safe_cache_set, to_plain, bump_global_cache_version,
)


class FlexiblePageNumberPagination(pagination.PageNumberPagination):
    page_size = 100
    page_size_query_param = 'page_size'
    max_page_size = 3000

class ExamSlotViewSet(CachedListMixin, viewsets.ModelViewSet):
    queryset = ExamSlot.objects.all()
    serializer_class = ExamSlotSerializer
    permission_classes = [IsAuthenticated]
    cache_prefix = 'exam-slots-list'
    def get_queryset(self):
        sid = get_user_school_id(self.request.user, self.request)
        if not sid:
            if is_global_admin(self.request.user):
                return ExamSlot.objects.all().select_related('examination', 'subject', 'classroom', 'section')
            return ExamSlot.objects.none()

        # Global admin viewing everything
        if is_global_admin(self.request.user) and not sid:
            return ExamSlot.objects.all().select_related('examination', 'subject', 'classroom', 'section')

        qs = ExamSlot.objects.filter(school_id=sid).select_related('examination', 'subject', 'classroom', 'section')
        eid = self.request.query_params.get('examination')
        if eid: qs = qs.filter(examination_id=eid)

        classroom_id = self.request.query_params.get('classroom')
        if classroom_id and classroom_id.isdigit():
            qs = qs.filter(classroom_id=int(classroom_id))

        section_id = self.request.query_params.get('section')
        if section_id and section_id != 'null':
            if ',' in section_id:
                ids = [s.strip() for s in section_id.split(',') if s.strip().isdigit()]
                if ids: qs = qs.filter(section_id__in=ids)
            elif section_id.isdigit():
                qs = qs.filter(section_id=int(section_id))
        elif section_id == 'null':
            qs = qs.filter(section__isnull=True)

        user = self.request.user
        assigned_only = self.request.query_params.get('assigned_only', '').lower() == 'true'
        role = str(getattr(getattr(user, 'profile', None), 'role', '')).lower().strip() if user and user.is_authenticated else ''
        designation = str(getattr(getattr(user, 'profile', None), 'designation', '') or '').lower().strip() if user and user.is_authenticated else ''
        is_teacher = 'teacher' in role or role in ('teacher', 'assistant_teacher', 'staff') or 'শিক্ষক' in designation or 'teacher' in designation

        if assigned_only and not is_effective_admin(user, self.request):
            profile = getattr(user, 'profile', None)
            from academics.models import TeacherAssignment
            assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
            if profile and profile.assigned_subject_id:
                assigned_subj_ids.add(profile.assigned_subject_id)

            qs = qs.filter(subject_id__in=assigned_subj_ids)

        return qs


_EXAM_TYPES_SYNCED = False

def auto_fix_examination_types():
    """Normalise every stored Examination.exam_type against its name (once per process).

    Must run before any query that filters on ``examination__exam_type``; legacy
    rows still hold an incorrect type (e.g. a Pre-Test stored as `half_yearly`),
    which makes those filters return another examination's results.
    """
    global _EXAM_TYPES_SYNCED
    if _EXAM_TYPES_SYNCED:
        return
    try:
        from .models import Examination, normalize_db_exam_type
        to_update = []
        for ex in Examination.objects.all().only('id', 'name', 'exam_type'):
            norm = normalize_db_exam_type(ex.name, ex.exam_type)
            if norm and norm != ex.exam_type:
                ex.exam_type = norm
                to_update.append(ex)
        if to_update:
            Examination.objects.bulk_update(to_update, ['exam_type'])
            # bulk_update() fires no post_save signal, so drop the report payloads
            # that were cached while exam_type was still wrong.
            bump_global_cache_version()
        _EXAM_TYPES_SYNCED = True
    except Exception:
        pass


class ExaminationViewSet(CachedListMixin, viewsets.ModelViewSet):
    queryset = Examination.objects.all()
    serializer_class = ExaminationSerializer
    permission_classes = [IsAuthenticated]
    cache_prefix = 'examinations-list'

    def get_queryset(self):
        auto_fix_examination_types()
        sid = get_user_school_id(self.request.user, self.request)
        base_related = ('classroom', 'section')
        if not sid:
            if is_global_admin(self.request.user):
                return Examination.objects.all().select_related(*base_related).prefetch_related('slots')
            return Examination.objects.none()

        if is_global_admin(self.request.user) and not sid:
            qs = Examination.objects.all().select_related(*base_related).prefetch_related('slots')
        else:
            qs = Examination.objects.filter(school_id=sid).select_related(*base_related).prefetch_related('slots')

        cid = self.request.query_params.get('classroom')
        if cid: qs = qs.filter(classroom_id=cid)

        exam_type = self.request.query_params.get('exam_type')
        if exam_type:
            qs = qs.filter(exam_type=exam_type)

        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(Q(year=year) | Q(exam_date__year=year))

        return qs

    def perform_destroy(self, instance):
        if instance.results.exists() or instance.overall_results.exists():
            raise ValidationError(
                'এই পরীক্ষার ফলাফল সংরক্ষিত আছে, তাই পরীক্ষা মুছে ফেলা যাবে না। '
                'পুরোনো Result Card ও মেধাক্রম রক্ষা করতে এটি অনুমোদিত নয়।'
            )
        super().perform_destroy(instance)

    @action(detail=True, methods=['post'])
    def bulk_results(self, request, pk=None):
        examination = self.get_object()
        results_data = request.data.get('results', [])

        user = request.user
        if user and user.is_authenticated and not is_effective_admin(user, request):
            profile = getattr(user, 'profile', None)
            if profile and profile.role == 'teacher':
                from academics.models import TeacherAssignment
                assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                if profile.assigned_subject_id:
                    assigned_subj_ids.add(profile.assigned_subject_id)

                for r_data in results_data:
                    s_id = r_data.get('subject_id') or r_data.get('subject')
                    if s_id and int(s_id) not in assigned_subj_ids:
                        return Response(
                            {"detail": "আপনি আপনার প্রোফাইলে যুক্ত বা বরাদ্দকৃত বিষয় ছাড়া অন্য বিষয়ের নম্বর ইনপুট করতে পারবেন না।"},
                            status=status.HTTP_403_FORBIDDEN
                        )

        from django.db import transaction
        from decimal import Decimal
        from academics.models import StudentProfile, Subject

        created = 0
        updated = 0
        errors = []

        for r_data in results_data:
            try:
                with transaction.atomic():
                    # Handle both student_id/subject_id and student/subject keys
                    student_id = r_data.get('student_id') or r_data.get('student')
                    subject_id = r_data.get('subject_id') or r_data.get('subject')

                    if not student_id or not subject_id:
                        errors.append({"error": "Missing student or subject ID", "data": r_data})
                        continue

                    # A client can switch class/subject while a queued save is
                    # still in flight. Refuse rows that don't belong to this
                    # examination instead of writing them under this exam.
                    row_exam = r_data.get('examination')
                    if row_exam not in (None, '') and int(row_exam) != examination.id:
                        errors.append({"error": "Examination mismatch", "student_id": student_id,
                                       "subject_id": subject_id})
                        continue
                    student = StudentProfile.objects.filter(pk=int(student_id)).only(
                        'id', 'school_id', 'classroom_id'
                    ).first()
                    subject = Subject.objects.filter(pk=int(subject_id)).only('id', 'school_id').first()
                    if student is None or subject is None:
                        errors.append({"error": "Unknown student or subject", "student_id": student_id,
                                       "subject_id": subject_id})
                        continue
                    if student.school_id != examination.school_id or subject.school_id != examination.school_id:
                        errors.append({"error": "Student/subject does not belong to this school",
                                       "student_id": student_id, "subject_id": subject_id})
                        continue
                    # A result for a student from another class cannot be created
                    # through this class's examination. Existing rows may still be
                    # edited after a student has been promoted/moved.
                    already_exists = Result.objects.filter(
                        examination=examination, student_id=student.id, subject_id=subject.id
                    ).exists()
                    if not already_exists and student.classroom_id != examination.classroom_id:
                        errors.append({"error": "Student does not belong to this examination class",
                                       "student_id": student_id, "subject_id": subject_id})
                        continue

                    def clean_mark(val):
                        if val is None or val == '' or str(val).strip() == '':
                            return None
                        try:
                            return Decimal(str(val))
                        except:
                            return None

                    # NOTE: do NOT use update_or_create() here. Django 6 passes
                    # update_fields=<the defaults keys> to save(), so Result.save() would
                    # recompute total_obtained/grade/gpa/is_passed in memory but never write
                    # them - leaving every EDITED row with a stale total and grade "F".
                    obj = Result.objects.filter(
                        examination=examination,
                        student_id=int(student_id),
                        subject_id=int(subject_id),
                    ).first()
                    created_now = obj is None
                    if created_now:
                        obj = Result(
                            examination=examination,
                            student_id=int(student_id),
                            subject_id=int(subject_id),
                        )

                    obj.written_marks = clean_mark(r_data.get('written_marks'))
                    obj.mcq_marks = clean_mark(r_data.get('mcq_marks'))
                    obj.practical_marks = clean_mark(r_data.get('practical_marks'))
                    obj.ca_marks = clean_mark(r_data.get('ca_marks'))
                    obj.hw_marks = clean_mark(r_data.get('hw_marks'))
                    obj.remarks = r_data.get('remarks', '')
                    obj.save()  # full save -> recomputes total/grade/gpa/is_passed

                    if created_now:
                        created += 1
                    else:
                        updated += 1
            except Exception as e:
                errors.append({"error": str(e), "student_id": r_data.get('student_id') or r_data.get('student')})

        return Response({
            "created": created,
            "updated": updated,
            "errors": errors
        }, status=status.HTTP_200_OK if (created or updated or not errors) else status.HTTP_400_BAD_REQUEST)

class ResultViewSet(CachedListMixin, viewsets.ModelViewSet):
    queryset = Result.objects.all()
    serializer_class = ResultSerializer
    permission_classes = [IsAuthenticated, SubjectResultWritePermission]
    cache_prefix = 'results-list'

    def get_queryset(self):
        auto_fix_examination_types()
        sid = get_user_school_id(self.request.user, self.request)
        base_select = (
            'examination',
            'examination__classroom',
            'examination__section',
            'student',
            'student__user',
            'student__classroom',
            'student__section',
            'student__optional_subject',
            'subject'
        )
        from academics.models import StudentEnrollment
        enrollment_prefetch = Prefetch(
            'student__enrollments',
            queryset=StudentEnrollment.objects.select_related('classroom', 'section', 'optional_subject'),
        )
        if not sid:
            if is_global_admin(self.request.user):
                qs = Result.objects.all().select_related(*base_select).prefetch_related('examination__slots', enrollment_prefetch)
            else:
                return Result.objects.none()
        else:
            if is_global_admin(self.request.user) and not sid:
                qs = Result.objects.all().select_related(*base_select).prefetch_related('examination__slots', enrollment_prefetch)
            else:
                qs = Result.objects.filter(examination__school_id=sid).select_related(*base_select).prefetch_related('examination__slots', enrollment_prefetch)

        user = self.request.user
        assigned_only = self.request.query_params.get('assigned_only', '').lower() == 'true'
        role = str(getattr(getattr(user, 'profile', None), 'role', '')).lower().strip() if user and user.is_authenticated else ''
        designation = str(getattr(getattr(user, 'profile', None), 'designation', '') or '').lower().strip() if user and user.is_authenticated else ''
        is_teacher = 'teacher' in role or role in ('teacher', 'assistant_teacher', 'staff') or 'শিক্ষক' in designation or 'teacher' in designation

        if assigned_only and not is_effective_admin(user, self.request):
            profile = getattr(user, 'profile', None)
            from academics.models import TeacherAssignment
            assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
            if profile and profile.assigned_subject_id:
                assigned_subj_ids.add(profile.assigned_subject_id)
            qs = qs.filter(subject_id__in=assigned_subj_ids)

        eid = self.request.query_params.get('examination')
        if eid:
            qs = qs.filter(examination_id=eid)

        exam_type = self.request.query_params.get('exam_type')
        if exam_type:
            qs = qs.filter(examination__exam_type=exam_type)

        section_id = self.request.query_params.get('section')
        if section_id:
            enrollment_filter = {
                'student__enrollments__academic_year': F('examination__year'),
                'student__enrollments__classroom_id': F('examination__classroom_id'),
            }
            if section_id == 'null':
                qs = qs.filter(**enrollment_filter, student__enrollments__section__isnull=True)
            elif ',' in section_id:
                ids = [s.strip() for s in section_id.split(',') if s.strip().isdigit()]
                if ids: qs = qs.filter(**enrollment_filter, student__enrollments__section_id__in=ids)
            elif section_id.isdigit():
                qs = qs.filter(**enrollment_filter, student__enrollments__section_id=int(section_id))

        student_id = self.request.query_params.get('student')
        if student_id:
            qs = qs.filter(student_id=student_id)

        classroom_id = self.request.query_params.get('classroom')
        if classroom_id:
            qs = qs.filter(examination__classroom_id=classroom_id)

        subject_id = self.request.query_params.get('subject')
        if subject_id:
            qs = qs.filter(subject_id=subject_id)

        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(Q(examination__year=year) | Q(examination__exam_date__year=year))

        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user and user.is_authenticated and not is_effective_admin(user, self.request):
            profile = getattr(user, 'profile', None)
            if profile and profile.role == 'teacher':
                subj = serializer.validated_data.get('subject')
                subj_id = subj.id if subj else None
                from academics.models import TeacherAssignment
                from rest_framework.exceptions import ValidationError
                assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                if profile.assigned_subject_id:
                    assigned_subj_ids.add(profile.assigned_subject_id)
                if subj_id and subj_id not in assigned_subj_ids:
                    raise ValidationError({"detail": "আপনি আপনার প্রোফাইলে বরাদ্দকৃত বা যুক্ত বিষয় ছাড়া অন্য বিষয়ের নম্বর ইনপুট করতে পারবেন না।"})
        serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        if user and user.is_authenticated and not is_effective_admin(user, self.request):
            profile = getattr(user, 'profile', None)
            if profile and profile.role == 'teacher':
                subj = serializer.validated_data.get('subject') or serializer.instance.subject
                subj_id = subj.id if subj else None
                from academics.models import TeacherAssignment
                from rest_framework.exceptions import ValidationError
                assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                if profile.assigned_subject_id:
                    assigned_subj_ids.add(profile.assigned_subject_id)
                if subj_id and subj_id not in assigned_subj_ids:
                    raise ValidationError({"detail": "আপনি আপনার প্রোফাইলে বরাদ্দকৃত বা যুক্ত বিষয় ছাড়া অন্য বিষয়ের নম্বর পরিবর্তন করতে পারবেন না।"})
        serializer.save()

class StudentOverallResultViewSet(CachedListMixin, viewsets.ModelViewSet):
    queryset = StudentOverallResult.objects.all()
    serializer_class = StudentOverallResultSerializer
    permission_classes = [IsAuthenticated]
    cache_prefix = 'overall-results-list'
    def get_queryset(self):
        auto_fix_examination_types()
        sid = get_user_school_id(self.request.user, self.request)
        from academics.models import StudentEnrollment
        enrollment_prefetch = Prefetch(
            'student__enrollments',
            queryset=StudentEnrollment.objects.select_related('classroom', 'section', 'optional_subject'),
        )
        if not sid:
            if is_global_admin(self.request.user):
                return StudentOverallResult.objects.all().select_related('examination', 'student__user').prefetch_related(enrollment_prefetch)
            return StudentOverallResult.objects.none()

        # Global admin viewing everything
        if is_global_admin(self.request.user) and not sid:
            qs = StudentOverallResult.objects.all().select_related('examination', 'student__user').prefetch_related(enrollment_prefetch)
        else:
            qs = StudentOverallResult.objects.filter(examination__school_id=sid).select_related('examination', 'student__user').prefetch_related(enrollment_prefetch)

        eid = self.request.query_params.get('examination')
        if eid: qs = qs.filter(examination_id=eid)

        # A single student's overall row. Without this the endpoint returned every
        # student's row of the examination and callers reading `[0]` picked up an
        # unrelated student's total (e.g. another student's 857 shown on a card).
        student_id = self.request.query_params.get('student')
        if student_id:
            sids = [s.strip() for s in str(student_id).split(',') if s.strip()]
            if sids:
                qs = qs.filter(student_id__in=sids)

        section_id = self.request.query_params.get('section')
        if section_id and section_id != 'null':
            enrollment_filter = {
                'student__enrollments__academic_year': F('examination__year'),
                'student__enrollments__classroom_id': F('examination__classroom_id'),
            }
            if ',' in section_id:
                ids = [s.strip() for s in section_id.split(',') if s.strip().isdigit()]
                if ids: qs = qs.filter(**enrollment_filter, student__enrollments__section_id__in=ids)
            elif section_id.isdigit():
                qs = qs.filter(**enrollment_filter, student__enrollments__section_id=int(section_id))
        elif section_id == 'null':
            qs = qs.filter(
                student__enrollments__academic_year=F('examination__year'),
                student__enrollments__classroom_id=F('examination__classroom_id'),
                student__enrollments__section__isnull=True,
            )

        return qs

    @action(detail=False, methods=['get'])
    def combined_by_exam_type(self, request):
        auto_fix_examination_types()
        student_id = request.query_params.get('student')
        exam_type = request.query_params.get('exam_type')
        year = request.query_params.get('year')

        if not student_id or not exam_type:
            return Response({"detail": "Missing parameters"}, status=400)

        qs = StudentOverallResult.objects.filter(
            student_id=student_id,
            examination__exam_type=exam_type
        )
        if year:
            qs = qs.filter(Q(examination__year=year) | Q(examination__exam_date__year=year))

        res = qs.first()
        if not res:
            return Response({"detail": "Not found"}, status=404)

        serializer = self.get_serializer(res)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def combined_rank_list_by_exam_type(self, request):
        auto_fix_examination_types()
        exam_type = request.query_params.get('exam_type')
        classroom_id = request.query_params.get('classroom')
        section_id = request.query_params.get('section')
        year = request.query_params.get('year')
        sid = get_user_school_id(request.user, request)

        if not exam_type or not classroom_id:
            return Response({"detail": "Missing parameters"}, status=400)

        qs = StudentOverallResult.objects.filter(
            examination__school_id=sid,
            examination__exam_type=exam_type,
            examination__classroom_id=classroom_id
        )

        if section_id and section_id != 'null':
            enrollment_filter = {
                'student__enrollments__academic_year': F('examination__year'),
                'student__enrollments__classroom_id': F('examination__classroom_id'),
            }
            if ',' in str(section_id):
                ids = [s.strip() for s in str(section_id).split(',') if s.strip().isdigit()]
                if ids:
                    qs = qs.filter(**enrollment_filter, student__enrollments__section_id__in=ids)
            elif str(section_id).isdigit():
                qs = qs.filter(**enrollment_filter, student__enrollments__section_id=int(section_id))
        if year:
             qs = qs.filter(Q(examination__year=year) | Q(examination__exam_date__year=year))

        # Optimize large list fetches by prefetching related data
        from academics.models import StudentEnrollment
        qs = qs.select_related('student__user', 'examination__classroom').prefetch_related(
            Prefetch(
                'student__enrollments',
                queryset=StudentEnrollment.objects.select_related('classroom', 'section', 'optional_subject'),
            )
        )

        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def dashboard_result_summary(self, request):
        try:
            sid = get_user_school_id(request.user, request)
            if not sid: return Response([])
            
            # Get latest exam for EACH classroom to show a complete school-wide summary
            year = request.query_params.get('year')
            exams_qs = Examination.objects.filter(school_id=sid)
            if year:
                exams_qs = exams_qs.filter(year=year)

            if not exams_qs.exists():
                return Response([])

            # Find the latest exam ID for each classroom
            class_ids = exams_qs.values_list('classroom_id', flat=True).distinct()
            exam_ids = []
            for cid in class_ids:
                latest = exams_qs.filter(classroom_id=cid).order_by('-exam_date', '-id').first()
                if latest:
                    exam_ids.append(latest.id)

            if not exam_ids:
                return Response([])
            
            # Get all results for this exam
            results = Result.objects.filter(examination_id__in=exam_ids).select_related(
                'subject', 'examination', 
                'student__classroom', 'student'
            )
            
            # Get ALL students for this school (to calculate total, absent etc)
            from academics.models import StudentProfile
            all_students = StudentProfile.objects.filter(school_id=sid).select_related('classroom')
            
            # First, group results by student to get per-student data
            student_results = {}
            max_results_per_class = {} # To detect missing subjects

            for r in results:
                if not r.student_id:
                    continue
                if r.student_id not in student_results:
                    student_results[r.student_id] = {
                        'student': r.student,
                        'results': [],
                        'failed_count': 0
                    }
                student_results[r.student_id]['results'].append(r)
                # never-fail বিষয় (শারীরিক শিক্ষা, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা, জীবন ও জীবিকা,
                # শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি) কখনো ফেল হিসেবে গোনা হয় না।
                if not r.is_passed and not _is_never_fail_subject(r.subject.name if r.subject else ''):
                    student_results[r.student_id]['failed_count'] += 1

                # Track max subjects per class
                c_name = r.student.classroom.name if r.student.classroom else 'Unknown'
                cnt = len(student_results[r.student_id]['results'])
                if c_name not in max_results_per_class or cnt > max_results_per_class[c_name]:
                    max_results_per_class[c_name] = cnt

            # Now build summary per classroom
            summary = {}
            for student in all_students:
                if not student.classroom:
                    continue
                c_name = student.classroom.name
                if c_name not in summary:
                    # Initialize with all the required fields
                    summary[c_name] = {
                        'class_name': c_name,
                        'total': 0,
                        'absent': 0,
                        'passed': 0,
                        'incomplete': 0,
                        'inc_1': 0, 'inc_2': 0, 'inc_3': 0, 'inc_4': 0, 'inc_5_plus': 0,
                        'failed_1': 0,
                        'failed_2': 0,
                        'failed_3': 0,
                        'failed_4': 0,
                        'failed_5': 0,
                        'failed_6': 0,
                        'failed_7': 0,
                        'failed_8': 0,
                        'failed_9': 0,
                        'failed_10': 0,
                        'failed_10_plus': 0
                    }
                
                summary[c_name]['total'] += 1
                
                if student.id not in student_results:
                    # No results: absent
                    summary[c_name]['absent'] += 1
                else:
                    # Has results: check pass/fail and failed count
                    student_data = student_results[student.id]

                    # Detect Incomplete Subjects
                    incomplete_sub_count = 0
                    for r in student_data['results']:
                        if (float(r.written_marks or 0) == 0 and
                            float(r.mcq_marks or 0) == 0 and
                            float(r.practical_marks or 0) == 0):
                            incomplete_sub_count += 1

                    missing_count = max_results_per_class.get(c_name, 0) - len(student_data['results'])
                    total_inc = incomplete_sub_count + max(0, missing_count)

                    if total_inc > 0:
                        summary[c_name]['incomplete'] += 1
                        if total_inc == 1: summary[c_name]['inc_1'] += 1
                        elif total_inc == 2: summary[c_name]['inc_2'] += 1
                        elif total_inc == 3: summary[c_name]['inc_3'] += 1
                        elif total_inc == 4: summary[c_name]['inc_4'] += 1
                        else: summary[c_name]['inc_5_plus'] += 1

                    if student_data['failed_count'] == 0:
                        summary[c_name]['passed'] += 1
                    else:
                        # Count failed count
                        failed_count = student_data['failed_count']
                        if failed_count <= 10:
                            summary[c_name][f'failed_{failed_count}'] += 1
                        else:
                            summary[c_name]['failed_10_plus'] += 1
            
            # Convert to list
            return Response(list(summary.values()))
        except Exception as e:
            print(f"Error generating dashboard result summary: {e}")
            return Response([])

    @action(detail=False, methods=['post'])
    def translate_card(self, request):
        from .translator import translate_to_english
        data = request.data
        translated = translate_to_english(data)
        return Response(translated)
