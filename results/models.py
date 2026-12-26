from django.db import models
from django.conf import settings
from schools.models import School
from academics.models import ClassRoom, Section, Subject, StudentProfile
from decimal import Decimal
import re
from .utils import (
    _round_half_up, _class_group, get_subject_maxima, get_canonical_subject_key,
    is_drawing_subject_name,
)

User = settings.AUTH_USER_MODEL


def normalize_db_exam_type(name, current_type=None):
    import re
    n = (name or '').lower().strip()
    t = (current_type or '').lower().strip()
    combined = f"{n} {t}".strip()

    if re.search(r'pre[-_\s]?test|প্রাক[-_\s]?নির্বাচনী', combined, re.I):
        return 'pre_test'
    if re.search(r'half[-_\s]?yearly|semi|mid|অর্ধ[-_\s]?বার্ষিক', combined, re.I):
        return 'half_yearly'
    # Terminal / periodic exam: 'প্রান্তিক' (প্রথম/দ্বিতীয় প্রান্তিক), 'টার্মিনাল' বা 'terminal'.
    # নাম থেকে আগে নির্ধারণ করা হয় (annual নিয়মের আগে), যাতে পুরোনো ভুল type ('annual') একে
    # ছাপিয়ে না দেয় — 'দ্বিতীয় প্রান্তিক' সারি annual হিসেবে সংরক্ষিত থাকলেও terminal হবে।
    if re.search(r'প্রান্তিক|টার্মিনাল|terminal', n, re.I):
        return 'terminal'
    if re.search(r'annual|final|বার্ষিক', combined, re.I):
        return 'annual'
    if re.search(r'model|মডেল', combined, re.I):
        return 'model'
    if re.search(r'first[-_\s]?term|প্রথম[-_\s]?সাময়িক', combined, re.I):
        return 'first_term'
    if re.search(r'terminal|টার্মিনাল', combined, re.I):
        return 'terminal'
    if re.search(r'test|নির্বাচনী|টেস্ট', combined, re.I):
        return 'test'

    if t in ['half_yearly', 'pre_test', 'annual', 'test', 'model', 'first_term', 'terminal']:
        return t
    return t or 'test'


# ব্যবহারকারীর নির্দেশিত কিছু বিষয় কখনো 'F' গ্রেড দেখাবে না (নম্বর থাকলে সর্বনিম্ন 'D', নম্বর না থাকলে
# 'AB'/অনুপস্থিত)। GPA-হিসাব অপরিবর্তিত রাখা হয় — শুধু গ্রেড অক্ষর F থেকে D-তে নামানো হয়।
NEVER_FAIL_SUBJECT_KEYWORDS = [
    'শারীরিক', 'physical education',
    'ক্যারিয়ার', 'ক্যারিয়ার', 'career education', 'career',
    'স্বাস্থ্য সুরক্ষা', 'health protection', 'health safety',
    'জীবন ও জীবিকা', 'life and livelihood', 'livelihood',
    'শিল্প ও সংস্কৃতি', 'arts and culture',
    'আরবি', 'আরবী', 'arabic',
    'সংস্কৃতি',
]


def _is_never_fail_subject(name):
    n = "".join(c for c in str(name or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF)).lower()
    if not n:
        return False
    if re.search(r'\bculture\b', n):
        return True
    return any(k in n for k in NEVER_FAIL_SUBJECT_KEYWORDS)


