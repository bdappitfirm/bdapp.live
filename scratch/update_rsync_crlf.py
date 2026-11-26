with open('F:/bdedubd/deploy_rsync.ps1', 'r', encoding='utf-8-sig') as f:
    content = f.read()

target = '''& ssh "${USER}@${VPS_IP}" $remoteDeployCmd'''
replacement = '''$cleanedCmd = $remoteDeployCmd -replace "`r", ""
& ssh "${USER}@${VPS_IP}" $cleanedCmd'''

if target in content:
    new_content = content.replace(target, replacement, 1)
    with open('F:/bdedubd/deploy_rsync.ps1', 'w', encoding='utf-8-sig') as f:
        f.write(new_content)
    print("SUCCESS: deploy_rsync.ps1 updated to strip CRLF")
else:
    print("ERROR: target not found")
