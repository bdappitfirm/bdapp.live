from django.urls import path, include
from .views import TeacherProfileViewSet
from django.contrib.auth.models import Group
from rest_framework import viewsets, permissions
from rest_framework.serializers import ModelSerializer

from rest_framework.routers import DefaultRouter
from .views import (
    UserRegistrationView,
    UserProfileView,
    CurrentUserView,
    AdminProfileViewSet,
    ParentProfileViewSet,
    CommitteeProfileViewSet,
    TaskViewSet,
    send_sms_view,
    send_bulk_sms_view,
    send_template_sms_view,
    UsernameAvailabilityView,
    CreateProfileView,
    SoftwareAssistantView,
    AIChatView,
    VoiceUploadView,
    WhatsAppSendView,
    TelegramSendView,
    AutoRuleSuggestionView,
    ForgotPasswordView,
    ResetPasswordConfirmView,
    ChangePasswordView,
    ExportSchoolCredentialsView,
    VerifyPasswordView,
    GenerateSupportPinView,
    VerifySupportPinView,
    ImpersonateUserView,
    SupportCallCreateView,
    SupportCallMyActiveView,
    SupportCallQueueView,
    SupportCallAcceptView,
    SupportCallRejectView,
    SupportCallCancelView,
    SupportCallEndView,
    SupportCallPingView,
    ActivityLogViewSet,
    RemoveBackgroundAPIView,
    AddNavyBlueBackgroundAPIView,
    SalaryStructureViewSet,
    PayrollRecordViewSet,
)

router = DefaultRouter()
router.register(r'admins', AdminProfileViewSet, basename='admins')
router.register(r'parents', ParentProfileViewSet, basename='parents')
router.register(r'committees', CommitteeProfileViewSet, basename='committees')
router.register(r'teachers', TeacherProfileViewSet, basename='teachers')
router.register(r'tasks', TaskViewSet, basename='tasks')
router.register(r'activities', ActivityLogViewSet, basename='activities')
router.register(r'payroll/structures', SalaryStructureViewSet, basename='salary-structures')
router.register(r'payroll/records', PayrollRecordViewSet, basename='payroll-records')

# Expose Groups CRUD
class GroupSerializer(ModelSerializer):
    class Meta:
        model = Group
        fields = ['id', 'name']

class GroupViewSet(viewsets.ModelViewSet):
    queryset = Group.objects.all()
    serializer_class = GroupSerializer
    permission_classes = [permissions.AllowAny]

router.register(r'groups', GroupViewSet, basename='groups')

urlpatterns = [
    path('support/generate-pin/', GenerateSupportPinView.as_view(), name='generate-support-pin'),
    path('support/verify-pin/', VerifySupportPinView.as_view(), name='verify-support-pin'),
    path('support/impersonate/', ImpersonateUserView.as_view(), name='impersonate-user'),
    path('support/calls/', SupportCallCreateView.as_view(), name='support-call-create'),
    path('support/calls/active/', SupportCallMyActiveView.as_view(), name='support-call-active'),
    path('support/calls/queue/', SupportCallQueueView.as_view(), name='support-call-queue'),
    path('support/calls/<int:call_id>/accept/', SupportCallAcceptView.as_view(), name='support-call-accept'),
    path('support/calls/<int:call_id>/reject/', SupportCallRejectView.as_view(), name='support-call-reject'),
    path('support/calls/<int:call_id>/cancel/', SupportCallCancelView.as_view(), name='support-call-cancel'),
    path('support/calls/<int:call_id>/end/', SupportCallEndView.as_view(), name='support-call-end'),
    path('support/calls/<int:call_id>/ping/', SupportCallPingView.as_view(), name='support-call-ping'),
    path('', include(router.urls)),
    path('register/', UserRegistrationView.as_view(), name='register'),
    path('profile/', UserProfileView.as_view(), name='profile'),
    path('me/', CurrentUserView.as_view(), name='current-user'),
    path('me/create_profile/', CreateProfileView.as_view(), name='create-profile'),
    path('username-availability/', UsernameAvailabilityView.as_view(), name='username-availability'),
    # Password endpoints
    path('password/forgot/', ForgotPasswordView.as_view(), name='forgot-password'),
    path('password/reset-confirm/', ResetPasswordConfirmView.as_view(), name='reset-password-confirm'),
    path('password/change/', ChangePasswordView.as_view(), name='change-password'),
    path('password/verify/', VerifyPasswordView.as_view(), name='verify-password'),
    path('credentials/export/', ExportSchoolCredentialsView.as_view(), name='export-credentials'),
    # SMS endpoints
    path('sms/send/', send_sms_view, name='send-sms'),
    path('sms/bulk/', send_bulk_sms_view, name='send-bulk-sms'),
    path('sms/template/', send_template_sms_view, name='send-template-sms'),
    path('assistant/', SoftwareAssistantView.as_view(), name='software-assistant'),
    path('assistant/chat/', AIChatView.as_view(), name='software-assistant-chat'),
    path('assistant/auto-rules/', AutoRuleSuggestionView.as_view(), name='assistant-auto-rules'),
    path('voice/upload/', VoiceUploadView.as_view(), name='voice-upload'),
    path('whatsapp/send/', WhatsAppSendView.as_view(), name='whatsapp-send'),
    path('telegram/send/', TelegramSendView.as_view(), name='telegram-send'),
    path('process-photo/remove-bg/', RemoveBackgroundAPIView.as_view(), name='process-photo-remove-bg'),
    path('process-photo/add-bg/', AddNavyBlueBackgroundAPIView.as_view(), name='process-photo-add-bg'),
]