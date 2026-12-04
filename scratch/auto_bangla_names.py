import os, sys, django, re

sys.path.append(r'F:\bdedubd')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

DICTIONARY = {
    'GOVT': 'সরকারি', 'GOVT.': 'সরকারি', 'GOVERNMENT': 'সরকারি',
    'PRIMARY': 'প্রাথমিক', 'SCHOOL': 'বিদ্যালয়', 'HIGH': 'উচ্চ',
    'JUNIOR': 'নিম্ন', 'SECONDARY': 'মাধ্যমিক', 'HIGHER': 'উচ্চ',
    'COLLEGE': 'কলেজ', 'ACADEMY': 'একাডেমি', 'MODEL': 'মডেল',
    'PILOT': 'পাইলট', 'GIRLS': 'বালিকা', "GIRL'S": 'বালিকা', "GIRLS'": 'বালিকা',
    'BOYS': 'বালক', "BOY'S": 'বালক', "BOYS'": 'বালক',
    'DAKHIL': 'দাখিল', 'ALIM': 'আলিম', 'FAZIL': 'ফাজিল', 'KAMIL': 'কামিল',
    'MADRASAH': 'মাদ্রাসা', 'MADRASHA': 'মাদ্রাসা', 'MADRASA': 'মাদ্রাসা', 'MADRASSA': 'মাদ্রাসা',
    'ISLAMIA': 'ইসলামিয়া', 'ISLAMI': 'ইসলামী', 'CANTONMENT': 'ক্যান্টনমেন্ট', 'CANDONMENT': 'ক্যান্টনমেন্ট',
    'INSTITUTE': 'ইনস্টিটিউট', 'TECHNICAL': 'কারিগরি', 'VOCATIONAL': 'ভোকেশনাল',
    'UNIVERSITY': 'বিশ্ববিদ্যালয়', 'PUBLIC': 'পাবলিক', 'CENTRAL': 'কেন্দ্রীয়',
    'MEMORIAL': 'স্মারক', 'TRUST': 'ট্রাস্ট', 'FOUNDATION': 'ফাউন্ডেশন',
    'SMRITI': 'স্মৃতি', 'SANGHA': 'সংঘ', 'CLUB': 'ক্লাব', 'SOCIETY': 'সোসাইটি',
    'ALHAJ': 'আলহাজ্ব', 'ALHAJJ': 'আলহাজ্ব', 'HAJI': 'হাজী', 'HAJEE': 'হাজী',
    'BEGUM': 'বেগম', 'KHAN': 'খান', 'CHOWDHURY': 'চৌধুরী', "CHOWDHURY'S": 'চৌধুরী',
    'SYED': 'সৈয়দ', 'SHEIKH': 'শেখ', 'SHAH': 'শাহ', 'HAZRAT': 'হযরত',
    'UDDIN': 'উদ্দিন', 'AHMED': 'আহমেদ', 'AHMMED': 'আহমেদ', 'ALI': 'আলী',
    'HOSSAIN': 'হোসেন', 'HOSSEN': 'হোসেন', 'HUSSAIN': 'হোসেন', 'RAHMAN': 'রহমান',
    'KAFIL': 'কফিল', 'JALAL': 'জালাল', 'MOHIUDDIN': 'মহিউদ্দিন', 'MOIN': 'মঈন',
    'SRIRAMPUR': 'শ্রীরামপুর', 'BALIA': 'বালিয়া', 'BAHARIA': 'বহরিয়া',
    'DWARKANATH': 'দ্বারকানাথ', 'HARINA': 'হারিনা', 'CHARGANGATIA': 'চরগঙ্গাতীয়',
    'SHOVARAMPUR': 'শোভারামপুর', 'NILOKHI': 'নীলখী', 'TEVAGIA': 'তেভাগিয়া',
    'CHARKURIA': 'চরকুরিয়া', 'DULALPUR': 'দুলালপুর', 'HOMNA': 'হোমনা',
    'COMILLA': 'কুমিল্লা', 'CUMILLA': 'কুমিল্লা', 'CHANDPUR': 'চাঁদপুর',
    'HAJIGANJ': 'হাজীগঞ্জ', 'FARIDGANJ': 'ফরিদগঞ্জ', 'KACHUA': 'কচুয়া',
    'SHAHRASTI': 'শাহরাস্তি', 'DAUDKANDI': 'দাউদকান্দি', 'DEBIDWAR': 'দেবীদ্বার',
    'NO': 'নং', 'NO.': 'নং', 'NUMBER': 'নং', '1ST': '১ম', '2ND': '২য়', '3RD': '৩য়'
}

NUM_MAP = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'}

def translate_word(w):
    clean_w = w.strip('.,()-"\'').upper()
    if clean_w in DICTIONARY:
        return DICTIONARY[clean_w]
    if w.isdigit():
        return ''.join(NUM_MAP.get(c, c) for c in w)
    return w

def auto_translate_name(eng_name):
    words = eng_name.split()
    translated = []
    for w in words:
        if '-' in w:
            parts = w.split('-')
            trans_p = [translate_word(p) for p in parts]
            translated.append('-'.join(trans_p))
        else:
            translated.append(translate_word(w))
    return ' '.join(translated)

print("Starting Auto Bangla Translation for English-only schools...")

# Baseline top 7 IDs to NEVER touch
TOP7_IDS = [62, 19, 63, 57, 12, 11, 6]

updated_count = 0
skipped_count = 0

all_schools = School.objects.all()

for s in all_schools:
    # 1. PROTECT: If ID is in Top 7 baseline OR already has Bangla characters, SKIP completely!
    if s.id in TOP7_IDS or re.search(r'[\u0980-\u09FF]', s.name):
        skipped_count += 1
        continue

    # 2. Preserve original English name in name_en if empty
    if not s.name_en:
        s.name_en = s.name

    # 3. Generate auto Bangla name
    new_bn_name = auto_translate_name(s.name)
    if new_bn_name != s.name:
        s.name = new_bn_name
        s.save()
        updated_count += 1

print(f"Translation Complete! Updated: {updated_count} schools | Protected/Skipped: {skipped_count} schools")
