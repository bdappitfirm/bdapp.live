with open('F:/bdedubd/deploy_rsync.ps1', 'r', encoding='utf-8-sig') as f:
    content = f.read()

target = '''    "frontend/build",
    "templates"'''

replacement = '''    "frontend/build",
    "templates",
    "static"'''

if target in content:
    new_content = content.replace(target, replacement, 1)
    with open('F:/bdedubd/deploy_rsync.ps1', 'w', encoding='utf-8-sig') as f:
        f.write(new_content)
    print("SUCCESS: deploy_rsync.ps1 updated with 'static'")
else:
    print("ERROR: Target not found in deploy_rsync.ps1")
