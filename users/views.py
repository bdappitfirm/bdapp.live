from rest_framework import generics, permissions, status, viewsets, serializers
from rest_framework_simplejwt.views import TokenObtainPairView
from users.permissions import (
    AdminOrReadOnly, RolePermission, TeacherSelfOrAdminChange,
    IsSchoolMember, is_global_admin, get_user_school_id
)
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.contrib.auth import get_user_model
from django.db import models
from django.db.models import Sum, F, Count, Q
from django.db.models.functions import TruncDate
from .models import Profile, AdminProfile, ParentProfile, CommitteeProfile, Task, AssistantLog, AssistantMemory, SupportCall, ActivityLog, SalaryStructure, PayrollRecord
from .serializers import (
    UserSerializer,
    ProfileSerializer,
    UserRegistrationSerializer,
    AdminProfileSerializer,
    ParentProfileSerializer,
    CommitteeProfileSerializer,
    TeacherProfileSerializer,
    TaskSerializer,
    ActivityLogSerializer,
    SalaryStructureSerializer,
    PayrollRecordSerializer,
)
from .sms_service import send_sms, send_bulk_sms, send_bulk_sms_async, SMSTemplates
from django.core.files.storage import default_storage
from django.conf import settings
from django.core.cache import cache
from rest_framework_simplejwt.tokens import RefreshToken
import os
import time
import requests
import re
import random
import unicodedata
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .assistant_logic import AssistantLogic

User = get_user_model()

class ThrottledTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password')

        if username:
            username = unicodedata.normalize('NFKC', username).strip()

            # 1. Handle Roll Number Resolution if school_id is provided
            # The frontend can send school_id in the request body
            school_id = self.context['request'].data.get('school_id')
            if username.isdigit() and school_id:
                from academics.models import StudentProfile
                try:
                    # Try finding by roll number in the given school
                    student = StudentProfile.objects.filter(
                        school_id=school_id,
                        roll_number=username
                    ).select_related('user').first()

                    if student and student.user:
                        username = student.user.username
                except Exception:
                    pass

            from django.contrib.auth import authenticate
            user = authenticate(username=username, password=password)

            # Special handling for usernames with ZWJ (Zero Width Joiner) prefix
            # as seen in some parts of the system
            if not user and not username.startswith('\u200d'):
                zwj_username = f'\u200d{username}'
                user = authenticate(username=zwj_username, password=password)
                if user:
                    username = zwj_username

            if not user:
                raise serializers.ValidationError({'detail': 'সঠিক ইউজারনেম বা পাসওয়ার্ড দিন। অথবা আপনার শিক্ষা প্রতিষ্ঠানের এডমিনের সাথে যোগাযোগ করুন।'})

            attrs['username'] = username

        return super().validate(attrs)

class ThrottledTokenObtainPairView(TokenObtainPairView):
    serializer_class = ThrottledTokenObtainPairSerializer

