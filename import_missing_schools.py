import os
import re
import sys
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School

BANGLA_CHAR_MAP = {
    'অ': 'a', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'r', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
    'ক': 'k', 'খ': 'k', 'গ': 'g', 'ঘ': 'g', 'ঙ': 'n',
    'চ': 'c', 'ছ': 'c', 'জ': 'j', 'ঝ': 'j', 'ঞ': 'n',
    'ট': 't', 'ঠ': 't', 'ড': 'd', 'ঢ': 'd', 'ণ': 'n',
    'ত': 't', 'থ': 't', 'দ': 'd', 'ধ': 'd', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'v', 'ম': 'm',
    'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 's', 'ষ': 's', 'স': 's', 'হ': 'h',
    'ড়': 'r', 'ঢ়': 'r', 'য়': 'y', 'ৎ': 't',
}

KEYWORD_MAP = {
    'সরকারি': 'g', 'সরকরি': 'g', 'স': 'g',
    'ডিগ্রী': 'd', 'ডিগ্রি': 'd',
    'কলেজ': 'c', 'মহাবিদ্যালয়': 'c', 'মহাবিদ্যালয়': 'c',
    'উচ্চ': 'h', 'উ': 'h',
    'বিদ্যালয়': 's', 'বিদ্যালয়': 's', 'বিঃ': 's', 'বি': 's',
    'বালিকা': 'g', 'মহিলা': 'g',
    'বালক': 'b',
    'পাইলট': 'p',
    'মডেল': 'm',
    'একাডেমী': 'a', 'একাডেমি': 'a',
    'হাই': 'h',
    'স্কুল': 's',
    'এন্ড': 'a', 'ও': 'a',
    'মাদ্রাসা': 'm', 'মা্দ্রাসা': 'm', 'মাদ্র্রাসা': 'm', 'সাদ্রাস': 'm',
    'ফাজিল': 'f', 'ফা': 'f',
    'কামিল': 'k',
    'আলিম': 'a',
    'দাখিল': 'd',
    'ইসলামিয়া': 'i', 'ইসলামিয়': 'i',
    'প্রাথমিক': 'p', 'প্রাঃ': 'p',
    'কারিগরি': 't', 'কারিগরী': 't',
    'ক্যাডেট': 'c',
    'আদর্শ': 'a', 'আদশে': 'a',
    'পৌর': 'p', 'পৌরসভা': 'p',
    'ইউনিয়ন': 'u',
}

def clean_str(val):
    if not val:
        return ''
    return val.strip()

def clean_ein(ein_raw):
    if not ein_raw:
        return ''
    digits = re.sub(r'\D', '', ein_raw)
    return digits

def generate_subdomain_from_bn(name_bn):
    # Clean punctuation without breaking Bangla viramas
    clean_bn = re.sub(r'[!@#$%^&*()_+\-=\[\]{};:\'",.<>?/\\|]', ' ', name_bn)
    words = clean_bn.split()
    acronym_chars = []

    for w in words:
        w_strip = w.strip()
        if not w_strip:
            continue
        if w_strip in KEYWORD_MAP:
            acronym_chars.append(KEYWORD_MAP[w_strip])
        else:
            first_c = w_strip[0]
            if first_c in BANGLA_CHAR_MAP:
                acronym_chars.append(BANGLA_CHAR_MAP[first_c])
            elif re.match(r'[a-zA-Z0-9]', first_c):
                acronym_chars.append(first_c.lower())

    acronym = "".join(acronym_chars)
    if not acronym or len(acronym) < 2:
        acronym = "sch"
    return acronym

