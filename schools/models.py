from django.db import models
from django.utils import timezone
import os

class School(models.Model):
    name = models.CharField(max_length=255)
    name_en = models.CharField(max_length=255, blank=True, null=True, verbose_name="School Name (English)")
    ein = models.CharField(max_length=50, blank=True, null=True, verbose_name="EIIN Number")
    subdomain = models.CharField(max_length=150, unique=True, blank=True, null=True, db_index=True)
    email = models.EmailField(blank=True, null=True)
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    address = models.CharField(max_length=255, blank=True)
    address_en = models.CharField(max_length=255, blank=True, null=True, verbose_name="Address (English)")
    logo = models.ImageField(upload_to='school_logos/', blank=True, null=True)
    logo_thumbnail = models.ImageField(upload_to='school_logos_thumb/', blank=True, null=True)
    principal_name = models.CharField(max_length=255, blank=True, null=True)
    principal_name_en = models.CharField(max_length=255, blank=True, null=True, verbose_name="Principal Name (English)")
    principal_message = models.TextField(blank=True, null=True, verbose_name="Principal Message")
    principal_signature = models.ImageField(upload_to='school_signatures/', blank=True, null=True, help_text="Principal's signature (PNG/JPG/JPEG)")
    principal_photo = models.ImageField(upload_to='principal_photos/', blank=True, null=True, help_text="Principal / Headmaster photo")
    school_seal = models.ImageField(upload_to='school_seals/', blank=True, null=True, help_text="School seal (PNG/JPG/JPEG)")
    number_of_buildings = models.IntegerField(default=1, blank=True, null=True, verbose_name="Number of Buildings")
    enable_annual_result = models.BooleanField(default=False, verbose_name="Enable Annual Result Assessment (CA & Homework)")
    ca_max = models.IntegerField(default=20, verbose_name="Continuous Assessment Max Marks")
    hw_max = models.IntegerField(default=10, verbose_name="Homework Max Marks")

    # Website Customization Content Fields
    hero_image_left = models.ImageField(upload_to='hero_images/', blank=True, null=True, help_text="Hero section left banner image")
    hero_image_middle = models.ImageField(upload_to='hero_images/', blank=True, null=True, help_text="Hero section middle banner image")
    welcome_ticker = models.TextField(blank=True, null=True, verbose_name="Website Notice Ticker Text")
    about_establishment = models.TextField(blank=True, null=True, verbose_name="About Us Establishment Text")
    about_objective = models.TextField(blank=True, null=True, verbose_name="About Us Objective Text")
    about_infrastructure = models.TextField(blank=True, null=True, verbose_name="About Us Infrastructure Text")
    about_photo = models.ImageField(upload_to='about_photos/', blank=True, null=True, help_text="About section campus photo")
    computer_lab_info = models.TextField(blank=True, null=True, verbose_name="Computer Lab Description")
    library_info = models.TextField(blank=True, null=True, verbose_name="Library Description")
    achievements_info = models.TextField(blank=True, null=True, verbose_name="Student Achievements Description")

    # President & Stats fields
    president_name = models.CharField(max_length=255, blank=True, null=True)
    president_photo = models.ImageField(upload_to='president_photos/', blank=True, null=True, help_text="President photo")
    president_message = models.TextField(blank=True, null=True)
    total_students = models.IntegerField(default=745)
    boy_students = models.IntegerField(default=309)
    girl_students = models.IntegerField(default=436)
    teacher_count = models.IntegerField(default=16)
    building_count = models.IntegerField(default=2)
    ssc_2024_pass_rate = models.CharField(max_length=20, default="83%")
    ssc_2025_pass_rate = models.CharField(max_length=20, default="70%")
    est_year = models.CharField(max_length=100, blank=True, null=True, default="১৯৭০", verbose_name="Established Year")
    google_maps_url = models.TextField(blank=True, null=True, verbose_name="Google Maps Embed URL")
    admin_password = models.CharField(max_length=255, blank=True, null=True, verbose_name="Website Admin Custom Password")

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.subdomain:
            base_name = self.name_en or self.name or f"school{self.pk or ''}"
            words = [w.strip() for w in base_name.split() if w.strip()]
            initials = "".join([w[0].lower() for w in words if w])
            if not initials:
                initials = f"sch{self.pk or ''}"

            candidate = initials
            qs = School.objects.filter(subdomain=candidate)
            if self.pk:
                qs = qs.exclude(pk=self.pk)

            if qs.exists() and self.ein:
                candidate = f"{initials}{self.ein}".lower()
            elif qs.exists():
                candidate = f"{initials}{self.pk or ''}".lower()

            self.subdomain = candidate

        # Image optimization imports inside to avoid circular import if any
        from users.image_utils import resize_image, create_thumbnail

        is_new_logo = False
        if self.pk:
            try:
                old_school = School.objects.get(pk=self.pk)
                if self.logo and old_school.logo != self.logo:
                    is_new_logo = True
            except School.DoesNotExist:
                is_new_logo = True
        elif self.logo:
            is_new_logo = True

        super().save(*args, **kwargs)

        if is_new_logo and self.logo:
            try:
                # Resize original logo to max 600x600 (logos don't need to be huge)
                resize_image(self.logo, size=(600, 600))
                # Create thumbnail 100x100
                thumb_content = create_thumbnail(self.logo, size=(100, 100))
                if thumb_content:
                    name = os.path.basename(self.logo.name)
                    self.logo_thumbnail.save(f"thumb_{name}", thumb_content, save=False)
                    super().save(update_fields=['logo_thumbnail'])
            except Exception as e:
                print(f"School logo optimization error: {e}")


