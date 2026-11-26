path = 'templates/school_home.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Make header elements editable
content = content.replace(
    '<h1 style="font-size: 28px; margin: 0;color: #ffffff;">{{ school.name }} </h1>',
    '<h1 style="font-size: 28px; margin: 0;color: #ffffff;" {% if is_admin %}contenteditable="true" data-field="name"{% endif %}>{{ school.name }}</h1>'
)
content = content.replace(
    '<h2 style="font-size: 18px; margin: 5px 0;color: #ffffff;">{{ school.name_en|default:school.name }}</h2>',
    '<h2 style="font-size: 18px; margin: 5px 0;color: #ffffff;" {% if is_admin %}contenteditable="true" data-field="name_en"{% endif %}>{{ school.name_en|default:school.name }}</h2>'
)
content = content.replace(
    '<p style="margin: 0; font-size: 14px;">{{ school.address }} | EIIN: {{ school.ein|default:"N/A" }}</p>',
    '<p style="margin: 0; font-size: 14px;" {% if is_admin %}contenteditable="true" data-field="address"{% endif %}>{{ school.address }} | EIIN: {{ school.ein|default:"N/A" }}</p>'
)

# Add admin save script and CSS
admin_extras = '''
<style>
.admin-mode [contenteditable="true"] { border: 1px dashed #f59e0b; background: rgba(245, 158, 11, 0.1); cursor: pointer; padding: 2px 5px; border-radius: 4px; }
</style>
{% if is_admin %}
<script>
  document.querySelectorAll('[contenteditable="true"]').forEach(el => {
    el.addEventListener('blur', function() {
      const field = this.getAttribute('data-field');
      const value = this.innerText.trim();
      fetch('', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': '{{ csrf_token }}'
        },
        body: JSON.stringify({ field: field, value: value })
      }).then(res => res.json()).then(data => {
        if(data.success) {
          console.log('Saved successfully');
        }
      });
    });
  });
</script>
{% endif %}
</body>
'''
if '</body>' in content:
    content = content.replace('</body>', admin_extras, 1)

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Added contenteditable and admin script successfully!')
