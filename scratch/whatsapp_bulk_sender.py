import os, sys, time, random, csv, urllib.parse

# ==============================================================================
# BDEDU.BD - WHATSAPP BULK MARKETING SENDER BOT
# Developer: BDApp IT Firm
# Video Link Included: https://youtu.be/UmyA7VZhVb8?si=icz3ff4irTfygDzV
# ==============================================================================

# YouTube Demo Video URL
YOUTUBE_DEMO_URL = "https://youtu.be/UmyA7VZhVb8?si=icz3ff4irTfygDzV"

# Message Template Function
def build_whatsapp_message(school_name, website_url, mobile):
    message = f"""আসসালামু আলাইকুম স্যার,

আপনার প্রতিষ্ঠান ({school_name})-এর জন্য শিক্ষা বোর্ডের নির্দেশনা অনুযায়ী একটি আধুনিক রেডি ওয়েবসাইট তৈরি করা হয়েছে।

🌐 আপনার প্রতিষ্ঠানের লাইভ ওয়েবসাইট লিংক:
{website_url}

▶️ মাত্র ২ মিনিটে ভিডিওতে দেখুন ওয়েবসাইটটি কীভাবে কাজ করে:
{YOUTUBE_DEMO_URL}

✨ আমাদের বিশেষ সুবিধাসমূহ:
✅ মোবাইল থেকে ১ মিনিটে নোটিশ, ছবি ও ফলাফল প্রকাশ
✅ কোনো অভিজ্ঞ আইসিটি শিক্ষক ছাড়াই পরিচালনাযোগ্য
✅ সেটআপ চার্জ এককালীন মাত্র ১,০০০ টাকা
✅ সার্ভিস চার্জ পরবর্তী মাস থেকে মাসিক মাত্র ১০০ টাকা
✅ বাৎসরিক কোনো গোপন চার্জ বা ডোমেইন-হোস্টিং রিনিউয়াল ঝামেলা নেই

আপনার প্রতিষ্ঠানের অ্যাডমিন আইডি ও পাসওয়ার্ড বুঝে নিতে সরাসরি যোগাযোগ করুন।

ধন্যবাদান্তে,
হাছিনুর আকরাম
প্রতিষ্ঠাতা, বিডিএপ আইটি ফার্ম (BDApp IT Firm)
মোবাইল / হোয়াটসঅ্যাপ: [আপনার মোবাইল নম্বর লিখুন]
ওয়েবসাইট: https://bdedu.bd/"""
    return message

def generate_whatsapp_web_links(csv_file_path, output_csv_path):
    """
    Reads the marketing CSV and generates direct WhatsApp Web Click-to-Chat links.
    """
    print(f"Reading CSV file: {csv_file_path}")
    sent_list = []

    if not os.path.exists(csv_file_path):
        print(f"Error: {csv_file_path} not found!")
        return

    with open(csv_file_path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    print(f"Total Schools Loaded: {len(rows)}")

    with open(output_csv_path, 'w', newline='', encoding='utf-8-sig') as f_out:
        fieldnames = ['EIIN', 'School_Name_BN', 'Mobile_Number', 'Website_URL', 'WhatsApp_Message', 'Direct_WhatsApp_Click_Link']
        writer = csv.DictWriter(f_out, fieldnames=fieldnames)
        writer.writeheader()

        for idx, row in enumerate(rows, 1):
            school_name = row.get('School_Name_BN', '')
            website_url = row.get('Website_URL', '')
            mobile = row.get('Mobile_Number', '').strip()
            eiin = row.get('EIIN', '')

            # Format Bangladeshi Phone Number (+880...)
            formatted_phone = mobile.replace('-', '').replace(' ', '').strip()
            if formatted_phone.startswith('01'):
                formatted_phone = '88' + formatted_phone
            elif formatted_phone.startswith('+880'):
                formatted_phone = formatted_phone.replace('+', '')

            msg_text = build_whatsapp_message(school_name, website_url, mobile)
            encoded_msg = urllib.parse.quote(msg_text)

            if formatted_phone and len(formatted_phone) >= 11:
                click_link = f"https://web.whatsapp.com/send?phone={formatted_phone}&text={encoded_msg}"
            else:
                click_link = f"https://web.whatsapp.com/send?text={encoded_msg}"

            writer.writerow({
                'EIIN': eiin,
                'School_Name_BN': school_name,
                'Mobile_Number': mobile,
                'Website_URL': website_url,
                'WhatsApp_Message': msg_text,
                'Direct_WhatsApp_Click_Link': click_link
            })

    print(f"\nSuccess! WhatsApp Campaign CSV generated with video link at:\n{output_csv_path}")

if __name__ == "__main__":
    input_csv = r"F:\bdedubd\scratch\headmasters_marketing_list.csv"
    output_csv = r"F:\bdedubd\scratch\whatsapp_campaign_links.csv"
    generate_whatsapp_web_links(input_csv, output_csv)
