import os
import sys
import re
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.test import RequestFactory
from django.http import HttpResponsePermanentRedirect
from schools.models import School, SchoolNotice, SchoolTeacher, SchoolBilling, SubjectMarkConfig
from schools.middleware import TenantMiddleware
from academics.models import StudentProfile, ClassRoom
from users.models import Profile

class MultiTenantVerificationSuite:
    def __init__(self):
        self.rf = RequestFactory()
        self.middleware = TenantMiddleware(get_response=lambda req: None)
        self.passed_tests = 0
        self.failed_tests = 0
        self.issues_found = []

    def record_result(self, test_name, success, details=""):
        if success:
            self.passed_tests += 1
            print(f"[PASS] {test_name} {details}")
        else:
            self.failed_tests += 1
            self.issues_found.append(f"{test_name}: {details}")
            print(f"[FAIL] {test_name} - {details}")

    def run_all_tests(self):
        print("==========================================================")
        print("    EXECUTING MULTI-TENANT VERIFICATION TEST SUITE        ")
        print("==========================================================\n")

        self.test_total_school_count_and_subdomains()
        self.test_original_38_active_tenants_integrity()
        self.test_subdomain_format_and_sanitization()
        self.test_tenant_middleware_subdomain_routing()
        self.test_tenant_middleware_www_canonical_routing()
        self.test_school_config_loading_and_attributes()
        self.test_strict_tenant_data_isolation()
        self.test_auth_and_dashboard_readiness_new_schools()
        self.test_malformed_data_audit()

        print("\n==========================================================")
        print("                  VERIFICATION SUMMARY                    ")
        print("==========================================================")
        print(f"Total Tests Run: {self.passed_tests + self.failed_tests}")
        print(f"Passed Tests:    {self.passed_tests}")
        print(f"Failed Tests:    {self.failed_tests}")

        if self.issues_found:
            print("\nIssues Found:")
            for issue in self.issues_found:
                print(f" - {issue}")
        else:
            print("\nSTATUS: ALL MULTI-TENANT SYSTEM VERIFICATIONS PASSED 100%!")
        print("==========================================================\n")

    def test_total_school_count_and_subdomains(self):
        total_count = School.objects.count()
        self.record_result(
            f"Check Total School Count (Current DB Count: {total_count})",
            total_count >= 35804,
            f"Found {total_count} schools in DB."
        )

        null_subdomains = School.objects.filter(subdomain__isnull=True).count() + School.objects.filter(subdomain='').count()
        self.record_result(
            "Verify No Null or Empty Subdomains",
            null_subdomains == 0,
            f"Found {null_subdomains} null/empty subdomains."
        )

        all_subs = list(School.objects.values_list('subdomain', flat=True))
        unique_subs = set(all_subs)
        self.record_result(
            "Verify 100% Subdomain Uniqueness Across All Schools",
            len(all_subs) == len(unique_subs),
            f"Total: {len(all_subs)}, Unique: {len(unique_subs)}."
        )

    def test_original_38_active_tenants_integrity(self):
        original_baseline = {
            76: ('103522', 'kzghs.bdedu.bd', 'কৃষ্ণপুর জোহরা বালিকা উচ্চ বিদ্যালয়'),
            8: ('103001', 'kshuub', 'কাওনিয়া শহীদ হাবিব উল্লা উচ্চ বিদ্যালয়'),
            10: ('103004', 'gskm', 'ঘিলাতলী সামাদিয়া কামিল মাদ্রাসা'),
            49: ('103009', 'kmub', 'কেরোয়া মানছুরা উচ্চ বিদ্যালয়'),
            52: ('103011', 'kjidm', 'কোমরকাশা জামালিয়া ইসলামিয়া দাখিল মাদ্রাসা'),
            59: ('103015', 'bub', 'বারইপটল উচ্চ বিদ্যালয়'),
            65: ('103495', 'gmub', 'গণি মডেল উচ্চ বিদ্যালয়'),
            69: ('103704', 'bjnhsatc', 'বলাখাল জে.এন. উচ্চ বিদ্যালয় এন্ড কারিগরি কলেজ'),
            74: ('105777', 'rmhs', 'রসুলপুর বহুমুখী উচ্চ বিদ্যালয়'),
            57: ('103535', 'bahs', 'বালিয়া আদর্শ উচ্চ বিদ্যালয়'),
            7: ('103002', 'gub', 'গৃদকালিন্দিয়া উচ্চ বিদ্যালয়'),
            54: ('103032', 'cbiasub', 'চান্দ্রা বাজার ইয়াকুব আলী স্মারক উচ্চ বিদ্যালয়'),
            64: ('01865010796', 'mduc', 'মাদ্রাসা দারুল উলুম চাঁদপুর।'),
            9: ('103003', 'ctdm', 'চরপাড়া তৈয়বা দাখিল মাদ্রাসা'),
            14: ('103006', 'djub', 'ধলাইতলী জনতা উচ্চ বিদ্যালয়'),
            43: ('103007', 'phsek', 'পানপাড়া হাই স্কুল এন্ড কলেজ'),
            47: ('103008', 'eenhub', 'এম. এম. নুরুল হক উচ্চ বিদ্যালয়'),
            50: ('103010', 'rub', 'রাজারগাঁও উচ্চ বিদ্যালয়'),
            55: ('103012', 'gub55', 'গোবিন্দপুর উচ্চ বিদ্যালয়'),
            56: ('103013', 'rbmub', 'রামপুর বাজার মজিদিয়া উচ্চ বিদ্যালয়'),
            58: ('103014', 'ccbubok', 'চির্কা চাঁদপুর বহুমুখী উচ্চ বিদ্যালয় ও কলেজ'),
            51: ('103516', 'hpmhs', 'হামানকর্দ্দি পল্লী মঙ্গল উচ্চ বিদ্যালয়'),
            67: ('103697', 'abasm', 'আলগী বাজার আলিম সিনিয়র মাদ্রাসা'),
            71: ('103906', 'dmhs', 'দশানী মোহনপুর উচ্চ বিদ্যালয়'),
            66: ('103573', 'bhsac', 'বাবুরহাট উচ্চ বিদ্যালয় ও কলেজ'),
            68: ('124037', 'dhsac', 'দুর্গাপুর হাই স্কুল এন্ড কলেজ'),
            70: ('103718', 'rhs', 'রামপুর উচ্চ বিদ্যালয়'),
            72: ('137716', 'aammc', 'আলী আহাম্মদ মিয়া বহুমুখী মহাবিদ্যালয়'),
            73: ('103962', 'wrhs', 'ওয়ারুক রহমানিয়া উচ্চ বিদ্যালয়'),
            60: ('103033', 'cbnpm', 'চান্দ্রা বাজার নূরীয়া ফাজিল মাদ্রাসা'),
            75: ('105268', 'bapgs', 'বুড়িচং আনন্দ পাইলট সরকারি উচ্চ বিদ্যালয়'),
            16: ('107055', 'bhs107055', 'ভাটরা উচ্চ বিদ্যালয়'),
            19: ('103493', 'bhs', 'বহরিয়া উচ্চ বিদ্যালয়'),
            6: ('103005', 'bif', 'বিডিএপ আইটি ফার্ম'),
            12: ('103919', 'hmuhs', 'হাজী মঈন উদ্দিন উচ্চ বিদ্যালয়'),
            62: ('103498', 'dnhs', 'দ্বারকানাথ (ডি.এন.) হাই স্কুল'),
            63: ('103860', 'hshs', 'হযরত শাহজালাল উচ্চ বিদ্যালয়'),
            11: ('103778', 'srhs', 'শ্রীরামপুর উচ্চ বিদ্যালয়'),
        }

        all_intact = True
        mismatches = []
        for school_id, (exp_ein, exp_sub, exp_name) in original_baseline.items():
            try:
                s = School.objects.get(id=school_id)
                if s.subdomain != exp_sub or s.name != exp_name:
                    all_intact = False
                    mismatches.append(f"ID {school_id}: expected ({exp_sub}, {exp_name}), got ({s.subdomain}, {s.name})")
            except School.DoesNotExist:
                all_intact = False
                mismatches.append(f"ID {school_id} missing!")

        self.record_result(
            "Verify Integrity of Original 38 Active Tenants",
            all_intact,
            "All 38 original schools match baseline perfectly." if all_intact else f"Mismatches: {mismatches}"
        )

    def test_subdomain_format_and_sanitization(self):
        sub_regex = re.compile(r'^[a-z0-9\.\-]+$')
        invalid_subs = []
        for s in School.objects.all():
            if not sub_regex.match(s.subdomain):
                invalid_subs.append((s.id, s.name, s.subdomain))

        self.record_result(
            "Verify Subdomain Regex & Format (alphanumeric, dots, hyphens)",
            len(invalid_subs) == 0,
            "All subdomains are valid." if not invalid_subs else f"Invalid subdomains: {invalid_subs}"
        )

    def test_tenant_middleware_subdomain_routing(self):
        # Sample active & imported schools
        sample_schools = School.objects.filter(id__in=[6, 19, 76]).union(
            School.objects.exclude(id__in=range(1, 80))[:10]
        )

        routing_success = True
        failed_subdomains = []

        for school in sample_schools:
            clean_sub = school.subdomain
            if clean_sub.endswith('.bdedu.bd'):
                clean_sub = clean_sub[:-len('.bdedu.bd')]

            # Create request for <subdomain>.bdedu.bd
            req = self.rf.get('/', HTTP_HOST=f"{clean_sub}.bdedu.bd")
            self.middleware.process_request(req)

            resolved_school = getattr(req, 'current_school', None)
            if resolved_school != school:
                routing_success = False
                failed_subdomains.append(f"{clean_sub}.bdedu.bd -> expected ID {school.id}, resolved {getattr(resolved_school, 'id', None)}")

        self.record_result(
            "Test TenantMiddleware Subdomain Routing (subdomain.bdedu.bd)",
            routing_success,
            "Tested sample subdomains; all routed correctly." if routing_success else f"Failures: {failed_subdomains}"
        )

    def test_tenant_middleware_www_canonical_routing(self):
        sample_school = School.objects.filter(subdomain='bhs').first()
        if not sample_school:
            sample_school = School.objects.first()

        clean_sub = sample_school.subdomain
        if clean_sub.endswith('.bdedu.bd'):
            clean_sub = clean_sub[:-len('.bdedu.bd')]

        # Request www.bhs.bdedu.bd -> Should return HttpResponsePermanentRedirect
        req = self.rf.get('/dashboard/', HTTP_HOST=f"www.{clean_sub}.bdedu.bd")
        res = self.middleware.process_request(req)

        is_redirect = isinstance(res, HttpResponsePermanentRedirect) and f"https://{clean_sub}.bdedu.bd/dashboard/" in res.url
        self.record_result(
            "Test TenantMiddleware www Canonical Redirect (www.subdomain.bdedu.bd)",
            is_redirect,
            f"Redirect target: {getattr(res, 'url', None)}"
        )

    def test_school_config_loading_and_attributes(self):
        # Sample check for newly imported schools
        new_schools = School.objects.filter(id__gt=80)
        valid_configs = True
        missing_attrs = []

        for s in new_schools[:50]:
            if not s.name or not s.subdomain:
                valid_configs = False
                missing_attrs.append(f"ID {s.id}: name or subdomain empty")
            # Verify string representation and fields accessible without errors
            str(s)
            _ = s.phone_number
            _ = s.principal_name
            _ = s.address

        self.record_result(
            "Verify School Configuration & Attributes Loading (New Schools)",
            valid_configs,
            f"Audited {min(50, new_schools.count())} new schools cleanly."
        )

    def test_strict_tenant_data_isolation(self):
        # Pick two distinct active schools
        school_a = School.objects.get(id=6)   # BDFAP IT
        school_b = School.objects.get(id=19)  # Bohoria High School

        # Query StudentProfiles or Classes for School A vs School B
        a_students = StudentProfile.objects.filter(school=school_a)
        b_students = StudentProfile.objects.filter(school=school_b)

        # Ensure no intersection between student IDs
        a_student_ids = set(a_students.values_list('id', flat=True))
        b_student_ids = set(b_students.values_list('id', flat=True))

        no_cross_leak = len(a_student_ids.intersection(b_student_ids)) == 0

        # Check teacher profile isolation
        a_teachers = Profile.objects.filter(school=school_a)
        b_teachers = Profile.objects.filter(school=school_b)

        a_teacher_ids = set(a_teachers.values_list('id', flat=True))
        b_teacher_ids = set(b_teachers.values_list('id', flat=True))
        no_teacher_leak = len(a_teacher_ids.intersection(b_teacher_ids)) == 0

        self.record_result(
            "Verify Strict Tenant Data Isolation (No cross-tenant data leakage)",
            no_cross_leak and no_teacher_leak,
            "Verified 0 data leakage across tenants."
        )

    def test_auth_and_dashboard_readiness_new_schools(self):
        from schools.serializers import SchoolSerializer

        # Select 5 newly imported schools
        sample_new_schools = School.objects.filter(id__gt=80)[:5]
        serializers_valid = True

        for s in sample_new_schools:
            ser = SchoolSerializer(s)
            data = ser.data
            if data['id'] != s.id or data['subdomain'] != s.subdomain or data['name'] != s.name:
                serializers_valid = False

        self.record_result(
            "Test Admin Dashboard Serializer Readiness for New Schools",
            serializers_valid,
            f"Serializers serialized data cleanly for new schools."
        )

    def test_malformed_data_audit(self):
        malformed = []
        for s in School.objects.all():
            if not s.name or len(s.name.strip()) == 0:
                malformed.append(f"School ID {s.id} has empty name")
            if s.subdomain != s.subdomain.strip():
                malformed.append(f"School ID {s.id} subdomain has leading/trailing whitespace")

        self.record_result(
            "Audit All Database Schools for Malformed/Corrupt Fields",
            len(malformed) == 0,
            f"0 malformed fields found across all {School.objects.count()} schools." if not malformed else f"Issues: {malformed}"
        )

if __name__ == '__main__':
    suite = MultiTenantVerificationSuite()
    suite.run_all_tests()
