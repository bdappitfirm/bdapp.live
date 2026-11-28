import os
import sys
import argparse
import re
import django
import pypdf

# Setup Django Environment
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.append(BASE_DIR)
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.db import transaction
from schools.models import School

# Phonetic Maps for Bangla names fallback if needed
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
    'HIGH': 'h', 'SCHOOL': 's', 'COLLEGE': 'c', 'GIRLS': 'g', 'GOVT': 'g', 'GOVERNMENT': 'g',
    'MODEL': 'm', 'PRIMARY': 'p', 'JUNIOR': 'j', 'ACADEMY': 'a', 'INSTITUTE': 'i', 'INSTITUTION': 'i',
    'MADRASHA': 'm', 'MADRASA': 'm', 'MADRASAH': 'm', 'DAKHIL': 'd', 'ALIM': 'a', 'FAZIL': 'f',
    'KAMIL': 'k', 'PILOT': 'p', 'TECHNICAL': 't', 'COMMUNITY': 'c', 'RESIDENTIAL': 'r',
    'CANTONMENT': 'c', 'PUBLIC': 'p', 'TRUST': 't', 'AND': '', 'FOR': '', 'OF': '', 'THE': ''
}

def clean_phone_number(raw_mobile):
    if not raw_mobile:
        return ''
    digits = re.sub(r'[^\d]', '', str(raw_mobile))
    if not digits:
        return ''
    if digits.startswith('8801') and len(digits) >= 13:
        digits = digits[2:]
    if len(digits) > 11 and digits.startswith('01'):
        digits = digits[:11]
    if len(digits) == 11 and digits.startswith('01'):
        return digits
    return ''

def generate_initials_from_en(school_name_en):
    # Strip punctuation and split into words
    words = re.split(r'[\s\-_,\.\(\)\[\]\/]+', str(school_name_en))
    initials = []
    for w in words:
        w_clean = w.strip().upper()
        if not w_clean:
            continue
        if w_clean in WORD_MAP:
            mapped = WORD_MAP[w_clean]
            if mapped:
                initials.append(mapped)
        else:
            first_char = w_clean[0]
            if first_char.isalpha():
                initials.append(first_char.lower())
            elif first_char.isdigit():
                initials.append(first_char)

    res = ''.join(initials).lower()
    return res if res else 'school'

def parse_pdf_catalog(pdf_path):
    print(f"Parsing full PDF catalog: {pdf_path} ...")
    reader = pypdf.PdfReader(pdf_path)
    total_pages = len(reader.pages)
    print(f"Total PDF pages to process: {total_pages}")

    catalog = []

    for page_idx, page in enumerate(reader.pages):
        text = page.extract_text()
        if not text:
            continue
        lines = [l.strip() for l in text.split('\n') if l.strip()]

        # Extract District and Upazila
        district = ''
        upazila = ''
        for line in lines[:12]:
            if 'District:' in line:
                district = line.split('District:')[0].replace('District', '').strip()
            elif 'District' in line and not district:
                district = line.replace('District', '').strip()
            if 'Upazila/Thana:' in line:
                upazila = line.split('Upazila/Thana:')[0].replace('Upazila/Thana', '').strip()

        # Find header indices
        slno_idx = -1
        eiin_idx = -1
        name_idx = -1
        mobile_idx = -1
        vil_idx = -1

        for idx, l in enumerate(lines):
            if l in ('Slno', 'Sl no', 'SL NO'):
                slno_idx = idx
            elif l in ('Eiin', 'EIIN'):
                eiin_idx = idx
            elif l in ('Name of the Institution', 'Name of Institution', 'Institution Name'):
                name_idx = idx
            elif l in ('Mobile', 'Mobile No', 'Mobile Number'):
                mobile_idx = idx
            elif l in ('Vil/Road', 'Vil/ Road', 'Village/Road', 'Address'):
                vil_idx = idx

        if slno_idx != -1 and eiin_idx != -1 and name_idx != -1:
            eiins = [l for l in lines[slno_idx+1:eiin_idx] if l.isdigit() and len(l) in (6, 7)]
            count = len(eiins)
            if count == 0:
                continue

            names = lines[eiin_idx+1:name_idx][:count]

            mobiles = []
            if mobile_idx != -1:
                mobiles = lines[name_idx+1:mobile_idx][:count]

            addresses = []
            if vil_idx != -1:
                addresses = lines[mobile_idx+1:vil_idx][:count]

            for i in range(count):
                e = eiins[i]
                n = names[i] if i < len(names) else ''
                m = mobiles[i] if i < len(mobiles) else ''
                a = addresses[i] if i < len(addresses) else ''

                m_clean = clean_phone_number(m)

                addr_parts = []
                if a:
                    addr_parts.append(a)
                if upazila:
                    addr_parts.append(upazila)
                if district:
                    addr_parts.append(district)

                full_addr = ', '.join(addr_parts)

                catalog.append({
                    'eiin': e,
                    'name_en': n,
                    'mobile': m_clean,
                    'address': full_addr,
                    'village': a,
                    'upazila': upazila,
                    'district': district
                })

    print(f"Successfully extracted {len(catalog)} total records from PDF.\n")
    return catalog

