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

def clean_phone_number(raw_mobile):
    if not raw_mobile:
        return ''
    # Find sequence of digits
    digits = re.sub(r'[^\d]', '', str(raw_mobile))
    if not digits:
        return ''
    # If starts with 8801..., normalize to 01...
    if digits.startswith('8801') and len(digits) >= 13:
        digits = digits[2:]
    if len(digits) > 11 and digits.startswith('01'):
        digits = digits[:11]
    if len(digits) == 11 and digits.startswith('01'):
        return digits
    return ''

def parse_pdf_catalog(pdf_path):
    print(f"Parsing PDF catalog: {pdf_path} ...")
    reader = pypdf.PdfReader(pdf_path)
    total_pages = len(reader.pages)
    print(f"Total PDF pages: {total_pages}")

    catalog = {}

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

                # Store in catalog
                catalog[e] = {
                    'name_en': n,
                    'mobile': m_clean,
                    'address': full_addr,
                    'village': a,
                    'upazila': upazila,
                    'district': district
                }

    print(f"Successfully extracted {len(catalog)} school records from PDF.\n")
    return catalog

def enrich_schools(execute=False):
    pdf_path = os.path.join(BASE_DIR, 'ALL SCHOOLS & COLLEGE.pdf')
    if not os.path.exists(pdf_path):
        print(f"ERROR: PDF file not found at {pdf_path}")
        return

    catalog = parse_pdf_catalog(pdf_path)
    db_schools = list(School.objects.all())

    matched_schools = 0
    updated_mobiles = 0
    updated_addresses = 0
    updated_name_en = 0

    to_update = []

    for s in db_schools:
        ein = str(s.ein).strip() if s.ein else ''
        if not ein or ein not in catalog:
            continue

        matched_schools += 1
        cat = catalog[ein]

        modified = False

        # 1. Phone number enrichment (only if missing or blank)
        if (not s.phone_number or not s.phone_number.strip()) and cat['mobile']:
            s.phone_number = cat['mobile']
            updated_mobiles += 1
            modified = True

        # 2. Address enrichment (only if missing or blank)
        if (not s.address or not s.address.strip()) and cat['address']:
            s.address = cat['address']
            updated_addresses += 1
            modified = True

        # 3. Name EN enrichment (only if missing or blank)
        if hasattr(s, 'name_en') and (not s.name_en or not s.name_en.strip()) and cat['name_en']:
            s.name_en = cat['name_en']
            updated_name_en += 1
            modified = True

        if modified:
            to_update.append(s)

    print("=" * 65)
    print("  SCHOOL ENRICHMENT SUMMARY (FROM PDF CATALOG)")
    print("=" * 65)
    print(f"Total Database Schools:                  {len(db_schools)}")
    print(f"Schools Matched by EIN in PDF:           {matched_schools}")
    print(f"Schools Enriched with NEW Mobile Phone:  {updated_mobiles}")
    print(f"Schools Enriched with NEW Address:       {updated_addresses}")
    print(f"Schools Enriched with NEW English Name:  {updated_name_en}")
    print(f"Total DB School Objects Modified:        {len(to_update)}")
    print("=" * 65)

    if not execute:
        print("\n[DRY RUN MODE] No changes were saved to the database.")
        print("Run with `--execute` to write updates to live database.\n")
        return

    # Execute batch save
    print("\n[EXECUTE MODE] Saving enriched mobile numbers and addresses to database...")
    with transaction.atomic():
        for s in to_update:
            s.save()

    print(f"SUCCESS: Updated {len(to_update)} schools in the database!\n")

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Enrich missing school phones & addresses from PDF catalog")
    parser.add_argument('--execute', action='store_true', help="Execute database updates")
    args = parser.parse_args()
    enrich_schools(execute=args.execute)
