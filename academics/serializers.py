from rest_framework import serializers
from schools.models import School
from .models import ClassRoom, Section, Subject, StudentProfile, StudentEnrollment, TeacherAssignment, VirtualClass, Building, Room, ExamSeatPlan
from django.contrib.auth import get_user_model
from users.models import Profile
import re
import unicodedata

User = get_user_model()

class SchoolSerializer(serializers.ModelSerializer):
    logo_thumbnail_url = serializers.SerializerMethodField()

    class Meta:
        model = School
        fields = ['id', 'name', 'address', 'logo', 'logo_thumbnail_url', 'principal_signature', 'school_seal']

    def get_logo_thumbnail_url(self, obj):
        try:
            if hasattr(obj, 'logo_thumbnail') and obj.logo_thumbnail:
                return obj.logo_thumbnail.url
            if hasattr(obj, 'logo') and obj.logo:
                return obj.logo.url
        except Exception:
            pass
        return None

class SimpleUserSerializer(serializers.ModelSerializer):
    photo_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    mobile_number = serializers.SerializerMethodField()
    
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'first_name_en', 'last_name_en', 'email', 'phone_number', 'photo', 'thumbnail', 'photo_url', 'thumbnail_url', 'mobile_number', 'educational_qualification']
    
    def get_photo_url(self, obj):
        try:
            if obj.photo:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(obj.photo.url)
                return obj.photo.url
        except Exception:
            pass
        return None

    def get_thumbnail_url(self, obj):
        try:
            url = None
            if hasattr(obj, 'thumbnail') and obj.thumbnail:
                url = obj.thumbnail.url
            elif hasattr(obj, 'photo') and obj.photo:
                url = obj.photo.url

            if url:
                request = self.context.get('request')
                if request:
                    return request.build_absolute_uri(url)
                return url
        except Exception:
            pass
        return None
    
    def get_mobile_number(self, obj):
        return getattr(obj, 'phone_number', None)

class ClassRoomSerializer(serializers.ModelSerializer):
    school = SchoolSerializer(read_only=True)
    school_id = serializers.PrimaryKeyRelatedField(source='school', queryset=School.objects.all(), write_only=True)
    student_count = serializers.SerializerMethodField()
    sections = serializers.SerializerMethodField()
    
    def get_student_count(self, obj):
        return getattr(obj, 'annotated_student_count', obj.students.count())
    
    def get_sections(self, obj):
        from .utils import get_section_order
        sorted_sections = sorted(obj.sections.all(), key=lambda s: get_section_order(s.name))
        return [{'id': s.id, 'name': s.name} for s in sorted_sections]
        
    class Meta:
        model = ClassRoom
        fields = ['id', 'school', 'school_id', 'name', 'description', 'student_count', 'sections']

class SectionSerializer(serializers.ModelSerializer):
    classroom = ClassRoomSerializer(read_only=True)
    classroom_id = serializers.PrimaryKeyRelatedField(source='classroom', queryset=ClassRoom.objects.all(), write_only=True)
    student_count = serializers.SerializerMethodField()

    def get_student_count(self, obj):
        return obj.students.filter(classroom=obj.classroom).count()

    class Meta:
        model = Section
        fields = ['id', 'classroom', 'classroom_id', 'name', 'student_count']