class Examination(models.Model):
    """Exam/Test definition"""
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='examinations')
    name = models.CharField(max_length=200)
    exam_type = models.CharField(max_length=50, default='test')
    classroom = models.ForeignKey(ClassRoom, on_delete=models.CASCADE, related_name='examinations')
    section = models.ForeignKey(Section, on_delete=models.SET_NULL, null=True, blank=True, related_name='examinations')
    exam_date = models.DateField(null=True, blank=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    total_marks = models.IntegerField(default=100)
    pass_marks = models.IntegerField(default=33)
    written_max = models.IntegerField(null=True, blank=True)
    mcq_max = models.IntegerField(null=True, blank=True)
    practical_max = models.IntegerField(null=True, blank=True)
    year = models.IntegerField(null=True, blank=True, db_index=True)
    
    class Meta:
        ordering = ['-exam_date', 'name']
        indexes = [
            models.Index(fields=['school', 'classroom'], name='res_exam_sch_cls_idx'),
            models.Index(fields=['exam_date'], name='res_exam_date_idx'),
        ]
    
    def __str__(self):
        return f"{self.name} - {self.classroom.name}"
    
    def save(self, *args, **kwargs):
        if self.name:
            norm_type = normalize_db_exam_type(self.name, self.exam_type)
            if norm_type:
                self.exam_type = norm_type
        if not self.year:
            y = None
            try:
                if self.exam_date:
                    y = self.exam_date.year
            except Exception:
                y = None
            if y is None:
                try:
                    import re
                    m = re.search(r'(19|20)\d{2}', self.name or '')
                    if m:
                        y = int(m.group(0))
                except Exception:
                    y = None
            if y is None:
                # Fallback to current year if still None
                from datetime import datetime
                y = datetime.now().year
            self.year = y
        super().save(*args, **kwargs)


class ExamSlot(models.Model):
    """Exam routine slot - defines date, time, and subject for an exam"""
    school = models.ForeignKey(School, on_delete=models.CASCADE, related_name='exam_slots', null=True, blank=True)
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name='slots', null=True, blank=True)
    classroom = models.ForeignKey(ClassRoom, on_delete=models.CASCADE, related_name='exam_slots', null=True, blank=True)
    section = models.ForeignKey(Section, on_delete=models.SET_NULL, null=True, blank=True, related_name='exam_slots')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='exam_slots')
    exam_date = models.DateField(null=True, blank=True)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    room = models.CharField(max_length=100, blank=True, null=True)
    
    class Meta:
        ordering = ['exam_date', 'start_time', 'subject']
    
    def __str__(self):
        return f"{self.subject.name} - {self.exam_date} {self.start_time}"


