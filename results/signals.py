from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from .models import Result, StudentOverallResult, Examination


@receiver(post_save, sender=Result)
def calculate_overall_result_on_save(sender, instance, created, **kwargs):
    """
    Automatically calculate overall result when a Result is saved.
    This ensures GPA is always up-to-date when results are added or updated.
    """
    calculate_student_overall_result(instance.examination, instance.student)


@receiver(post_delete, sender=Result)
def calculate_overall_result_on_delete(sender, instance, **kwargs):
    """
    Recalculate overall result when a Result is deleted.
    Skip if the student itself is being deleted (cascading delete).
    """
    from academics.models import StudentProfile
    try:
        # Check if student still exists to avoid crash during cascading delete
        if StudentProfile.objects.filter(pk=instance.student_id).exists():
            calculate_student_overall_result(instance.examination, instance.student)
    except (StudentProfile.DoesNotExist, AttributeError):
        pass


def calculate_student_overall_result(examination, student):
    """
    Calculate and save overall result for a student in an examination.
    This combines all subject results to calculate CGPA and overall grade.
    """
    from .utils import _class_group, get_subject_maxima
    from decimal import Decimal
    import re

    # Get all results for this student in this examination
    all_results = Result.objects.filter(
        examination=examination,
        student=student
    )
    
    if not all_results.exists():
        # If no results exist, delete the overall result if it exists
        StudentOverallResult.objects.filter(
            examination=examination,
            student=student
        ).delete()
        return

    # Deduplicate and Filter by Group logic
    student_group = (student.student_group or "").lower()
    if not student_group:
        sec_name = str(getattr(getattr(student, 'section', None), 'name', '') or '').lower()
        if 'sci' in sec_name or 'বিজ্ঞান' in sec_name:
            student_group = 'science'
        elif 'com' in sec_name or 'bus' in sec_name or 'ব্যবসায়' in sec_name or 'ব্যবসায়' in sec_name:
            student_group = 'commerce'
        elif 'art' in sec_name or 'hum' in sec_name or 'মানবিক' in sec_name:
            student_group = 'arts'
    _class_group_name = _class_group(getattr(examination.classroom, "name", None))
    is_910 = _class_group_name == 'nine_ten'
    # প্রাথমিক (শিশু–পঞ্চম) শ্রেণিতে আরবি/সংস্কৃত/পালি/সংস্কৃতি সাধারণ (main) বিষয় হিসেবে পড়ানো হয় —
    # তাই এগুলোকে optional/4th বিষয় ধরা যাবে না; পূর্ণ নম্বর সর্বমোটে যোগ হবে। (Class Results / Merit
    # List / Result Card সব জায়গায় একই মোট দিতে হবে।)
    is_primary = _class_group_name == 'primary'

    # Some Class 9-10 students have no saved group and their section name is
    # generic (ক/খ). Treating an empty group as "no filtering" made the overall
    # calculation count OTHER groups' absent subjects as failed (e.g. a
    # Humanities pupil with passes in all nine subjects was shown F because
    # Physics/Chemistry/Biology were absent). Infer the group from the elective
    # subjects in which this pupil actually has marks, exactly like the result
    # pages already do.
    if is_910 and not student_group:
        def _has_marks(r):
            return any(float(v or 0) > 0 for v in (
                r.written_marks, r.mcq_marks, r.practical_marks, r.total_obtained,
            ))

        def _count_subjects(pattern):
            return sum(1 for r in all_results
                       if _has_marks(r) and re.search(pattern, str(r.subject.name or ''), re.I))

        _sci = _count_subjects(r'physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব')
        _com = _count_subjects(r'accounting|finance|entrepreneurship|business|হিসাব|ফিন্যান্স|ব্যবসায়|ব্যবসায়')
        _hum = _count_subjects(r'history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি')
        if _sci > 0 and _sci >= _com and _sci >= _hum:
            student_group = 'science'
        elif _com > 0 and _com >= _hum:
            student_group = 'commerce'
        elif _hum > 0:
            student_group = 'arts'

    # Helpers for combined slash-separated subject names (e.g. Physics/Geography/Accounting)
    SCI_KW = ['physics', 'chemistry', 'biology', 'higher math', 'পদার্থ', 'রসায়ন', 'জীব', 'উচ্চতর', 'bgs', 'bangladesh', 'বাংলাদেশ']
    COM_KW = ['accounting', 'finance', 'business', 'হিসাব', 'ফিন্যান্স', 'ব্যবসায়', 'বিজ্ঞান']
    ART_KW = ['history', 'geography', 'civics', 'economics', 'ইতিহাস', 'ভূগোল', 'পৌরনীতি', 'অর্থনীতি', 'বিজ্ঞান']

    def _classify_part(part):
        p = (part or '').strip().lower()
        if not p: return None
        if any(k in p for k in SCI_KW) and not ('বিজ্ঞান' in p and not any(x in p for x in ['পদার্থ', 'রসায়ন', 'জীব', 'উচ্চতর'])):
            return 'science'
        if any(k in p for k in COM_KW): return 'commerce'
        if any(k in p for k in ART_KW): return 'arts'
        return None

    def _effective_subject(name, sgroup):
        n = (name or '').strip()
        if not n or '/' not in n: return n
        parts = [pt.strip() for pt in n.split('/') if pt.strip()]
        if not parts: return n
        if not sgroup: return parts[0]
        for pt in parts:
            if _classify_part(pt) == sgroup:
                return pt
        return parts[0]

    # 1. Group Filtering: For 9-10, only keep subjects that belong to the student's group
    SCIENCE_SUBJS = ['physics', 'chemistry', 'biology', 'higher math', 'chem', 'phys', 'bio', 'পদার্থ', 'রসায়ন', 'রসায়ন', 'কেমিস্ট্রি', 'জীব', 'ফিজিক্স', 'বায়োলজি', 'বায়োলজি', 'উচ্চতর']
    COMMERCE_SUBJS = ['accounting', 'finance', 'business', 'entrepreneurship', 'acc', 'fin', 'হিসাব', 'ফিন্যান্স', 'ব্যবসায়', 'ব্যবসায়', 'উদ্যোগ']
    ARTS_SUBJS = ['history', 'geography', 'civics', 'economics', 'sociology', 'logic', 'ইতিহাস', 'ভূগোল', 'ভুগোল', 'পৌরনীতি', 'অর্থনীতি', 'সমাজকর্ম', 'যুক্তিবিদ্যা']
    # 'সাধারণ বিজ্ঞান' / 'General Science' — the EXACT general-science subject only. A bare
    # 'বিজ্ঞান' substring MUST NOT be used here: it is contained in 'পদার্থবিজ্ঞান' and
    # 'জীববিজ্ঞান', which are the science-group subjects themselves. Matching them wrongly
    # dropped Physics/Biology from the science group, so failing those never counted as a fail.
    GENERAL_SCIENCE_SUBJS = ['general science', 'সাধারণ বিজ্ঞান']
    BGS_SUBJS = ['bgs', 'bangladesh', 'global studies', 'বাংলাদেশ ও বিশ্ব', 'বিশ্বপরিচয়', 'বিশ্বপরিচয়', 'সমাজ', 'social science']

    def is_general_science_subject(n):
        nn = (n or '').strip().lower()
        if not nn:
            return False
        if nn in ('science', 'বিজ্ঞান'):
            return True
        return any(kw in nn for kw in GENERAL_SCIENCE_SUBJS)

    # Track unique subjects to handle duplicates (keep the one with higher marks)
    best_results = {} # normalized_name -> result_object

    def is_religion(n):
        if not n: return False
        # Remove invisible characters and normalize
        n_clean = "".join(c for c in str(n) if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))
        n_low = n_clean.lower().strip()
        # Check for any religion keyword
        keywords = ['religion', 'islam', 'hindu', 'buddhist', 'christian', 'ধর্ম', 'ইসলাম', 'হিন্দু', 'বৌদ্ধ', 'খ্রিস্ট', 'খ্রিষ্ট', 'মরাল', 'moral']
        return any(kw in n_low for kw in keywords)

    for r in all_results:
        name = r.subject.name

        if is_910 and student_group:
            eff_name = _effective_subject(name, student_group)
            eff_low = eff_name.lower().strip()
            sg = student_group.lower()
            if 'science' in sg or 'বিজ্ঞান' in sg:
                if any(kw in eff_low for kw in (COMMERCE_SUBJS + ARTS_SUBJS)) or is_general_science_subject(eff_low): continue
            elif 'commerce' in sg or 'business' in sg or 'ব্যবসায়' in sg or 'ব্যবসায়' in sg:
                if any(kw in eff_low for kw in (SCIENCE_SUBJS + ARTS_SUBJS + BGS_SUBJS)): continue
            elif 'arts' in sg or 'humanities' in sg or 'মানবিক' in sg:
                if any(kw in eff_low for kw in (SCIENCE_SUBJS + COMMERCE_SUBJS + BGS_SUBJS)): continue

        # Special logic for Religion: keep only ONE religion record (the one with marks)
        if is_religion(name):
            norm_key = 'religion_merged'
        else:
            # Deduplication: normalized subject name as key
            norm_key = re.sub(r'\s*\(.*?\)\s*', '', name.lower()).strip()

        if norm_key not in best_results or float(r.total_obtained) > float(best_results[norm_key].total_obtained):
            best_results[norm_key] = r

    results_to_process = list(best_results.values())

    # 2nd pass deduplication for Religion (ensure we don't have multiple religion names)
    rel_results = [r for r in results_to_process if is_religion(r.subject.name)]
    if len(rel_results) > 1:
        rel_results.sort(key=lambda x: -float(x.total_obtained))
        best_rel = rel_results[0]
        results_to_process = [r for r in results_to_process if not is_religion(r.subject.name)] + [best_rel]

    # Filter out excluded subjects for GPA
    # NOTE: Keep this list SYNCED with frontend ResultCard.jsx / AcademicTranscriptCard.jsx isCoCurricular()
    EXCLUDED_SUBJECTS = [
        'শারীরিক শিক্ষা ও স্বাস্থ্য', 'শারীরিক শিক্ষা', 'physical education', 'physical education and health',
        'ক্যারিয়ার শিক্ষা', 'career education', 'ক্যারিয়ার',
        'word collection achievement test', 'wcat', 'word achievement',
        'বই পড়া',
        'চারু ও কারুকলা', 'arts and crafts',
        'continuous assessment', 'ধারাবাহিক মূল্যায়ন',
        'life and work', 'work and life', 'work and life education',
        'কর্ম ও জীবনমুখী শিক্ষা', 'কর্ম ও জীবনমুখী'
    ]
    main_results = []
    optional_result = None
    optional_subject_id = student.optional_subject_id
    optional_subject_name = student.optional_subject.name.lower() if student.optional_subject else ""

    # 4th / alternative subject pool (Arabic, Sanskrit, Pali, Culture). When a student has no
    # explicitly assigned optional subject, these behave exactly like the optional/4th subject:
    # they never fail the student, only their marks above 40% of the maximum count toward the
    # total, and their GP above 2.0 is added as a CGPA bonus.
    ALT_SUBJECT_KEYWORDS = ['arabic', 'আরবি', 'আরবী', 'sanskrit', 'সংস্কৃত', 'pali', 'পালি', 'culture', 'সংস্কৃতি']

    # ব্যবহারকারীর নির্দেশিত কিছু বিষয় (শারীরিক শিক্ষা ও স্বাস্থ্য, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা,
    # জীবন ও জীবিকা, শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি) কখনো শিক্ষার্থীকে ফেল করায় না — নম্বর থাকুক বা
    # না থাকুক। তাই সামগ্রিক পাশ/ফেল নির্ধারণে এগুলো সম্পূর্ণ বাদ দেওয়া হয় (GPA-হিসাব অপরিবর্তিত থাকে)।
    NEVER_FAIL_SUBJECTS = [
        'শারীরিক', 'physical education',
        'ক্যারিয়ার', 'ক্যারিয়ার', 'career education', 'career',
        'স্বাস্থ্য সুরক্ষা', 'health protection', 'health safety',
        'জীবন ও জীবিকা', 'life and livelihood', 'livelihood',
        'শিল্প ও সংস্কৃতি', 'arts and culture',
        'আরবি', 'আরবী', 'arabic',
        'সংস্কৃতি',
    ]

    def is_never_fail(name):
        n = "".join(c for c in str(name or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF)).lower()
        if not n:
            return False
        if re.search(r'\bculture\b', n):
            return True
        return any(k in n for k in NEVER_FAIL_SUBJECTS)

    for r in results_to_process:
        subject_name = r.subject.name.lower().strip()
        is_excluded = any(ex in subject_name for ex in EXCLUDED_SUBJECTS)
        if is_excluded:
            continue

        # Co-curricular: Agriculture / Home Economics excluded for non 9-10 only (synced with frontend)
        if not is_910:
            sn = subject_name
            if any(k in sn for k in ['কৃষি', 'agriculture', 'গার্হস্থ্য', 'home economics', 'home science']):
                continue

        is_optional = False
        if optional_subject_id and r.subject_id == optional_subject_id:
            is_optional = True
        elif optional_subject_name:
            on = optional_subject_name.strip()
            if subject_name == on or subject_name.endswith(' ' + on) or subject_name.startswith(on + ' '):
                is_optional = True
            elif '(optional)' in subject_name or '(ঐচ্ছিক)' in subject_name:
                is_optional = True
        elif not is_primary and any(k in subject_name for k in ALT_SUBJECT_KEYWORDS):
            # প্রাথমিক শ্রেণিতে আরবি/সংস্কৃত/পালি/সংস্কৃতি সাধারণ বিষয় — optional নয়। অন্য শ্রেণিতে
            # শিক্ষার্থীর explicit optional বিষয় না থাকলে এগুলো optional/4th হিসেবেই বিবেচিত হবে।
            is_optional = True

        if is_optional:
            if optional_result is None or float(r.gpa) > float(optional_result.gpa):
                optional_result = r
        else:
            main_results.append(r)

    # For Class 9-10: Guard against unchosen optional candidates with 0 marks remaining in main_results
    if is_910:
        main_results = [r for r in main_results if not (
            any(k in r.subject.name.lower() for k in ['higher', 'উচ্চতর', 'agriculture', 'home', 'কৃষি', 'গার্হস্থ্য']) and
            float(r.total_obtained or 0) <= 0 and (r.written_marks is None or float(r.written_marks or 0) <= 0)
        )]

    # Use deduplicated list for calculation
    results_to_calculate = main_results if main_results else results_to_process
    count = len(results_to_calculate)

    group = _class_group(getattr(examination.classroom, "name", None))

    # A student only fails when a MANDATORY subject (Bangla/English/Math/Religion/ICT/Science/BGS)
    # is failed or absent. Optional / 4th subject / alternative (Arabic, Sanskrit, Culture, ...) and
    # co-curricular subjects never fail the student, exactly like Class Results and the Result Card.
    def _clean_name(n):
        return "".join(c for c in str(n or '') if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF)).lower()

    def is_mandatory_subject(name):
        return not is_never_fail(name)

    # Calculate literal total obtained marks for display (Main subjects only)
    # PRIMARY: the টিউটোরিয়াল mark is stored in mcq_marks, and Result.save() already folds it into
    # every row's total_obtained (written + mcq + practical). So the tutorial is included here
    # EXACTLY ONCE and must NOT be added again as a separate tutorial_total (doing that would
    # double-count it). The subject column / grade / GPA stay written-only by design.
    literal_total_obtained = sum(float(r.total_obtained) for r in results_to_calculate)

    # Calculate internal total for GPA calculation (Main subjects only)
    total_obtained_for_gpa = sum(float(r.total_obtained) for r in results_to_calculate)

    # NOTE: because total_obtained already contains the tutorial, the tutorial does contribute to
    # the percentage below; it has ZERO effect on the subject grade and GPA, which Result.save()
    # and the GPA loop compute from written_marks alone.

    # Improved total_possible calculation (Main subjects only)
    # PRIMARY: the maxima dict already carries the separate tutorial part
    # (written 100 + tutorial 30), so the possible total matches the obtained total, which
    # includes the tutorial exactly once. 4 subjects -> 520, and 234/520 = 45%.
    total_possible = 0
    for r in results_to_calculate:
        maxima = get_subject_maxima(group, getattr(r.subject, "name", None), student_group if is_910 else None, school_id=examination.school_id)
        if maxima:
            total_possible += (int(maxima.get("written", 0)) + int(maxima.get("mcq", 0)) + int(maxima.get("practical", 0)))
        else:
            total_possible += float(examination.total_marks)

    # Optional Marks Bonus (Above 40%) - Following standard merit rules
    bonus_marks = 0
    if optional_result:
        opt_obtained = float(optional_result.total_obtained)
        maxima = get_subject_maxima(group, getattr(optional_result.subject, "name", None), student_group if is_910 else None, school_id=examination.school_id)
        opt_possible = (int(maxima.get("written", 0)) + int(maxima.get("mcq", 0)) + int(maxima.get("practical", 0))) if maxima else 100
        opt_threshold = opt_possible * 0.4
        if opt_obtained > opt_threshold:
            bonus_marks = (opt_obtained - opt_threshold)
            total_obtained_for_gpa += bonus_marks

    percentage = (total_obtained_for_gpa / total_possible * 100) if total_possible > 0 else 0
    
    PAPER_1_PAT = re.compile(r'(১ম|1st|first|প্রথম|১ম\s*পত্র|1st\s*paper)', re.IGNORECASE)
    PAPER_2_PAT = re.compile(r'(২য়|২য়|2nd|second|দ্বিতীয়|দ্বিতীয়|২য়\s*পত্র|২য়\s*পত্র|2nd\s*paper)', re.IGNORECASE)
    # NOTE: 'বাংলা' is a PREFIX of 'বাংলাদেশ' (BGS). Without a negative lookahead the BGS
    # subject ("বাংলাদেশ ও বিশ্বপরিচয়") is misclassified as a Bangla paper, so it gets merged
    # into the Bangla group / dropped from the literal total. Guard both the English and the
    # Bengali spellings so BGS is always treated as its own main subject.
    BANGLA_PAT  = re.compile(r'(?:bangla(?!desh)|বাংলা(?!দেশ))', re.IGNORECASE)
    ENGLISH_PAT = re.compile(r'(english|ইংরেজি|ইংরেজী)', re.IGNORECASE)

    # 1st pass: Detect which groups actually have BOTH papers present
    paper_detector = {}
    for r in results_to_calculate:
        name = r.subject.name
        if BANGLA_PAT.search(name):
            grp = 'bangla'
        elif ENGLISH_PAT.search(name):
            grp = 'english'
        else:
            continue
        p1 = bool(PAPER_1_PAT.search(name))
        p2 = bool(PAPER_2_PAT.search(name))
        if grp not in paper_detector:
            paper_detector[grp] = {1: False, 2: False}
        if p1: paper_detector[grp][1] = True
        if p2: paper_detector[grp][2] = True

    sum_gpa = 0
    grouped_subjects = {}
    grouped_papers = {}

    for r in results_to_calculate:
        name = r.subject.name
        # DEFAULT: each unique subject ID is its OWN group (SAFE for duplicates)
        group_key = f"__id_{r.subject_id}"

        # Only do Bangla/English 2-paper merge when BOTH 1st AND 2nd paper patterns EXIST
        grp_detected = None
        if BANGLA_PAT.search(name):
            grp = 'bangla'
            if paper_detector.get(grp, {}).get(1) and paper_detector.get(grp, {}).get(2):
                if PAPER_1_PAT.search(name) or PAPER_2_PAT.search(name):
                    group_key = grp
                    grp_detected = grp
        elif ENGLISH_PAT.search(name):
            grp = 'english'
            if paper_detector.get(grp, {}).get(1) and paper_detector.get(grp, {}).get(2):
                if PAPER_1_PAT.search(name) or PAPER_2_PAT.search(name):
                    group_key = grp
                    grp_detected = grp

        if grp_detected:
            if grp_detected not in grouped_papers:
                grouped_papers[grp_detected] = []
            grouped_papers[grp_detected].append(r)

        if group_key not in grouped_subjects:
            grouped_subjects[group_key] = []
        grouped_subjects[group_key].append(float(r.gpa))

    # Evaluate combined pass status for grouped 2-paper subjects (Bangla / English)
    grouped_pass_status = {}
    for grp, paper_list in grouped_papers.items():
        sum_w = sum(float(r.written_marks or 0) for r in paper_list)
        sum_m = sum(float(r.mcq_marks or 0) for r in paper_list)
        sum_p = sum(float(r.practical_marks or 0) for r in paper_list)
        sum_tot = sum(float(r.total_obtained or 0) for r in paper_list)

        max_cq = 0
        max_mcq = 0
        max_pr = 0
        max_tot = 0
        for r in paper_list:
            maxima = get_subject_maxima(group, getattr(r.subject, "name", None), student_group if is_910 else None, school_id=examination.school_id)
            if maxima:
                max_cq += int(maxima.get("written", 0))
                max_mcq += int(maxima.get("mcq", 0))
                max_pr += int(maxima.get("practical", 0))
            else:
                max_tot += float(examination.total_marks)
        if max_cq + max_mcq + max_pr > 0:
            max_tot = max_cq + max_mcq + max_pr

        cq_pass = max_cq == 0 or sum_w >= round(max_cq * 0.33 - 0.5)
        mcq_pass = max_mcq == 0 or sum_m >= round(max_mcq * 0.33 - 0.5)
        pr_pass = max_pr == 0 or sum_p >= round(max_pr * 0.33 - 0.5)
        tot_pass = max_tot == 0 or sum_tot >= round(max_tot * 0.33 - 0.5)

        # সব শ্রেণিতেই (৬–৮, ৯–১০, প্রাথমিক) বাংলা ১ম+২য় ও ইংরেজি ১ম+২য় একসাথে (এক ইউনিটে) বিচার
        # হয় — দুই পত্রের সম্মিলিত মোট নম্বর যৌথ সর্বোচ্চের ৩৩% হলে দুই পত্রই পাশ, নাহলে দুই পত্রই ফেল।
        # (আগে শুধু ৯–১০/৬–৮-এ আলাদা নিয়ম ছিল; এখন সব শ্রেণিতে একই 'মোট একসাথে' নিয়ম।)
        grouped_pass_status[grp] = tot_pass

    def check_result_passed(r):
        name = r.subject.name
        if BANGLA_PAT.search(name) and 'bangla' in grouped_pass_status:
            return grouped_pass_status['bangla']
        if ENGLISH_PAT.search(name) and 'english' in grouped_pass_status:
            return grouped_pass_status['english']
        return r.is_passed

    # Calculate average GPA for grouped subjects and add others
    total_gp = 0
    subject_count = len(grouped_subjects)

    for gk, gpas in grouped_subjects.items():
        total_gp += sum(gpas) / len(gpas)

    bonus_points = 0
    if optional_result:
        bonus_points = max(0, float(optional_result.gpa) - 2)

    # CGPA ও চূড়ান্ত গ্রেড এখন নিচে — failed_subjects_count / is_passed_overall নির্ধারণের পরেই —
    # একবার হিসাব হয়। আগে এখানে grouped GPA-ভিত্তিক আলাদা has_fail check ছিল যা পাশ/ফেলের ছাড়
    # (waiver) নিয়ম মানত না (ধর্ম AB কিন্তু আরবি পাশ → শিক্ষার্থী পাশ, তবুও cgpa 0 / grade 'F' আসত)।
    # একই সূত্র মেধা তালিকা ও ক্লাস রেজাল্টে ব্যবহৃত হয়, তাই সবার সঙ্গে সামঞ্জস্য থাকে।

    # Calculate failed subjects count for ranking
    failed_subjects_count = 0
    failed_subjects_list = []

    # RELIGION SPECIAL CASE: A student passes 'Religion' if they pass ANY religion subject
    religion_subjects = [r for r in results_to_calculate if is_religion(r.subject.name)]
    has_any_religion_pass = any(r.is_passed for r in religion_subjects)

    for r in results_to_calculate:
        if is_religion(r.subject.name):
            # Only count as fail if ALL religion subjects are failed
            if not has_any_religion_pass:
                if r == religion_subjects[0]:
                    failed_subjects_count += 1
                    failed_subjects_list.append("ধর্ম")
        elif not check_result_passed(r) and is_mandatory_subject(r.subject.name):
            # Only MANDATORY subjects can fail the student. Optional / 4th subject /
            # alternative (Arabic, Sanskrit, Culture, ...) and co-curricular subjects never do.
            name = r.subject.name
            grp_label = "বাংলা" if BANGLA_PAT.search(name) else ("ইংরেজি" if ENGLISH_PAT.search(name) else r.subject.name)
            if r.grade == 'AB':
                grp_label = f"{grp_label} (অনুপস্থিত)"
            if grp_label not in failed_subjects_list:
                failed_subjects_count += 1
                failed_subjects_list.append(grp_label)

    # Check for missing mandatory subjects (Bangla/English/Math/Religion/ICT/Science/BGS)
    # ----------------------------------------------------------------
    # Safety guard: only consider a subject MANDATORY for this class/exam if AT LEAST ONE
    # result row exists for ANY student in this examination. This prevents a primary class
    # (শিশু–পঞ্চম) that never taught ICT / Science / BGS from reporting those as "missing".
    try:
        _all_res = Result.objects.filter(examination=examination).select_related('subject').only('subject__name')
        all_names_for_exam = " ".join(str(getattr(r.subject, 'name', '') or '').lower() for r in _all_res)
    except Exception:
        all_names_for_exam = ''
    all_names_for_exam = "".join(c for c in all_names_for_exam if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))

    mandatory_keywords = {
        'bangla': (['bangla', 'বাংলা'], 'বাংলা'),
        'english': (['english', 'ইংরেজি', 'ইংরেজী'], 'ইংরেজি'),
        'math': (['math', 'গণিত', 'গনিত'], 'গণিত'),
    } if group == 'primary' else {
        'bangla': (['bangla', 'বাংলা'], 'বাংলা'),
        'english': (['english', 'ইংরেজি', 'ইংরেজী'], 'ইংরেজি'),
        'math': (['math', 'গণিত', 'গনিত'], 'গণিত'),
        'religion': (['religion', 'ধর্ম', 'islam', 'hindu', 'ইসলাম', 'হিন্দু', 'buddhist', 'christian', 'বৌদ্ধ', 'খ্রিস্ট', 'খ্রিষ্ট'], 'ধর্ম'),
        'ict': (['ict', 'আইসিটি', 'তথ্য'], 'আইসিটি'),
        'science': (['science', 'বিজ্ঞান'], 'বিজ্ঞান'),
        'bgs': (['bgs', 'bangladesh', 'global', 'বাংলাদেশ', 'বিশ্বপরিচয়', 'বিশ্বপরিচয়', 'সমাজ'], 'বাংলাদেশ ও বিশ্বপরিচয়')
    }

    present_names_str = " ".join([r.subject.name.lower() for r in results_to_calculate])
    # Pre-clean string for robust matching
    present_names_str = "".join(c for c in present_names_str if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF))

    for m, (keywords, label) in mandatory_keywords.items():
        # If NO student in this exam has this subject, treat as NOT offered and SKIP.
        if all_names_for_exam and not any(kw in all_names_for_exam for kw in keywords):
            continue
        # Check if ANY keyword from this mandatory group is present in the student's results
        if not any(kw in present_names_str for kw in keywords):
            # Special case for 9-10 science: they take BGS, others take Science
            if is_910:
                if m == 'science' and student_group == 'science': continue
                if m == 'bgs' and student_group != 'science' and student_group: continue
                all_student_subj_names = " ".join([str(r.subject.name or '').lower() for r in results_to_process])
                if m == 'math' and any(x in all_student_subj_names for x in ['higher', 'উচ্চতর', 'math', 'গণিত']): continue

            # Special case for Religion: if they have any religion pass, don't mark as missing
            if m == 'religion' and has_any_religion_pass: continue

            failed_subjects_count += 1
            failed_subjects_list.append(label)

    # Alternative Subject checks (Arabic / Sanskrit / Pali / Culture)
    # If any is passed, do not fail student even if Religion is missing/failed.
    alt_subjects = [r for r in results_to_process if any(x in str(r.subject.name or '').lower() for x in ['arabic', 'sanskrit', 'pali', 'আরবি', 'আরবী', 'সংস্কৃত', 'সংস্কৃতি', 'পালি'])]
    has_any_alt_pass = any(r.is_passed for r in alt_subjects)
    if has_any_alt_pass:
        if 'ধর্ম' in failed_subjects_list:
            failed_subjects_list.remove('ধর্ম')
            failed_subjects_count -= 1


    # Deduplicate failed subjects list
    failed_subjects_list = list(set(failed_subjects_list))

    # Determine if passed
    is_passed_overall = (failed_subjects_count == 0)
    if is_passed_overall and religion_subjects and not has_any_religion_pass:
        if not has_any_alt_pass:
            is_passed_overall = False

    # CGPA ও চূড়ান্ত গ্রেড — পাশ/ফেলের অভিন্ন সূত্রের ভিত্তিতে (উপরে)। পাশ না হলে CGPA 0 / গ্রেড 'F'।
    # পাশ করা শিক্ষার্থীর ক্ষেত্রে CGPA কখনো ১.০-এর নিচে নামে না (সর্বনিম্ন গ্রেড 'D'), কারণ কিছু বিষয়ের
    # ০ GPA (যেমন ছাড় পাওয়া ধর্ম) গড়কে নামিয়ে দিলেও শিক্ষার্থী ফেল নয়।
    cgpa = min(5.0, (total_gp + bonus_points) / subject_count) if (subject_count > 0 and is_passed_overall) else 0
    if is_passed_overall and cgpa < 1.0:
        cgpa = 1.0
    if cgpa >= 5.0:
        grade = 'A+'
    elif cgpa >= 4.0:
        grade = 'A'
    elif cgpa >= 3.5:
        grade = 'A-'
    elif cgpa >= 3.0:
        grade = 'B'
    elif cgpa >= 2.0:
        grade = 'C'
    elif cgpa >= 1.0:
        grade = 'D'
    else:
        grade = 'F'

    # RE-SYNC literal_total_obtained to include ALL subjects (Main + Optional + CA)
    # Use results_to_process which contains ALL valid subjects before optional/excluded filtering
    # BUT the 4th (optional) subject must not be added in full: only the marks above 40%
    # of its maximum count towards the total, exactly like Class Results / Merit List /
    # Result Card. `bonus_marks` (computed above) already holds that excess, so swap the
    # full optional mark for it.
    # Calculate merged total obtained marks (paper 1 + paper 2 merged for Bangla/English)
    literal_total_obtained = 0
    handled_paper_grps = set()

    for grp, paper_list in grouped_papers.items():
        handled_paper_grps.add(grp)
        literal_total_obtained += sum(float(r.total_obtained or 0) for r in paper_list)

    for r in main_results:
        name = r.subject.name
        is_grouped = (BANGLA_PAT.search(name) and 'bangla' in handled_paper_grps) or \
                     (ENGLISH_PAT.search(name) and 'english' in handled_paper_grps)
        if not is_grouped:
            literal_total_obtained += float(r.total_obtained or 0)

    if optional_result:
        opt_obtained = float(optional_result.total_obtained or 0)
        maxima = get_subject_maxima(group, getattr(optional_result.subject, "name", None), student_group if is_910 else None, school_id=examination.school_id)
        opt_possible = (int(maxima.get("written", 0)) + int(maxima.get("mcq", 0)) + int(maxima.get("practical", 0))) if maxima else 100
        opt_threshold = opt_possible * 0.4
        if opt_obtained > opt_threshold:
            literal_total_obtained += (opt_obtained - opt_threshold)

    # Create or update overall result
    try:
        # Force delete existing to ensure clean recalculation without stale data
        StudentOverallResult.objects.filter(examination=examination, student=student).delete()

        overall_result = StudentOverallResult.objects.create(
            examination=examination,
            student=student,
            academic_year=examination.year,
            total_marks_obtained=literal_total_obtained,
            total_marks_possible=total_possible,
            percentage=percentage,
            cgpa=cgpa,
            grade=grade,
            is_passed=is_passed_overall,
            failed_subjects_count=failed_subjects_count,
            failed_subjects_list=failed_subjects_list
        )

        # Calculate ranks for all students in this examination
        calculate_ranks(examination)
    except Exception as e:
        # Avoid crashing during complex DB operations like cascading deletes
        print(f"Error updating overall result/ranks: {e}")


