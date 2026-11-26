path = 'templates/school_home.html'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('src="image/', 'src="/static/image/')
content = content.replace('src="pdfs/', 'src="/static/pdfs/')
content = content.replace("openPopup('image/", "openPopup('/static/image/")
content = content.replace("openPopup('pdfs/", "openPopup('/static/pdfs/")

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
print('Updated image and pdf paths in school_home.html successfully!')
