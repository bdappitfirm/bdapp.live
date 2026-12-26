
from decimal import Decimal
import re

# স্কুলে একই অঙ্কন বিষয়টি 'অংকন', 'অঙ্কন', 'চিত্রাংকন' বা 'চিত্রাঙ্কন' — বিভিন্ন বানানে
# সংরক্ষিত থাকতে পারে। PRIMARY-এর পূর্ণমান (লিখিত ৫০) ও প্রদর্শনের কলাম নির্ধারণে এই
# সব বানান একই বিষয় হিসেবে ধরতে হবে; নইলে 'চিত্রাঙ্কন'-এর মতো বৈধ নাম ১০০ নম্বরের
# সাধারণ বিষয় ধরা হয় এবং গ্রেড/পাসের ফল ভুল আসে।
_DRAWING_SUBJECT_RE = re.compile(
    r'drawing|আঁকা|অংকন|অঙ্কন|চিত্রাংকন|চিত্রাঙ্কন|চিত্রাংকণ|চিত্রাঙ্কণ',
    re.IGNORECASE,
)


def is_drawing_subject_name(name):
    """Return True for any of the common Bangla/English spellings of Drawing."""
    return bool(_DRAWING_SUBJECT_RE.search(str(name or '')))


def _round_half_up(x):
    """Rounds a number to the nearest integer, with .5 rounding up."""
    if x is None:
        return 0
    d = Decimal(str(x))
    q = d.quantize(Decimal('1'), rounding='ROUND_HALF_UP')
    return int(q)

def _class_group(n):
    """Determines the class group (six_to_eight, nine_ten, or primary) based on class name."""
    raw = n or ""
    # Strip invisible Unicode (zero-width spaces, BOM, RTL/LTR overrides, etc.) and normalize
    x = "".join(c for c in str(raw) if not (0x200B <= ord(c) <= 0x200F or
                                            0x202A <= ord(c) <= 0x202E or
                                            ord(c) == 0xFEFF)).lower().strip()
    if not x:
        return None
        
    # Primary (Play, Shishu, 1 to 5)
    if any(k in x for k in ["প্লে", "play", "শিশু", "nursery", "প্রথম", "১ম", "ক্লাস ১", "শ্রেণি ১", "শ্রেণী ১", "দ্বিতীয়", "দ্বিতীয়", "২য়", "ক্লাস ২", "শ্রেণি ২", "শ্রেণী ২", "তৃতীয়", "তৃতীয়", "৩য়", "ক্লাস ৩", "শ্রেণি ৩", "শ্রেণী ৩", "চতুর্থ", "৪র্থ", "ক্লাস ৪", "শ্রেণি ৪", "শ্রেণী ৪", "পঞ্চম", "৫ম", "ক্লাস ৫", "শ্রেণি ৫", "শ্রেণী ৫"]):
        if not any(k in x for k in ["10", "11", "12", "৬", "৭", "৮", "৯", "১০", "six", "seven", "eight", "nine", "ten"]):
            return "primary"
    if any(x == k or x.endswith(k) or x.startswith(k) for k in [" 1", " 2", " 3", " 4", " 5", "১", "২", "৩", "৪", "৫"]):
        if not any(k in x for k in ["10", "11", "12", "৬", "৭", "৮", "৯", "১০", "six", "seven", "eight", "nine", "ten"]):
            return "primary"

    # Six to Eight
    if any(k in x for k in ["ষষ্ঠ", "six", " 6", "সপ্তম", "seven", " 7", "অষ্টম", "eight", " 8", "dakhil 6", "dakhil 7", "dakhil 8", "দাখিল ৬", "দাখিল ৭", "দাখিল ৮"]):
        return "six_to_eight"
    
    # Nine to Ten (and SSC)
    if any(k in x for k in ["নবম", "nine", " 9", "দশম", "ten", " 10", "এসএসসি", "ssc", "dakhil 9", "dakhil 10", "দাখিল ৯", "দাখিল ১০", "alim", "আলিম"]):
        return "nine_ten"
        
    return None

# Standard distributions
DIST_100_NO_PRACTICAL = {"written": 100, "mcq": 0, "practical": 0}
DIST_70_30 = {"written": 70, "mcq": 30, "practical": 0}
DIST_50_25_25 = {"written": 50, "mcq": 25, "practical": 25}
DIST_ICT_50 = {"written": 10, "mcq": 15, "practical": 25} # As per previous user request