class BanbeisInfo(models.Model):
    school = models.OneToOneField(School, on_delete=models.CASCADE, related_name='banbeis_info')

    # Basic Info
    establishment_year = models.CharField(max_length=4, blank=True, null=True)
    school_type = models.CharField(max_length=50, choices=[('gov', 'Government'), ('pvt', 'Private')], default='pvt')
    gender_mix = models.CharField(max_length=50, choices=[('boys', 'Boys'), ('girls', 'Girls'), ('co-ed', 'Co-Education')], default='co-ed')
    shifts = models.CharField(max_length=100, default='Morning')
    management_type = models.CharField(max_length=100, default='Managing Committee')

    # Infrastructure
    total_land_area = models.DecimalField(max_digits=10, decimal_places=2, default=0, help_text="In decimals")
    building_condition = models.CharField(max_length=100, default='Good')
    total_classrooms = models.IntegerField(default=0)
    toilets_count = models.IntegerField(default=0)
    has_safe_water = models.BooleanField(default=True)
    has_electricity = models.BooleanField(default=True)
    has_internet = models.BooleanField(default=True)
    has_library = models.BooleanField(default=True)
    has_playground = models.BooleanField(default=True)
    has_boundary_wall = models.BooleanField(default=True)
    has_multimedia_classroom = models.BooleanField(default=True)

    # Financial/Facilities
    mid_day_meal = models.BooleanField(default=False)
    has_ramp_for_disabled = models.BooleanField(default=False)

    # Geography
    latitude = models.CharField(max_length=50, blank=True, null=True)
    longitude = models.CharField(max_length=50, blank=True, null=True)

    # Metadata
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"BANBEIS Data for {self.school.name}"


