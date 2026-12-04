import os, sys, django, re

sys.path.append('/var/www/bdapp')
sys.path.append(r'F:\bdedubd')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

# Comprehensive Dictionary of Words in Bangladeshi School Names
DICTIONARY = {
    # Single Letter Initials & Acronyms
    'SK': 'এস.কে.', 'ABM': 'এ.বি.এম.', 'DJS': 'ডি.জে.এস.', 'UM': 'ইউ.এম.', 'DL': 'ডি.এল.',
    'AU': 'এ.ইউ.', 'JS': 'জে.এস.', 'MD': 'মোঃ', 'MST': 'মোসাঃ', 'SIM': 'এস.আই.এম.', 'S.I.M.': 'এস.আই.এম.',
    'ML': 'এম.এল.', 'M.L.': 'এম.এল.', 'SESDP': 'এসইএসডিপি', 'DR': 'ডঃ', 'DR.': 'ডঃ', 'AKG': 'এ.কে.জি.', 'A.K.G.': 'এ.কে.জি.',
    'KGK': 'কে.জি.কে.', 'K.G.K.': 'কে.জি.কে.', 'K.G.K': 'কে.জি.কে.', 'HSC': 'এইচ.এস.সি.', 'H.S.C.': 'এইচ.এস.সি.', 'H.S.C': 'এইচ.এস.সি.',
    'ENGR': 'ইঞ্জিনিয়ার', 'ENGR.': 'ইঞ্জিনিয়ার', 'ENGINEER': 'ইঞ্জিনিয়ার',

    # Single Letter Initials
    'A': 'এ', 'B': 'বি', 'C': 'সি', 'D': 'ডি', 'E': 'ই', 'F': 'এফ', 'G': 'জি',
    'H': 'এইচ', 'I': 'আই', 'J': 'জে', 'K': 'কে', 'L': 'এল', 'M': 'এম', 'N': 'এন',
    'O': 'ও', 'P': 'পি', 'Q': 'কিউ', 'R': 'আর', 'S': 'এস', 'T': 'টি', 'U': 'ইউ',
    'V': 'ভি', 'W': 'ডব্লিউ', 'X': 'ক্স', 'Y': 'ওয়াই', 'Z': 'জেড',

    # Keywords & Types
    'GOVT': 'সরকারি', 'GOVT.': 'সরকারি', 'GOVERNMENT': 'সরকারি', 'GOVT.HIGH': 'সরকারি উচ্চ',
    'PRIMARY': 'প্রাথমিক', 'SCHOOL': 'বিদ্যালয়', 'SHCOOL': 'বিদ্যালয়', 'HIGH': 'উচ্চ',
    'JUNIOR': 'নিম্ন', 'SECONDARY': 'মাধ্যমিক', 'HIGHER': 'উচ্চ',
    'COLLEGE': 'কলেজ', 'ACADEMY': 'একাডেমি', 'MODEL': 'মডেল',
    'PILOT': 'পাইলট', 'PILOTMODEL': 'পাইলট মডেল', 'GIRLS': 'বালিকা', "GIRL'S": 'বালিকা', "GIRLS'": 'বালিকা', 'BALIKA': 'বালিকা',
    'BOYS': 'বালক', "BOY'S": 'বালক', "BOYS'": 'বালক',
    'DAKHIL': 'দাখিল', 'DHAKHIL': 'দাখিল', 'ALIM': 'আলিম', 'FAZIL': 'ফাজিল', 'KAMIL': 'কামিল',
    'MADRASAH': 'মাদ্রাসা', 'MADRASHA': 'মাদ্রাসা', 'MADRASA': 'মাদ্রাসা', 'MADRASSA': 'মাদ্রাসা', 'MADRASAHA': 'মাদ্রাসা', 'MA:': 'মাদ্রাসা', 'MA': 'মাদ্রাসা', ',ADRASHA': 'মাদ্রাসা', 'ADRASHA': 'মাদ্রাসা',
    'D.MADRASHA': 'দাখিল মাদ্রাসা', 'D.MADRASA': 'দাখিল মাদ্রাসা', 'D.DAKHIL': 'দাখিল মাদ্রাসা',
    'ISLAMIA': 'ইসলামিয়া', 'ISLAMI': 'ইসলামী', 'IS': 'ইসলামিয়া', 'CANTONMENT': 'ক্যান্টনমেন্ট', 'CANDONMENT': 'ক্যান্টনমেন্ট',
    'INSTITUTE': 'ইনস্টিটিউট', 'INSTITUTION': 'ইনস্টিটিউশন', 'INSTITUTS': 'ইনস্টিটিউট', 'TECHNICAL': 'কারিগরি', 'TECNICAL': 'কারিগরি', 'VOCATIONAL': 'ভোকেশনাল',
    'COMMERCIAL': 'কমার্শিয়াল', 'COMMERCE': 'কমার্স', 'CMOMMERCE': 'কমার্স',
    'UNIVERSITY': 'বিশ্ববিদ্যালয়', 'PUBLIC': 'পাবলিক', 'CENTRAL': 'কেন্দ্রীয়', 'MODERN': 'মডার্ন', 'POLYTECHNIC': 'পলিটেকনিক', 'POLITECHNIC': 'পলিটেকনিক',
    'MEMORIAL': 'স্মারক', 'TRUST': 'ট্রাস্ট', 'FOUNDATION': 'ফাউন্ডেশন',
    'SMRITI': 'স্মৃতি', 'SMRITY': 'স্মৃতি', 'SANGHA': 'সংঘ', 'CLUB': 'ক্লাব', 'SOCIETY': 'সোসাইটি',
    'ALHAJ': 'আলহাজ্ব', 'ALHAJJ': 'আলহাজ্ব', 'HAJI': 'হাজী', 'HAJEE': 'হাজী', 'HAZI': 'হাজী',
    'BEGUM': 'বেগম', 'KHAN': 'খান', 'CHOWDHURY': 'চৌধুরী', "CHOWDHURY'S": 'চৌধুরী', 'CHOWDURI': 'চৌধুরী',
    'SYED': 'সৈয়দ', 'SAYED': 'সৈয়দ', 'SHEIKH': 'শেখ', 'SHAH': 'শাহ', 'HAZRAT': 'হযরত',
    'UDDIN': 'উদ্দিন', 'AHMED': 'আহমেদ', 'AHMMED': 'আহমেদ', 'ALI': 'আলী',
    'HOSSAIN': 'হোসেন', 'HOSSEN': 'হোসেন', 'HUSSAIN': 'হোসেন', 'RAHMAN': 'রহমান',
    'KAFIL': 'কফিল', 'JALAL': 'জালাল', 'MOHIUDDIN': 'মহিউদ্দিন', 'MOIN': 'মঈন',
    'SHAHID': 'শহীদ', 'SHAHEED': 'শহীদ', 'SAHID': 'শহীদ', 'AMIR': 'আমির', 'KHAIR': 'খায়ের', 'KAJIM': 'কাজীম', 'KAZIM': 'কাজীম', 'QAZIM': 'কাজীম', 'QAZI': 'কাজী', 'KAZI': 'কাজী', 'KAJI': 'কাজী',
    'AND': 'অ্যান্ড', '&': 'অ্যান্ড', 'HEALTH': 'হেলথ', 'IDEAL': 'আইডিয়াল', 'SCIENCE': 'সাইন্স', 'TECHNOLOGY': 'টেকনোলজি',
    'BUSINESS': 'বিজনেস', 'MANAGEMENT': 'ম্যানেজমেন্ট', 'MANAGMENT': 'ম্যানেজমেন্ট', 'OXFORD': 'অক্সফোর্ড', 'INTERNATIONAL': 'ইন্টারন্যাশনাল',
    'LABORATORY': 'ল্যাবরেটরি', 'K.G.': 'কেজি', 'KG': 'কেজি', 'NO': 'নং', 'NO.': 'নং', 'NUMBER': 'নং', '1ST': '১ম', '2ND': '২য়', '3RD': '৩য়',
    'SENIOR': 'সিনিয়র', 'SR': 'সিনিয়র', 'SR.': 'সিনিয়র', 'ENGLISH': 'ইংলিশ', 'MEDIUM': 'মিডিয়াম', 'MOHILA': 'মহিলা', 'MAHILA': 'মহিলা', 'RA': 'রাহ.', 'RA.': 'রাহ.',
    'DEGREE': 'ডিগ্রী', 'DEGRI': 'ডিগ্রী', 'TRAINING': 'ট্রেনিং', 'AL': 'আল', 'AMIN': 'আমিন',

    # Specific Words Requested
    'BASANTAPUR': 'বসন্তপুর', 'BASANTPUR': 'বসন্তপুর',
    'MUNSHIRHAT': 'মুন্সীরহাট', 'MUNSHI': 'মুন্সী', 'HAT': 'হাট', 'HAAT': 'হাট',
    'WAHIDUR': 'ওয়াহিদুর', 'WAHEDUR': 'ওয়াহিদুর',
    'MEAH': 'মিয়া', 'MIAH': 'মিয়া', 'MIA': 'মিয়া',
    'LATIFUN': 'লতিফুন', 'NESA': 'নেছা', 'NESHA': 'নেছা', 'LATIFUNNESA': 'লতিফুন্নেছা', 'LATIFUNNESHA': 'লতিফুন্নেছা',
    'JAMIRA': 'জমিরা', 'MIMHE': 'মিহমে', 'MIHME': 'মিহমে', 'TIRCHAR': 'তিরচর', 'ATIQUIA': 'আতিকিয়া', 'ATIKIA': 'আতিকিয়া',
    'CHILORA': 'চিলোড়া', 'AMBERPUR': 'আম্বরপুর', 'KARIGORI': 'কারিগরি', 'KARIGARI': 'কারিগরি',
    'DOLLAI': 'দোল্লাই', 'AHSAULLAH': 'আহসানউল্লাহ', 'AHSANULLAH': 'আহসানউল্লাহ',
    'BAITUL': 'বাইতুল', 'JANNAT': 'জান্নাত', 'ZOBEDA': 'জোবেদা', 'MAMATAZ': 'মমতাজ', 'MOMTAZ': 'মমতাজ',
    'FIROZA': 'ফিরোজা', 'MADHAIA': 'মাধাইয়া', 'MADHAIYA': 'মাধাইয়া', 'SADIM': 'সাদিম',
    'BARIYA': 'বাড়িয়া', 'KRISHNA': 'কৃষ্ণ', 'KRISNAPUR': 'কৃষ্ণপুর', 'KRISHNAPUR': 'কৃষ্ণপুর',
    'SATGOWN': 'সাতগাঁও', 'SATGAON': 'সাতগাঁও', 'NASARIA': 'নেছারিয়া', 'NASARIYA': 'নেছারিয়া',
    'RANICHARA': 'রাণীচড়া', 'RANICHaRA': 'রাণীচড়া', 'ADARSAH': 'আদর্শ', 'MATRI': 'মাতৃ',
    'BHUMI': 'ভূমি', 'KHIRSHAR': 'খিরশার', 'MAIZKHAR': 'মাঝখার',

    # Burichang, Chandina & Specific Words
    'KAKIARCHAR': 'কাকিয়ারচর', 'BURICHONG': 'বুড়িচং', 'BURICHANG': 'বুড়িচং',
    'LARIBAG': 'লাড়িবাগ', 'SHANKUCHAIL': 'শঙ্কুচাইল', 'GOSHAIPUR': 'গোসাইপুর',
    'DHAKKHIN': 'দক্ষিণ', 'DHAKKHI': 'দক্ষিণ', 'SHYAMPUR': 'শ্যামপুর', 'SAMPUR': 'শ্যামপুর',
    'NEWAZ': 'নেওয়াজ', 'BHUIYAN': 'ভূঁইয়া', 'GOLLAI': 'গল্লাই', 'GALLAI': 'গল্লাই', 'ISMAIL': 'ইসমাঈল',
    'DISA': 'দিশা', 'ABEDA': 'আবেদা', 'NOOR': 'নূর', 'HOSSAINPUR': 'হোসেনপুর', 'MINHAZIA': 'মিনহাজিয়া',
    'PIHAR': 'পিহার', 'RAHMANIA': 'রহমানিয়া', 'RAHMANIYA': 'রহমানিয়া',

    # Daudkandi, Subarnachar & Noakhali Words
    'BOISHAKHI': 'বৈশাখী', 'BOISAKHI': 'বৈশাখী', 'THANA': 'থানা', 'THANAR': 'থানার',
    'JUBILEE': 'জুবিলী', 'JUBILE': 'জুবিলী', 'JABBAR': 'জব্বার',
    'CLARK': 'ক্লার্ক', 'CHARCLARK': 'চরক্লার্ক', 'JANATA': 'জনতা', 'BAZAR': 'বাজার',
    'FAKHRUL': 'ফখরুল', 'FAKRUL': 'ফখরুল', 'MAZID': 'মজিদ', 'HASAN': 'হাসান', 'RABBANIYA': 'রব্বানিয়া', 'RABBANIA': 'রব্বানিয়া',
    'SAIKAT': 'সৈকত', 'DESTINY': 'ডেস্টিনি', 'DESTNY': 'ডেস্টিনি', 'CHARBATA': 'চরবাটা', 'SUBARNACHAR': 'সুবর্ণচর',
    'AKBAR': 'আকবর', 'MOHHARRAF': 'মোশাররফ', 'MOHARRAF': 'মোশাররফ', 'MOSHARRAF': 'মোশাররফ',
    'CHASAI': 'চাসাই', 'DHARIBAN': 'ধাঁরিবান', 'DhARIBAN': 'ধাঁরিবান',
    'KAWADI': 'কৌয়াদী', 'SONAKANDA': 'সোনারকান্দা',
    'PIPAYAKANDI': 'পিপাইয়াকান্দি', 'AMANUL': 'আমানুল', 'ULUM': 'উলুম', 'SUNDAL': 'সুন্দল', 'PUR': 'পুর', 'SUNDALPUR': 'সুন্দলপুর',
    'WAZUDDIN': 'ওয়াজউদ্দিন', 'SOUTH': 'দক্ষিণ', 'NORTH': 'উত্তর', 'UTTAR': 'উত্তর', 'UTTER': 'উত্তর', 'EAST': 'পূর্ব', 'WEST': 'পশ্চিম', 'PURBA': 'পূর্ব', 'PASCHIM': 'পশ্চিম',
    'NARANDIA': 'নালান্দিয়া', 'KHORSHEDA': 'খুরশীদা', 'KALOMIANHIGHSCHOOL': 'কালামিয়া উচ্চ বিদ্যালয়', 'KALAMIA': 'কালামিয়া',
    'SARKAPUR': 'সরকাপুর', 'ANANDA': 'আনন্দ', 'MULTIMEDIA': 'মাল্টিমিডিয়া', 'HATKHOLA': 'হাটখোলা',
    'TALERSEO': 'তালেরসেও', 'TALER': 'তালের', 'SEO': 'সেও', 'NESARIA': 'নেছারিয়া', 'NESARIYA': 'নেছারিয়া',
    'SINGULA': 'সিঙ্গুলা', 'VAZRA': 'বজরা', 'BHAZRA': 'ভাজরা', 'BAZRA': 'বজরা', 'AYUB': 'আইয়ুব',
    'SREERAYER': 'শ্রীরায়ের', 'NAIYAIR': 'নাইয়াইর', 'GOALMARI': 'গোয়ালমারী', 'DARUNNAJAT': 'দারুন্নাজাত',
    'CHAR': 'চর', 'BAKOR': 'বাকর', 'CHANDRA': 'চন্দ্র', 'BEGUMGANJ': 'বেগমগঞ্জ', 'BEGUMGONJ': 'বেগমগঞ্জ',
    'NOAKHALI': 'নোয়াখালী', 'FENI': 'ফেনী', 'FENI SADAR': 'ফেনী সদর',

    # Proper Nouns & Places
    'BARI': 'বাড়ি', 'NABIA': 'নবীয়া', 'NABIYA': 'নবীয়া', 'BAD': 'বাদ', 'BEHAR': 'বিহার', 'MONDAL': 'মন্ডল',
    'SUJAT': 'সুজাত', 'GOPAL': 'গোপাল', 'NAGAR': 'নগর', 'MOHESPUR': 'মহেশপুর', 'MOHESHPUR': 'মহেশপুর',
    'MAJID': 'মজিদ', 'JOHORA': 'জোহরা', 'KH': 'খ', 'KH.': 'খ.', 'MOFIZ': 'মফিজ', 'DHAMPTI': 'ধামতী', 'HABIBUR': 'হাবিবুর',
    'NALINI': 'নলিনী', 'SHISKHA': 'শিক্ষা', 'SHIKSHA': 'শিক্ষা', 'NIKATAN': 'নিকেতন', 'NIKETAN': 'নিকেতন',
    'ZIA': 'জিয়া', 'ADARSHA': 'আদর্শ', 'ADARSA': 'আদর্শ', 'RAJ': 'রাজ', 'DARUSSUNNAT': 'দারুচ্ছুন্নাত',
    'AHMADIA': 'আহমাদিয়া', 'AHMADIYA': 'আহমাদিয়া', 'ALAHABA': 'এলাহাবাদ', 'SHAHAR': 'শহর', 'GAWSUL': 'গাউছুল', 'AZAM': 'আজম',
    'PODUA': 'পদুয়া', 'JAFARGONJ': 'জাফরগঞ্জ', 'JAFARGANJ': 'জাফরগঞ্জ', 'MIR': 'মীর', 'ABDUL': 'আব্দুল', 'GAFUR': 'গফুর',
    'GOLAM': 'গোলাম', 'MOSTAFA': 'মোস্তফা', 'BARASHAL': 'বড়শাল', 'GHAR': 'ঘর', 'BALLA': 'বল্লভ', 'VPUR': 'পুর', 'BALLAVPUR': 'বল্লভপুর',
    'AKKAS': 'আক্কাস', 'RAILWAY': 'রেলওয়ে', 'MUDAFOR': 'মুদাফফর', 'MUDAFORGONJ': 'মুদাফফরগঞ্জ', 'NOWAB': 'নওয়াব',
    'FAIZUNNESH': 'ফয়জুন্নেছা', 'FAIZUNNESHA': 'ফয়জুন্নেছা', 'NARAYANPUR': 'নারায়ণপুর', 'BHAISHERKOT': 'ভৈষরকোট',
    'ABUL': 'আবুল', 'TORAB': 'তোরাব', 'VHOLOIN': 'ভোলৈন', 'LANDMARK': 'ল্যান্ডমার্ক', 'PARA-MEDICAL': 'প্যারা-মেডিকেল', 'PARA': 'পাড়া', 'MEDICAL': 'মেডিকেল',
    'BAROI': 'বড়ই', 'BAROIN': 'বড়ই', 'GAON': 'গাঁও', 'BHAKADDA': 'ভাকড্ডা', 'UTTERKUL': 'উত্তরকুল',
    'DOGIYA': 'ডোগিয়া', 'ASHRAFIA': 'আশরাফিয়া', 'SUNNI': 'সুন্নি', 'DULATPUR': 'দৌলতপুর', 'PURBAFATEHPUR': 'পূর্ব ফতেহপুর',
    'LAKSAM': 'লাকসাম', 'LAKSHAM': 'লাকসাম', 'DULALPUR': 'দুলালপুর', 'KALIAPUR': 'কালিয়াপুর',
    'PROJAPATI': 'প্রজাপতি', 'GANGAMANDAL': 'গঙ্গামন্ডল', 'GONGAMONDAL': 'গঙ্গামন্ডল', 'ABDULLAPUR': 'আব্দুল্লাহপুর',
    'BURIR': 'বুড়ির', 'PAR': 'পার', 'DEBIDWAR': 'দেবীদ্বার', 'REAZ': 'রিয়াজ', 'BANGURI': 'বাংগুরী', 'BAKASHER': 'বকাশের',
    'FATEHABAD': 'ফাতেহাবাদ', 'YOSUFPUR': 'ইউসুফপুর', 'YOUSUFPUR': 'ইউসুফপুর', 'BHIRALLA': 'ভীড়াল্লা', 'MARICHA': 'মরিচা',
    'RAJAMEHAR': 'রাজামেহার', 'ALAHABAD': 'এলাহাবাদ', 'CHULASH': 'চুলাশ', 'FULTALI': 'ফুলতলী',
    'MASHIKARA': 'মাশিকারা', 'BARKAMTA': 'বারকামতা', 'MORICHAKANDA': 'মরিচাকান্দা', 'GOPALNAGAR': 'গোপালনগর',
    'MANIKCHAR': 'মানিকচর', 'SYEDPUR': 'সৈয়দপুর', 'BAGMARA': 'বাগমারা', 'CHANDRANAGAR': 'চন্দ্রনগর', 'WAHEDPUR': 'ওয়াহেদপুর',
    'GUNAIGHAR': 'গুনাইঘর', 'MOHANPUR': 'মোহনপুর', 'NURPUR': 'নূরপুর', 'ALAMPUR': 'আলমপুর',
    'HOMNA': 'হোমনা', 'COMILLA': 'কুমিল্লা', 'CUMILLA': 'কুমিল্লা', 'CHANDPUR': 'চাঁদপুর', 'HAJIGANJ': 'হাজীগঞ্জ',
    'FARIDGANJ': 'ফরিদগঞ্জ', 'KACHUA': 'কচুয়া', 'SHAHRASTI': 'শাহরাস্তি', 'DAUDKANDI': 'দাউদকান্দি', 'CHANDINA': 'চান্দিনা'
}

