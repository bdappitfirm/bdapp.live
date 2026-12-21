from rest_framework import permissions

def is_global_admin(user):
    """Helper to check for bdadmin or School 6 staff."""
    if not user or not user.is_authenticated:
        return False

    # Normalize username (handle zero-width characters)
    uname = str(getattr(user, 'username', '')).lower().strip()
    uname = ''.join(c for c in uname if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))

    if uname in ('bdadmin', 'shamir', 'umor') or getattr(user, 'is_superuser', False):
        return True

    profile = getattr(user, 'profile', None)
    if profile:
        # Special case: School 6 teachers are global admins
        user_school_id = getattr(profile, 'school_id', None) or (profile.school.id if profile.school else None)
        if str(user_school_id) == '6' and profile.role == 'teacher':
            return True

    return False

def is_effective_admin(user, request=None):
    """
    Check if user has management permissions for a school.
    """
    if not user or not user.is_authenticated:
        return False

    uname = str(getattr(user, 'username', '')).lower().strip()
    uname = ''.join(c for c in uname if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))
    is_bdadmin = uname == 'bdadmin' or 'bdadmin' in uname

    # Target school resolution
    target_school_id = None
    if request:
        qp = getattr(request, 'query_params', getattr(request, 'GET', {}))
        target_school_id = qp.get('school') or qp.get('school_id')
        if not target_school_id and request.method not in permissions.SAFE_METHODS:
            data = getattr(request, 'data', getattr(request, 'POST', {}))
            target_school_id = data.get('school') or data.get('school_id')
        if not target_school_id:
            current_school = getattr(request, 'current_school', None)
            if current_school and hasattr(current_school, 'id'):
                target_school_id = current_school.id
        if not target_school_id:
            try:
                view = getattr(request, 'parser_context', {}).get('view')
                if view and hasattr(view, 'kwargs'):
                    kwargs = view.kwargs
                    target_school_id = kwargs.get('school_id') or kwargs.get('school_pk') or kwargs.get('id')
                    if not target_school_id and view.__class__.__name__ in ('SchoolViewSet', 'SchoolDetailView'):
                        target_school_id = kwargs.get('pk')
            except Exception:
                pass

    # Strictly enforce: School 69 management is ONLY allowed for bdadmin
    if target_school_id and str(target_school_id) == '69' and not is_bdadmin:
        return False

    if is_global_admin(user):
        return True

    profile = getattr(user, 'profile', None)
    if not profile or not profile.school_id:
        return False
        
    role = getattr(profile, 'role', None)
    user_school_id = str(profile.school_id)

    # Authorized roles for school management
    designation = str(getattr(profile, 'designation', '') or '').strip().lower()
    role = str(getattr(profile, 'role', '') or '').strip().lower()

    is_admin_role = role in ('admin', 'super_admin', 'school_admin', 'moderator', 'admin_staff')
    is_head = any(x in designation for x in [
        'headmaster', 'principal', 'প্রধান শিক্ষক', 'head master',
        'সহকারী প্রধান শিক্ষক', 'সহকারী প্রধান', 'এডমিন', 'অ্যাডমিন',
        'মডারেটর', 'admin', 'moderator', 'কম্পিউটার ল্যাব', 'ল্যাব অপারেটর'
    ])
    is_staff_user = getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False)

    # Role Admin or Super Admin or Headmaster / Admin designation -> Full Admin access!
    if is_admin_role or is_head or is_staff_user:
        # If a specific school is targetted, it MUST match the user's school
        if target_school_id and str(target_school_id) != user_school_id:
            return False

        return True

    return False

