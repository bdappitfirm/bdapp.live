import uuid

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('academics', '0015_repair_drawing_and_result_section_links'),
    ]

    operations = [
        migrations.CreateModel(
            name='StudentEnrollment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('academic_year', models.PositiveIntegerField(db_index=True)),
                ('roll_number', models.CharField(blank=True, default='', max_length=50)),
                ('student_group', models.CharField(blank=True, default='', max_length=20)),
                ('status', models.CharField(choices=[('active', 'চলমান'), ('promoted', 'উত্তীর্ণ ও প্রমোশনপ্রাপ্ত'), ('retained', 'অনুত্তীর্ণ ও অপেক্ষমাণ'), ('graduated', 'গ্র্যাজুয়েট'), ('transferred', 'স্থানান্তরিত'), ('archived', 'সংরক্ষিত ইতিহাস')], db_index=True, default='active', max_length=20)),
                ('is_current', models.BooleanField(db_index=True, default=False)),
                ('promotion_batch', models.UUIDField(blank=True, db_index=True, null=True)),
                ('promoted_at', models.DateTimeField(blank=True, null=True)),
                ('note', models.CharField(blank=True, default='', max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('classroom', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='student_enrollments', to='academics.classroom')),
                ('optional_subject', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='optional_enrollments', to='academics.subject')),
                ('promoted_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='promotion_enrollments', to=settings.AUTH_USER_MODEL)),
                ('school', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='student_enrollments', to='schools.school')),
                ('section', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name='student_enrollments', to='academics.section')),
                ('student', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='enrollments', to='academics.studentprofile')),
            ],
            options={
                'ordering': ['-academic_year', 'classroom_id', 'section_id', 'roll_number'],
                'indexes': [models.Index(fields=['school', 'academic_year', 'classroom'], name='enroll_school_year_class'), models.Index(fields=['school', 'academic_year', 'section'], name='enroll_school_year_sec')],
                'constraints': [models.UniqueConstraint(fields=('student', 'academic_year', 'classroom'), name='uniq_student_year_classroom_enrollment'), models.UniqueConstraint(condition=models.Q(('is_current', True)), fields=('student',), name='one_current_enrollment_per_student')],
            },
        ),
    ]