class Result(models.Model):
    """Individual student result for a subject in an exam"""
    GRADE_CHOICES = [
        ('A+', 'A+ (80-100)'),
        ('A', 'A (70-79)'),
        ('A-', 'A- (60-69)'),
        ('B', 'B (50-59)'),
        ('C', 'C (40-49)'),
        ('D', 'D (33-39)'),
        ('F', 'F (0-32)'),
    ]
    
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name='results')
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='results')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='results')
    
    # Marks breakdown
    written_marks = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, default=None)
    mcq_marks = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, default=None)
    practical_marks = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, default=None)
    ca_marks = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, default=None, verbose_name="Continuous Assessment")
    hw_marks = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, default=None, verbose_name="Homework Marks")
    total_obtained = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    
    # Auto-calculated
    grade = models.CharField(max_length=5, blank=True)
    gpa = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    is_passed = models.BooleanField(default=False)
    
    # Optional
    remarks = models.TextField(blank=True)
    
    class Meta:
        unique_together = ('examination', 'student', 'subject')
        ordering = ['examination', 'student', 'subject']
        indexes = [
            models.Index(fields=['examination', 'student'], name='res_item_exam_stu_idx'),
            models.Index(fields=['student'], name='res_item_student_idx'),
        ]
    
    def save(self, *args, **kwargs):
        is_empty = (
            (self.written_marks is None or str(self.written_marks).strip() == '') and
            (self.mcq_marks is None or str(self.mcq_marks).strip() == '') and
            (self.practical_marks is None or str(self.practical_marks).strip() == '') and
            (self.ca_marks is None or str(self.ca_marks).strip() == '') and
            (self.hw_marks is None or str(self.hw_marks).strip() == '')
        )

        if is_empty:
            self.total_obtained = Decimal('0')
            self.grade = 'AB'
            self.gpa = Decimal('0.00')
            self.is_passed = False
            super().save(*args, **kwargs)
            return

        def to_dec(val):
            if val is None or str(val).strip() == '':
                return Decimal('0')
            try:
                return Decimal(str(val))
            except Exception:
                return Decimal('0')

        wm = to_dec(self.written_marks)
        mm = to_dec(self.mcq_marks)
        pm = to_dec(self.practical_marks)
        ca_val = to_dec(self.ca_marks)
        hw_val = to_dec(self.hw_marks)

        s_cmp = wm + mm + pm

        exam_type = ''
        school_annual_enabled = False
        ca_max = 20
        hw_max = 10
        try:
            if self.examination:
                exam_type = normalize_db_exam_type(self.examination.name, self.examination.exam_type)
                if self.examination.school:
                    school_annual_enabled = getattr(self.examination.school, 'enable_annual_result', False)
                    ca_max = getattr(self.examination.school, 'ca_max', 20)
                    hw_max = getattr(self.examination.school, 'hw_max', 10)
        except Exception:
            pass

        group = _class_group(getattr(self.examination.classroom, "name", None) if self.examination else None)
        has_ca_hw = (self.ca_marks is not None and str(self.ca_marks).strip() != '' and str(self.ca_marks).strip() != '--') or (self.hw_marks is not None and str(self.hw_marks).strip() != '' and str(self.hw_marks).strip() != '--')
        # The 70%-exam + CA + CC composition is a property of the EXAM (an annual exam at a school
        # that enables annual results), NOT of an individual row. Previously a subject without its
        # own CA/CC fell back to the raw mark, which inflated that subject (e.g. 95 instead of 67)
        # and made the stored total disagree with every page. Now the whole annual exam is scored on
        # the same 70% scale.
        is_annual_with_ca_hw = bool(school_annual_enabled) and (exam_type == 'annual')

        # CA / CC are entered on the school's own scale (school.ca_max / school.hw_max, e.g. 50 / 10)
        # but every view (Class Results, Merit List, Result Card) folds them into the total as a
        # contribution capped at 20 / 10. Scale them onto that canonical 20 / 10 basis here so the
        # stored total_obtained is identical to what those pages display.
        def _scale_contrib(raw_val, src_max, cap):
            base = Decimal(str(cap))
            if raw_val is None:
                return Decimal('0')
            try:
                if src_max and float(src_max) > 0:
                    val = Decimal(str(_round_half_up(float(raw_val) / float(src_max) * float(cap))))
                else:
                    val = Decimal(str(raw_val))
            except Exception:
                val = Decimal(str(raw_val))
            if val > base:
                val = base
            if val < 0:
                val = Decimal('0')
            return val

        ca_contrib = _scale_contrib(ca_val, ca_max, 20)
        hw_contrib = _scale_contrib(hw_val, hw_max, 10)

        # Fetch school-specific pass percentage if configured, default to 33.00
        pass_pct = 33.00
        try:
            if self.examination and self.examination.school:
                policy = getattr(self.examination.school, 'grading_policy', None)
                if policy:
                    pass_pct = float(policy.pass_percentage)
        except Exception:
            pass_pct = 33.00

        if group == 'primary':
            # PRIMARY is not exempt from Subject Mark Configuration. A school may
            # explicitly set (for example) English/Mathematics/Bangla to written
            # 100 with mcq/practical 0 — in that case the tutorial is NOT part of
            # the total. When no config exists, the board-default written+30
            # tutorial scheme is returned by get_subject_maxima().
            primary_maxima = get_subject_maxima(
                'primary', getattr(self.subject, 'name', None),
                school_id=(self.examination.school_id if self.examination else None),
            ) or {}
            wm_max = int(primary_maxima.get('written', 0) or 0)
            mm_max = int(primary_maxima.get('mcq', 0) or 0)
            pm_max = int(primary_maxima.get('practical', 0) or 0)
            if wm_max + mm_max + pm_max <= 0:
                # Defensive fallback for legacy/broken school config rows.
                wm_max = 50 if is_drawing_subject_name(self.subject.name) else 100
                mm_max, pm_max = 30, 0

            primary_total_max = wm_max + mm_max + pm_max
            s_cmp = ((wm if wm_max > 0 else Decimal('0')) +
                     (mm if mm_max > 0 else Decimal('0')) +
                     (pm if pm_max > 0 else Decimal('0')))
            # Written marks determine the primary subject grade when a written
            # component exists. Tutorial/practical still contribute to the
            # subject's total ONLY when its configured maximum is non-zero.
            grade_obtained = wm if wm_max > 0 else s_cmp
            grade_max = wm_max if wm_max > 0 else primary_total_max

            if is_annual_with_ca_hw:
                exam_denom = float(primary_total_max) if primary_total_max > 0 else 100.0
                score70 = Decimal(str(_round_half_up((float(s_cmp) / exam_denom) * (exam_denom * 0.70))))
                self.total_obtained = Decimal(str(min(exam_denom, round(float(score70 + ca_contrib + hw_contrib), 2))))
                percentage = (float(self.total_obtained) / exam_denom) * 100
                pass_threshold = Decimal(str(round(exam_denom * (pass_pct / 100.0))))
                self.is_passed = self.total_obtained >= pass_threshold
            else:
                self.total_obtained = s_cmp
                percentage = (float(grade_obtained) / float(grade_max)) * 100 if grade_max > 0 else 0
                pass_threshold = Decimal(str(round(float(grade_max) * (pass_pct / 100.0))))
                self.is_passed = grade_obtained >= pass_threshold

            if percentage >= 80: self.grade = 'A+'; self.gpa = Decimal('5.00')
            elif percentage >= 70: self.grade = 'A'; self.gpa = Decimal('4.00')
            elif percentage >= 60: self.grade = 'A-'; self.gpa = Decimal('3.50')
            elif percentage >= 50: self.grade = 'B'; self.gpa = Decimal('3.00')
            elif percentage >= 40: self.grade = 'C'; self.gpa = Decimal('2.00')
            elif percentage >= pass_pct: self.grade = 'D'; self.gpa = Decimal('1.00')
            else: self.grade = 'F'; self.gpa = Decimal('0.00')

            if not self.is_passed:
                self.grade = 'F'
                self.gpa = Decimal('0.00')
            elif self.grade == 'F':
                # পাশ করেছে কিন্তু শতকরা এখনো pass_pct-এর নিচে (round-off, যেমন ১৬/৫০ = ৩২%)।
                # পাস মানেই সর্বনিম্ন গ্রেড 'D' (GPA ১.০০) — কখনো 'F'/০.০০ দেখানো হবে না।
                self.grade = 'D'
                self.gpa = Decimal('1.00')

            # never-fail বিষয়: গ্রেড কখনো 'F' নয় (সর্বনিম্ন 'D'), GPA অপরিবর্তিত।
            if self.grade == 'F' and _is_never_fail_subject(self.subject.name if self.subject else ''):
                self.grade = 'D'

            super().save(*args, **kwargs)
            return

        # Resolve student_group for combined slash subject names (9-10) to pick correct maxima
        _sg = None
        try:
            if group == 'nine_ten':
                _sg = (getattr(getattr(self, 'student', None), 'student_group', None) or '').lower() or None
        except Exception:
            _sg = None
        school_id = None
        try:
            if self.examination and self.examination.school_id:
                school_id = self.examination.school_id
            elif self.student and self.student.school_id:
                school_id = self.student.school_id
        except Exception:
            pass
        maxima = get_subject_maxima(group, getattr(self.subject, "name", None), _sg, school_id=school_id) or {}
        
        if maxima:
            wm_max = int(maxima.get("written", 0))
            mm_max = int(maxima.get("mcq", 0))
            pm_max = int(maxima.get("practical", 0))
        else:
            wm_max = 0
            mm_max = 0
            pm_max = 0

        # কনফিগে যে অংশের সর্বোচ্চ নম্বর ০ (অর্থাৎ সেই অংশটি এই পরীক্ষায় নেই), তার নম্বর মোটে ধরা হয় না।
        # উদাহরণ: স্কুল-কনফিগে ইংরেজি ২য় পত্রে লিখিত ১০০ / MCQ ০ থাকলে ডেটায় MCQ নম্বর (যেমন ৩০)
        # থাকলেও তা বাদ দিয়ে শুধু লিখিত অংশ গণনা করা হয়। এতে Class Results / Merit List / Result
        # Card — তিন জায়গার মোট একই থাকে (ইংরেজি ২য় = ৯১, ১২১ নয়)।
        def _sum_components(wv, mv, pv):
            if wm_max > 0 or mm_max > 0 or pm_max > 0:
                return ((wv if wm_max > 0 else Decimal('0'))
                        + (mv if mm_max > 0 else Decimal('0'))
                        + (pv if pm_max > 0 else Decimal('0')))
            return wv + mv + pv

        s_cmp = _sum_components(wm, mm, pm)

        denom = Decimal(wm_max + mm_max + pm_max) if (wm_max or mm_max or pm_max) else Decimal(self.examination.total_marks if self.examination and self.examination.total_marks else 100)

        # গ্রেড/জিপিএ সবসময় TOTAL-এর পূর্ণমানের শতকরা হিসেবে — সাধারণ বিষয়ে এই পূর্ণমান ১০০, কিন্তু
        # সম্মিলিত বিষয়ে (বাংলা/ইংরেজি ১ম+২য় = ২০০) তা ১০০ ছাড়ায়। তাই কাঁচা total-কে সরাসরি percentage
        # ধরে নিলে ১৪১ (২০০-এর মধ্যে) ৮০+ হয়ে ভুলভাবে A+ আসে; নিচে grade_basis_max দিয়ে তা ঠিক রাখা হয়।
        grade_basis_max = float(denom) if denom and denom > 0 else 100.0

        if is_annual_with_ca_hw:
            exam_denom = float(denom) if denom and denom > 0 else 100.0
            # Scale written exam to 70% of its actual max marks, not a hardcoded 70
            target70 = exam_denom * 0.70
            score70 = Decimal(str(_round_half_up((float(s_cmp) / exam_denom) * target70)))
            self.total_obtained = Decimal(str(round(float(score70 + ca_contrib + hw_contrib), 2)))

            grade_basis_max = float(exam_denom)
            if float(self.total_obtained) > grade_basis_max:
                self.total_obtained = Decimal(str(grade_basis_max))

            percentage = (float(self.total_obtained) / grade_basis_max) * 100 if grade_basis_max > 0 else 0
        else:
            self.total_obtained = s_cmp
            percentage = (float(self.total_obtained) / float(denom)) * 100 if denom > 0 else 0

        # First, always calculate grade and GPA based on percentage
        if percentage >= 80:
            self.grade = 'A+'
            self.gpa = 5.00
        elif percentage >= 70:
            self.grade = 'A'
            self.gpa = 4.00
        elif percentage >= 60:
            self.grade = 'A-'
            self.gpa = 3.50
        elif percentage >= 50:
            self.grade = 'B'
            self.gpa = 3.00
        elif percentage >= 40:
            self.grade = 'C'
            self.gpa = 2.00
        elif percentage >= pass_pct:
            self.grade = 'D'
            self.gpa = 1.00
        else:
            self.grade = 'F'
            self.gpa = 0.00
            
        # Pass/Fail calculation
        is_nine_ten = group == 'nine_ten'

        # Accurate Board Pass Rule: total_obtained >= round(denom * pass_pct / 100.0)
        # Half-up rounding: 50-mark subject needs 17 (not 16) to pass.
        pass_threshold = Decimal(str(_round_half_up(float(denom) * (pass_pct / 100.0))))

        is_nine_ten = group == 'nine_ten'

        # --- Grace Mark Logic (1 mark grace) ---
        grace_applied = False
        comp_pct = pass_pct / 100.0

        sname = self.subject.name if self.subject else ''
        sname_key = get_canonical_subject_key(sname)
        is_2paper = sname_key in ['bangla_1st', 'bangla_2nd', 'english_1st', 'english_2nd'] or (
            bool(re.search(r'bangla|বাংলা|english|ইংরেজি|ইংরেজী', sname.lower())) and
            bool(re.search(r'১ম|1st|first|২য়|২য়|2nd|second|ii|paper|পত্র', sname.lower()))
        )

        # 1. Component grace (for 9-10 strict rule)
        if is_nine_ten and not is_2paper:
            if wm_max > 0:
                cq_pass = round(wm_max * comp_pct)
                if float(wm) == cq_pass - 1:
                    wm += Decimal('1'); self.written_marks = wm; grace_applied = True
            if mm_max > 0 and not grace_applied:
                mcq_pass = round(mm_max * comp_pct)
                if float(mm) == mcq_pass - 1:
                    mm += Decimal('1'); self.mcq_marks = mm; grace_applied = True
            if pm_max > 0 and not grace_applied:
                pr_pass = round(pm_max * comp_pct)
                if float(pm) == pr_pass - 1:
                    pm += Decimal('1'); self.practical_marks = pm; grace_applied = True

            if grace_applied:
                # Recalculate component total if grace was applied
                s_cmp = _sum_components(wm, mm, pm)
                if is_annual_with_ca_hw:
                    exam_denom = float(denom) if denom and denom > 0 else 100.0
                    target70 = exam_denom * 0.70
                    score70 = Decimal(str(_round_half_up((float(s_cmp) / exam_denom) * target70)))
                    self.total_obtained = Decimal(str(round(float(score70 + ca_contrib + hw_contrib), 2)))
                else:
                    self.total_obtained = s_cmp

        # 2. Overall total grace
        if self.total_obtained == pass_threshold - Decimal('1'):
            if wm > 0 and not grace_applied:
                wm += Decimal('1'); self.written_marks = wm; grace_applied = True
            elif mm > 0 and not grace_applied:
                mm += Decimal('1'); self.mcq_marks = mm; grace_applied = True
            elif pm > 0 and not grace_applied:
                pm += Decimal('1'); self.practical_marks = pm; grace_applied = True

            self.total_obtained += Decimal('1')
            grace_applied = True

        if grace_applied:
            percentage = (float(self.total_obtained) / grade_basis_max) * 100 if grade_basis_max > 0 else 0
            if percentage >= 80: self.grade = 'A+'; self.gpa = Decimal('5.00')
            elif percentage >= 70: self.grade = 'A'; self.gpa = Decimal('4.00')
            elif percentage >= 60: self.grade = 'A-'; self.gpa = Decimal('3.50')
            elif percentage >= 50: self.grade = 'B'; self.gpa = Decimal('3.00')
            elif percentage >= 40: self.grade = 'C'; self.gpa = Decimal('2.00')
            elif percentage >= pass_pct: self.grade = 'D'; self.gpa = Decimal('1.00')
            else: self.grade = 'F'; self.gpa = Decimal('0.00')
        # ---------------------------------------

        if group == 'six_to_eight':
            # Classes 6-8 board rule: CQ+MCQ (and Practical if applicable) are
            # added together; 33% of their combined full marks passes the
            # subject. Separate CQ/MCQ pass marks apply ONLY to Class 9-10.
            # Annual CA/Homework enriches the total/grade but cannot turn an
            # aggregate raw mark below 33% (e.g. 30/100) into a pass.
            raw_for_pass = ((wm if wm_max > 0 else Decimal('0')) +
                            (mm if mm_max > 0 else Decimal('0')) +
                            (pm if pm_max > 0 else Decimal('0')))
            self.is_passed = raw_for_pass >= pass_threshold
        else:
            self.is_passed = self.total_obtained >= pass_threshold
        
        if is_nine_ten and not is_2paper:
            # Class 9-10 board rule: CQ, MCQ and Practical must each reach
            # their own pass mark (except two-paper Bangla/English).
            if wm_max > 0 and float(wm) < round(wm_max * comp_pct):
                self.is_passed = False
            if mm_max > 0 and float(mm) < round(mm_max * comp_pct):
                self.is_passed = False
            if pm_max > 0 and float(pm) < round(pm_max * comp_pct):
                self.is_passed = False

        # Override grade and GPA if failed
        if not self.is_passed:
            self.grade = 'F'
            self.gpa = Decimal('0.00')
        else:
            # পাস করেছে কিন্তু শতকরা এখনো pass_pct-এর নিচে (round-off, যেমন ১৬/৫০ = ৩২%, ৮/২৫ = ৩২%)।
            # পাস মানেই সর্বনিম্ন গ্রেড 'D' (GPA ১.০০) — কখনো 'F'/০.০০ দেখানো হবে না।
            if self.grade == 'F':
                self.grade = 'D'
                self.gpa = Decimal('1.00')

        # never-fail বিষয় (শারীরিক শিক্ষা, ক্যারিয়ার, স্বাস্থ্য সুরক্ষা, জীবন ও জীবিকা, শিল্প ও সংস্কৃতি,
        # আরবি, সংস্কৃতি): গ্রেড কখনো 'F' দেখানো হবে না — সর্বনিম্ন 'D'। GPA অপরিবর্তিত রাখা হয়।
        if self.grade == 'F' and _is_never_fail_subject(self.subject.name if self.subject else ''):
            self.grade = 'D'
        
        # If all marks are None, we shouldn't really have a grade/GPA,
        # but the model fields are not nullable for grade/gpa currently.
        # We'll let it stay as F/0.00 but the ResultCard will show it as Absent.

        super().save(*args, **kwargs)
    
    def __str__(self):
        return f"{self.student.user.get_full_name()} - {self.subject.name} - {self.grade}"


