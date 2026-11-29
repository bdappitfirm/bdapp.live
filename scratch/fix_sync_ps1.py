import os

path = r'F:\bdedubd\sync_live_to_local.ps1'
with open(path, 'r', encoding='utf-8') as f:
    content = f.read()

old_sync_block = '''  "public.schools_school",
  "public.schools_banbeisinfo",
  "public.schools_advertisement",
  "public.schools_advertisement_schools",
  "public.schools_schoolbilling",
  "public.schools_schoolonboarding",'''

new_sync_block = '''  "public.schools_school",
  "public.schools_banbeisinfo",
  "public.schools_advertisement",
  "public.schools_advertisement_schools",
  "public.schools_schoolbilling",
  "public.schools_schoolgradingpolicy",
  "public.schools_schoolnotice",
  "public.schools_schoolgalleryimage",
  "public.schools_schoolteacher",
  "public.schools_schooladminregistration",
  "public.schools_subjectmarkconfig",
  "public.schools_schoolonboarding",'''

if old_sync_block in content:
    content = content.replace(old_sync_block, new_sync_block)
    print('Updated $SYNC_TABLES successfully!')
else:
    print('old_sync_block not found')

old_del_block = '''  $mirrorDeletes.Add("-- ===== MIRROR MODE: local == live for the synced tables =====")
  foreach ($t in $reverseTables) { $mirrorDeletes.Add("DELETE FROM $t;") }'''

new_del_block = '''  $mirrorDeletes.Add("-- ===== MIRROR MODE: local == live for the synced tables =====")
  $mirrorDeletes.Add("SET CONSTRAINTS ALL DEFERRED;")
  foreach ($t in $reverseTables) { $mirrorDeletes.Add("DELETE FROM $t;") }'''

if old_del_block in content:
    content = content.replace(old_del_block, new_del_block)
    print('Updated $mirrorDeletes successfully!')
else:
    print('old_del_block not found')

with open(path, 'w', encoding='utf-8') as f:
    f.write(content)
