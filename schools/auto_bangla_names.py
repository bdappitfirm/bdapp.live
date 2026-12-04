import os, sys, django, re

sys.path.append('/var/www/bdapp')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

# Comprehensive Banglish -> Bangla Dictionary for Bangladeshi School Proper Nouns & Keywords
DICTIONARY = {
    # Keywords
    'GOVT': 'সরকারি', 'GOVT.': 'সরকারি', 'GOVERNMENT': 'সরকারি',
    'PRIMARY': 'প্রাথমিক', 'SCHOOL': 'বিদ্যালয়', 'HIGH': 'উচ্চ',
    'JUNIOR': 'নিম্ন', 'SECONDARY': 'মাধ্যমিক', 'HIGHER': 'উচ্চ',
    'COLLEGE': 'কলেজ', 'ACADEMY': 'একাডেমি', 'MODEL': 'মডেল',
    'PILOT': 'পাইলট', 'GIRLS': 'বালিকা', "GIRL'S": 'বালিকা', "GIRLS'": 'বালিকা',
    'BOYS': 'বালক', "BOY'S": 'বালক', "BOYS'": 'বালক',
    'DAKHIL': 'দাখিল', 'ALIM': 'আলিম', 'FAZIL': 'ফাজিল', 'KAMIL': 'কামিল',
    'MADRASAH': 'মাদ্রাসা', 'MADRASHA': 'মাদ্রাসা', 'MADRASA': 'মাদ্রাসা', 'MADRASSA': 'মাদ্রাসা', 'D.MADRASHA': 'দাখিল মাদ্রাসা', 'D.MADRASA': 'দাখিল মাদ্রাসা',
    'ISLAMIA': 'ইসলামিয়া', 'ISLAMI': 'ইসলামী', 'CANTONMENT': 'ক্যান্টনমেন্ট', 'CANDONMENT': 'ক্যান্টনমেন্ট',
    'INSTITUTE': 'ইনস্টিটিউট', 'TECHNICAL': 'কারিগরি', 'VOCATIONAL': 'ভোকেশনাল',
    'UNIVERSITY': 'বিশ্ববিদ্যালয়', 'PUBLIC': 'পাবলিক', 'CENTRAL': 'কেন্দ্রীয়',
    'MEMORIAL': 'স্মারক', 'TRUST': 'ট্রাস্ট', 'FOUNDATION': 'ফাউন্ডেশন',
    'SMRITI': 'স্মৃতি', 'SMRITY': 'স্মৃতি', 'SANGHA': 'সংঘ', 'CLUB': 'ক্লাব', 'SOCIETY': 'সোসাইটি',
    'ALHAJ': 'আলহাজ্ব', 'ALHAJJ': 'আলহাজ্ব', 'HAJI': 'হাজী', 'HAJEE': 'হাজী', 'HAZI': 'হাজী',
    'BEGUM': 'বেগম', 'KHAN': 'খান', 'CHOWDHURY': 'চৌধুরী', "CHOWDHURY'S": 'চৌধুরী',
    'SYED': 'সৈয়দ', 'SHEIKH': 'শেখ', 'SHAH': 'শাহ', 'HAZRAT': 'হযরত',
    'UDDIN': 'উদ্দিন', 'AHMED': 'আহমেদ', 'AHMMED': 'আহমেদ', 'ALI': 'আলী',
    'HOSSAIN': 'হোসেন', 'HOSSEN': 'হোসেন', 'HUSSAIN': 'হোসেন', 'RAHMAN': 'রহমান',
    'KAFIL': 'কফিল', 'JALAL': 'জালাল', 'MOHIUDDIN': 'মহিউদ্দিন', 'MOIN': 'মঈন',
    'NO': 'নং', 'NO.': 'নং', 'NUMBER': 'নং', '1ST': '১ম', '2ND': '২য়', '3RD': '৩য়',
    'OXFORD': 'অক্সফোর্ড', 'INTERNATIONAL': 'ইন্টারন্যাশনাল', 'SCIENCE': 'সাইন্স',
    'TECHNOLOGY': 'টেকনোলজি', 'HEALTH': 'হেলথ', 'BUSINESS': 'বিজনেস',
    'MANAGEMENT': 'ম্যানেজমেন্ট', 'MANAGMENT': 'ম্যানেজমেন্ট', 'IDEAL': 'আইডিয়াল',
    'LABORATORY': 'ল্যাবরেটরি', 'K.G.': 'কেজি', 'KG': 'কেজি',

    # Debidwar & Cumilla Proper Nouns
    'PROJAPATI': 'প্রজাপতি', 'GANGAMANDAL': 'গঙ্গামন্ডল', 'GONGAMONDAL': 'গঙ্গামন্ডল',
    'ABDULLAPUR': 'আব্দুল্লাহপুর', 'AMIR': 'আমির', 'BURIR': 'বুড়ির', 'PAR': 'পার', 'PARK': 'পার্ক',
    'DEBIDWAR': 'দেবীদ্বার', 'REAZ': 'রিয়াজ', 'PILOTMODEL': 'পাইলট মডেল', 'BANGURI': 'বাংগুরী',
    'BAKASHER': 'বকাশের', 'BAKASAR': 'বকাশের', 'FATEHABAD': 'ফাতেহাবাদ', 'YOSUFPUR': 'ইউসুফপুর',
    'YOUSUFPUR': 'ইউসুফপুর', 'BHIRALLA': 'ভীড়াল্লা', 'MARICHA': 'মরিচা', 'MORICHA': 'মরিচা',
    'RAJAMEHAR': 'রাজামেহার', 'RAJAMEHER': 'রাজামেহার', 'BALLAVPUR': 'বল্লভপুর', 'BALLA': 'বল্লভ',
    'ALAHABAD': 'এলাহাবাদ', 'ELAHABAD': 'এলাহাবাদ', 'ALAHABA': 'এলাহাবাদ', 'CHULASH': 'চুলাশ',
    'FULTALI': 'ফুলতলী', 'FULTOLI': 'ফুলতলী', 'MASHIKARA': 'মাশিকারা', 'BARKAMTA': 'বারকামতা',
    'NALINI': 'নলিনী', 'SHISKHA': 'শিক্ষা', 'SHIKSHA': 'শিক্ষা', 'NIKATAN': 'নিকেতন', 'NIKETAN': 'নিকেতন',
    'MORICHAKANDA': 'মরিচাকান্দা', 'ZIA': 'জিয়া', 'GOPALNAGAR': 'গোপালনগর', 'GOPAL': 'গোপাল',
    'NAGAR': 'নগর', 'NUR': 'নূর', 'MANIKCHAR': 'মানিকচর', 'SYEDPUR': 'সৈয়দপুর', 'BAGMARA': 'বাগমারা',
    'CHANDRANAGAR': 'চন্দ্রনগর', 'CHANDRA': 'চন্দ্র', 'WAHEDPUR': 'ওয়াহেদপুর', 'GUNAIGHAR': 'গুনাইঘর',
    'DARUSSUNNAT': 'দারুচ্ছুন্নাত', 'AHMADIA': 'আহমাদিয়া', 'AHMADIAH': 'আহমাদিয়া', 'JAFARGANJ': 'জাফরগঞ্জ',
    'JAFARGONJ': 'জাফরগঞ্জ', 'JAFAR': 'জাফর', 'GANJ': 'গঞ্জ', 'GONJ': 'গঞ্জ', 'SHAHAR': 'শহর',
    'GAWSUL': 'গাউছুল', 'AZAM': 'আজম', 'PODUA': 'পদুয়া', 'MIR': 'মীর', 'ABDUL': 'আব্দুল', 'GAFUR': 'গফুর',
    'MOHANPUR': 'মোহনপুর', 'MMOHANPUR': 'মোহনপুর', 'NURPUR': 'নূরপুর', 'BARI': 'বাড়ি', 'NABIABAD': 'নবীয়াবাদ',
    'NABIYA': 'নবীয়া', 'BAD': 'বাদ', 'BEHAR': 'বিহারে', 'MONDAL': 'মন্ডল', 'ALAMPUR': 'আলমপুর',
    'BAROALAMPUR': 'বড়আলমপুর', 'MAJID': 'মজিদ', 'JOHORA': 'জোহরা', 'P': 'পি', 'PARA': 'পাড়া',
    'BHAISHERKOT': 'ভৈষরকোট', 'BETORA': 'বেতোরা', 'BARERA': 'বরেরা', 'BHANI': 'ভানি', 'DHAMPTI': 'ধামতী',
    'JAFRABAD': 'জাফরাবাদ', 'MOHESPUR': 'মহেশপুর', 'SUBIL': 'সুবিব', 'BARASHAL': 'বড়শাল', 'GHAR': 'ঘর',
    'KHALILPUR': 'খলিলপুর', 'CHOTO': 'ছোট', 'SRIRAMPUR': 'শ্রীরামপুর', 'BALIA': 'বালিয়া', 'BAHARIA': 'বহরিয়া',
    'DWARKANATH': 'দ্বারকানাথ', 'HARINA': 'হারিনা', 'CHARGANGATIA': 'চরগঙ্গাতীয়', 'SHOVARAMPUR': 'শোভারামপুর',
    'NILOKHI': 'নীলখী', 'TEVAGIA': 'তেভাগিয়া', 'CHARKURIA': 'চরকুরিয়া', 'DULALPUR': 'দুলালপুর',
    'HOMNA': 'হোমনা', 'COMILLA': 'কুমিল্লা', 'CUMILLA': 'কুমিল্লা', 'CHANDPUR': 'চাঁদপুর',
    'HAJIGANJ': 'হাজীগঞ্জ', 'FARIDGANJ': 'ফরিদগঞ্জ', 'KACHUA': 'কচুয়া', 'SHAHRASTI': 'শাহরাস্তি',
    'DAUDKANDI': 'দাউদকান্দি', 'DEBIDWAR': 'দেবীদ্বার'
}