SECTION_MAXIMA = {
    "six_to_eight": {
        # Bangla
        "bangla first paper": DIST_70_30,
        "বাংলা প্রথম পত্র": DIST_70_30,
        "বাংলা-১ম": DIST_70_30,
        "bangla second paper": {"written": 35, "mcq": 15, "practical": 0}, # Total 50
        "বাংলা দ্বিতীয় পত্র": {"written": 35, "mcq": 15, "practical": 0},
        "বাংলা-২য়": {"written": 35, "mcq": 15, "practical": 0},
        
        # English
        "english first paper": DIST_100_NO_PRACTICAL,
        "ইংরেজি প্রথম পত্র": DIST_100_NO_PRACTICAL,
        "ইংরেজী-১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজি-১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজি ১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজী ১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজি-১ম পত্র": DIST_100_NO_PRACTICAL,
        "ইংরেজী-১ম পত্র": DIST_100_NO_PRACTICAL,
        "english second paper": {"written": 50, "mcq": 0, "practical": 0}, # Total 50
        "ইংরেজি দ্বিতীয় পত্র": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজী-২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি-২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি ২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজী ২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি ২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজী ২য়": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি-২য় পত্র": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজী-২য় পত্র": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি ২য় পত্র": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজি ২য় পত্র": {"written": 50, "mcq": 0, "practical": 0},
        "ইংরেজী ২য় পত্র": {"written": 50, "mcq": 0, "practical": 0},

        # Math
        "mathematics": DIST_70_30,
        "গণিত": DIST_70_30,
        "সাধারণ গণিত": DIST_70_30,
        
        # Science
        "science": DIST_70_30,
        "বিজ্ঞান": DIST_70_30,
        
        # BGS
        "bangladesh and global studies": DIST_70_30,
        "বাংলাদেশ ও বিশ্বপরিচয়": DIST_70_30,
        "বাংলাদেশ ও বিশ্বপরিয়": DIST_70_30,
        "সমাজ": DIST_70_30,
        "social science": DIST_70_30,
        
        # Religion
        "religion": DIST_70_30,
        "ধর্ম": DIST_70_30,
        "ধর্ম ও নৈতিক শিক্ষা": DIST_70_30,
        "ইসলাম ও নৈতিক শিক্ষা": DIST_70_30,
        "hindu religion": DIST_70_30,
        "হিন্দু ধর্ম": DIST_70_30,
        
        # ICT
        "ict": DIST_ICT_50,
        "আইসিটি": DIST_ICT_50,
        "তথ্য ও যোগাযোগ প্রযুক্তি": DIST_ICT_50,
        
        # Agriculture / Home Economics
        "agriculture": {"written": 35, "mcq": 15, "practical": 0}, # Total 50 as per JSC standard
        "কৃষি": {"written": 35, "mcq": 15, "practical": 0},
        "কৃষি শিক্ষা": {"written": 35, "mcq": 15, "practical": 0},
        "home economics": {"written": 35, "mcq": 15, "practical": 0},
        "গার্হস্থ্য": {"written": 35, "mcq": 15, "practical": 0},
        
        # Arts and Crafts
        "arts and crafts": {"written": 50, "mcq": 0, "practical": 0}, # Assumption
        "চারু ও কারুকলা": {"written": 50, "mcq": 0, "practical": 0},
        
        # Physical Education
        "physical education": {"written": 0, "mcq": 0, "practical": 50},
        "শারীরিক শিক্ষা": {"written": 0, "mcq": 0, "practical": 50},
        "শারীরিক শিক্ষা ও স্বাস্থ্য": {"written": 0, "mcq": 0, "practical": 50},

        # Book Reading / Continuous Assessment
        "book reading": {"written": 50, "mcq": 0, "practical": 0},
        "বই পড়া": {"written": 50, "mcq": 0, "practical": 0},
        "বই পড়া": {"written": 50, "mcq": 0, "practical": 0},
        "word achievement": {"written": 50, "mcq": 0, "practical": 0},
        "word collection": {"written": 50, "mcq": 0, "practical": 0},
        "wcat": {"written": 50, "mcq": 0, "practical": 0},
    },
    "nine_ten": {
        # Madrasah Standard (Dakhil)
        "quran majid": DIST_70_30,
        "hadith sharif": DIST_70_30,
        "fiqh": DIST_70_30,
        "arabic first paper": DIST_100_NO_PRACTICAL,
        "arabic second paper": DIST_100_NO_PRACTICAL,
        "history of islam": DIST_70_30,
        "balagat": DIST_70_30,

        # Bangla
        "bangla 1st paper": DIST_70_30,
        "বাংলা প্রথম পত্র": DIST_70_30,
        "বাংলা-১ম": DIST_70_30,
        "বাংলা ১ম": DIST_70_30,
        "bangla 2nd paper": DIST_70_30, # Corrected to 70/30 as per standard boards
        "বাংলা দ্বিতীয় পত্র": DIST_70_30,
        "বাংলা-২য়": DIST_70_30,
        "বাংলা ২য়": DIST_70_30,
        "বাংলা ২য়": DIST_70_30,
        "bangla 1+2": {"written": 140, "mcq": 60, "practical": 0}, # Combined
        "বাংলা ১+২": {"written": 140, "mcq": 60, "practical": 0},
        
        # English
        "english 1st paper": DIST_100_NO_PRACTICAL,
        "ইংরেজি প্রথম পত্র": DIST_100_NO_PRACTICAL,
        "ইংরেজী-১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজি-১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজি ১ম": DIST_100_NO_PRACTICAL,
        "ইংরেজী ১ম": DIST_100_NO_PRACTICAL,
        "english 2nd paper": DIST_100_NO_PRACTICAL,
        "ইংরেজি দ্বিতীয় পত্র": DIST_100_NO_PRACTICAL,
        "ইংরেজী-২য়": DIST_100_NO_PRACTICAL,
        "ইংরেজি-২য়": DIST_100_NO_PRACTICAL,
        "ইংরেজি ২য়": DIST_100_NO_PRACTICAL,
        "ইংরেজী ২য়": DIST_100_NO_PRACTICAL,
        "ইংরেজি ২য়": DIST_100_NO_PRACTICAL,
        "ইংরেজী ২য়": DIST_100_NO_PRACTICAL,
        "english 1+2": {"written": 200, "mcq": 0, "practical": 0}, # Combined
        "ইংরেজি ১+২": {"written": 200, "mcq": 0, "practical": 0},
        
        # Math
        "mathematics": DIST_70_30,
        "গণিত": DIST_70_30,
        "সাধারণ গণিত": DIST_70_30,
        "higher mathematics": DIST_50_25_25,
        "higher math": DIST_50_25_25,
        "উচ্চতর গণিত": DIST_50_25_25,
        
        # Science Group
        "physics": DIST_50_25_25,
        "পদার্থ": DIST_50_25_25,
        "পদার্থবিজ্ঞান": DIST_50_25_25,
        "chemistry": DIST_50_25_25,
        "রসায়ন": DIST_50_25_25,
        "রসায়ন": DIST_50_25_25,
        "biology": DIST_50_25_25,
        "জীববিজ্ঞান": DIST_50_25_25,
        
        # Humanities Group
        "history": DIST_70_30,
        "ইতিহাস": DIST_70_30,
        "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা": DIST_70_30,
        "geography": DIST_70_30,
        "ভূগোল": DIST_70_30,
        "ভূগোল ও পরিবেশ": DIST_70_30,
        "civics": DIST_70_30,
        "পৌরনীতি": DIST_70_30,
        "পৌরনীতি ও নাগরিকতা": DIST_70_30,
        "economics": DIST_70_30,
        "অর্থনীতি": DIST_70_30,
        "bangladesh and global studies": DIST_70_30,
        "বাংলাদেশ ও বিশ্বপরিচয়": DIST_70_30,
        "বাংলাদেশ ও বিশ্বপরিচয়": DIST_70_30,
        "বাংলাদেশ ও বিশ্বপরিয়": DIST_70_30,
        
        # Business Group
        "accounting": DIST_70_30,
        "হিসাববিজ্ঞান": DIST_70_30,
        "finance": DIST_70_30,
        "ফিন্যান্স": DIST_70_30,
        "ফিন্যান্স ও ব্যাংকিং": DIST_70_30,
        "business entrepreneurship": DIST_70_30,
        "ব্যবসায় উদ্যোগ": DIST_70_30,
        "business studies": DIST_70_30, # Generic
        "ব্যবসায় শিক্ষা": DIST_70_30,
        
        # Common
        "science": DIST_70_30,
        "বিজ্ঞান": DIST_70_30,
        "ict": {"written": 0, "mcq": 25, "practical": 25},
        "আইসিটি": {"written": 0, "mcq": 25, "practical": 25},
        "তথ্য ও যোগাযোগ প্রযুক্তি": {"written": 0, "mcq": 25, "practical": 25},
        
        "religion": DIST_70_30,
        "ধর্ম": DIST_70_30,
        "ধর্ম ও নৈতিক শিক্ষা": DIST_70_30,
        "ইসলাম ও নৈতিক শিক্ষা": DIST_70_30,
        "hindu religion": DIST_70_30,
        "হিন্দু ধর্ম": DIST_70_30,
        
        "agriculture": DIST_50_25_25,
        "কৃষি": DIST_50_25_25,
        "কৃষি শিক্ষা": DIST_50_25_25,
        
        "career education": {"written": 0, "mcq": 0, "practical": 100},
        "ক্যারিয়ার শিক্ষা": {"written": 0, "mcq": 0, "practical": 100},
        "book reading": {"written": 0, "mcq": 0, "practical": 100},
        "বই পড়া": {"written": 0, "mcq": 0, "practical": 100},
        "word achievement": {"written": 0, "mcq": 0, "practical": 100},
        "wcat": {"written": 0, "mcq": 0, "practical": 100},

        "গার্হস্থ্য বিজ্ঞান": DIST_50_25_25,
        "home economics": DIST_50_25_25,

        "physical education": {"written": 0, "mcq": 0, "practical": 100},
        "শারীরিক শিক্ষা": {"written": 0, "mcq": 0, "practical": 100},
        "শারীরিক শিক্ষা ও স্বাস্থ্য": {"written": 0, "mcq": 0, "practical": 100},
    }
}

