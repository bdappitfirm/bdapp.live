path = 'templates/school_home.html'
with open(path, 'r', encoding='utf-8') as f:
    html = f.read()

# Replace <p style="..."> and <h2>, <h3>, <h4>, <p> without contenteditable with contenteditable when is_admin is true
import re

def add_editable(match):
    tag = match.group(1)
    attrs = match.group(2) or ''
    content = match.group(3)
    if 'contenteditable' in attrs:
        return match.group(0)
    # Assign field based on content or tag
    field = 'address'
    if 'প্রধান শিক্ষক' in content or 'প্রধান শিক্ষকের' in content:
        field = 'principal_message'
    elif 'সভাপতি' in content:
        field = 'principal_name'
    elif 'ফোন' in content or 'মোবাইল' in content:
        field = 'phone_number'
    elif 'ইমেইল' in content or 'ই-মেইল' in content:
        field = 'email'
    elif tag == 'h1':
        field = 'name'
    elif tag == 'h2':
        field = 'name_en'

    editable_attr = f' {{% if is_admin %}}contenteditable="true" data-field="{field}"{{% endif %}}'
    return f'<{tag}{attrs}{editable_attr}>{content}</{tag}>'

# Match p, h1, h2, h3, h4 tags
pattern = re.compile(r'<(p|h[1-4])([^>]*)>(.*?)</\1>', re.DOTALL)
html_updated = pattern.sub(add_editable, html)

with open(path, 'w', encoding='utf-8') as f:
    f.write(html_updated)

print('Updated all paragraphs and headings to be editable!')
