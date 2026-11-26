path = 'templates/school_home.html'
with open(path, 'r', encoding='utf-8') as f:
    html = f.read()

# Safe edits for key sections
html = html.replace(
    '<p style="margin: 0;">চাঁদপুর জেলার মতলব দক্ষিণ উপজেলার পিংড়া গ্রামে মাস্টার বাজারে অবস্থিত',
    '<p style="margin: 0;" {% if is_admin %}contenteditable="true" data-field="address"{% endif %}>চাঁদপুর জেলার মতলব দক্ষিণ উপজেলার পিংড়া গ্রামে মাস্টার বাজারে অবস্থিত'
)

html = html.replace(
    '<p style="font-size: 1.05rem; text-align: justify; color: #444; line-height: 1.7;">',
    '<p style="font-size: 1.05rem; text-align: justify; color: #444; line-height: 1.7;" {% if is_admin %}contenteditable="true" data-field="principal_message"{% endif %}>'
)

html = html.replace(
    '<p style="margin: 0; color: var(--secondary-color); font-weight: bold;">মোঃ নাসির উদ্দিন তপদার</p>',
    '<p style="margin: 0; color: var(--secondary-color); font-weight: bold;" {% if is_admin %}contenteditable="true" data-field="principal_name"{% endif %}>মোঃ নাসির উদ্দিন তপদার</p>'
)

with open(path, 'w', encoding='utf-8') as f:
    f.write(html)

print('Safe edits applied successfully without losing sections!')
