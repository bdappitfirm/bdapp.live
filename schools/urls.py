from django.urls import path, include
from .views import (
    SchoolViewSet, dashboard_stats, AdvertisementViewSet,
    AdvertisementBySchool, AdvertisementBulk, BulkSchoolSetup, BanbeisDetailView,
    SubjectMarkConfigViewSet, school_search_location_api,
    register_admin_device_api, registered_admin_devices_api, export_marketing_csv_view,
    whatsapp_marketing_admin_view
)
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register(r'schools', SchoolViewSet)
router.register(r'ads', AdvertisementViewSet, basename='ads')
router.register(r'subject-mark-configs', SubjectMarkConfigViewSet, basename='subject-mark-configs')

urlpatterns = [
    path('api/schools/search_location/', school_search_location_api, name='school-search-location-api'),
    path('api/schools/export_csv/', export_marketing_csv_view, name='export-marketing-csv'),
    path('admin-whatsapp-sender/', whatsapp_marketing_admin_view, name='admin-whatsapp-sender'),
    path('api/schools/register-admin-device/', register_admin_device_api, name='register-admin-device'),
    path('api/schools/registered-admin-devices/', registered_admin_devices_api, name='registered-admin-devices'),
    path('api/v1/schools/register-admin-device/', register_admin_device_api, name='v1-register-admin-device'),
    path('api/v1/schools/registered-admin-devices/', registered_admin_devices_api, name='v1-registered-admin-devices'),
    path('dashboard-stats/', dashboard_stats, name='dashboard-stats'),
    path('setup-bulk/', BulkSchoolSetup.as_view(), name='school-setup-bulk'),
    path('banbeis/<int:school_id>/', BanbeisDetailView.as_view(), name='banbeis-detail'),
    path('banbeis/<int:school_id>/fetch_external/', BanbeisDetailView.as_view(), name='banbeis-fetch-external'),
    path('', include(router.urls)),
    # Ads convenience endpoints
    path('schools/<int:school_id>/ads/', AdvertisementBySchool.as_view(), name='school-ads'),
    path('ads/bulk/', AdvertisementBulk.as_view(), name='ads-bulk'),
]
