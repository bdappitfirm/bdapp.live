from django.db import migrations


def move_play_results_to_annual(apps, schema_editor):
    """School 19-এর 'প্লে' শ্রেণির নম্বরগুলো টার্মিনাল পরীক্ষা থেকে বার্ষিক (annual) পরীক্ষায় সরানো হয়।

    সমস্যা: প্লে শ্রেণির শিক্ষক নম্বর ইনপুট করেছিলেন 'দ্বিতীয় প্রান্তিক' (terminal) পরীক্ষায়, কিন্তু
    Class Results পেজ ডিফল্টভাবে 'বার্ষিক (annual)' পরীক্ষা দেখায় — যেটি খালি ছিল, তাই সবার মোট ০
    দেখাচ্ছিল। এখানে শুধুমাত্র ওই শ্রেণির নিজের শিক্ষার্থীদের Result row গুলোকে terminal → annual
    পরীক্ষায় স্থানান্তর করা হয় (একই শ্রেণির exam-এ থাকা অন্য শ্রেণির শিক্ষার্থীর row অপরিবর্তিত থাকে),
    এরপর overall result / GPA / rank নতুন করে হিসাব করা হয়।
    """
    ClassRoom = apps.get_model('academics', 'ClassRoom')
    Examination = apps.get_model('results', 'Examination')
    Result = apps.get_model('results', 'Result')

    # শুধু যে স্কুলে সমস্যাটি রিপোর্ট হয়েছে (school_id=19)-এর 'প্লে' শ্রেণি।
    play_classrooms = [
        cr for cr in ClassRoom.objects.filter(school_id=19)
        if 'প্লে' in (cr.name or '')
    ]

    moved = 0
    touched_exam_ids = set()
    moved_student_ids = set()

    for cr in play_classrooms:
        terminal_exams = list(Examination.objects.filter(classroom_id=cr.id, exam_type='terminal'))
        annual_exams = list(Examination.objects.filter(classroom_id=cr.id, exam_type='annual'))
        if not terminal_exams or not annual_exams:
            continue

        for term in terminal_exams:
            annual = next(
                (a for a in annual_exams if (a.year or None) == (term.year or None)),
                None,
            )
            if annual is None:
                continue

            # শুধু এই শ্রেণির নিজের শিক্ষার্থীদের row — exam-এ মিশে থাকা অন্য শ্রেণির row ছোঁয়া হবে না।
            rows = list(Result.objects.filter(examination_id=term.id, student__classroom_id=cr.id))
            for r in rows:
                moved_student_ids.add(r.student_id)
                touched_exam_ids.add(term.id)
                touched_exam_ids.add(annual.id)

                clash = Result.objects.filter(
                    examination_id=annual.id,
                    student_id=r.student_id,
                    subject_id=r.subject_id,
                ).exists()
                if clash:
                    # বার্ষিক পরীক্ষায় ইতিমধ্যে ওই বিষয়ের row থাকলে terminal-এর ডুপ্লিকেটটি বাদ।
                    r.delete()
                else:
                    r.examination_id = annual.id
                    r.save(update_fields=['examination'])
                moved += 1

    if not moved:
        print("  [info] no play-class results needed moving", flush=True)
        return

    print(f"  moved {moved} result rows into annual exam(s); recalculating overall results...", flush=True)

    # Data migration-এ apps.get_model() থেকে পাওয়া historical model-এর save() signals ফায়ার করে না,
    # তাই overall result / rank স্পষ্টভাবে নতুন করে হিসাব করা হচ্ছে (0020-এর মতোই)।
    from results import signals as result_signals
    from results.models import Examination as RealExamination
    from academics.models import StudentProfile as RealStudentProfile

    for exam in RealExamination.objects.filter(pk__in=touched_exam_ids):
        for sid in moved_student_ids:
            student = RealStudentProfile.objects.filter(pk=sid).first()
            if not student:
                continue
            try:
                # terminal exam-এ আর কোনো row না থাকলে এটি পুরোনো overall row মুছে দেয়,
                # আর annual exam-এর জন্য নতুন overall row (মোট/GPA/grade) তৈরি করে।
                result_signals.calculate_student_overall_result(exam, student)
            except Exception as exc:
                print(f"  [skip] exam={exam.pk} student={sid}: {exc}", flush=True)
        try:
            result_signals.calculate_ranks(exam)
        except Exception as exc:
            print(f"  [skip ranks] exam={exam.pk}: {exc}", flush=True)

    try:
        from backend import cache_utils
        cache_utils.bump_global_cache_version()
    except Exception:
        pass


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('results', '0020_sync_exam_types_and_recalc_primary_arabic'),
        ('academics', '0013_alter_section_unique_together'),
    ]

    operations = [
        migrations.RunPython(move_play_results_to_annual, noop),
    ]