NUM_MAP = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'}

def clean_translate_word(word):
    clean_w = word.strip('.,()-"\'').upper()
    if clean_w in DICTIONARY:
        return DICTIONARY[clean_w]
    if word.isdigit():
        return ''.join(NUM_MAP.get(c, c) for c in word)
    return word

def clean_auto_translate_name(name_str):
    words = name_str.split()
    res = []
    for w in words:
        if re.search(r'[\u0980-\u09FF]', w) and not re.search(r'[A-Za-z]', w):
            res.append(w)
            continue

        clean_w = w.strip('.,()-"\'').upper()
        if clean_w in DICTIONARY:
            res.append(DICTIONARY[clean_w])
        elif '-' in w:
            parts = w.split('-')
            res.append('-'.join([clean_translate_word(p) for p in parts]))
        elif '.' in w and len(w) > 1:
            parts = w.split('.')
            res.append('.'.join([clean_translate_word(p) for p in parts if p]))
        else:
            res.append(clean_translate_word(w))

    return ' '.join(res)

print("Starting Clean High-Precision Bangla Translation...")

# Baseline top 38 IDs to NEVER touch
BASELINE_PROTECTED_IDS = list(range(1, 39)) + [62, 19, 63, 57, 12, 11, 6]

updated_count = 0
skipped_count = 0

all_schools = School.objects.all()

for s in all_schools:
    # 1. PROTECT: Baseline schools are completely untouched!
    if s.id in BASELINE_PROTECTED_IDS:
        skipped_count += 1
        continue

    # 2. Use clean English name from name_en
    orig_en = s.name_en or s.name
    new_bn_name = clean_auto_translate_name(orig_en)

    s.name = new_bn_name
    s.save()
    updated_count += 1

print(f"Clean Translation Complete! Updated: {updated_count} schools | Protected/Skipped: {skipped_count} schools")