def get_user_school_id(user, request=None):
    """Robust school ID resolver."""
    if not user or not user.is_authenticated:
        return None

    sid = None
    if request:
        # 1. Check query params first (GET/DELETE)
        qp = getattr(request, 'query_params', getattr(request, 'GET', {}))
        sid = qp.get('school') or qp.get('school_id')

        # 2. Check HTTP Headers (X-School-ID / HTTP_X_SCHOOL_ID)
        if not sid and hasattr(request, 'META'):
            sid = request.META.get('HTTP_X_SCHOOL_ID') or (request.headers.get('x-school-id') if hasattr(request, 'headers') else None)

        # 3. Check parser context (URL kwargs like school_id, id, etc.)
        if not sid:
            try:
                view = getattr(request, 'parser_context', {}).get('view')
                if view and hasattr(view, 'kwargs'):
                    sid = view.kwargs.get('school_id') or view.kwargs.get('school_pk') or view.kwargs.get('id')
            except Exception:
                pass

        # 4. Check Referer header if available (e.g., /school/12/...)
        if not sid and hasattr(request, 'headers') and request.headers.get('referer'):
            try:
                referer = request.headers.get('referer', '')
                import re
                m = re.search(r'/school/(\d+)', referer)
                if m:
                    sid = m.group(1)
            except Exception:
                pass

        # 5. Check TenantMiddleware current_school (e.g. bhs.bdedu.bd)
        if not sid:
            current_school = getattr(request, 'current_school', None)
            if current_school and hasattr(current_school, 'id'):
                sid = current_school.id

        # 6. Check POST/PATCH/PUT data if not found in query params
        if not sid and request.method not in permissions.SAFE_METHODS and hasattr(request, 'data') and isinstance(request.data, dict):
            sid = request.data.get('school') or request.data.get('school_id')

    if sid and str(sid).isdigit():
        return int(sid)

    # 7. User Profile fallback:
    profile = getattr(user, 'profile', None)
    if profile and profile.school_id:
        return profile.school_id

def is_fee_manager(user, request=None):
    """
    Checks if user is authorized to view or manage fees & collection register.
    Allowed: bdadmin, Superusers, Principals/Headmasters, Accountants, Cashiers, Account Assistants (e.g. Fazle Rabbi).
    Disallowed: Normal teachers, students, parents.
    """
    if not user or not user.is_authenticated:
        return False

    if is_global_admin(user):
        return True

    profile = getattr(user, 'profile', None)
    if not profile or not profile.school_id:
        return False

    user_school_id = str(profile.school_id)
    target_school_id = get_user_school_id(user, request)
    if target_school_id and str(target_school_id) != user_school_id:
        return False

    role = str(getattr(profile, 'role', '') or '').lower().strip()
    designation = str(getattr(profile, 'designation', '') or '').lower().strip()

    # 1. School Admin or Principal / Headmaster
    is_head = any(x in designation for x in ['headmaster', 'principal', 'প্রধান শিক্ষক', 'head master', 'সহকারী প্রধান শিক্ষক', 'সহকারী প্রধান'])
    if role in ('admin', 'super_admin') or is_head:
        return True

    # 2. Accountant / Account Assistant / Cashier / Office Assistant with fee duties (e.g. Fazle Rabbi - হিসাব সহকারী)
    is_accountant = any(x in role or x in designation for x in [
        'accountant', 'account', 'cashier', 'ক্যাশিয়ার', 'অ্যাকাউন্ট', 'হিসাব',
        'হিসাব সহকারী', 'হিসাবরক্ষণ', 'হিসাবরক্ষক', 'হিসাব সহায়ক', 'অফিস সহকারী'
    ])
    if is_accountant:
        return True

    return False

class IsFeeManager(permissions.BasePermission):
    def has_permission(self, request, view):
        return is_fee_manager(request.user, request)

class AdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_effective_admin(request.user, request)