def parse_txt_file(filepath):
    schools_data = []
    with open(filepath, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    for line in lines:
        line_str = line.strip()
        if not line_str:
            continue

        parts = [p.strip() for p in line.split('\t')]

        # Header check
        if 'প্রতিষ্ঠানের' in parts[0] or 'EIIN' in line_str:
            continue

        name = parts[0]
        if not name or name.startswith('প্রতিষ্ঠানের'):
            continue

        ein = parts[1] if len(parts) > 1 else ''
        phone = parts[2] if len(parts) > 2 else ''
        principal = parts[3] if len(parts) > 3 else ''
        address = parts[4] if len(parts) > 4 else ''
        comment1 = parts[5] if len(parts) > 5 else ''
        comment2 = parts[6] if len(parts) > 6 else ''
        email = parts[7] if len(parts) > 7 else ''

        # Search parts for phone / email if misplaced
        for p in parts:
            if '@' in p and not email:
                email = p

        schools_data.append({
            'name': clean_str(name),
            'ein': clean_ein(ein),
            'phone': clean_str(phone),
            'principal': clean_str(principal),
            'address': clean_str(address),
            'email': clean_str(email),
            'comment1': clean_str(comment1),
            'comment2': clean_str(comment2),
        })
    return schools_data

if __name__ == '__main__':
    dry_run = '--execute' not in sys.argv
    txt_path = r'F:\bdedubd\All Schools Chandpur&Ramganj.txt'

    parsed = parse_txt_file(txt_path)
    print(f"Total raw parsed records from text file: {len(parsed)}")

    existing_schools = list(School.objects.all())
    existing_eins = set(s.ein for s in existing_schools if s.ein)
    existing_names = set(re.sub(r'\s+', '', s.name) for s in existing_schools if s.name)
    existing_subdomains = set(s.subdomain for s in existing_schools if s.subdomain)

    print(f"Existing active schools in DB: {len(existing_schools)}")

    to_create = []
    skipped_count = 0

    seen_parsed_keys = set()

    for item in parsed:
        name = item['name']
        ein = item['ein']
        clean_name_key = re.sub(r'\s+', '', name)

        # Skip duplicates
        if ein and ein in existing_eins:
            skipped_count += 1
            continue

        if clean_name_key in existing_names:
            skipped_count += 1
            continue

        if (name, ein) in seen_parsed_keys:
            skipped_count += 1
            continue

        seen_parsed_keys.add((name, ein))
        if ein:
            existing_eins.add(ein)
        existing_names.add(clean_name_key)

        # Generate subdomain candidate
        base_sub = generate_subdomain_from_bn(name)
        cand_sub = base_sub

        if cand_sub in existing_subdomains:
            if ein:
                cand_sub = f"{base_sub}{ein}"
            else:
                counter = 1
                while f"{base_sub}{counter}" in existing_subdomains:
                    counter += 1
                cand_sub = f"{base_sub}{counter}"

        final_sub = cand_sub
        c = 1
        while final_sub in existing_subdomains:
            final_sub = f"{cand_sub}{c}"
            c += 1

        existing_subdomains.add(final_sub)

        to_create.append({
            'name': name,
            'ein': ein,
            'phone': item['phone'],
            'principal': item['principal'],
            'address': item['address'],
            'email': item['email'],
            'subdomain': final_sub
        })

    print(f"Skipped existing/duplicate records: {skipped_count}")
    print(f"New missing schools to be created: {len(to_create)}")

    print("\n--- SAMPLE PREVIEW OF NEW SCHOOLS TO BE CREATED (First 30) ---")
    for s in to_create[:30]:
        print(f"Name: {s['name']:<45} | EIN: {s['ein']:<8} | Subdomain: {s['subdomain']:<15} | Phone: {s['phone']}")

    if not dry_run:
        print("\nExecuting actual creation in Database...")
        created_instances = []
        for s in to_create:
            school_obj = School(
                name=s['name'],
                ein=s['ein'] or None,
                subdomain=s['subdomain'],
                phone_number=s['phone'] or None,
                principal_name=s['principal'] or None,
                address=s['address'] or '',
                email=s['email'] or None,
            )
            school_obj.save()
            created_instances.append(school_obj)
        print(f"SUCCESSFULLY CREATED {len(created_instances)} NEW SCHOOLS IN DATABASE!")
        print(f"Total schools now in DB: {School.objects.count()}")
    else:
        print("\n[DRY RUN MODE] No changes committed to DB. Run with '--execute' to perform actual creation.")