def get_canonical_subject_key(name):
    if not name:
        return ""
    # Strip zero-width Unicode chars and normalize
    s = "".join(c for c in str(name) if not (0x200B <= ord(c) <= 0x200D or ord(c) == 0xFEFF)).lower().strip()
    s = re.sub(r'\s+', ' ', s)

    if any(k in s for k in ['ict', 'তথ্য', 'যোগাযোগ', 'আইসিটি']):
        return 'ict'

    is_bangla = ('bangla' in s or 'বাংলা' in s) and not ('bangladesh' in s or 'বাংলাদেশ' in s)
    if is_bangla:
        if any(k in s for k in ['২য়', '২য়', '2nd', 'second', 'ii', 'second', 'দ্বিতীয়', 'দ্বিতীয়', ' 2']) or s.endswith('2'):
            return 'bangla_2nd'
        if any(k in s for k in ['১ম', '1st', 'first', 'প্রথম', ' 1']) or s.endswith('1'):
            return 'bangla_1st'
        return 'bangla'

    is_english = 'english' in s or 'ইংরেজি' in s or 'ইংরেজী' in s
    if is_english:
        if any(k in s for k in ['২য়', '২য়', '2nd', 'second', 'ii', 'second', 'দ্বিতীয়', 'দ্বিতীয়', ' 2']) or s.endswith('2'):
            return 'english_2nd'
        if any(k in s for k in ['১ম', '1st', 'first', 'প্রথম', ' 1']) or s.endswith('1'):
            return 'english_1st'
        return 'english'

    return s

