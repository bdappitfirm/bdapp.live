import logging
import traceback
from django.http import JsonResponse
from django.conf import settings

logger = logging.getLogger(__name__)

class GlobalExceptionHandlerMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        try:
            response = self.get_response(request)
            if request.path.startswith('/api/'):
                response['Cache-Control'] = 'no-cache, no-store, must-revalidate, max-age=0'
                response['Pragma'] = 'no-cache'
                response['Expires'] = '0'
                if hasattr(request, 'user') and request.user and request.user.is_authenticated:
                    user = request.user
                    profile = getattr(user, 'profile', None)
                    if profile and profile.role in ('teacher', 'assistant_teacher', 'staff'):
                        from academics.models import TeacherAssignment
                        ids = list(TeacherAssignment.objects.filter(teacher=user, subject__isnull=False).values_list('subject_id', flat=True))
                        if profile.assigned_subject_id:
                            ids.append(profile.assigned_subject_id)
                        if ids:
                            response['X-Assigned-Subject-IDs'] = ','.join(map(str, set(ids)))
            return response
        except Exception as e:
            # Log the error
            logger.error(f"Unhandled exception: {str(e)}")
            logger.error(traceback.format_exc())

            # Return a JSON response instead of a 500 HTML page
            error_data = {
                "detail": "An unexpected server error occurred. Please try again later.",
                "error_type": e.__class__.__name__
            }
            
            # Include more info in debug mode
            if settings.DEBUG:
                error_data["message"] = str(e)
                error_data["traceback"] = traceback.format_exc()

            return JsonResponse(error_data, status=500)
