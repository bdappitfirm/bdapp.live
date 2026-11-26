import re

with open('HSHSchool/index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 1. Update image and pdf paths to /static/
html = html.replace('src="image/', 'src="/static/image/')
html = html.replace('src="pdfs/', 'src="/static/pdfs/')
html = html.replace("openPopup('image/", "openPopup('/static/image/")
html = html.replace("openPopup('pdfs/", "openPopup('/static/pdfs/")

# 2. Make school info fully dynamic & replace all hardcoded Hazrat Shahjalal references, principal info, and president name
html = html.replace('হযরত শাহজালাল উচ্চ বিদ্যালয়', '{{ school.name }}')
html = html.replace('হযরত শাহজালাল উচ্চ বিদ্যালয়', '{{ school.name }}')
html = html.replace('হযরত শাহজালাল', '{{ school.name }}')

html = html.replace('মোহাম্মদ নেয়ামুল হোসাইন তুহিন', '{{ school.president_name|default:"সভাপতি মহোদয়" }}')
html = html.replace('মোঃ নাসির উদ্দিন তপদার', '{{ school.principal_name }}')

html = html.replace('চাঁদপুর জেলার মতলব দক্ষিণ উপজেলার পিংড়া গ্রামে মাস্টার বাজারে অবস্থিত', '{{ school.address }} অবস্থিত')
html = html.replace('মতলব দক্ষিণ', '{{ school.address }}')
html = html.replace('পিংড়া গ্রামে মাস্টার বাজারে', '{{ school.address }}')
html = html.replace('পিংড়া, মাস্টার বাজার, চাঁদপুর সদর, চাঁদপুর, চাঁদপুর।', '{{ school.address }}')
html = html.replace('পিংড়া, মাস্টার বাজার, মতলব দক্ষিণ, চাঁদপুর।', '{{ school.address }}')
html = html.replace('মাস্টার বাজার, মতলব দ‌ক্ষিণ, চাঁদপুর।', '{{ school.address }}')

html = html.replace('01716818122', '{{ school.phone_number }}')
html = html.replace('hsjshschool@gmail.com', '{{ school.email }}')
html = html.replace('103860', '{{ school.ein }}')

html = html.replace('<title>{{ school.name }} </title>', '<title>{{ school.name }}</title>')

# President & Stats dynamic replacements in HSHSchool/index.html
html = html.replace('৭৪৫ জন', '{{ school.total_students|default:"745" }} জন')
html = html.replace('৩০৯ জন', '{{ school.boy_students|default:"309" }} জন')
html = html.replace('৪৩৬ জন', '{{ school.girl_students|default:"436" }} জন')
html = html.replace('১৬ জন', '{{ school.teacher_count|default:"16" }} জন')
html = html.replace('২ টি', 'টি {{ school.building_count|default:"2" }}')
html = html.replace('৮৩%', '{{ school.ssc_2024_pass_rate|default:"83%" }}')
html = html.replace('৭০%', '{{ school.ssc_2025_pass_rate|default:"70%" }}')

# Messages dynamic replacements
html = html.replace(
    'হযরত শাহজালাল উচ্চ বিদ্যালয় প্রতিষ্ঠার পর থেকে শিক্ষার আলো ছড়িয়ে চলেছে এই প্রতিষ্ঠানটি। আমি গর্বিত এই বিদ্যালয়ের সভাপতি হিসেবে দায়িত্ব পালন করার সুযোগ পেয়ে। শিক্ষার গুণগত মান উন্নয়নের পাশাপাশি আমাদের লক্ষ্য হলো—প্রতিটি শিক্ষার্থীকে একজন দায়িত্বশীল, জ্ঞানী এবং মানবিক নাগরিক হিসেবে গড়ে তোলা। বিদ্যালয়ের উন্নয়ন শুধু প্রশাসনিক পর্যায়ে সীমাবদ্ধ না রেখে, আমরা অভিভাবক ও সমাজের সকল স্তরের সহযোগিতা প্রত্যাশা করি। সকলের সম্মিলিত প্রচেষ্টায় আমরা এই প্রতিষ্ঠানকে আরও সমৃদ্ধ ও আধুনিক করে গড়ে তুলতে পারি। আসুন, একসাথে শিক্ষার আলো ছড়িয়ে দিই সমাজের প্রতিটি স্তরে।',
    '{{ school.president_message|default:"শিক্ষা ও নৈতিক মূল্যবোধ গঠনে আমরা প্রতিশ্রুতিবদ্ধ।" }}'
)

html = html.replace(
    'হযরত শাহজালাল উচ্চ বিদ্যালয় একটি আলোকিত বিদ্যাপীঠ, যেখানে জ্ঞানার্জনের মাধ্যমে শিক্ষার্থীরা গড়ে ওঠে মানবিক গুণসম্পন্ন নাগরিক হিসেবে। আমি বিশ্বাস করি, সুশৃঙ্খল পরিবেশ, আন্তরিক পাঠদান এবং শিক্ষার্থীদের প্রতি ভালবাসা ও দায়িত্ববোধই একটি সফল শিক্ষাপ্রতিষ্ঠানের মূল চাবিকাঠি। আমাদের শিক্ষকরা শুধু পাঠদানেই সীমাবদ্ধ নন, তারা শিক্ষার্থীদের নৈতিকতা, মূল্যবোধ এবং ভবিষ্যৎ গঠনের প্রতিও সমান যত্নশীল। আমি সকল অভিভাবক, শিক্ষক, শিক্ষার্থী ও শুভানুধ্যায়ীদের আন্তরিক ধন্যবাদ জানাই আমাদের সঙ্গে থাকার জন্য। একসাথে আমরা গড়ে তুলবো একটি আদর্শ ও প্রগতিশীল সমাজ। আমি সংশ্লিষ্ট সকলের উন্নতি ও সুস্বাস্থ্য কামনা করছি ।',
    '{{ school.principal_message|default:"শিক্ষা প্রসারে আমাদের প্রচেষ্টা অব্যাহত রয়েছে।" }}'
)

# Replace all hardcoded logo.png with dynamic school logo or default generic school icon
dynamic_logo_html = '''{% if school.logo %}{{ school.logo.url }}{% else %}/static/image/default_school.png{% endif %}'''
html = html.replace('src="/static/image/logo.png"', f'src="{dynamic_logo_html}"')
html = html.replace('src="image/logo.png"', f'src="{dynamic_logo_html}"')

# Dynamic teachers section using regex
new_teachers_html = '''  <!-- শিক্ষকমণ্ডলী -->
  <section id="teachers" class="card" aria-label="শিক্ষকমণ্ডলী">
    <h2><i class="fas fa-chalkboard-teacher"></i> শিক্ষকমণ্ডলী</h2>
    <div class="teacher-grid">
      <div class="teacher-card" tabindex="0">
        <img src="{% if school.principal_photo %}{{ school.principal_photo.url }}{% elif school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="{{ school.principal_name }}" loading="lazy" />
        <p><strong> {{ school.principal_name }} </strong><br />প্রধান শিক্ষক<br />মোবাইল: {{ school.phone_number }}</p>
      </div>
      {% for t in school.teachers.all %}
      <div class="teacher-card" tabindex="0">
        <img src="{% if t.photo %}{{ t.photo.url }}{% elif school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="{{ t.name }}" loading="lazy" />
        <p><strong> {{ t.name }} </strong><br />{{ t.designation }}<br />{% if t.phone %}মোবাইল: {{ t.phone }}{% endif %}</p>
      </div>
      {% empty %}
      <div class="teacher-card" tabindex="0">
        <img src="{% if school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="সহকারী শিক্ষকবৃন্দ" loading="lazy" />
        <p><strong> সহকারী শিক্ষকবৃন্দ </strong><br />{{ school.teacher_count }} জন শিক্ষক কর্মরত</p>
      </div>
      {% endfor %}
    </div>
  </section>'''

html = re.sub(r'<!-- শিক্ষকমণ্ডলী -->\s*<section id="teachers".*?</section>', new_teachers_html, html, flags=re.DOTALL)

# Dynamic management committee section using regex
new_committee_html = '''<section id="management-committee" class="card" aria-label="ব্যবস্থাপনা কমিটির সদস্যগণ">
    <h2><i class="fas fa-chalkboard-teacher"></i> ব্যবস্থাপনা কমিটিঃ</h2>
    <div class="teacher-grid">
      {% for m in school.committee_members.all %}
      <div class="teacher-card" tabindex="0">
        <img src="{% if m.photo %}{{ m.photo.url }}{% elif school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="{{ m.name }}" loading="lazy" />
        <p><strong> <b>{{ m.role }}ঃ<br /></b> {{ m.name }} </strong></p>
      </div>
      {% empty %}
      <div class="teacher-card" tabindex="0">
        <img src="{% if school.president_photo %}{{ school.president_photo.url }}{% elif school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="সভাপতি" loading="lazy" />
        <p><strong> <b>সভাপতিঃ<br /></b> {{ school.president_name|default:"সভাপতি মহোদয়" }} </strong></p>
      </div>
      <div class="teacher-card" tabindex="0">
        <img src="{% if school.principal_photo %}{{ school.principal_photo.url }}{% elif school.logo %}{{ school.logo.url }}{% else %}/static/image/default_avatar.png{% endif %}" alt="{{ school.principal_name }}" loading="lazy" />
        <p><strong> <b>সদস্য সচিবঃ<br /></b> {{ school.principal_name }} </strong></p>
      </div>
      {% endfor %}
    </div>
  </section>'''

html = re.sub(r'<section id="management-committee".*?</section>', new_committee_html, html, flags=re.DOTALL)

# Replace static map image with dynamic Google Maps iframe
dynamic_map_html = '''    <!-- ডাইনামিক গুগল ম্যাপ -->
    <div style="margin-top: 30px; border-radius: 15px; overflow: hidden; box-shadow: var(--card-shadow); border: 2px solid #e2e8f0;">
        <iframe
            src="https://maps.google.com/maps?q={{ school.name|urlencode }}+{{ school.address|urlencode }}&t=&z=15&ie=UTF8&iwloc=&output=embed"
            width="100%"
            height="400"
            style="border:0; display: block;"
            allowfullscreen=""
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade">
        </iframe>
        <a href="https://www.google.com/maps/search/{{ school.name|urlencode }}+{{ school.address|urlencode }}" target="_blank" title="গুগল ম্যাপে দেখুন" style="text-decoration: none;">
            <div style="background: #f8fafc; padding: 10px; text-align: center; color: var(--primary-color); font-weight: 600; border-top: 1px solid #e2e8f0;">
                <i class="fas fa-map-marked-alt"></i> গুগল ম্যাপে {{ school.name }}-এর অবস্থান দেখতে এখানে ক্লিক করুন
            </div>
        </a>
    </div>'''

html = re.sub(r'<!-- গুগল ম্যাপ.*?</div>\s*</a>\s*</div>', dynamic_map_html, html, flags=re.DOTALL)

# Header Action Buttons (Admin Login / Logout + Software Access)
header_action_insertion = '''      <div class="header-action-buttons" style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; position: relative; z-index: 100; pointer-events: auto;">
        {% if not is_admin %}
        <a href="/school-admin/?school={{ school.id|default:1 }}" class="header-admin-btn" style="background: #b91c1c; color: white; padding: 9px 16px; border-radius: 25px; font-weight: 600; text-decoration: none; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); cursor: pointer; position: relative; z-index: 101;">
          <i class="fas fa-lock"></i> এডমিন লগইন
        </a>
        {% else %}
        <form method="POST" action="/school-admin" style="margin:0; display:inline;">
          {% csrf_token %}
          <input type="hidden" name="logout" value="1">
          <button type="submit" style="background: #b91c1c; color: white; border: none; padding: 9px 16px; border-radius: 25px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; font-size: 0.9rem; font-family: inherit;"><i class="fas fa-sign-out-alt"></i> লগআউট</button>
        </form>
        {% endif %}
        <a href="/school/{{ school.id|default:1 }}" class="header-software-btn" style="background: #16a34a; color: white; padding: 9px 16px; border-radius: 25px; font-weight: 600; text-decoration: none; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 10px rgba(0,0,0,0.2); cursor: pointer; position: relative; z-index: 101;">
          <i class="fas fa-sign-in-alt"></i> সফটওয়ারে প্রবেশ
        </a>
      </div>'''

html = re.sub(r'<div class="header-action-buttons".*?</div>', header_action_insertion, html, flags=re.DOTALL)

# Admin bar
body_injection = '''<body>
  {% if is_admin %}
  <div class="admin-bar">
    <span>🔒 এডমিন এডিটিং মোড সক্রিয়</span>
    <div style="display: flex; gap: 10px; align-items: center;">
      <button onclick="openInfoModal()" style="background: #2563eb; color: white; border: none; padding: 5px 15px; border-radius: 4px; cursor: pointer; font-family: inherit;"><i class="fas fa-cogs"></i> ওয়েবসাইট ম্যানেজমেন্ট প্যানেল</button>
      <form method="POST" action="/school-admin" style="margin:0;">
        {% csrf_token %}
        <input type="hidden" name="logout" value="1">
        <button type="submit" style="background:#dc2626; color:white; border:none; padding:5px 15px; border-radius:4px; cursor:pointer; font-family:inherit;">লগআউট</button>
      </form>
    </div>
  </div>
  {% endif %}'''

html = html.replace('<body>', body_injection)

# Notice insertion
notice_insertion = '''
<!-- Notice Board -->
<div class="notice-section">
  <h3 class="notice-title">📢 নোটিশ বোর্ড</h3>
  {% if is_admin %}
  <div style="margin-bottom: 10px; text-align: center;">
    <button onclick="openInfoModal(); switchTab('noticeTab');" style="background: var(--secondary-color); color: white; border: none; padding: 6px 12px; border-radius: 15px; cursor: pointer; font-size: 0.85rem; font-family: inherit;"><i class="fas fa-plus"></i> নোটিশ ম্যানেজ করুন</button>
  </div>
  {% endif %}
  <div class="notice-content">
    <div class="scroll-wrapper">
      {% for notice in school.notices.all %}
      <div class="scroll-text"><a href="{{ notice.file.url }}" class="pdf-link" target="_blank">👉 {{ notice.title }}</a></div>
      {% endfor %}
      <div class="scroll-text"><a href="pdfs/notice1.pdf" class="pdf-link">👉 ভর্তি বিজ্ঞপ্তি ২০২৬</a></div>
      <div class="scroll-text"><a href="pdfs/rutine.jpg" class="pdf-link">👉 ক্লাস রুটিন</a></div>
      <div class="scroll-text"><a href="pdfs/ELECTION%20(1).pdf" class="pdf-link">👉 ছুটির নোটিশ</a></div>
      <div class="scroll-text"><a href="pdfs/notice4.pdf" class="pdf-link">👉 সাংস্কৃতিক অনুষ্ঠান</a></div>
      <div class="scroll-text"><a href="pdfs/notice5.pdf" class="pdf-link">👉 এসএসসি ২০২৬ তথ্য</a></div>
    </div>
  </div>
</div>
'''
old_notice_section = '''<!-- Notice Board -->
<div class="notice-section">
  <h3 class="notice-title">📢 নোটিশ বোর্ড</h3>

  <div class="notice-content">
    <div class="scroll-wrapper">
      <div class="scroll-text"><a href="pdfs/notice1.pdf" class="pdf-link">👉 ভর্তি বিজ্ঞপ্তি ২০২৬</a></div>
      <div class="scroll-text"><a href="pdfs/rutine.jpg" class="pdf-link">👉 ক্লাস রুটিন</a></div>
      <div class="scroll-text"><a href="pdfs/ELECTION%20(1).pdf" class="pdf-link">👉 ছুটির নোটিশ</a></div>
      <div class="scroll-text"><a href="pdfs/notice4.pdf" class="pdf-link">👉 সাংস্কৃতিক অনুষ্ঠান</a></div>
      <div class="scroll-text"><a href="pdfs/notice5.pdf" class="pdf-link">👉 এসএসসি ২০২৬ তথ্য</a></div>
      <!-- চাইলে আরও নোটিশ যোগ করুন -->
    </div>
  </div>
</div>'''
html = html.replace(old_notice_section, notice_insertion)

extra_css_and_script = '''
<style>
    @keyframes pulseGlow {
        0% { box-shadow: 0 0 5px rgba(34, 197, 94, 0.4); transform: scale(1); }
        50% { box-shadow: 0 0 20px rgba(34, 197, 94, 0.9), 0 0 35px rgba(34, 197, 94, 0.6); transform: scale(1.05); }
        100% { box-shadow: 0 0 5px rgba(34, 197, 94, 0.4); transform: scale(1); }
    }
    .software-btn-container { position: fixed; bottom: 25px; right: 25px; z-index: 10000; }
    .software-btn { background: #16a34a; color: white; padding: 10px 18px; border-radius: 30px; font-weight: bold; font-size: 13px; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 15px rgba(0,0,0,0.3); animation: pulseGlow 2s infinite ease-in-out; }
    .software-btn:hover { background: #15803d; }
    .admin-bar { background: #7c2d12; color: white; padding: 10px 20px; text-align: center; font-weight: bold; display: flex; justify-content: space-between; align-items: center; }
    nav { position: relative !important; top: auto !important; }
</style>
{% if is_admin %}
<script>
  function uploadLogo(input) {
    if (input.files && input.files[0]) {
      const formData = new FormData();
      formData.append('logo', input.files[0]);
      fetch(window.location.href, {
        method: 'POST',
        headers: {
          'X-CSRFToken': getCookie('csrftoken') || '{{ csrf_token }}'
        },
        body: formData
      }).then(res => res.json()).then(data => {
        if(data.success) {
          alert('লোগো সফলভাবে আপডেট হয়েছে!');
          location.reload();
        }
      }).catch(err => alert('আপলোড ব্যর্থ হয়েছে!'));
    }
  }

  function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
      const cookies = document.cookie.split(';');
      for (let i = 0; i < cookies.length; i++) {
        const cookie = cookies[i].trim();
        if (cookie.substring(0, name.length + 1) === (name + '=')) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  }
</script>

<div id="infoModal" class="modal">
  <div class="modal-content" style="max-width: 750px; max-height: 85vh; overflow-y: auto;">
    <span class="close" onclick="closeInfoModal()">&times;</span>
    <h3 style="color: var(--primary-color); margin-bottom: 15px;"><i class="fas fa-cogs"></i> স্কুল ওয়েবসাইট ম্যানেজমেন্ট প্যানেল (সকল সেকশন)</h3>

    <!-- Tab Navigation -->
    <div style="display: flex; gap: 10px; margin-bottom: 20px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; flex-wrap: wrap;">
      <button type="button" onclick="switchTab('infoTab')" id="btnInfoTab" style="background: var(--primary-color); color: white; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">সাধারণ তথ্য</button>
      <button type="button" onclick="switchTab('presidentTab')" id="btnPresidentTab" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">সভাপতি ও বাণী</button>
      <button type="button" onclick="switchTab('statsTab')" id="btnStatsTab" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">পরিসংখ্যান ও ফলাফল</button>
      <button type="button" onclick="switchTab('teacherTab')" id="btnTeacherTab" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">শিক্ষক প্যানেল</button>
      <button type="button" onclick="switchTab('logoTab')" id="btnLogoTab" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">লোগো ও ছবি</button>
      <button type="button" onclick="switchTab('noticeTab')" id="btnNoticeTab" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-weight: bold; font-family: inherit;">নোটিশ বোর্ড</button>
    </div>

    <!-- Tab 1: General Info -->
    <div id="infoTab" class="cms-tab">
      <form id="infoForm" onsubmit="saveSchoolInfo(event)">
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">স্কুলের নাম (বাংলা):</label>
          <input type="text" id="editName" value="{{ school.name }}" required style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">স্কুলের নাম (ইংরেজি):</label>
          <input type="text" id="editNameEn" value="{{ school.name_en|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">EIIN নম্বর:</label>
          <input type="text" id="editEin" value="{{ school.ein|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">মোবাইল নম্বর:</label>
          <input type="text" id="editPhone" value="{{ school.phone_number|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">ই-মেইল:</label>
          <input type="email" id="editEmail" value="{{ school.email|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">ঠিকানা:</label>
          <input type="text" id="editAddress" value="{{ school.address }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">প্রধান শিক্ষকের নাম:</label>
          <input type="text" id="editPrincipalName" value="{{ school.principal_name|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">প্রধান শিক্ষকের বাণী:</label>
          <textarea id="editPrincipalMessage" rows="4" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">{{ school.principal_message|default:'' }}</textarea>
        </div>
        <button type="submit" style="background: var(--primary-color); color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; cursor: pointer; width: 100%; font-family: inherit;">সাধারণ তথ্য সংরক্ষণ করুন</button>
      </form>
    </div>

    <!-- Tab 2: President & Messages -->
    <div id="presidentTab" class="cms-tab" style="display: none;">
      <form id="presidentForm" onsubmit="savePresidentInfo(event)">
        <div style="margin-bottom: 12px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">সভাপতির নাম:</label>
          <input type="text" id="editPresidentName" value="{{ school.president_name|default:'' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">
        </div>
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 3px; font-weight: bold;">সভাপতির শুভেচ্ছা বার্তা:</label>
          <textarea id="editPresidentMessage" rows="5" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; font-family: inherit;">{{ school.president_message|default:'' }}</textarea>
        </div>
        <button type="submit" style="background: var(--primary-color); color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; cursor: pointer; width: 100%; font-family: inherit;">সভাপতি ও বাণী সংরক্ষণ করুন</button>
      </form>
    </div>

    <!-- Tab 3: Stats & Results -->
    <div id="statsTab" class="cms-tab" style="display: none;">
      <form id="statsForm" onsubmit="saveStatsInfo(event)">
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 12px;">
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">মোট শিক্ষার্থী:</label>
            <input type="number" id="editTotalStudents" value="{{ school.total_students|default:745 }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">ছাত্র (ছেলে) সংখ্যা:</label>
            <input type="number" id="editBoyStudents" value="{{ school.boy_students|default:309 }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">ছাত্রী (মেয়ে) সংখ্যা:</label>
            <input type="number" id="editGirlStudents" value="{{ school.girl_students|default:436 }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">শিক্ষক সংখ্যা:</label>
            <input type="number" id="editTeacherCount" value="{{ school.teacher_count|default:16 }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">ভবন সংখ্যা:</label>
            <input type="number" id="editBuildingCount" value="{{ school.building_count|default:2 }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">এসএসসি ২০২৪ পাসের হার:</label>
            <input type="text" id="editSsc2024" value="{{ school.ssc_2024_pass_rate|default:'83%' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
          <div>
            <label style="display: block; margin-bottom: 3px; font-weight: bold;">এসএসসি ২০২৫ পাসের হার:</label>
            <input type="text" id="editSsc2025" value="{{ school.ssc_2025_pass_rate|default:'70%' }}" style="width: 100%; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit;">
          </div>
        </div>
        <button type="submit" style="background: var(--primary-color); color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; cursor: pointer; width: 100%; font-family: inherit;">পরিসংখ্যান সংরক্ষণ করুন</button>
      </form>
    </div>

    <!-- Tab: Teachers Management -->
    <div id="teacherTab" class="cms-tab" style="display: none;">
      <h4 style="margin-bottom: 15px;"><i class="fas fa-chalkboard-teacher"></i> নতুন শিক্ষক যোগ করুন</h4>
      <form method="POST" enctype="multipart/form-data" style="margin-bottom: 25px; background: #f8fafc; padding: 15px; border-radius: 8px;">
        {% csrf_token %}
        <input type="hidden" name="add_teacher" value="1">
        <div style="margin-bottom: 8px;">
          <label style="display: block; font-weight: bold; font-size: 0.9rem;">শিক্ষকের নাম:</label>
          <input type="text" name="teacher_name" required style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
        </div>
        <div style="margin-bottom: 8px;">
          <label style="display: block; font-weight: bold; font-size: 0.9rem;">পদবি (যেমন: সহকারী শিক্ষক):</label>
          <input type="text" name="teacher_designation" value="সহকারী শিক্ষক" required style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
        </div>
        <div style="margin-bottom: 8px;">
          <label style="display: block; font-weight: bold; font-size: 0.9rem;">মোবাইল নম্বর:</label>
          <input type="text" name="teacher_phone" style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
        </div>
        <div style="margin-bottom: 12px;">
          <label style="display: block; font-weight: bold; font-size: 0.9rem;">ছবি (ঐচ্ছিক):</label>
          <input type="file" name="teacher_photo" accept="image/*" style="width: 100%;">
        </div>
        <button type="submit" style="background: var(--primary-color); color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; font-family: inherit;">শিক্ষক যোগ করুন</button>
      </form>

      <h4>সকল শিক্ষক তালিকা (এডিট বা ডিলিট)</h4>
      <div style="max-height: 240px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        {% for t in school.teachers.all %}
        <div style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; margin-bottom: 10px;">
          <form method="POST" enctype="multipart/form-data" style="display: flex; flex-direction: column; gap: 6px;">
            {% csrf_token %}
            <input type="hidden" name="teacher_id" value="{{ t.id }}">
            <div style="display: flex; gap: 10px; align-items: center;">
              <img src="{% if t.photo %}{{ t.photo.url }}{% else %}/static/image/teacher.png{% endif %}" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;">
              <div style="flex-grow: 1; display: flex; flex-direction: column; gap: 4px;">
                <input type="text" name="teacher_name" value="{{ t.name }}" required style="padding: 4px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit; font-size: 0.85rem;">
                <input type="text" name="teacher_designation" value="{{ t.designation }}" required style="padding: 4px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit; font-size: 0.85rem;">
                <input type="text" name="teacher_phone" value="{{ t.phone|default:'' }}" placeholder="মোবাইল" style="padding: 4px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit; font-size: 0.85rem;">
              </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <input type="file" name="teacher_photo" accept="image/*" style="font-size: 0.75rem;">
              <div style="display: flex; gap: 5px;">
                <button type="submit" name="edit_teacher" value="1" style="background: #2563eb; color: white; border: none; padding: 4px 10px; border-radius: 4px; font-size: 0.8rem; cursor: pointer;">আপডেট</button>
                <button type="submit" name="delete_teacher" value="1" style="background: #dc2626; color: white; border: none; padding: 4px 10px; border-radius: 4px; font-size: 0.8rem; cursor: pointer;" onclick="return confirm('নিশ্চিত ডিলিট করতে চান?');">ডিলিট</button>
              </div>
            </div>
          </form>
        </div>
        {% empty %}
        <p style="color: #64748b; text-align: center; margin: 10px 0;">কোনো শিক্ষক যোগ করা হয়নি</p>
        {% endfor %}
      </div>
    </div>

    <!-- Tab 4: Logo & Images -->
    <div id="logoTab" class="cms-tab" style="display: none; padding: 10px 0;">
      <h4 style="margin-bottom: 15px; text-align: center;">স্কুলের লোগো ম্যানেজমেন্ট</h4>
      <div style="text-align: center; margin-bottom: 25px;">
        {% if school.logo %}
        <img src="{{ school.logo.url }}" alt="Logo" style="height: 100px; width: 100px; object-fit: contain; background: #f8fafc; border-radius: 50%; padding: 8px; border: 2px solid #cbd5e1; margin-bottom: 15px;">
        {% else %}
        <div style="height: 100px; width: 100px; background: #ffffff; color: #0275d8; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 2rem; border: 3px solid #cbd5e1; margin: 0 auto 15px auto; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
          {{ school.name|slice:":1" }}
        </div>
        {% endif %}
        <div>
          <label for="modalLogoUpload" style="background: #16a34a; color: white; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; display: inline-block; font-size: 0.9rem;">
            <i class="fas fa-upload"></i> লোগো পরিবর্তন করুন
          </label>
          <input type="file" id="modalLogoUpload" style="display: none;" accept="image/*" onchange="uploadLogo(this)">
        </div>
      </div>

      <h4 style="margin-bottom: 10px; border-top: 1px solid #e2e8f0; padding-top: 15px;">গ্যালারি ও অন্যান্য ছবি আপলোড</h4>
      <form method="POST" enctype="multipart/form-data" style="background: #f8fafc; padding: 12px; border-radius: 8px; margin-bottom: 15px;">
        {% csrf_token %}
        <div style="margin-bottom: 8px;">
          <input type="file" name="gallery_image" required style="width: 100%;">
        </div>
        <div style="margin-bottom: 8px;">
          ক্যাপশন: <input type="text" name="caption" placeholder="ছবির বিবরণ..." style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
        </div>
        <button type="submit" style="background: var(--primary-color); color: white; border: none; padding: 6px 14px; border-radius: 6px; font-weight: bold; cursor: pointer; font-family: inherit;">ছবি আপলোড করুন</button>
      </form>

      <h4>আপলোডকৃত গ্যালারি ছবিসমূহ</h4>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; max-height: 180px; overflow-y: auto; padding: 5px;">
        {% for g in school.gallery_images.all %}
        <div style="position: relative; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px; text-align: center;">
          <img src="{{ g.image.url }}" style="height: 70px; width: 100%; object-fit: cover; border-radius: 4px;">
          <form method="POST" style="margin-top: 5px;">
            {% csrf_token %}
            <input type="hidden" name="delete_gallery" value="1">
            <input type="hidden" name="gallery_id" value="{{ g.id }}">
            <button type="submit" style="background: #dc2626; color: white; border: none; padding: 2px 6px; border-radius: 3px; font-size: 0.75rem; cursor: pointer;">ডিলিট</button>
          </form>
        </div>
        {% empty %}
        <p style="color: #64748b; grid-column: span 3; text-align: center;">কোনো গ্যালারি ছবি নেই</p>
        {% endfor %}
      </div>
    </div>

    <!-- Tab 5: Notice Board Management -->
    <div id="noticeTab" class="cms-tab" style="display: none;">
      <h4 style="margin-bottom: 15px;"><i class="fas fa-bullhorn"></i> নতুন নোটিশ প্রকাশ করুন</h4>
      <form method="POST" enctype="multipart/form-data" style="margin-bottom: 20px; background: #f8fafc; padding: 12px; border-radius: 8px;">
        {% csrf_token %}
        <input type="hidden" name="add_notice" value="1">
        <div style="margin-bottom: 8px;">
          <label style="display: block; font-weight: bold;">শিরোনাম:</label>
          <input type="text" name="notice_title" required style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
        </div>
        <div style="margin-bottom: 8px;">
          <label style="display: block; font-weight: bold;">ফাইল বা পিডিএফ:</label>
          <input type="file" name="notice_file" style="width: 100%;">
        </div>
        <button type="submit" style="background: var(--secondary-color); color: white; border: none; padding: 6px 14px; border-radius: 6px; font-weight: bold; cursor: pointer; font-family: inherit;">প্রকাশ করুন</button>
      </form>

      <h4>পুরাতন নোটিশ ম্যানেজ (এডিট বা ডিলিট) করুন</h4>
      <div style="max-height: 220px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        {% for notice in school.notices.all %}
        <div style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; margin-bottom: 10px;">
          <form method="POST" enctype="multipart/form-data" style="display: flex; flex-direction: column; gap: 6px;">
            {% csrf_token %}
            <input type="hidden" name="edit_notice" value="1">
            <input type="hidden" name="notice_id" value="{{ notice.id }}">
            <div>
              <input type="text" name="notice_title" value="{{ notice.title }}" required style="width: 100%; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; font-family: inherit;">
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <input type="file" name="notice_file" style="font-size: 0.85rem;">
              <div style="display: flex; gap: 5px;">
                <button type="submit" style="background: #2563eb; color: white; border: none; padding: 4px 10px; border-radius: 4px; font-size: 0.85rem; cursor: pointer;">আপডেট</button>
          </form>
          <form method="POST" style="margin:0;">
            {% csrf_token %}
            <input type="hidden" name="delete_notice" value="1">
            <input type="hidden" name="notice_id" value="{{ notice.id }}">
            <button type="submit" style="background: #dc2626; color: white; border: none; padding: 4px 10px; border-radius: 4px; font-size: 0.85rem; cursor: pointer;">ডিলিট</button>
          </form>
              </div>
            </div>
        </div>
        {% empty %}
        <p style="color: #64748b; text-align: center; margin: 10px 0;">কোনো নোটিশ নেই</p>
        {% endfor %}
      </div>
    </div>
  </div>
</div>

<script>
  function openInfoModal() { document.getElementById('infoModal').style.display = 'block'; switchTab('infoTab'); }
  function closeInfoModal() { document.getElementById('infoModal').style.display = 'none'; }

  function switchTab(tabId) {
    document.querySelectorAll('.cms-tab').forEach(el => el.style.display = 'none');
    document.getElementById(tabId).style.display = 'block';

    ['btnInfoTab', 'btnPresidentTab', 'btnStatsTab', 'btnTeacherTab', 'btnLogoTab', 'btnNoticeTab'].forEach(id => {
      const btn = document.getElementById(id);
      if(btn) {
        btn.style.background = '#e2e8f0';
        btn.style.color = '#334155';
      }
    });

    const activeBtn = document.getElementById('btn' + tabId.charAt(0).toUpperCase() + tabId.slice(1));
    if(activeBtn) {
      activeBtn.style.background = 'var(--primary-color)';
      activeBtn.style.color = 'white';
    }
  }

  function saveSchoolInfo(e) {
    e.preventDefault();
    const fields = [
      { field: 'name', value: document.getElementById('editName').value },
      { field: 'name_en', value: document.getElementById('editNameEn').value },
      { field: 'ein', value: document.getElementById('editEin').value },
      { field: 'phone_number', value: document.getElementById('editPhone').value },
      { field: 'email', value: document.getElementById('editEmail').value },
      { field: 'address', value: document.getElementById('editAddress').value },
      { field: 'principal_name', value: document.getElementById('editPrincipalName').value },
      { field: 'principal_message', value: document.getElementById('editPrincipalMessage').value }
    ];

    Promise.all(fields.map(f => {
      return fetch(window.location.href, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken') || '{{ csrf_token }}'
        },
        body: JSON.stringify(f)
      }).then(res => res.json());
    })).then(results => {
      alert('সাধারণ তথ্য সফলভাবে সংরক্ষিত হয়েছে!');
      location.reload();
    }).catch(err => {
      alert('সংরক্ষণে সমস্যা হয়েছে!');
    });
  }

  function savePresidentInfo(e) {
    e.preventDefault();
    const fields = [
      { field: 'president_name', value: document.getElementById('editPresidentName').value },
      { field: 'president_message', value: document.getElementById('editPresidentMessage').value }
    ];

    Promise.all(fields.map(f => {
      return fetch(window.location.href, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken') || '{{ csrf_token }}'
        },
        body: JSON.stringify(f)
      }).then(res => res.json());
    })).then(results => {
      alert('সভাপতি ও বাণী সফলভাবে সংরক্ষিত হয়েছে!');
      location.reload();
    }).catch(err => {
      alert('সংরক্ষণে সমস্যা হয়েছে!');
    });
  }

  function saveStatsInfo(e) {
    e.preventDefault();
    const fields = [
      { field: 'total_students', value: document.getElementById('editTotalStudents').value },
      { field: 'boy_students', value: document.getElementById('editBoyStudents').value },
      { field: 'girl_students', value: document.getElementById('editGirlStudents').value },
      { field: 'teacher_count', value: document.getElementById('editTeacherCount').value },
      { field: 'building_count', value: document.getElementById('editBuildingCount').value },
      { field: 'ssc_2024_pass_rate', value: document.getElementById('editSsc2024').value },
      { field: 'ssc_2025_pass_rate', value: document.getElementById('editSsc2025').value }
    ];

    Promise.all(fields.map(f => {
      return fetch(window.location.href, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCookie('csrftoken') || '{{ csrf_token }}'
        },
        body: JSON.stringify(f)
      }).then(res => res.json());
    })).then(results => {
      alert('পরিসংখ্যান ও ফলাফল সফলভাবে সংরক্ষিত হয়েছে!');
      location.reload();
    }).catch(err => {
      alert('সংরক্ষণে সমস্যা হয়েছে!');
    });
  }
</script>
{% endif %}
</body>
'''
html = html.replace('</body>', extra_css_and_script)

with open('templates/school_home.html', 'w', encoding='utf-8') as f:
    f.write(html)

print('Generated fully updated CMS template without nested forms!')