def _find_matching_subject_config(configs, group, subject_name):
    if not configs or not subject_name:
        return None

    target_canonical = get_canonical_subject_key(subject_name)
    raw = (subject_name or "").strip().lower()
    group_configs = [c for c in configs if c.category == group or c.category == 'all' or not c.category]
    if not group_configs:
        group_configs = configs

    # 1. Canonical key match (handles Bangla/English 1st/2nd paper, ICT, etc.)
    if target_canonical:
        for c in group_configs:
            c_canonical = get_canonical_subject_key(c.subject_name)
            if c_canonical and c_canonical == target_canonical:
                return c

    def _norm(s):
        if not s:
            return ""
        n = str(s).lower().strip()
        n = n.replace("দ্বিতীয়", "২য়").replace("second", "২য়").replace("2nd", "২য়").replace("দ্বিতীয়", "২য়").replace("২য়", "২য়")
        n = n.replace("প্রথম", "১ম").replace("first", "১ম").replace("1st", "১ম")
        n = n.replace("পত্র", "").replace("paper", "").strip()
        return re.sub(r"\s+", " ", n)

    norm_raw = _norm(raw)

    # 2. Exact or normalized match on subject_name
    for c in group_configs:
        c_name = (c.subject_name or "").strip().lower()
        if c_name == raw or _norm(c_name) == norm_raw:
            return c

    # 3. Key matching for paper 1 vs paper 2 vs general subject
    is_p1 = any(k in raw for k in ['1st', 'first', '১ম', 'প্রথম'])
    is_p2 = any(k in raw for k in ['2nd', 'second', '২য়', '২য়', 'দ্বিতীয়', 'দ্বিতীয়'])

    keywords = ['bangla', 'বাংলা', 'english', 'ইংরেজি', 'ইংরেজী', 'ict', 'তথ্য', 'math', 'গণিত', 'science', 'বিজ্ঞান', 'agriculture', 'কৃষি', 'home', 'গার্হস্থ্য']
    matched_kw = [kw for kw in keywords if kw in raw]

    for c in group_configs:
        c_name = (c.subject_name or "").strip().lower()
        c_p1 = any(k in c_name for k in ['1st', 'first', '১ম', 'প্রথম'])
        c_p2 = any(k in c_name for k in ['2nd', 'second', '২য়', '২য়', 'দ্বিতীয়', 'দ্বিতীয়'])

        if is_p1 != c_p1 or is_p2 != c_p2:
            continue

        if matched_kw and any(kw in c_name for kw in matched_kw):
            return c

        if c_name and (c_name in raw or raw in c_name or _norm(c_name) in norm_raw or norm_raw in _norm(c_name)):
            return c

    return None