def calculate_ranks(examination):
    """
    Calculate and assign ranks to all students in an examination, grouped by section.
    Ranks are based on:
    1. Fewer Fails (Mandatory subjects)
    2. Higher Total Marks Obtained
    3. Higher CGPA
    4. Lower Roll Number

    Additionally computes 'new_roll': within each logical section the students are split into
    separate lists by their number of failed subjects (all passed, 1 fail, 2 fails, ...)
    and inside each list ordered purely by Total Marks Obtained (highest first, NOT by
    CGPA), tie-broken by roll number, each list numbered 1..N on its own.

    Sections whose names share the same base (e.g. 'গ' and 'গ (ছাত্র)') are treated as one
    logical section, so both halves share a single continuous rank/new_roll series.
    """
    from academics.models import Section
    import re

    def get_roll_num(roll_str):
        if not roll_str: return 999999
        try:
            return int(re.sub(r'\D', '', str(roll_str)))
        except:
            return 999999

    def base_section_name(name):
        # 'গ (ছাত্র)' -> 'গ'; a parenthetical qualifier (gender etc.) must not split a section.
        return re.sub(r'\s*[\(\（][^\)\）]*[\)\）]\s*', '', str(name or '')).strip().lower()

    def assign_new_rolls(overall_results):
        # নতুন রোল: একই শাখায় ইউনিক ১..N (দুইজন কখনও একই নতুন রোল পাবে না)। ক্রম: আগে সব
        # সাবজেক্টে পাশ, তারপর ১ ফেল, ২ ফেল ... ; প্রতিটি ধাপে সর্বোচ্চ মোট নম্বর আগে, মোট নম্বর
        # এক হলে জিপিএ, জিপিএও এক হলে ছোট রোল আগে। ফলে পাশ/ফেল আলাদা তালিকা, কিন্তু রোল অনন্য।
        ordered = sorted(overall_results, key=lambda x: (
            x.failed_subjects_count,
            -float(x.total_marks_obtained or 0),
            -float(x.cgpa or 0),
            get_roll_num(x.student.roll_number),
            str(getattr(x.student.section, 'name', '') or ''),
            x.student_id,
        ))
        for i, result in enumerate(ordered, start=1):
            if result.new_roll != i:
                result.new_roll = i
                StudentOverallResult.objects.filter(pk=result.pk).update(new_roll=i)

    def assign_ranks_and_rolls(overall_results):
        # Sort in Python to handle complex logic and roll number parsing.
        # মেধাক্রম: কম ফেল -> বেশি GPA/CGPA -> বেশি মোট নম্বর -> ছোট রোল।
        # মেধাক্রম সর্বদা GPA-ভিত্তিক; মোট নম্বর শুধু সমান GPA-এর ক্ষেত্রে
        # breaker। Class Results, Merit List ও Result Card একই ক্রম দেখায়।
        overall_results.sort(key=lambda x: (
            x.failed_subjects_count,
            -float(x.cgpa),
            -float(x.total_marks_obtained),
            get_roll_num(x.student.roll_number),
            str(getattr(x.student.section, 'name', '') or ''),
            x.student_id,
        ))

        # One student = one unique merit position. GPA/total ties are broken by
        # roll/section, never by giving two students the same rank.
        for i, result in enumerate(overall_results, start=1):
            if result.rank != i:
                result.rank = i
                StudentOverallResult.objects.filter(pk=result.pk).update(rank=i)

        assign_new_rolls(overall_results)

    # Get all sections associated with this examination's class
    sections = list(Section.objects.filter(classroom=examination.classroom))
    all_results = list(StudentOverallResult.objects.filter(examination=examination).select_related('student', 'student__section'))

    if sections:
        # একই base-name-এর শাখাগুলো (যেমন 'গ' + 'গ (ছাত্র)') একসাথে একটি logical section।
        groups = {}
        for result in all_results:
            section_name = result.student.section.name if result.student.section else 'default'
            key = base_section_name(section_name)
            groups.setdefault(key, []).append(result)

        for group in groups.values():
            assign_ranks_and_rolls(group)
    else:
        # Fallback to class-wide if no sections
        assign_ranks_and_rolls(all_results)


@receiver(post_save, sender=Examination)
def recalculate_results_on_exam_change(sender, instance, created, **kwargs):
    """
    When an Examination is updated (e.g., total_marks or pass_marks changed),
    recalculate all related subject Result rows so grade/GPA/pass status reflect
    the latest exam configuration.
    """
    if created:
        return
    qs = Result.objects.filter(examination=instance)
    for r in qs.iterator():
        r.save()
