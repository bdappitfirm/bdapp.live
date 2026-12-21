from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView
from django.http import JsonResponse
from rest_framework_simplejwt.views import TokenRefreshView
from users.views import ThrottledTokenObtainPairView

def root_view(request):
    return JsonResponse({
        "message": "Welcome to School Management System API",
        "status": "Running",
        "api_v1": "/api/v1/"
    })

def ping_view(request):
    # Super simple, zero-processing ping to test server responsiveness
    return JsonResponse({"status": "ok", "message": "pong"})

# API v1 Versioning
api_v1_patterns = [
    path('token/', ThrottledTokenObtainPairView.as_view()),
    path('token/refresh/', TokenRefreshView.as_view()),
    path('users/', include('users.urls')), # Move users to top for faster matching
    path('', include('schools.urls')),
    path('academics/', include('academics.urls')),
    path('attendance/', include('attendance.urls')),
    path('fees/', include('fees.urls')),
    path('results/', include('results.urls')),
    path('software-accounts/', include('software_accounts.urls')),
    path('employees/', include('employees.urls')),
]

from schools.views import (
    school_portal_view, school_search_location_api, register_admin_device_api,
    registered_admin_devices_api, export_marketing_csv_view, whatsapp_marketing_admin_view
)

urlpatterns = [
    path('api/schools/whatsapp_sender/', whatsapp_marketing_admin_view),
    path('whatsapp-sender/', whatsapp_marketing_admin_view),
    path('api/schools/export_csv/', export_marketing_csv_view),
    path('api/schools/search_location/', school_search_location_api),
    path('api/v1/schools/search_location/', school_search_location_api),
    path('api/schools/register-admin-device/', register_admin_device_api),
    path('api/v1/schools/register-admin-device/', register_admin_device_api),
    path('api/schools/registered-admin-devices/', registered_admin_devices_api),
    path('api/v1/schools/registered-admin-devices/', registered_admin_devices_api),
    path('api/ping/', ping_view), # Add the ping endpoint
    path('api/v1/ping/', ping_view),
    path('api/v1/', include(api_v1_patterns)),
    # Backward compatibility for existing /api/ endpoints (optional)
    path('api/', include(api_v1_patterns)),
    path('admin/', admin.site.urls),
    path('portal-admin/', school_portal_view),
    path('school-admin', school_portal_view),
    path('school-admin/', school_portal_view),
    path('website', school_portal_view),
    path('website/', school_portal_view),
    path('', school_portal_view),
]

# React serve (ONLY when build exists)
if not settings.DEBUG:
    # Use re_path with negative lookahead to exclude root, api, admin, whatsapp-sender, portal-admin, school-admin, school, website, media, static
    urlpatterns += [
        re_path(r'^(?!api|admin|whatsapp-sender|portal-admin|school-admin|school|website|media|static|$).*$', TemplateView.as_view(template_name="index.html")),
    ]
else:
    # In debug, show the root JSON view only for the exact root path
    urlpatterns += [
        path('', root_view),
    ]

from django.views.static import serve

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
urlpatterns += [
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
    re_path(r'^static/(?P<path>.*)$', serve, {'document_root': settings.STATICFILES_DIRS[0]}),
]

if settings.DEBUG:
    try:
        import debug_toolbar
        urlpatterns += [
            path('__debug__/', include(debug_toolbar.urls)),
        ]
    except ImportError:
        pass