NUM_MAP = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'}

VOWELS = {'A':'আ', 'E':'এ', 'I':'ই', 'O':'ও', 'U':'উ'}

CONSONANTS = [
    ('KH', 'খ'), ('GH', 'ঘ'), ('CH', 'চ'), ('JH', 'ঝ'), ('TH', 'থ'), ('DH', 'ধ'),
    ('PH', 'ফ'), ('BH', 'ভ'), ('SH', 'শ'), ('RH', 'ড়'), ('NG', 'ঙ'),
    ('B', 'ব'), ('C', 'ক'), ('D', 'দ'), ('F', 'ফ'), ('G', 'গ'), ('H', 'হ'),
    ('J', 'জ'), ('K', 'ক'), ('L', 'ল'), ('M', 'ম'), ('N', 'ন'), ('P', 'প'),
    ('Q', 'ক'), ('R', 'র'), ('S', 'স'), ('T', 'ত'), ('V', 'ভ'), ('W', 'ওয়'),
    ('X', 'ক্স'), ('Y', 'য়'), ('Z', 'জ')
]

def phonetic_transliterate_word(word):
    upper = word.strip('.,()-"\'').upper()
    if not upper:
        return word
    if upper in DICTIONARY:
        return DICTIONARY[upper]
    if word.isdigit():
        return ''.join(NUM_MAP.get(c, c) for c in word)

    # Try replacing explicitly known dictionary substrings
    res = upper
    for k, v in DICTIONARY.items():
        if len(k) >= 3 and k in res and not re.search(r'[\u0980-\u09FF]', res):
            res = res.replace(k, v)

    # Phonetic mapping for any remaining English letters
    if not re.search(r'[\u0980-\u09FF]', res):
        for eng, bn in CONSONANTS:
            res = res.replace(eng, bn)
        for eng, bn in VOWELS.items():
            res = res.replace(eng, bn)

    return res