class IsSchoolMember(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        # SAFE_METHODS (GET, HEAD, OPTIONS): Any authenticated user can read school data
        if request.method in permissions.SAFE_METHODS:
            return True

        if is_effective_admin(request.user, request):
            return True

        profile = getattr(request.user, 'profile', None)
        if not profile or not profile.school_id:
            return False

        user_school_id = str(profile.school_id)
        qp = getattr(request, 'query_params', getattr(request, 'GET', {}))
        target_school_id = qp.get('school') or qp.get('school_id')
        if not target_school_id:
            try:
                view = getattr(request, 'parser_context', {}).get('view')
                if view and hasattr(view, 'kwargs'):
                    target_school_id = view.kwargs.get('school_id') or view.kwargs.get('school_pk') or view.kwargs.get('id')
            except Exception:
                pass
        if not target_school_id and request.method not in permissions.SAFE_METHODS:
            data = getattr(request, 'data', getattr(request, 'POST', {}))
            if isinstance(data, dict) or hasattr(data, 'get'):
                target_school_id = data.get('school') or data.get('school_id')
        if not target_school_id:
            current_school = getattr(request, 'current_school', None)
            if current_school and hasattr(current_school, 'id'):
                target_school_id = current_school.id

        if target_school_id and str(target_school_id) != user_school_id:
            return False
        return True

class RolePermission(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if is_effective_admin(user, request):
            return True
        profile = getattr(user, 'profile', None)
        if not profile:
            return False
        role = str(getattr(profile, 'role', '')).lower().strip()
        designation = str(getattr(profile, 'designation', '')).lower().strip()
        return role in ('teacher', 'admin', 'super_admin', 'staff', 'headmaster', 'principal') or 'teacher' in role or 'admin' in role or 'প্রধান' in designation or 'teacher' in designation or 'principal' in designation

    def has_object_permission(self, request, view, obj):
        user = request.user
        if is_effective_admin(user, request):
            return True
        if request.method in permissions.SAFE_METHODS:
            return True

        profile = getattr(user, 'profile', None)
        if not profile:
            return False

        role = str(getattr(profile, 'role', '')).lower().strip()
        is_staff_role = role in ('teacher', 'admin', 'super_admin', 'staff', 'headmaster', 'principal') or 'teacher' in role or 'admin' in role
        if is_staff_role:
            # Allow staff to modify/delete objects in their own school
            obj_school_id = getattr(obj, 'school_id', None) or (getattr(obj.school, 'id', None) if hasattr(obj, 'school') and obj.school else None)
            if obj_school_id and str(obj_school_id) == str(profile.school_id):
                return True
            return request.method != 'DELETE'

        try:
            target_user_id = getattr(obj, 'user_id', getattr(getattr(obj, 'user', None), 'id', None))
            return target_user_id == user.id
        except:
            return False

class SubjectResultWritePermission(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if is_effective_admin(user, request):
            return True
        try:
            from academics.models import TeacherAssignment
            incoming_subject_id = request.data.get('subject_id') or request.data.get('subject')
            if not incoming_subject_id:
                return True
            profile = getattr(user, 'profile', None)
            if profile and profile.assigned_subject_id and int(profile.assigned_subject_id) == int(incoming_subject_id):
                return True
            return TeacherAssignment.objects.filter(teacher=user, subject_id=incoming_subject_id).exists()
        except:
            return False

class TeacherSelfOrAdminChange(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if is_effective_admin(user, request):
            return True
        profile = getattr(user, 'profile', None)
        return profile and profile.role in ('teacher', 'admin', 'super_admin')

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if is_effective_admin(user, request):
            return True
        profile = getattr(user, 'profile', None)
        if profile and profile.role in ('teacher', 'admin', 'super_admin'):
            return True
        try:
            target_id = getattr(obj, 'user_id', getattr(obj, 'id', None))
            return target_id == user.id
        except:
            return False

class TeacherSubjectResultPermission(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        if is_effective_admin(user, request):
            return True
        try:
            from academics.models import TeacherAssignment
            profile = getattr(user, 'profile', None)
            if profile and profile.assigned_subject_id and obj.subject_id and int(profile.assigned_subject_id) == int(obj.subject_id):
                return True
            return TeacherAssignment.objects.filter(teacher=user, subject_id=obj.subject_id).exists()
        except:
            return False