class SubjectSerializer(serializers.ModelSerializer):
    school = SchoolSerializer(read_only=True)
    school_id = serializers.PrimaryKeyRelatedField(source='school', queryset=School.objects.all(), write_only=True, required=False)
    assigned_teachers = serializers.SerializerMethodField()
    classrooms = serializers.PrimaryKeyRelatedField(many=True, queryset=ClassRoom.objects.all(), required=False)
    sections = serializers.PrimaryKeyRelatedField(many=True, queryset=Section.objects.all(), required=False)
    
    class Meta:
        model = Subject
        fields = ['id', 'school', 'school_id', 'name', 'code', 'assigned_teachers', 'classrooms', 'sections']
        read_only_fields = ['school']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get('request')
        if request:
            from users.permissions import get_user_school_id
            sid = get_user_school_id(request.user, request)
            if sid:
                self.fields['classrooms'].queryset = ClassRoom.objects.filter(school_id=sid)
                self.fields['sections'].queryset = Section.objects.filter(classroom__school_id=sid)

    def create(self, validated_data):
        classrooms = validated_data.pop('classrooms', [])
        sections = validated_data.pop('sections', [])
        school = validated_data.pop('school', None)
        sid_value = validated_data.pop('school_id', None)
        if not school:
            if sid_value:
                if isinstance(sid_value, School):
                    school = sid_value
                else:
                    school = School.objects.filter(pk=sid_value).first()
            if not school:
                request = self.context.get('request')
                if request:
                    from users.permissions import get_user_school_id
                    user_sid = get_user_school_id(request.user, request)
                    if user_sid: school = School.objects.filter(pk=user_sid).first()
        if not school:
            raise serializers.ValidationError({'school': 'School is required.'})
        code_val = validated_data.get('code', None)
        if code_val is not None and str(code_val).strip() == '':
            validated_data['code'] = None
        subject = Subject.objects.create(school=school, **validated_data)
        if classrooms:
            subject.classrooms.set(classrooms)
        if sections:
            subject.sections.set(sections)
        return subject

    def update(self, instance, validated_data):
        classrooms = validated_data.pop('classrooms', None)
        sections = validated_data.pop('sections', None)
        code_val = validated_data.get('code', None)
        if code_val is not None and str(code_val).strip() == '':
            validated_data['code'] = None
        validated_data.pop('school', None)
        validated_data.pop('school_id', None)
        instance = super().update(instance, validated_data)
        if classrooms is not None:
            instance.classrooms.set(classrooms)
        if sections is not None:
            instance.sections.set(sections)
        return instance

    def get_assigned_teachers(self, obj):
        try:
            if not obj.id: return []
            assignments = obj.assignments.all()
            teachers_data = []
            seen_teachers = set()
            for assignment in assignments:
                teacher = assignment.teacher
                if not teacher or teacher.id in seen_teachers: continue
                seen_teachers.add(teacher.id)
                teachers_data.append({
                    'id': teacher.id,
                    'assignment_id': assignment.id,
                    'username': teacher.username,
                    'first_name': teacher.first_name,
                    'last_name': teacher.last_name,
                })
            return teachers_data
        except Exception: return []

class TinyClassRoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassRoom
        fields = ['id', 'name']

class TinySectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = ['id', 'name']

class SafePrimaryKeyRelatedField(serializers.PrimaryKeyRelatedField):
    def to_internal_value(self, data):
        if data in ['', None, 'null', 'None']:
            return None
        return super().to_internal_value(data)