class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        try:
            user = request.user
            profile, _ = Profile.objects.get_or_create(user=user)
            prof_data = ProfileSerializer(profile, context={'request': request}).data

            from users.permissions import is_effective_admin
            if not is_effective_admin(user, request):
                role = str(getattr(profile, 'role', '') or '').strip().lower()
                designation = str(getattr(profile, 'designation', '') or '').strip().lower()
                is_teacher = 'teacher' in role or role in ('teacher', 'assistant_teacher', 'staff') or 'শিক্ষক' in designation or 'teacher' in designation
                if is_teacher:
                    from academics.models import TeacherAssignment, Subject
                    from academics.serializers import SubjectSerializer
                    assigned_subj_ids = set(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                    if profile.assigned_subject_id:
                        assigned_subj_ids.add(profile.assigned_subject_id)

                    assigned_subjs = Subject.objects.filter(id__in=assigned_subj_ids)
                    prof_data["assigned_subject_ids"] = list(assigned_subj_ids)
                    prof_data["assigned_subjects"] = SubjectSerializer(assigned_subjs, many=True, context={'request': request}).data

            from backend.cache_utils import get_global_cache_version
            data = {
                "user": UserSerializer(user, context={'request': request}).data,
                "profile": prof_data,
                "data_version": get_global_cache_version()
            }
            # Include student profile data if available
            if profile.role == 'student':
                from academics.models import StudentProfile
                from academics.serializers import StudentProfileSerializer
                sp = StudentProfile.objects.filter(user=user).first()
                if sp:
                    data["student_profile"] = StudentProfileSerializer(sp, context={'request': request}).data

            return Response(data)
        except Exception as e:
            import traceback
            print(f"CurrentUserView ERROR: {type(e).__name__}: {e}")
            traceback.print_exc()
            return Response({
                "error": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def patch(self, request):
        user = request.user
        data = request.data
        for field in ['first_name', 'last_name', 'email', 'phone_number']:
            if field in data: setattr(user, field, data[field])
        if 'photo' in request.FILES: user.photo = request.FILES['photo']
        user.save()
        if 'gender' in data:
            try:
                profile = Profile.objects.get(user=user)
                profile.gender = data['gender']
                profile.save()
            except Exception: pass
        return Response({"message": "Updated", "user": UserSerializer(user, context={'request': request}).data})

class UserProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_object(self): return Profile.objects.get_user_or_create(self.request.user)
    def patch(self, request, *args, **kwargs):
        try:
            profile = Profile.objects.get(user=request.user)
            serializer = self.get_serializer(profile, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()

            # Handle StudentProfile specific fields
            if profile.role == 'student':
                from academics.models import StudentProfile
                sp = StudentProfile.objects.filter(user=request.user).first()
                if sp:
                    updated = False
                    for f in ['ssc_board', 'ssc_roll', 'ssc_registration', 'ssc_session', 'ssc_gpa']:
                        if f in request.data:
                            setattr(sp, f, request.data[f])
                            updated = True
                    if updated:
                        sp.save()

            return Response(serializer.data)
        except Exception as e:
            return Response({"error": str(e)}, status=400)

class AdminProfileViewSet(viewsets.ModelViewSet):
    queryset = AdminProfile.objects.all()
    serializer_class = AdminProfileSerializer
    permission_classes = [AdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    def get_queryset(self):
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            return AdminProfile.objects.filter(school_id=sid)

        sid = get_user_school_id(self.request.user, self.request)
        if not sid:
            if is_global_admin(self.request.user):
                return AdminProfile.objects.all()
            return AdminProfile.objects.none()
        return AdminProfile.objects.filter(school_id=sid)

class ParentProfileViewSet(viewsets.ModelViewSet):
    queryset = ParentProfile.objects.all()
    serializer_class = ParentProfileSerializer
    permission_classes = [AdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    def get_queryset(self):
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            return ParentProfile.objects.filter(school_id=sid)

        sid = get_user_school_id(self.request.user, self.request)
        if not sid:
            if is_global_admin(self.request.user):
                return ParentProfile.objects.all()
            return ParentProfile.objects.none()
        return ParentProfile.objects.filter(school_id=sid)

class CommitteeProfileViewSet(viewsets.ModelViewSet):
    queryset = CommitteeProfile.objects.all()
    serializer_class = CommitteeProfileSerializer
    permission_classes = [AdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    def get_queryset(self):
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            return CommitteeProfile.objects.filter(school_id=sid)

        sid = get_user_school_id(self.request.user, self.request)
        if not sid:
            if is_global_admin(self.request.user):
                return CommitteeProfile.objects.all()
            return CommitteeProfile.objects.none()
        return CommitteeProfile.objects.filter(school_id=sid)

class TeacherProfileViewSet(viewsets.ModelViewSet):
    queryset = Profile.objects.filter(Q(role='teacher') | Q(role='admin'))
    serializer_class = TeacherProfileSerializer
    permission_classes = [AdminOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    def get_queryset(self):
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            return Profile.objects.filter(school_id=sid).filter(Q(role='teacher') | Q(role='admin'))

        sid = get_user_school_id(self.request.user, self.request)
        if not sid:
            if is_global_admin(self.request.user):
                return Profile.objects.filter(Q(role='teacher') | Q(role='admin'))
            return Profile.objects.none()
        return Profile.objects.filter(school_id=sid).filter(Q(role='teacher') | Q(role='admin'))

    def perform_create(self, serializer):
        instance = serializer.save()
        try:
            from users.utils import log_activity, get_client_ip
            full_name = instance.user.get_full_name() if instance.user else ''
            if not full_name and instance.user:
                full_name = instance.user.username

            log_activity(
                user=self.request.user,
                school=instance.school,
                action_type='teacher_create',
                details={
                    'action': 'teacher_create',
                    'action_label': 'নতুন শিক্ষক যোগ',
                    'name': full_name,
                    'designation': getattr(instance, 'designation', '') or '',
                    'role': 'teacher'
                },
                cost=5.00,
                ip_address=get_client_ip(self.request)
            )
        except Exception as e:
            print(f"Error logging teacher_create activity: {e}")
        try:
            from schools.views import sync_school_teachers
            sync_school_teachers(instance.school)
        except Exception as e:
            print(f"Error syncing school teachers: {e}")

    def perform_update(self, serializer):
        instance = serializer.save()
        try:
            from users.utils import log_activity, get_client_ip
            full_name = instance.user.get_full_name() if instance.user else ''
            if not full_name and instance.user:
                full_name = instance.user.username

            log_activity(
                user=self.request.user,
                school=instance.school,
                action_type='teacher_edit',
                details={
                    'action': 'teacher_edit',
                    'action_label': 'শিক্ষকের তথ্য আপডেট',
                    'name': full_name,
                    'designation': getattr(instance, 'designation', '') or '',
                    'role': 'teacher'
                },
                cost=0.00,
                ip_address=get_client_ip(self.request)
            )
        except Exception as e:
            print(f"Error logging teacher_edit activity: {e}")
        try:
            from schools.views import sync_school_teachers
            sync_school_teachers(instance.school)
        except Exception as e:
            print(f"Error syncing school teachers: {e}")

    def perform_destroy(self, instance):
        try:
            from users.utils import log_activity, get_client_ip
            full_name = instance.user.get_full_name() if instance.user else ''
            if not full_name and instance.user:
                full_name = instance.user.username

            log_activity(
                user=self.request.user,
                school=instance.school,
                action_type='teacher_delete',
                details={
                    'action': 'teacher_delete',
                    'action_label': 'শিক্ষক মুছে ফেলা হয়েছে (ডিলেট)',
                    'name': full_name,
                    'designation': getattr(instance, 'designation', '') or '',
                    'role': 'teacher'
                },
                cost=0.00,
                ip_address=get_client_ip(self.request)
            )
        except Exception as e:
            print(f"Error logging teacher_delete activity: {e}")
        instance.delete()

class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]
    def get_queryset(self):
        return self.queryset.filter(school=self.request.user.profile.school)

class ActivityLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ActivityLog.objects.all()
    serializer_class = ActivityLogSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        queryset = ActivityLog.objects.select_related('user', 'user__profile', 'school').all()

        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if not sid:
            sid = get_user_school_id(user, self.request)

        if sid and str(sid).isdigit():
            queryset = queryset.filter(school_id=int(sid))
        elif not is_global_admin(user):
            user_sid = getattr(getattr(user, 'profile', None), 'school_id', None)
            if user_sid:
                queryset = queryset.filter(school_id=user_sid)
            else:
                return ActivityLog.objects.none()

        return queryset.order_by('-timestamp')

    @action(detail=False, methods=['get'])
    def reports(self, request):
        user = request.user
        sid = request.query_params.get('school') or request.query_params.get('school_id')
        if not sid:
            sid = get_user_school_id(user, request)

        queryset = ActivityLog.objects.all()
        if sid and str(sid).isdigit():
            queryset = queryset.filter(school_id=int(sid))
        elif not is_global_admin(user):
            user_sid = getattr(getattr(user, 'profile', None), 'school_id', None)
            if user_sid:
                queryset = queryset.filter(school_id=user_sid)
            else:
                return Response({"total_earnings": 0, "daily_stats": [], "school_stats": []})

        total_earnings = queryset.filter(action_type__in=['profile_create', 'student_create', 'teacher_create']).aggregate(total=Sum('cost'))['total'] or 0

        daily_stats = list(
            queryset.filter(action_type__in=['profile_create', 'student_create', 'teacher_create'])
            .annotate(date=TruncDate('timestamp'))
            .values('date')
            .annotate(count=Count('id'), total_cost=Sum('cost'))
            .order_by('-date')[:30]
        )

        school_stats = list(
            queryset.filter(action_type__in=['profile_create', 'student_create', 'teacher_create'])
            .values('school__id', 'school__name')
            .annotate(count=Count('id'), total_cost=Sum('cost'))
            .order_by('-count')
        )

        return Response({
            "total_earnings": float(total_earnings),
            "daily_stats": daily_stats,
            "school_stats": school_stats
        })

class AIChatView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        from .ai_engine import SoftwareAI
        school_id = request.data.get('school') or getattr(request.user.profile, 'school_id', None)
        query = request.data.get('q')
        session_id = request.data.get('session_id')

        if not query:
            return Response({"error": "Query required"}, status=400)

        if not school_id:
            return Response({"error": "School ID required for context"}, status=400)

        ai = SoftwareAI(school_id=school_id, user=request.user)
        try:
            response = ai.ask(query, session_id=session_id, request=request)
            return Response(response)
        except Exception as e:
            return Response({"error": str(e)}, status=500)

class UsernameAvailabilityView(APIView):
    permission_classes = [permissions.AllowAny]
    def get(self, request):
        q = (request.query_params.get('q') or '').strip()
        if not q: return Response({"available": False}, status=400)
        exists = User.objects.filter(username=q).exists()
        return Response({"available": not exists})

class UserRegistrationView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]

@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def send_sms_view(request):
    data = request.data
    phone = data.get('to') or data.get('phone_number')
    message = data.get('message')
    sender = data.get('sender_mobile')
    success, msg = send_sms(phone, message, sender_mobile=sender)
    return Response({"success": success, "message": msg})

@api_view(['POST'])
def send_bulk_sms_view(request):
    data = request.data
    phones = data.get('phone_numbers') or data.get('recipients')
    message = data.get('message')
    sender = data.get('sender_mobile')

    if not phones or not isinstance(phones, list):
        return Response({"error": "phone_numbers list is required"}, status=400)

    is_async = data.get('async', False) or len(phones) > 20
    if is_async:
        success, msg = send_bulk_sms_async(phones, message, sender_mobile=sender)
        return Response({
            "success": success,
            "message": msg,
            "queued": len(phones)
        })
    else:
        results = send_bulk_sms(phones, message, sender_mobile=sender)
        sent_count = sum(1 for r in results if r['success'])
        failed_count = len(results) - sent_count

        return Response({
            "sent": sent_count,
            "failed": failed_count,
            "results": results
        })

@api_view(['POST'])
def send_template_sms_view(request):
    return Response({"status": "Feature coming soon"})

class CreateProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        profile, created = Profile.objects.get_or_create(user=request.user, defaults={'role': request.data.get('role', 'student')})
        return Response(ProfileSerializer(profile).data)

class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request): return Response({"message": "Password reset email sent"})

class ResetPasswordConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    def post(self, request): return Response({"message": "Password reset successful"})

class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        user = request.user
        if user.check_password(request.data.get('old_password')):
            user.set_password(request.data.get('new_password'))
            user.save()
            return Response({"success": True})
        return Response({"error": "Incorrect old password"}, status=400)

class VerifyPasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request):
        if request.user.check_password(request.data.get('password')): return Response({"valid": True})
        return Response({"valid": False}, status=400)

class SoftwareAssistantView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request): return Response({"status": "ready"})

class VoiceUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request): return Response({"status": "ok"})

class WhatsAppSendView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request): return Response({"status": "ok"})

class TelegramSendView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request): return Response({"status": "ok"})

