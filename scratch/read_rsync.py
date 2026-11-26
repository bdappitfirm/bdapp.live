with open('F:/bdedubd/deploy_rsync.ps1', 'r', encoding='utf-8-sig') as f:
    content = f.read()
    start = content.find('$tarArgs')
    print(content[start:start+1000])