class StudentProfileSerializer(serializers.ModelSerializer):
    user = SimpleUserSerializer(read_only=True)
    user_id = SafePrimaryKeyRelatedField(source='user', queryset=User.objects.all(), write_only=True, required=False, allow_null=True)
    school = serializers.IntegerField(source='school_id', read_only=True)
    school_id = SafePrimaryKeyRelatedField(source='school', queryset=School.objects.all(), write_only=True, required=False, allow_null=True)
    classroom = TinyClassRoomSerializer(read_only=True)
    classroom_id = SafePrimaryKeyRelatedField(source='classroom', queryset=ClassRoom.objects.all(), write_only=True, allow_null=True, required=False)
    section = TinySectionSerializer(read_only=True)
    section_id = SafePrimaryKeyRelatedField(source='section', queryset=Section.objects.all(), write_only=True, allow_null=True, required=False)
    guardian = SimpleUserSerializer(read_only=True)
    guardian_id = SafePrimaryKeyRelatedField(source='guardian', queryset=User.objects.all(), write_only=True, allow_null=True, required=False)
    father = SimpleUserSerializer(read_only=True)
    father_id = SafePrimaryKeyRelatedField(source='father', queryset=User.objects.all(), write_only=True, allow_null=True, required=False)
    mother = SimpleUserSerializer(read_only=True)
    mother_id = SafePrimaryKeyRelatedField(source='mother', queryset=User.objects.all(), write_only=True, allow_null=True, required=False)
    username = serializers.CharField(write_only=True, required=False, allow_blank=True, allow_null=True)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, allow_null=True)
    first_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    last_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    first_name_en = serializers.CharField(write_only=True, required=False, allow_blank=True)
    last_name_en = serializers.CharField(write_only=True, required=False, allow_blank=True)
    email = serializers.EmailField(write_only=True, required=False, allow_blank=True)
    phone_number = serializers.CharField(write_only=True, required=False, allow_blank=True)
    optional_subject_id = SafePrimaryKeyRelatedField(source='optional_subject', queryset=Subject.objects.all(), write_only=True, allow_null=True, required=False)
    guardian_name = serializers.CharField(required=False, allow_blank=True)
    guardian_name_en = serializers.CharField(required=False, allow_blank=True)
    father_name_en = serializers.CharField(required=False, allow_blank=True)
    mother_name_en = serializers.CharField(required=False, allow_blank=True)
    address_en = serializers.CharField(required=False, allow_blank=True)
    photo = serializers.ImageField(write_only=True, required=False)
    student_custom_id = serializers.CharField(read_only=True)
    group = serializers.CharField(source='student_group', required=False, allow_null=True, allow_blank=True)

    @classmethod
    def birth_date_db_exists(cls):
        return True

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not self.birth_date_db_exists(): self.fields.pop('birth_date', None)

    class Meta:
        model = StudentProfile
        fields = ['id', 'user', 'user_id', 'username', 'password', 'first_name', 'last_name', 'first_name_en', 'last_name_en', 'email', 'phone_number', 'photo', 'school', 'school_id', 'classroom', 'classroom_id', 'section', 'section_id', 'roll_number', 'group', 'student_group', 'blood_group', 'gender', 'birth_date', 'student_custom_id', 'optional_subject', 'optional_subject_id', 'guardian', 'guardian_id', 'guardian_name', 'guardian_name_en', 'father', 'father_id', 'father_name', 'father_name_en', 'mother', 'mother_id', 'mother_name', 'mother_name_en', 'admission_date', 'address', 'address_en', 'remarks', 'voter_number', 'subjects_list', 'ssc_board', 'ssc_roll', 'ssc_registration', 'ssc_session', 'ssc_gpa']
        read_only_fields = ['school']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not data.get('gender'):
            g = None
            if hasattr(instance, 'user') and instance.user:
                if hasattr(instance.user, 'profile') and instance.user.profile:
                    g = instance.user.profile.gender
                if not g and hasattr(instance.user, 'gender'):
                    g = instance.user.gender
            if g:
                data['gender'] = g

        if not data.get('blood_group'):
            bg = None
            if hasattr(instance, 'user') and instance.user:
                if hasattr(instance.user, 'profile') and instance.user.profile:
                    bg = instance.user.profile.blood_group
                if not bg and hasattr(instance.user, 'blood_group'):
                    bg = instance.user.blood_group
            if bg:
                data['blood_group'] = bg
        return data

    def create(self, validated_data):
        if not self.birth_date_db_exists(): validated_data.pop('birth_date', None)
        school = validated_data.pop('school', None)
        if not school:
            sid = self.initial_data.get('school') or self.initial_data.get('school_id')
            if sid: school = School.objects.filter(pk=sid).first()
        if not school: raise serializers.ValidationError({'school': 'This field is required.'})

        group_val = validated_data.pop('group', None)
        if group_val and not validated_data.get('student_group'):
            validated_data['student_group'] = group_val

        user_fields = ['username', 'password', 'first_name', 'last_name', 'first_name_en', 'last_name_en', 'email', 'phone_number', 'photo']
        user_data = {f: validated_data.pop(f, '') for f in user_fields if f in validated_data or f in ['username', 'password', 'first_name', 'last_name', 'email']}

        raw_uname = (user_data.get('username') or '').strip()
        if not raw_uname:
            base = re.sub(r'[^a-z0-9]', '', (user_data.get('first_name_en') or user_data.get('first_name') or 'student').lower()) or 'student'
            counter = User.objects.count() + 1
            candidate = f"{base}{counter}"
            while User.objects.filter(username=candidate).exists():
                counter += 1
                candidate = f"{base}{counter}"
            user_data['username'] = candidate
        else:
            cand = raw_uname
            c = 1
            while User.objects.filter(username=cand).exists():
                cand = f"{raw_uname}_{c}"
                c += 1
            user_data['username'] = cand

        def clean_student_name(fn, ln):
            fn = (fn or '').strip()
            ln = (ln or '').strip()
            combined = f"{fn} {ln}".strip()
            words = re.split(r'\s+', combined)
            seen = []
            for w in words:
                if w not in seen:
                    seen.append(w)
            return ' '.join(seen)

        full_name = clean_student_name(user_data.get('first_name', ''), user_data.get('last_name', ''))

        user = User.objects.create_user(
            username=user_data['username'],
            password=user_data.get('password') or '12345678',
            first_name=full_name,
            last_name='',
            email=user_data.get('email') or ''
        )

        # Update English names and other fields not in create_user
        user_updated = False
        if user_data.get('first_name_en'):
            user.first_name_en = user_data['first_name_en']
            user_updated = True
        if user_data.get('last_name_en'):
            user.last_name_en = user_data['last_name_en']
            user_updated = True
        if user_data.get('phone_number'):
            user.phone_number = user_data['phone_number']
            user_updated = True
        if user_data.get('photo'):
            user.photo = user_data['photo']
            user_updated = True

        if user_updated:
            user.save()

        Profile.objects.update_or_create(user=user, defaults={'school': school, 'role': 'student', 'gender': validated_data.get('gender')})
        return StudentProfile.objects.create(user=user, school=school, **validated_data)

    def update(self, instance, validated_data):
        if not self.birth_date_db_exists(): validated_data.pop('birth_date', None)
        user_fields = ['username', 'password', 'first_name', 'last_name', 'first_name_en', 'last_name_en', 'email', 'phone_number', 'photo']
        user_data = {f: validated_data.pop(f) for f in user_fields if f in validated_data}
        if user_data:
            user = instance.user
            user_updated = False
            if 'username' in user_data:
                norm_username = unicodedata.normalize('NFKC', str(user_data['username'])).strip()
                if User.objects.filter(username=norm_username).exclude(pk=user.pk).exists():
                     raise serializers.ValidationError({'username': 'This username is already taken.'})
                user.username = norm_username; user_updated = True
            if 'password' in user_data and user_data['password']: user.set_password(user_data['password']); user_updated = True

            def clean_student_name(fn, ln):
                fn = (fn or '').strip()
                ln = (ln or '').strip()
                combined = f"{fn} {ln}".strip()
                words = re.split(r'\s+', combined)
                seen = []
                for w in words:
                    if w not in seen:
                        seen.append(w)
                return ' '.join(seen)

            if 'first_name' in user_data or 'last_name' in user_data:
                fn = user_data.get('first_name', user.first_name)
                ln = user_data.get('last_name', user.last_name)
                user.first_name = clean_student_name(fn, ln)
                user.last_name = ''
                user_updated = True

            if 'first_name_en' in user_data: user.first_name_en = user_data['first_name_en']; user_updated = True
            if 'last_name_en' in user_data: user.last_name_en = user_data['last_name_en']; user_updated = True
            if 'email' in user_data: user.email = user_data['email']; user_updated = True
            if 'phone_number' in user_data: user.phone_number = user_data['phone_number']; user_updated = True
            if 'photo' in user_data: user.photo = user_data['photo']; user_updated = True
            if user_updated: user.save()
            if 'gender' in validated_data: Profile.objects.filter(user=user).update(gender=validated_data['gender'])
        return super().update(instance, validated_data)