def import_all_pdf_schools(execute=False):
    pdf_path = os.path.join(BASE_DIR, 'ALL SCHOOLS & COLLEGE.pdf')
    if not os.path.exists(pdf_path):
        print(f"ERROR: PDF file not found at {pdf_path}")
        return

    # Fetch existing DB state (all 1,427 schools)
    existing_subdomains = set(School.objects.values_list('subdomain', flat=True))
    existing_eins = set(School.objects.exclude(ein__isnull=True).exclude(ein='').values_list('ein', flat=True))
    existing_names_en = set(School.objects.exclude(name_en__isnull=True).exclude(name_en='').values_list('name_en', flat=True))
    existing_names = set(School.objects.values_list('name', flat=True))

    used_subdomains = set(existing_subdomains)

    pdf_catalog = parse_pdf_catalog(pdf_path)

    total_pdf_records = len(pdf_catalog)
    skipped_duplicates = 0
    new_schools_data = []

    seen_eins_in_pdf = set()

    for item in pdf_catalog:
        ein = item['eiin']
        name_en = item['name_en']

        if not name_en or not ein:
            continue

        # Rule 1: DEDUPLICATION - Skip any school already existing in DB (all 1,427 schools preserved)
        if (ein in existing_eins) or (ein in seen_eins_in_pdf) or (name_en in existing_names_en) or (name_en in existing_names):
            skipped_duplicates += 1
            seen_eins_in_pdf.add(ein)
            continue

        seen_eins_in_pdf.add(ein)

        # Rule 2: Subdomain generation from English name initials
        initials = generate_initials_from_en(name_en)
        subdomain = initials

        # Rule 3: If initials collide with an existing subdomain, append EIN
        if subdomain in used_subdomains:
            subdomain = initials + str(ein)

        # Fallback if still collision
        if subdomain in used_subdomains:
            counter = 1
            while (subdomain + str(counter)) in used_subdomains:
                counter += 1
            subdomain = subdomain + str(counter)

        used_subdomains.add(subdomain)

        new_schools_data.append({
            'name': name_en,
            'name_en': name_en,
            'ein': ein,
            'subdomain': subdomain,
            'address': item['address'],
            'phone_number': item['mobile'],
        })

    initial_db_count = School.objects.count()
    target_final_count = initial_db_count + len(new_schools_data)

    print("=" * 65)
    print("  IMPORT ALL BANGLADESH INSTITUTIONS (FROM PDF CATALOG)")
    print("=" * 65)
    print(f"Total PDF Institutions Extracted:      {total_pdf_records}")
    print(f"Skipped Existing DB Duplicates:        {skipped_duplicates}")
    print(f"New Unimported Institutions Ready:     {len(new_schools_data)}")
    print(f"Initial DB Schools (Completely Safe): {initial_db_count}")
    print(f"Target Final System School Count:      {target_final_count}")
    print("=" * 65)

    if not execute:
        print("\n[DRY RUN MODE] No changes were written to database.")
        print("Run with `--execute` to insert all new schools into live database.\n")
        return

    # Execute DB Insertion in batch chunks
    print("\n[EXECUTE MODE] Inserting new schools into live PostgreSQL database...")

    batch_size = 1000
    created_count = 0

    for i in range(0, len(new_schools_data), batch_size):
        chunk = new_schools_data[i:i+batch_size]
        objects_to_create = [
            School(
                name=sdata['name'],
                name_en=sdata['name_en'],
                ein=sdata['ein'],
                subdomain=sdata['subdomain'],
                address=sdata['address'],
                phone_number=sdata['phone_number'],
            )
            for sdata in chunk
        ]
        with transaction.atomic():
            School.objects.bulk_create(objects_to_create)
        created_count += len(objects_to_create)
        print(f"  Inserted batch {i//batch_size + 1}: {created_count} / {len(new_schools_data)} schools done...")

    final_db_count = School.objects.count()
    print(f"\nSUCCESS: Successfully inserted {created_count} new institutions!")
    print(f"Total Schools in Database Now: {final_db_count}\n")

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Import all remaining institutions from PDF catalog")
    parser.add_argument('--execute', action='store_true', help="Execute database insertion")
    args = parser.parse_args()
    import_all_pdf_schools(execute=args.execute)