def auto_translate_name(name_str):
    words = name_str.split()
    translated_words = []
    for w in words:
        # Skip if word is already fully in Bangla
        if re.search(r'[\u0980-\u09FF]', w) and not re.search(r'[A-Za-z]', w):
            translated_words.append(w)
            continue

        if '-' in w:
            parts = w.split('-')
            trans_p = [phonetic_transliterate_word(p) for p in parts]
            translated_words.append('-'.join(trans_p))
        elif '.' in w and len(w) > 1 and not w.endswith('.'):
            parts = w.split('.')
            trans_p = [phonetic_transliterate_word(p) for p in parts]
            translated_words.append('.'.join(trans_p))
        else:
            translated_words.append(phonetic_transliterate_word(w))

    return ' '.join(translated_words)

print("Starting Full Bangla Transliteration for English Name Segments...")

TOP7_IDS = [62, 19, 63, 57, 12, 11, 6]
updated_count = 0
skipped_count = 0

all_schools = School.objects.all()

for s in all_schools:
    # PROTECT: Baseline Top 7 IDs are untouched!
    if s.id in TOP7_IDS:
        skipped_count += 1
        continue

    # Preserve English name in name_en if empty
    if not s.name_en:
        s.name_en = s.name

    # Translate if there are English letters in name
    if re.search(r'[A-Za-z]', s.name):
        new_bn_name = auto_translate_name(s.name)
        if new_bn_name != s.name:
            s.name = new_bn_name
            s.save()
            updated_count += 1
    else:
        skipped_count += 1

print(f"Full Transliteration Complete! Updated: {updated_count} schools | Protected/Skipped: {skipped_count} schools")