class AutoRuleSuggestionView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request): return Response([])

class ExportSchoolCredentialsView(APIView):
    permission_classes = [IsSchoolMember]
    def get(self, request): return Response({"message": "Export started"})

class GenerateSupportPinView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            user = request.user
            pin = str(random.randint(100000, 999999))
            cache_key = f"support_pin_{pin}"
            school_id = get_user_school_id(user, request)
            cache_data = {
                "user_id": user.id,
                "username": user.username,
                "email": user.email,
                "full_name": getattr(getattr(user, 'profile', None), 'full_name', '') or user.username,
                "school_id": school_id,
            }
            cache.set(cache_key, cache_data, timeout=900)

            return Response({
                "success": True,
                "support_pin": pin,
                "expires_in_seconds": 900,
                "expires_in_minutes": 15,
                "message": f"আপনার সাপোর্ট পিন হলো {pin}। সমস্যা সমাধানের জন্য সাপোর্ট টিমের কাছে এই পিনটি শেয়ার করুন।"
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class VerifySupportPinView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            if not (request.user.is_superuser or request.user.is_staff or is_global_admin(request.user)):
                return Response({"error": "অনুমতি নেই।"}, status=status.HTTP_403_FORBIDDEN)

            support_pin = request.data.get("support_pin")
            if not support_pin:
                return Response({"error": "Support PIN আবশ্যক।"}, status=status.HTTP_400_BAD_REQUEST)

            cache_key = f"support_pin_{str(support_pin).strip()}"
            cache_data = cache.get(cache_key)

            if not cache_data:
                return Response({"valid": False, "error": "মেয়াদোত্তীর্ণ বা ভুল পিন।"}, status=status.HTTP_404_NOT_FOUND)

            target_user_id = cache_data.get("user_id") if isinstance(cache_data, dict) else cache_data
            target_user = User.objects.filter(id=target_user_id).first()

            if not target_user:
                return Response({"valid": False, "error": "ইউজার পাওয়া যায়নি।"}, status=status.HTTP_404_NOT_FOUND)

            profile = getattr(target_user, 'profile', None)
            return Response({
                "valid": True,
                "user_id": target_user.id,
                "username": target_user.username,
                "full_name": getattr(profile, 'full_name', '') if profile else '',
                "role": getattr(profile, 'role', '') if profile else '',
                "school_name": profile.school.name if (profile and profile.school) else '',
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ImpersonateUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            if not (request.user.is_superuser or request.user.is_staff or is_global_admin(request.user)):
                return Response({"error": "শুধুমাত্র অ্যাডমিন ইম্পারসোনেশন বা রিমোট সাপোর্ট ফিচার ব্যবহার করতে পারবেন।"}, status=status.HTTP_403_FORBIDDEN)

            target_user_id = request.data.get("user_id")
            target_username = request.data.get("username")
            support_pin = request.data.get("support_pin")

            target_user = None

            if support_pin:
                cache_key = f"support_pin_{str(support_pin).strip()}"
                cache_data = cache.get(cache_key)
                if not cache_data:
                    return Response({"error": "মেয়াদোত্তীর্ণ বা ভুল সাপোর্ট পিন। নতুন পিন জেনারেট করে চেষ্টা করুন।"}, status=status.HTTP_400_BAD_REQUEST)

                target_user_id = cache_data.get("user_id") if isinstance(cache_data, dict) else cache_data
                cache.delete(cache_key)

            if target_user_id:
                target_user = User.objects.filter(id=target_user_id).first()
            elif target_username:
                target_user = User.objects.filter(username__iexact=target_username).first()

            if not target_user:
                return Response({"error": "নির্দিষ্ট ইউজারকে পাওয়া যায়নি।"}, status=status.HTTP_404_NOT_FOUND)

            refresh = RefreshToken.for_user(target_user)
            refresh['is_impersonated'] = True
            refresh['impersonator_id'] = request.user.id
            refresh['impersonator_username'] = request.user.username

            from .utils import log_activity
            school_id = get_user_school_id(target_user, request)
            log_activity(
                user=request.user,
                school=school_id,
                action_type="SUPPORT_IMPERSONATION",
                details={
                    "impersonated_user_id": target_user.id,
                    "impersonated_username": target_user.username,
                    "by_admin": request.user.username,
                    "method": "pin" if support_pin else "admin_direct"
                }
            )

            profile, _ = Profile.objects.get_or_create(user=target_user)

            return Response({
                "success": True,
                "message": f"আপনি সফলভাবে {target_user.username} এর একাউন্টে রিমোট প্রবেশ করেছেন।",
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "is_impersonated": True,
                "impersonator_username": request.user.username,
                "school_id": school_id,
                "user": UserSerializer(target_user, context={'request': request}).data,
                "profile": ProfileSerializer(profile, context={'request': request}).data,
            })
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class SupportCallCreateView(generics.CreateAPIView): pass
class SupportCallMyActiveView(generics.ListAPIView): pass
class SupportCallQueueView(generics.ListAPIView): pass
class SupportCallAcceptView(APIView): pass
class SupportCallRejectView(APIView): pass
class SupportCallCancelView(APIView): pass
class SupportCallEndView(APIView): pass
class SupportCallPingView(APIView): pass


class SalaryStructureViewSet(viewsets.ModelViewSet):
    queryset = SalaryStructure.objects.all()
    serializer_class = SalaryStructureSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            return SalaryStructure.objects.filter(school_id=sid)
        user_school_id = get_user_school_id(self.request.user, self.request)
        if user_school_id:
            return SalaryStructure.objects.filter(school_id=user_school_id)
        return SalaryStructure.objects.none()


class PayrollRecordViewSet(viewsets.ModelViewSet):
    queryset = PayrollRecord.objects.all()
    serializer_class = PayrollRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = PayrollRecord.objects.all()
        sid = self.request.query_params.get('school') or self.request.query_params.get('school_id')
        if sid and str(sid).isdigit():
            qs = qs.filter(school_id=sid)
        else:
            user_school_id = get_user_school_id(self.request.user, self.request)
            if user_school_id:
                qs = qs.filter(school_id=user_school_id)
            else:
                return PayrollRecord.objects.none()

        month = self.request.query_params.get('month')
        year = self.request.query_params.get('year')
        status_filter = self.request.query_params.get('status')

        if month: qs = qs.filter(month=month)
        if year: qs = qs.filter(year=year)
        if status_filter: qs = qs.filter(status=status_filter)

        return qs.order_by('-year', '-month', 'teacher__first_name')

    @action(detail=False, methods=['post'])
    def generate_monthly(self, request):
        from decimal import Decimal
        school_id = request.data.get('school') or request.data.get('school_id')
        month = request.data.get('month')
        year = request.data.get('year')

        if not school_id or not month or not year:
            return Response({"error": "school, month, and year are required"}, status=400)

        teacher_profiles = Profile.objects.filter(school_id=school_id, role__in=['teacher', 'admin']).select_related('user')

        created_count = 0
        updated_count = 0

        for prof in teacher_profiles:
            teacher_user = prof.user
            struct = SalaryStructure.objects.filter(school_id=school_id, teacher=teacher_user).first()

            basic = struct.basic_salary if struct else Decimal('0.00')
            allowances = struct.get_gross_salary() - basic if struct else Decimal('0.00')
            deductions = struct.get_total_deductions() if struct else Decimal('0.00')
            gross = struct.get_gross_salary() if struct else Decimal('0.00')
            net = struct.get_net_salary() if struct else Decimal('0.00')

            record, created = PayrollRecord.objects.update_or_create(
                school_id=school_id,
                teacher=teacher_user,
                month=month,
                year=year,
                defaults={
                    'basic_salary': basic,
                    'allowances': allowances,
                    'deductions': deductions,
                    'gross_salary': gross,
                    'net_salary': net,
                    'status': 'pending'
                }
            )
            if created: created_count += 1
            else: updated_count += 1

        return Response({
            "message": f"Generated payroll for {month}/{year}",
            "created": created_count,
            "updated": updated_count
        })

    @action(detail=True, methods=['post'])
    def pay_salary(self, request, pk=None):
        from django.utils import timezone
        record = self.get_object()
        if record.status == 'paid':
            return Response({"error": "This salary is already paid"}, status=400)

        payment_method = request.data.get('payment_method', 'cash')
        payment_reference = request.data.get('payment_reference', '')
        note = request.data.get('note', '')
        payment_date = request.data.get('payment_date') or timezone.now().date()

        record.status = 'paid'
        record.payment_method = payment_method
        record.payment_reference = payment_reference
        record.note = note
        record.payment_date = payment_date
        record.save()

        return Response({
            "message": "Salary marked as paid",
            "record": PayrollRecordSerializer(record).data
        })


class RemoveBackgroundAPIView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        photo = request.FILES.get('photo')
        if not photo:
            return Response({'error': 'No photo provided'}, status=400)

        try:
            from PIL import Image, ImageOps
            from io import BytesIO
            from django.http import HttpResponse
            from .image_utils import get_rembg_session
            from rembg import remove

            session = get_rembg_session()
            img = Image.open(photo)
            img_oriented = ImageOps.exif_transpose(img)
            img_rgba = img_oriented.convert("RGBA")

            # Perform AI background removal
            if session:
                no_bg = remove(img_rgba, session=session)
            else:
                no_bg = remove(img_rgba)

            # Return PNG with transparent background
            buffer = BytesIO()
            no_bg.save(buffer, format='PNG')
            buffer.seek(0)

            return HttpResponse(buffer.getvalue(), content_type='image/png')
        except Exception as e:
            return Response({'error': f'Background removal failed: {str(e)}'}, status=500)


class AddNavyBlueBackgroundAPIView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        photo = request.FILES.get('photo')
        if not photo:
            return Response({'error': 'No photo provided'}, status=400)

        try:
            from PIL import Image, ImageOps
            from io import BytesIO
            from django.http import HttpResponse
            from .image_utils import NAVY_BLUE_RGB

            img = Image.open(photo)
            img_oriented = ImageOps.exif_transpose(img)

            # Check if transparent PNG cutout or standard image
            if img_oriented.mode in ("RGBA", "LA") or (img_oriented.mode == "P" and "transparency" in img_oriented.info):
                img_rgba = img_oriented.convert("RGBA")
                w, h = img_rgba.size
                bg = Image.new("RGB", (w, h), NAVY_BLUE_RGB)
                r, g, b, alpha = img_rgba.split()
                subject_rgb = Image.merge("RGB", (r, g, b))
                bg.paste(subject_rgb, (0, 0), mask=alpha)
            else:
                w, h = img_oriented.size
                bg = Image.new("RGB", (w, h), NAVY_BLUE_RGB)
                bg.paste(img_oriented.convert("RGB"), (0, 0))

            # Resize to max 400x400
            bg.thumbnail((400, 400), Image.Resampling.LANCZOS)

            # Compress JPEG
            buffer = BytesIO()
            bg.save(buffer, format='JPEG', quality=75, optimize=True)
            buffer.seek(0)

            return HttpResponse(buffer.getvalue(), content_type='image/jpeg')
        except Exception as e:
            return Response({'error': f'Failed to add background: {str(e)}'}, status=500)


