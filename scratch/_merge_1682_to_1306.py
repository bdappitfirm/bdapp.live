import os

from academics.models import Subject, TeacherAssignment
from results.models import Result, Examination
from results.signals import calculate_ranks

DRY_RUN = os.environ.get("MERGE_DRY", "0") == "1"
SRC_ID, TGT_ID = 1682, 1306

src = Subject.objects.get(id=SRC_ID)
tgt = Subject.objects.get(id=TGT_ID)
print(f"SOURCE: #{src.id} '{src.name}' school={src.school_id} code={src.code}")
print(f"TARGET: #{tgt.id} '{tgt.name}' school={tgt.school_id} code={tgt.code}")
assert src.school_id == tgt.school_id, "SOURCE and TARGET belong to different schools!"

tas = list(TeacherAssignment.objects.filter(subject=src))
print(f"TeacherAssignments to move: {len(tas)}")
for t in tas:
    print(f"  ta#{t.id} teacher={t.teacher_id} class={t.classroom_id} section={t.section_id}")

results = list(Result.objects.filter(subject=src))
exam_ids = sorted({r.examination_id for r in results})
print(f"Results to merge: {len(results)}  affected exams: {exam_ids}")


def is_empty(r):
    return r.written_marks is None and r.mcq_marks is None and r.practical_marks is None


copied = moved = 0
for r in results:
    ex = Result.objects.filter(
        examination_id=r.examination_id, student_id=r.student_id, subject=tgt
    ).first()
    if ex:
        copied += 1
    else:
        moved += 1
print(f"Plan -> copy_into_existing={copied}  repoint_new={moved}")

if DRY_RUN:
    print("DRY RUN - no changes made.")
else:
    for t in tas:
        t.subject = tgt
        t.save()

    for r in results:
        ex = Result.objects.filter(
            examination_id=r.examination_id, student_id=r.student_id, subject=tgt
        ).first()
        if ex:
            if is_empty(ex) and not is_empty(r):
                ex.written_marks = r.written_marks
                ex.mcq_marks = r.mcq_marks
                ex.practical_marks = r.practical_marks
                ex.save()
            r.delete()
        else:
            r.subject = tgt
            r.save()

    src.classrooms.clear()
    src.sections.clear()
    src.delete()
    print(f"Deleted subject #{SRC_ID} '{src.name}'")

    for eid in exam_ids:
        try:
            calculate_ranks(Examination.objects.get(id=eid))
            print(f"ranks recalculated for exam {eid}")
        except Exception as e:
            print(f"rank recalc failed for exam {eid}: {e}")

try:
    from backend.cache_utils import bump_cache_version, bump_global_cache_version
    bump_cache_version(57)
    bump_global_cache_version()
    print("cache bumped (school 57 + global)")
except Exception as e:
    print("cache bump failed:", e)

print("DONE.")