def _get_standard_default_maxima(group, subject_name, student_group=None, target_total=None):
    if not group:
        return None
    if group == 'primary':
        s_low = (subject_name or '').lower()
        if is_drawing_subject_name(s_low):
            return {'written': 50, 'mcq': 30, 'practical': 0}
        return {'written': 100, 'mcq': 30, 'practical': 0}

    raw = (subject_name or "").strip().lower()

    if group == 'nine_ten':
        if any(k in raw for k in ['1st+2nd', '১ম+২য়', '1+2', '১+২']):
            if any(k in raw for k in ['bangla', 'বাংলা']):
                return {"written": 140, "mcq": 60, "practical": 0}
            if any(k in raw for k in ['english', 'ইংরেজি', 'ইংরেজী']):
                return {"written": 200, "mcq": 0, "practical": 0}

    # Handle combined subjects if student_group is provided
    s = raw
    if '/' in raw and student_group:
        parts = [p.strip() for p in raw.split('/')]

        SCI_KW = ['physics', 'chemistry', 'biology', 'higher math', 'পদার্থ', 'রসায়ন', 'জীব', 'উচ্চতর', 'bgs', 'bangladesh', 'বাংলাদেশ']
        COM_KW = ['accounting', 'finance', 'business', 'হিসাব', 'ফিন্যান্স', 'ব্যবসায়', 'বিজ্ঞান']
        ART_KW = ['history', 'geography', 'civics', 'economics', 'ইতিহাস', 'ভূগোল', 'পৌরনীতি', 'অর্থনীতি', 'বিজ্ঞান']

        target_part = None
        for p in parts:
            p_low = p.lower()
            if student_group == 'science' and any(k in p_low for k in SCI_KW):
                target_part = p
                break
            if student_group == 'commerce' and any(k in p_low for k in COM_KW):
                target_part = p
                break
            if student_group == 'arts' and any(k in p_low for k in ART_KW):
                target_part = p
                break

        if target_part:
            s = target_part
        else:
            s = parts[0]

    s = re.sub(r"\s*\(.*?\)\s*", "", s).strip()
    s = re.sub(r"[-_.,]", " ", s).strip()
    s = " ".join(s.split())

    group_maxima = SECTION_MAXIMA.get(group, {})
    res = None

    if s in group_maxima:
        res = group_maxima[s].copy()

    if not res:
        if any(k in s for k in ["2nd", "second", "২য়", "২য়", "দ্বিতীয়", "দ্বিতীয়"]):
            if "bangla" in s or "বাংলা" in s:
                target = "bangla second paper"
                if target in group_maxima: res = group_maxima[target].copy()
            if not res and ("english" in s or "ইংরেজি" in s or "ইংরেজী" in s):
                target = "english second paper"
                if target in group_maxima: res = group_maxima[target].copy()

    if not res:
        if any(k in s for k in ["কৃষি", "গার্হস্থ্য", "agri", "home ec"]):
            if "কৃষি" in s or "agri" in s:
                target = "agriculture"
                if target in group_maxima: res = group_maxima[target].copy()
            if not res and ("গার্হস্থ্য" in s or "home" in s):
                target = "home economics"
                if target in group_maxima: res = group_maxima[target].copy()

    if not res:
        if any(k in s for k in ["1st", "first", "১ম", "প্রথম"]):
            if "bangla" in s or "বাংলা" in s:
                target = "bangla first paper"
                if target in group_maxima: res = group_maxima[target].copy()
            if not res and ("english" in s or "ইংরেজি" in s or "ইংরেজী" in s):
                target = "english first paper"
                if target in group_maxima: res = group_maxima[target].copy()

    if not res:
        keywords_map = {
            'bangla': 'bangla first paper',
            'বাংলা': 'বাংলা প্রথম পত্র',
            'english': 'english first paper',
            'ইংরেজি': 'ইংরেজি প্রথম পত্র',
            'math': 'mathematics',
            'গণিত': 'গণিত',
            'science': 'science',
            'বিজ্ঞান': 'বিজ্ঞান',
            'religion': 'religion',
            'ধর্ম': 'ধর্ম',
            'quran': 'quran majid',
            'hadith': 'hadith sharif',
            'fiqh': 'fiqh',
            'arabic': 'arabic first paper',
            'ict': 'ict',
            'তথ্য': 'তথ্য ও যোগাযোগ প্রযুক্তি',
            'কৃষি': 'কৃষি',
            'গার্হস্থ্য': 'গার্হস্থ্য',
            'agriculture': 'agriculture',
            'home economics': 'home economics',
            'book reading': 'book reading',
            'word achievement': 'word achievement',
            'physical education': 'physical education'
        }

        for kw, target in keywords_map.items():
            if kw in s:
                if target in group_maxima:
                    res = group_maxima[target].copy()
                    break

    if not res:
        for k, v in group_maxima.items():
            if k in s or s in k:
                res = v.copy()
                break
    
    if res and target_total:
        current_total = sum(res.values())
        if current_total > 0 and current_total != target_total:
            scale = float(target_total) / float(current_total)
            res['written'] = int(round(res.get('written', 0) * scale))
            res['mcq'] = int(round(res.get('mcq', 0) * scale))
            res['practical'] = int(round(res.get('practical', 0) * scale))

            new_sum = res['written'] + res['mcq'] + res['practical']
            if new_sum != target_total:
                diff = target_total - new_sum
                if res['written'] > 0: res['written'] += diff
                elif res['mcq'] > 0: res['mcq'] += diff

    return res

