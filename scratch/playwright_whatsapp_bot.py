import os, sys, time, random, urllib.parse, csv
from playwright.sync_api import sync_playwright

# ==============================================================================
# BDEDU.BD - PLAYWRIGHT AUTOMATED WHATSAPP BOT
# Complete Production Bot with Video Link & Anti-Ban Protections
# ==============================================================================

CSV_FILE = r"F:\bdedubd\scratch\schools_data.csv"      # Input CSV Path
PHONE_COLUMN = "Mobile"                                 # Mobile Column Name
YOUR_PHONE = "01796336003"                             # Hotline Number
DELAY_MIN = 25                                         # Min delay (seconds)
DELAY_MAX = 50                                         # Max delay (seconds)
BATCH_SIZE = 40                                        # Pause after 40 messages
BATCH_PAUSE = 300                                      # Pause duration (5 mins)

MESSAGE_TEMPLATE = f"""আসসালামু আলাইকুম স্যার,

আপনার স্কুলের জন্য শিক্ষা বোর্ডের নির্দেশনা অনুযায়ী *ডায়নামিক ওয়েবসাইট একদম প্রস্তুত! আগে চালিয়ে দেখুন, পরে নিন।*

মাসিক মাত্র *১০০ টাকায়* চালাতে পারবেন শিক্ষা বোর্ডের নির্দেশনার আলোকে পূর্ণাঙ্গ ডায়নামিক ওয়েবসাইট।

🔍 *আপনার স্কুলের ওয়েবসাইট যেভাবে দেখবেন:*
১. গুগলে গিয়ে লিখুন: bdedu.bd (অথবা ক্লিক করুন: https://bdedu.bd)
২. এরপর দেখতে পাবেন বাংলাদেশের সকল স্কুলের ওয়েবসাইট পেজ।
৩. সেই পেজের সার্চবারে আপনার স্কুলের *EIIN (ইন নাম্বার)* দিয়ে প্রবেশ করুন আপনার স্কুলের ওয়েবসাইটে।

🎥 *মোবাইল থেকে ওয়েবসাইটের ছবি, নোটিশ বা ডাটা পরিবর্তন করতে ভিডিওটি দেখুন:*
https://youtu.be/UmyA7VZhVb8?si=zKpu9W_IoexpvwFf

*আমাদের বিশেষ সুবিধাবলি:*
✅ *সহজ পরিচালনা:* কোনো অভিজ্ঞ আইসিটি শিক্ষক ছাড়াই আপনি বা আপনার অফিস সহকারী নিজের *মোবাইল ফোন* থেকেই খুব সহজে সব তথ্য আপডেট করতে পারবেন।
✅ *নামমাত্র খরচ:* এককালীন সেটআপ চার্জ মাত্র *১,০০০ টাকা* এবং পরবর্তীতে *মাসিক মাত্র ১০০ টাকা*।
✅ *কোনো বাৎসরিক রিনিউ চার্জ নেই:* ডোমেইন, হাই-স্পিড হোস্টিং ও ২৪/৭ সিকিউরিটি সবকিছুই এই মাসিক ১০০ টাকার মধ্যে অন্তর্ভুক্ত।

আপনার প্রতিষ্ঠানের ওয়েবসাইটটির অ্যাডমিন অ্যাক্সেস (ইউজার আইডি ও পাসওয়ার্ড) বুঝে নিতে অনুগ্রহ করে রিপ্লাই দিন অথবা কল করুন।

ধন্যবাদান্তে,
*হাছিনুর আকরাম*
প্রতিষ্ঠাতা, *বিডিএপ আইটি ফার্ম (BDApp IT Firm)*
মোবাইল / হোয়াটসঅ্যাপ: {YOUR_PHONE}"""

def clean_bd_phone(raw_phone):
    """বাংলাদেশি মোবাইল নম্বরকে 8801XXXXXXXXX ফরম্যাটে রূপান্তর করে"""
    if not raw_phone:
        return None
    digits = "".join(filter(str.isdigit, str(raw_phone).split('.')[0]))
    if digits.startswith("8801") and len(digits) == 13:
        return digits
    elif digits.startswith("01") and len(digits) == 11:
        return "88" + digits
    elif digits.startswith("1") and len(digits) == 10:
        return "880" + digits
    return None

