with open('templates/school_home.html', 'r', encoding='utf-8') as f:
    html = f.read()

import re

def add_ce(match):
    tag = match.group(1)
    attrs = match.group(2) or ''
    content = match.group(3)
    if 'contenteditable' in attrs:
        return match.group(0)

    field = 'address'
    if tag == 'h1':
        field = 'name'
    elif tag == 'h2':
        field = 'name_en'
    elif tag == 'h3':
        field = 'principal_name'

    new_attrs = f'{attrs} {{% if is_admin %}}contenteditable="true" data-field="{field}"{{% endif %}}'
    return f'<{tag}{new_attrs}>{content}</{tag}>'

pattern = re.compile(r'<(p|h[1-4])([^>]*)>(.*?)</\1>', re.DOTALL)
html_updated = pattern.sub(add_ce, html)

with open('templates/school_home.html', 'w', encoding='utf-8') as f:
    f.write(html_updated)

print('Made all paragraphs and headings editable safely!')
