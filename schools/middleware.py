# backend/schools/middleware.py
from django.utils.deprecation import MiddlewareMixin
from .models import School
import threading

_thread_locals = threading.local()

def get_current_school():
    """Returns the current school for this request/thread."""
    return getattr(_thread_locals, 'school', None)

class TenantMiddleware(MiddlewareMixin):
    """Middleware to attach the current school to the request."""
    def process_request(self, request):
        # 0. Canonical host redirect: www.<subdomain>.bdedu.bd -> https://<subdomain>.bdedu.bd
        host = request.get_host().split(':')[0].lower()
        if host.endswith('.bdedu.bd') and host.startswith('www.'):
            clean_host = host[4:]  # e.g. 'dnhs.bdedu.bd'
            if clean_host != 'bdedu.bd':
                from django.http import HttpResponsePermanentRedirect
                return HttpResponsePermanentRedirect(f"https://{clean_host}{request.get_full_path()}")

        school = None

        # 1. Top priority: Explicit query parameter (?school=X or ?school_id=X)
        school_id = request.GET.get('school') or request.GET.get('school_id')
        if school_id:
            try:
                school = School.objects.get(pk=int(school_id))
            except (School.DoesNotExist, ValueError):
                school = None

        # 2. Second priority: Path-based /school/<id>/...
        if not school:
            path_parts = request.path.strip('/').split('/')
            if len(path_parts) > 1 and path_parts[0] == 'school':
                try:
                    school = School.objects.get(pk=int(path_parts[1]))
                except (School.DoesNotExist, ValueError):
                    school = None

        # 3. Third priority: Subdomain (e.g., bhs.bdedu.bd or www.bhs.bdedu.bd)
        if not school:
            host = request.get_host().split(':')[0].lower()
            if host.endswith('.bdedu.bd'):
                subdomain = host[:-len('.bdedu.bd')]
                if subdomain.startswith('www.'):
                    subdomain = subdomain[4:]
                if subdomain and subdomain != 'www':
                    try:
                        school = School.objects.get(subdomain=subdomain)
                    except School.DoesNotExist:
                        school = School.objects.filter(subdomain__iexact=subdomain).first()
                        if not school:
                            school = School.objects.filter(subdomain__icontains=subdomain).first()
                        if not school:
                            school = School.objects.filter(name__icontains=subdomain).first()
            elif host.endswith('.localhost') or '.127.0.0.1' in host:
                parts = host.split('.')
                if len(parts) >= 2:
                    subdomain = parts[0]
                    if subdomain.startswith('www.'):
                        subdomain = subdomain[4:]
                    if subdomain and subdomain not in ['www', 'localhost', '127']:
                        try:
                            school = School.objects.get(subdomain=subdomain)
                        except School.DoesNotExist:
                            school = School.objects.filter(subdomain__iexact=subdomain).first()

        # 4. Fourth priority: Custom header (HTTP_X_SCHOOL_ID)
        if not school:
            header_school_id = request.META.get('HTTP_X_SCHOOL_ID')
            if header_school_id:
                try:
                    school = School.objects.get(pk=int(header_school_id))
                except (School.DoesNotExist, ValueError):
                    school = None

        # Save school in thread-local and request
        _thread_locals.school = school
        request.current_school = school
