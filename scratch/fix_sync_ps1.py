import re

path = r'F:\bdedubd\sync_live_to_local.ps1'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

# Add missing school child tables right after public.schools_schoolbilling
old_pattern = r'("public\.schools_schoolbilling",\s*)("public\.schools_schoolonboarding",)'
new_replacement = r'\1"public.schools_schoolgradingpolicy",\n  "public.schools_schoolnotice",\n  "public.schools_schoolgalleryimage",\n  "public.schools_schoolteacher",\n  "public.schools_schooladminregistration",\n  "public.schools_subjectmarkconfig",\n  \2'

content, count1 = re.subn(old_pattern, new_replacement, content)
print('Replacement 1 count:', count1)

# Add SET CONSTRAINTS ALL DEFERRED
old_pattern2 = r'(\$mirrorDeletes\.Add\("-- ===== MIRROR MODE: local == live for the synced tables ====="\)\s*)'
new_replacement2 = r'\1$mirrorDeletes.Add("SET CONSTRAINTS ALL DEFERRED;")\n  '

content, count2 = re.subn(old_pattern2, new_replacement2, content)
print('Replacement 2 count:', count2)

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
