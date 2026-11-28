import os
import sys
import argparse
import re
import django

# Setup Django Environment
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.append(BASE_DIR)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db import transaction
from schools.models import School
import openpyxl

# Phonetic Maps
BANGLA_CHAR_MAP = {
    'অ': 'a', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'r', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
    'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
    'চ': 'c', 'ছ': 'ch', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
    'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
    'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
    'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 's', 'ষ': 's', 'স': 's', 'হ': 'h',
    'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': '', 'ঁ': ''
}

WORD_MAP = {
    'উচ্চ': 'h',
    'বিদ্যালয়': 's',
    'বিদ্যালয়': 's',
    'হাই': 'h',
    'স্কুল': 's',
    'মাধ্যমিক': 's',
    'বালিকা': 'g',
    'সরকারি': 'g',
    'সরকারী': 'g',
    'মডেল': 'm',
    'কলেজ': 'c',
    'ইনস্টিটিউট': 'i',
    'ইনষ্টিটিউট': 'i',
    'মাদ্রাসা': 'm',
    'মাদরাসা': 'm',
    'দাখিল': 'd',
    'আলেম': 'a',
    'আলিম': 'a',
    'ফাযিল': 'f',
    'ফাজিল': 'f',
    'কামিল': 'k',
    'প্রাথমিক': 'p',
    'একাডেমি': 'a',
    'একাডেমী': 'a',
    'বিশ্ববিদ্যালয়': 'u',
    'বিশ্ববিদ্যালয়': 'u',
    'পাইলট': 'p',
    'কারিগরী': 't',
    'কারিগরি': 't',
    'টেকনিক্যাল': 't',
    'কমিউনিটি': 'c',
    'রেসিডেন্সিয়াল': 'r',
    'ক্যান্টনমেন্ট': 'c',
    'পাবলিক': 'p',
    'ট্রাস্ট': 't',
    'এ্যান্ড': '',
    'অ্যান্ড': '',
    'ও': '',
    'এবং': ''
}

def get_bangla_word_initial(word):
    word = word.strip('.,-()[]{} ')
    if not word:
        return ''
    if word in WORD_MAP:
        return WORD_MAP[word]
    if word[0].isascii() and word[0].isalpha():
        return word[0].lower()
    first_char = word[0]
    if first_char in BANGLA_CHAR_MAP:
        return BANGLA_CHAR_MAP[first_char][0]
    return ''

def generate_initials(school_name):
    words = re.split(r'[\s\-_,\.]+', school_name)
    initials = []
    for w in words:
        init = get_bangla_word_initial(w)
        if init:
            initials.append(init)
    res = ''.join(initials).lower()
    return res if res else 'school'

def import_cumilla_schools(execute=False):
    excel_path = os.path.join(BASE_DIR, 'Cumilla_17_Upazilas_Master_Educational_Institutions (1).xlsx')
    if not os.path.exists(excel_path):
        print(f"ERROR: Excel file not found at {excel_path}")
        return

    wb = openpyxl.load_workbook(excel_path, data_only=True)
    sheet = wb['কুমিল্লা_মাস্টার_তালিকা']

    # Fetch existing state
    existing_subdomains = set(School.objects.values_list('subdomain', flat=True))
    existing_eins = set(School.objects.exclude(ein__isnull=True).exclude(ein='').values_list('ein', flat=True))
    existing_names = set(School.objects.values_list('name', flat=True))

    used_subdomains = set(existing_subdomains)

    total_rows = 0
    skipped_duplicates = 0
    new_schools_data = []

    for row in sheet.iter_rows(min_row=3, values_only=True):
        if not row or not row[0]:
            continue
        total_rows += 1
        sl, district, upazila, name, category, eiin, est_year, mobile, web, address = row[:10]
        if not name:
            continue

        name_str = str(name).strip()
        ein_str = str(int(eiin)).strip() if eiin and str(eiin).strip().isdigit() else (str(eiin).strip() if eiin else '')

        # Deduplication against existing 617 database schools
        if (ein_str and ein_str in existing_eins) or (name_str in existing_names):
            skipped_duplicates += 1
            continue

        initials = generate_initials(name_str)
        subdomain = initials

        # Rule 3: If initials already taken, append EIN (or sequential fallback)
        if subdomain in used_subdomains:
            if ein_str:
                subdomain = initials + ein_str
            else:
                counter = 1
                while (initials + str(counter)) in used_subdomains:
                    counter += 1
                subdomain = initials + str(counter)

        # Final safety check against collisions
        if subdomain in used_subdomains:
            counter = 1
            while (subdomain + str(counter)) in used_subdomains:
                counter += 1
            subdomain = subdomain + str(counter)

        used_subdomains.add(subdomain)

        new_schools_data.append({
            'name': name_str,
            'ein': ein_str,
            'subdomain': subdomain,
            'address': str(address).strip() if address else '',
            'phone_number': str(mobile).strip() if mobile else '',
            'code': subdomain,
        })

    print("=" * 60)
    print("  IMPORT CUMILLA 17 UPAZILAS MASTER SCHOOLS")
    print("=" * 60)
    print(f"Total Excel Rows Processed:  {total_rows}")
    print(f"Skipped Existing Duplicates: {skipped_duplicates}")
    print(f"New Missing Schools Ready:   {len(new_schools_data)}")
    print(f"Target Final School Count:   {School.objects.count() + len(new_schools_data)}")
    print("=" * 60)

    if not execute:
        print("\n[DRY RUN MODE] No changes were written to database.")
        print("Run with `--execute` to insert new schools into database.\n")
        return

    # Execute DB Insertion
    print("\n[EXECUTE MODE] Inserting new schools into live database...")
    created_count = 0
    with transaction.atomic():
        for sdata in new_schools_data:
            School.objects.create(
                name=sdata['name'],
                ein=sdata['ein'],
                subdomain=sdata['subdomain'],
                address=sdata['address'],
                phone_number=sdata['phone_number'],
            )
            created_count += 1

    print(f"SUCCESS: Successfully inserted {created_count} new schools!")
    print(f"Total Schools in Database Now: {School.objects.count()}")

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Import missing schools from Cumilla Master Excel")
    parser.add_argument('--execute', action='store_true', help="Execute database insertion")
    args = parser.parse_args()
    import_cumilla_schools(execute=args.execute)