class TeacherAssignmentSerializer(serializers.ModelSerializer):
    teacher = SimpleUserSerializer(read_only=True)
    teacher_id = serializers.PrimaryKeyRelatedField(source='teacher', queryset=User.objects.all(), write_only=True)
    classroom = ClassRoomSerializer(read_only=True)
    classroom_id = serializers.PrimaryKeyRelatedField(source='classroom', queryset=ClassRoom.objects.all(), write_only=True)
    section = SectionSerializer(read_only=True)
    section_id = serializers.PrimaryKeyRelatedField(source='section', queryset=Section.objects.all(), write_only=True, allow_null=True, required=False)
    subject = SubjectSerializer(read_only=True)
    subject_id = serializers.PrimaryKeyRelatedField(source='subject', queryset=Subject.objects.all(), write_only=True, allow_null=True)
    class Meta:
        model = TeacherAssignment
        fields = ['id', 'teacher', 'teacher_id', 'subject', 'subject_id', 'classroom', 'classroom_id', 'section', 'section_id']

class VirtualClassSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    subject_name = serializers.ReadOnlyField(source='subject.name')
    classroom_name = serializers.ReadOnlyField(source='classroom.name')
    section_name = serializers.ReadOnlyField(source='section.name')
    class Meta:
        model = VirtualClass
        fields = ['id', 'school', 'teacher', 'teacher_name', 'classroom', 'classroom_name', 'section', 'section_name', 'subject', 'subject_name', 'meeting_id', 'is_active', 'started_at', 'ended_at']
        read_only_fields = ['teacher', 'started_at', 'ended_at', 'meeting_id']
    def get_teacher_name(self, obj): return obj.teacher.get_full_name() if obj.teacher else "Unknown"