class Advertisement(models.Model):
    TYPE_CHOICES = (
        ('image', 'Image'),
        ('video', 'Video'),
    )
    SLOT_CHOICES = (
        ('slot1', 'প্রকাশনা'),
        ('slot2', 'কর্পোরেট পার্টনার'),
        ('slot3', 'ব্র্যান্ড ও সেবা'),
    )
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='advertisements', null=True, blank=True)
    schools = models.ManyToManyField(School, related_name='multi_advertisements', blank=True)
    slot = models.CharField(max_length=20, choices=SLOT_CHOICES, default='slot1')
    text = models.CharField(max_length=255, blank=True)
    link = models.URLField(blank=True)
    type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='image')
    media = models.FileField(upload_to='school_ads/', null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at', '-id']

    def __str__(self):
        sname = self.school.name if self.school else 'Global'
        return f"{sname} - {self.slot} - {self.type} - {self.text[:20] if self.text else 'Ad'}"


class SchoolOnboarding(models.Model):
    SCHOOL_TYPE_CHOICES = [
        ('general', 'General'),
        ('madrasah', 'Madrasah'),
    ]
    school = models.OneToOneField(School, on_delete=models.CASCADE, related_name='onboarding')
    school_type = models.CharField(max_length=20, choices=SCHOOL_TYPE_CHOICES, default='general')
    headmaster_name = models.CharField(max_length=255, blank=True, null=True)
    headmaster_photo = models.ImageField(upload_to='headmaster_photos/', null=True, blank=True)

    # Automation Fields
    class_range_start = models.IntegerField(null=True, blank=True, help_text="Starting class (e.g. 6)")
    class_range_end = models.IntegerField(null=True, blank=True, help_text="Ending class (e.g. 12)")
    sample_student_count = models.IntegerField(default=1, help_text="Number of sample students to create (e.g. 1)")

    is_processed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Onboarding for {self.school.name}"

class OnboardingClassConfig(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='onboarding_configs')
    class_name = models.CharField(max_length=100, help_text="e.g. Class 6, Class 7")
    section_name = models.CharField(max_length=100, default='A')
    boy_count = models.IntegerField(default=0)
    girl_count = models.IntegerField(default=0)
    boy_dress_color = models.CharField(max_length=100, blank=True, help_text="Keyword to match boy photos")
    girl_dress_color = models.CharField(max_length=100, blank=True, help_text="Keyword to match girl photos")

    def __str__(self):
        return f"{self.class_name} ({self.section_name}) - {self.school.name}"

class SchoolBilling(models.Model):
    school = models.OneToOneField(School, on_delete=models.CASCADE, related_name='billing')
    total_paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Billing for {self.school.name}"


class SchoolGradingPolicy(models.Model):
    """School-specific grading policy override (pass percentage, GPA scale, etc.)"""
    school = models.OneToOneField(School, on_delete=models.CASCADE, related_name='grading_policy')
    pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=33.00, help_text="Pass percentage threshold (e.g. 33.00 or 40.00)")
    gpa_scale = models.DecimalField(max_digits=3, decimal_places=2, default=5.00)
    custom_thresholds = models.JSONField(default=dict, blank=True, help_text="Custom grade thresholds if any")

    def __str__(self):
        return f"Grading Policy for {self.school.name} (Pass: {self.pass_percentage}%)"


class SchoolNotice(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='notices')
    title = models.CharField(max_length=255)
    file = models.FileField(upload_to='notice_files/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.school.name} - {self.title}"


class SchoolGalleryImage(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='gallery_images')
    image = models.ImageField(upload_to='school_gallery/')
    caption = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.school.name} - Gallery Image {self.pk}"


class SchoolTeacher(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='teachers')
    name = models.CharField(max_length=255)
    designation = models.CharField(max_length=255, default='সহকারী শিক্ষক')
    phone = models.CharField(max_length=20, blank=True, null=True)
    photo = models.ImageField(upload_to='teacher_photos/', blank=True, null=True)


class SchoolAdminRegistration(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='admin_registrations')
    name = models.CharField(max_length=255, verbose_name="অ্যাডমিন ব্যবহারকারীর নাম")
    designation = models.CharField(max_length=255, verbose_name="পদবী (যেমন: প্রধান শিক্ষক / আইসিটি শিক্ষক)")
    mobile = models.CharField(max_length=20, verbose_name="মোবাইল নম্বর")
    ip_address = models.CharField(max_length=50, blank=True, null=True)
    user_agent = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']
        verbose_name = "স্কুল অ্যাডমিন রেজিস্ট্রেশন"
        verbose_name_plural = "স্কুল অ্যাডমিন রেজিস্ট্রেশনসমূহ"

    def __str__(self):
        return f"{self.name} ({self.designation}) - {self.school.name} [{self.mobile}]"

    def __str__(self):
        return f"{self.name} ({self.designation})"


class SchoolCommitteeMember(models.Model):
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='committee_members')
    name = models.CharField(max_length=255)
    role = models.CharField(max_length=255, help_text="e.g. সভাপতি, সদস্য সচিব")
    phone = models.CharField(max_length=20, blank=True, null=True)

    def __str__(self):
        return f"{self.name} [{self.role}]"


class SubjectMarkConfig(models.Model):
    CATEGORY_CHOICES = [
        ('six_to_eight', 'ষষ্ঠ-অষ্টম'),
        ('nine_ten', 'নবম-দশম'),
        ('primary', 'প্রাথমিক'),
        ('all', 'সকল শ্রেণি'),
    ]

    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='subject_mark_configs')
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='six_to_eight')
    subject_name = models.CharField(max_length=150)
    full_marks = models.IntegerField(default=100)
    written_max = models.IntegerField(null=True, blank=True)
    mcq_max = models.IntegerField(null=True, blank=True)
    practical_max = models.IntegerField(null=True, blank=True)

    class Meta:
        unique_together = ('school', 'category', 'subject_name')
        ordering = ['category', 'subject_name']

    def __str__(self):
        return f"{self.school.name} [{self.category}] - {self.subject_name}: {self.full_marks}"


