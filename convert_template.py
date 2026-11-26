with open('HSHSchool/index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Replace image and pdf paths with /static/ prefix
html = html.replace('src="image/', 'src="/static/image/')
html = html.replace('src="pdfs/', 'src="/static/pdfs/')
html = html.replace("openPopup('image/", "openPopup('/static/image/")
html = html.replace("openPopup('pdfs/", "openPopup('/static/pdfs/")

# Make school name dynamic in header
html = html.replace('হযরত শাহজালাল উচ্চ বিদ্যালয়', '{{ school.name }}')
html = html.replace('Hazrat Shahjalal High School', '{{ school.name_en|default:school.name }}')
html = html.replace('মাস্টার বাজার, মতলব দ‌ক্ষিণ, চাঁদপুর। | স্থাপিত: ১৯৭০ ইং', '{{ school.address }} | EIIN: {{ school.ein|default:"N/A" }}')

# Logo dynamic
logo_original = '<img src="/static/image/logo.png" alt="স্কুল লোগো" style="height: 100px; margin-right: 20px;">'
logo_replacement = '''{% if school.logo %}
    <img src="{{ school.logo.url }}" alt="স্কুল লোগো" style="height: 100px; width: 100px; object-fit: contain; margin-right: 20px; background: white; border-radius: 50%; padding: 5px;">
    {% else %}
    <img src="/static/image/logo.png" alt="স্কুল লোগো" style="height: 100px; width: 100px; object-fit: contain; margin-right: 20px; background: white; border-radius: 50%; padding: 5px;">
    {% endif %}'''
html = html.replace('<img src="/static/image/logo.png" alt="স্কুল লোগো" style="height: 100px; margin-right: 20px;">', logo_replacement)

# Add sticky software button and admin bar at top of body
body_injection = '''<body>
  <!-- Sticky Software Access Button -->
  <div class="software-btn-container">
    <a href="/school/{{ school.id }}" class="software-btn" target="_blank">
      <i class="fas fa-sign-in-alt"></i> সফটওয়ারে প্রবেশ
    </a>
  </div>

  {% if is_admin %}
  <div class="admin-bar">
    <span>🔒 এডমিন এডিটিং মোড সক্রিয় (সংশোধন করতে টেক্সটে ক্লিক করুন)</span>
    <form method="POST" action="logout" style="margin:0;">
      {% csrf_token %}
      <button type="submit" name="logout" value="1" style="background:#dc2626; color:white; border:none; padding:5px 15px; border-radius:4px; cursor:pointer;">লগআউট</button>
    </form>
  </div>
  {% endif %}'''

html = html.replace('<body>', body_injection)

# Add software button CSS & admin bar CSS to style or head
extra_css = '''
    .software-btn-container { position: fixed; top: 15px; right: 20px; z-index: 10000; }
    .software-btn { background: #16a34a; color: white; padding: 10px 20px; border-radius: 30px; font-weight: bold; text-decoration: none; box-shadow: 0 4px 12px rgba(0,0,0,0.3); display: flex; align-items: center; gap: 8px; transition: transform 0.2s, background 0.2s; }
    .software-btn:hover { background: #15803d; transform: scale(1.05); }
    .admin-bar { background: #7c2d12; color: white; padding: 10px 20px; text-align: center; font-weight: bold; display: flex; justify-content: space-between; align-items: center; }
</style>
'''
html = html.replace('</style>', extra_css, 1)

with open('templates/school_home.html', 'w', encoding='utf-8') as f:
    f.write(html)

print('Successfully generated templates/school_home.html from HSHSchool/index.html!')