def main():
    print("=" * 60)
    print("      BDEDU.BD WHATSAPP PLAYWRIGHT AUTOMATION BOT      ")
    print("=" * 60)

    # 1. Check if CSV file exists
    if not os.path.exists(CSV_FILE):
        print(f"[{CSV_FILE}] ফাইলটি পাওয়া যায়নি! সিএসভি রফতানি করা হচ্ছে...")
        import export_schools_to_excel
        export_schools_to_excel.export_schools()

    rows = []
    with open(CSV_FILE, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    phones = []
    for r in rows:
        p = clean_bd_phone(r.get(PHONE_COLUMN, ''))
        if p and p not in phones:
            phones.append(p)

    print(f"মোট বৈধ ও ইউনিক মোবাইল নম্বর পাওয়া গেছে: {len(phones)}টি\n")

    encoded_msg = urllib.parse.quote(MESSAGE_TEMPLATE)
    sent_count = 0
    failed_numbers = []

    session_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "whatsapp_session")

    with sync_playwright() as p:
        browser = p.chromium.launch_persistent_context(
            user_data_dir=session_dir,
            headless=False
        )
        page = browser.pages[0]
        page.goto("https://web.whatsapp.com")

        print("\n[নির্দেশনা] ব্রাউজারে WhatsApp Web লোড হলে QR কোড স্ক্যান করে লগইন করুন।")
        print("একবার লগইন করলে সেশন সেভ থাকবে, পরবর্তীতে আর স্ক্যান করতে হবে না।\n")
        input("লগইন সম্পন্ন হলে এবং চ্যাট লিস্ট দেখা গেলে এখানে Enter চাপুন...")

        for index, phone in enumerate(phones, start=1):
            try:
                print(f"[{index}/{len(phones)}] {phone} নম্বরে পাঠানো হচ্ছে...")
                url = f"https://web.whatsapp.com/send?phone={phone}&text={encoded_msg}"
                page.goto(url)

                send_btn = page.locator('button[aria-label="Send"], span[data-icon="send"]')
                invalid_popup = page.locator('div:has-text("Phone number shared via url is invalid")')

                page.wait_for_selector(
                    'button[aria-label="Send"], span[data-icon="send"], div:has-text("Phone number shared via url is invalid")',
                    timeout=20000
                )

                if invalid_popup.is_visible():
                    print(f"  -> স্কিপ করা হয়েছে: {phone} নম্বরে হোয়াটসঅ্যাপ নেই।")
                    failed_numbers.append((phone, "No WhatsApp"))
                    continue

                time.sleep(random.uniform(1.5, 3.0))
                send_btn.first.click()
                sent_count += 1
                print(f"  -> সফলভাবে পাঠানো হয়েছে! (মোট পাঠানো হয়েছে: {sent_count})")

                if index < len(phones):
                    if sent_count % BATCH_SIZE == 0:
                        print(f"\nনিরাপত্তার জন্য {BATCH_PAUSE} সেকেন্ড (৫ মিনিট) বিরতি নেওয়া হচ্ছে...\n")
                        time.sleep(BATCH_PAUSE)
                    else:
                        wait_time = random.randint(DELAY_MIN, DELAY_MAX)
                        print(f"  -> পরবর্তী মেসেজের আগে {wait_time} সেকেন্ড অপেক্ষা করা হচ্ছে...")
                        time.sleep(wait_time)

            except Exception as e:
                print(f"  -> ত্রুটি ({phone}): {e}")
                failed_numbers.append((phone, str(e)))
                time.sleep(5)

        print(f"\nক্যাম্পেইন সম্পন্ন! সফল: {sent_count}, ব্যর্থ/হোয়াটসঅ্যাপ নেই: {len(failed_numbers)}")
        if failed_numbers:
            failed_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "failed_whatsapp.csv")
            with open(failed_file, 'w', newline='', encoding='utf-8-sig') as f_out:
                writer = csv.writer(f_out)
                writer.writerow(['Phone', 'Reason'])
                writer.writerows(failed_numbers)
            print(f"ব্যর্থ নম্বরগুলো [{failed_file}] ফাইলে সেভ করা হয়েছে।")

        browser.close()

if __name__ == "__main__":
    main()
