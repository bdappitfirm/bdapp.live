from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase

from academics.models import ClassRoom, Subject, StudentProfile
from schools.models import School, SubjectMarkConfig

from .models import Examination, Result
from .utils import get_subject_maxima, is_drawing_subject_name


class DrawingSubjectRecognitionTests(SimpleTestCase):
    def test_all_common_drawing_spellings_are_recognised(self):
        for name in ('চিত্রাঙ্কন', 'চিত্রাংকন', 'চিত্রাংকণ', 'চিত্রাঙ্কণ',
                     'অংকন', 'অঙ্কন', 'drawing', 'Drawing'):
            with self.subTest(name=name):
                self.assertTrue(is_drawing_subject_name(name))

    def test_bangla_is_not_a_drawing_subject(self):
        self.assertFalse(is_drawing_subject_name('বাংলা'))

    def test_primary_drawing_written_maximum_is_fifty(self):
        # The production Subject row spells it 'চিত্রাঙ্কন' (with ঙ্ক).
        maxima = get_subject_maxima('primary', 'চিত্রাঙ্কন')
        self.assertEqual(maxima['written'], 50)
        self.assertEqual(maxima['mcq'], 30)


class PrimaryDrawingGradingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.school = School.objects.create(name='Drawing Test School')
        cls.classroom = ClassRoom.objects.create(
            school=cls.school, name='প্রথম শ্রেণি'
        )
        cls.subject = Subject.objects.create(school=cls.school, name='চিত্রাঙ্কন')
        cls.subject.classrooms.add(cls.classroom)
        cls.exam = Examination.objects.create(
            school=cls.school, classroom=cls.classroom,
            name='Annual Examination', exam_type='annual', year=2026,
        )
        user_model = get_user_model()
        cls.user = user_model.objects.create_user(username='drawing-pupil')
        cls.student = StudentProfile.objects.create(
            user=cls.user, school=cls.school, classroom=cls.classroom,
            roll_number='1',
        )

    def _result(self, written, tutorial):
        return Result.objects.create(
            examination=self.exam, student=self.student, subject=self.subject,
            written_marks=Decimal(str(written)),
            mcq_marks=Decimal(str(tutorial)),
        )

    def test_drawing_is_graded_out_of_written_fifty_not_hundred(self):
        result = self._result(45, 26)
        self.assertEqual(result.grade, 'A+')
        self.assertEqual(result.gpa, Decimal('5.00'))
        self.assertTrue(result.is_passed)
        self.assertEqual(result.total_obtained, Decimal('71.00'))

    def test_low_drawing_written_mark_fails_despite_tutorial(self):
        result = self._result(13, 30)
        self.assertEqual(result.grade, 'F')
        self.assertEqual(result.gpa, Decimal('0.00'))
        self.assertFalse(result.is_passed)

    def test_primary_zero_tutorial_config_excludes_tutorial_from_total(self):
        SubjectMarkConfig.objects.create(
            school=self.school, category='primary', subject_name='ইংরেজি',
            full_marks=100, written_max=100, mcq_max=0, practical_max=0,
        )
        english = Subject.objects.create(school=self.school, name='ইংরেজি')
        english.classrooms.add(self.classroom)
        result = Result.objects.create(
            examination=self.exam, student=self.student, subject=english,
            written_marks=Decimal('60'), mcq_marks=Decimal('25'),
        )
        # A configured primary subject with mcq_max=0 has no tutorial; a
        # leftover tutorial value must not inflate its total (85 -> 60).
        self.assertEqual(result.total_obtained, Decimal('60.00'))
        self.assertEqual(result.grade, 'A-')
        self.assertEqual(result.gpa, Decimal('3.50'))


class SchoolConfiguredAnnualResultTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.school = School.objects.create(
            name='Annual Config Test School', enable_annual_result=True,
            ca_max=50, hw_max=10,
        )
        cls.classroom = ClassRoom.objects.create(school=cls.school, name='ষষ্ঠ শ্রেণি')
        SubjectMarkConfig.objects.create(
            school=cls.school, category='six_to_eight', subject_name='বাংলা দ্বিতীয় পত্র',
            full_marks=100, written_max=70, mcq_max=30, practical_max=0,
        )
        cls.subject = Subject.objects.create(school=cls.school, name='বাংলা দ্বিতীয় পত্র')
        cls.subject.classrooms.add(cls.classroom)
        cls.exam = Examination.objects.create(
            school=cls.school, classroom=cls.classroom, name='বার্ষিক পরীক্ষা',
            exam_type='annual', year=2026,
        )
        cls.user = get_user_model().objects.create_user(username='annual-config-pupil')
        cls.student = StudentProfile.objects.create(
            user=cls.user, school=cls.school, classroom=cls.classroom, roll_number='1',
        )

    def test_configured_100_mark_subject_and_school_ca_50_hw_10(self):
        result = Result.objects.create(
            examination=self.exam, student=self.student, subject=self.subject,
            written_marks=Decimal('49'), mcq_marks=Decimal('25'),
            ca_marks=Decimal('39'), hw_marks=Decimal('10'),
        )
        # 70% of 74 = 52; CA 39/50 scaled to 20 marks = 16; HW 10/10 = 10.
        self.assertEqual(result.total_obtained, Decimal('78.00'))
        self.assertEqual(result.grade, 'A')
        self.assertEqual(result.gpa, Decimal('4.00'))
        self.assertTrue(result.is_passed)