def get_subject_maxima(group, subject_name, student_group=None, target_total=None, school_id=None):
    """
    Returns the maxima dictionary for a given subject in a class group.
    First checks if a school-specific SubjectMarkConfig exists for the given school.
    If custom configuration is set for the school, it returns those configured maxima.
    Otherwise, falls back to standard defaults.
    """
    if not group:
        return None

    if school_id and subject_name:
        try:
            from schools.models import SubjectMarkConfig
            configs = list(SubjectMarkConfig.objects.filter(school_id=school_id))
            if configs:
                matched_cfg = _find_matching_subject_config(configs, group, subject_name)
                if matched_cfg:
                    w = matched_cfg.written_max
                    m = matched_cfg.mcq_max
                    p = matched_cfg.practical_max
                    full = matched_cfg.full_marks or 100

                    tot = (w or 0) + (m or 0) + (p or 0)
                    if tot > 0:
                        return {
                            'written': w if w is not None else 0,
                            'mcq': m if m is not None else 0,
                            'practical': p if p is not None else 0
                        }
                    elif full:
                        return {'written': full, 'mcq': 0, 'practical': 0}
        except Exception as err:
            print(f"Error querying SubjectMarkConfig for school {school_id}: {err}")

    return _get_standard_default_maxima(group, subject_name, student_group, target_total)