class StudentOverallResult(models.Model):
    """Overall result summary for a student in an exam"""
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name='overall_results')
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='overall_results')

    # New field to support year-based reporting
    academic_year = models.IntegerField(null=True, blank=True, db_index=True)

    total_marks_obtained = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    total_marks_possible = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    cgpa = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    grade = models.CharField(max_length=5, blank=True)
    
    rank = models.IntegerField(null=True, blank=True)
    # নতুন রোল: মেধাক্রমের মতোই, তবে জিপিএর বদলে মোট নম্বর (সর্বোচ্চ থেকে) অনুযায়ী ক্রম।
    # প্রতি শাখায় ফেল-সংখ্যা (০, ১, ২ ...) অনুযায়ী আলাদা তালিকা থেকে ১..N নতুন রোল দেওয়া হয়।
    new_roll = models.IntegerField(null=True, blank=True)
    is_passed = models.BooleanField(default=False)
    failed_subjects_count = models.IntegerField(default=0)
    failed_subjects_list = models.JSONField(default=list, blank=True)

    class Meta:
        unique_together = ('examination', 'student')
        ordering = ['-cgpa', 'student']
        indexes = [
            models.Index(fields=['examination', '-cgpa'], name='res_ovr_exam_cgpa_idx'),
        ]
    
    def __str__(self):
        return f"{self.student.user.get_full_name()} - CGPA: {self.cgpa}"
