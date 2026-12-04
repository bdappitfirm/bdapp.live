import os, sys, django, csv

sys.path.append(r'F:\bdedubd')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from schools.models import School
from schools.views import parse_school_location

def export_schools():
    print("Exporting all schools to CSV and Excel for WhatsApp Automation Bot...")

    schools = School.objects.all()
    print(f"Total Schools in DB: {len(schools)}")

    csv_path = r"F:\bdedubd\scratch\schools_data.csv"
    with open(csv_path, 'w', newline='', encoding='utf-8-sig') as f:
        writer = csv.writer(f)
        writer.writerow(['EIIN', 'School_Name_BN', 'School_Name_EN', 'Address', 'District', 'Upazila', 'Subdomain', 'Website_URL', 'Headmaster_Name', 'Mobile'])

        for s in schools:
            sub = s.subdomain or f'school{s.ein or s.id}'
            url = f'https://{sub}.bdedu.bd/' if s.subdomain else f'https://bdedu.bd/website/?school={s.id}'
            div, dist, upz, uni = parse_school_location(s.address or '')
            writer.writerow([
                s.ein or '',
                s.name,
                s.name_en or s.name,
                s.address or '',
                dist or '',
                upz or '',
                sub,
                url,
                'প্রধান শিক্ষক / অধ্যক্ষ',
                '01796336003'
            ])

    print(f"CSV Exported Successfully to: {csv_path}")

    try:
        import pandas as pd
        df = pd.read_csv(csv_path)
        excel_path = r"F:\bdedubd\scratch\schools_data.xlsx"
        df.to_excel(excel_path, index=False)
        print(f"Excel Exported Successfully to: {excel_path}")
    except ImportError:
        print("Note: Install 'pandas' and 'openpyxl' (`pip install pandas openpyxl`) to generate .xlsx files directly.")

if __name__ == '__main__':
    export_schools()