class BuildingSerializer(serializers.ModelSerializer):
    school_id = serializers.PrimaryKeyRelatedField(source='school', queryset=School.objects.all(), write_only=True)
    school = SchoolSerializer(read_only=True)
    class Meta:
        model = Building
        fields = ['id', 'school', 'school_id', 'name', 'description']

class RoomSerializer(serializers.ModelSerializer):
    building_id = serializers.PrimaryKeyRelatedField(source='building', queryset=Building.objects.all(), write_only=True)
    building = BuildingSerializer(read_only=True)
    class Meta:
        model = Room
        fields = ['id', 'building', 'building_id', 'name', 'capacity']

class ExamSeatPlanSerializer(serializers.ModelSerializer):
    student = StudentProfileSerializer(read_only=True)
    room = RoomSerializer(read_only=True)
    class Meta:
        model = ExamSeatPlan
        fields = ['id', 'examination', 'student', 'room', 'seat_number', 'gender_segregated', 'session']


class StudentEnrollmentSerializer(serializers.ModelSerializer):
    """Roster row for one academic year, with the historical student snapshot."""

    student = StudentProfileSerializer(read_only=True)
    classroom = TinyClassRoomSerializer(read_only=True)
    section = TinySectionSerializer(read_only=True)
    classroom_name = serializers.ReadOnlyField(source='classroom.name')
    section_name = serializers.ReadOnlyField(source='section.name')
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = StudentEnrollment
        fields = [
            'id', 'student', 'school', 'academic_year', 'classroom', 'section',
            'classroom_name', 'section_name', 'roll_number', 'student_group',
            'optional_subject', 'status', 'status_display', 'is_current',
            'promotion_batch', 'promoted_at', 'promoted_by', 'note',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        student_data = data.get('student')
        if isinstance(student_data, dict):
            student_data['classroom'] = {
                'id': instance.classroom_id,
                'name': instance.classroom.name if instance.classroom_id else '',
            }
            student_data['section'] = (
                {'id': instance.section_id, 'name': instance.section.name}
                if instance.section_id and instance.section else None
            )
            student_data['roll_number'] = instance.roll_number or ''
            student_data['student_group'] = instance.student_group or ''
            if instance.optional_subject_id:
                student_data['optional_subject'] = {
                    'id': instance.optional_subject_id,
                    'name': instance.optional_subject.name,
                }
        return data
