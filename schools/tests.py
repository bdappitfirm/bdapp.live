from django.test import TestCase
from schools.models import School, SubjectMarkConfig
from results.utils import get_subject_maxima

class SubjectMarkConfigTestCase(TestCase):
    def setUp(self):
        self.school_custom = School.objects.create(name="Custom Mark School", ein="111111")
        self.school_default = School.objects.create(name="Default Mark School", ein="222222")

        # Configure custom 100 marks for Bangla 2nd and ICT in custom school
        SubjectMarkConfig.objects.create(
            school=self.school_custom,
            category='six_to_eight',
            subject_name='বাংলা দ্বিতীয় পত্র',
            full_marks=100,
            written_max=70,
            mcq_max=30,
            practical_max=0
        )

        SubjectMarkConfig.objects.create(
            school=self.school_custom,
            category='six_to_eight',
            subject_name='তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)',
            full_marks=100,
            written_max=50,
            mcq_max=25,
            practical_max=25
        )

        SubjectMarkConfig.objects.create(
            school=self.school_custom,
            category='nine_ten',
            subject_name='English 2nd Paper',
            full_marks=50,
            written_max=35,
            mcq_max=15,
            practical_max=0
        )

    def test_default_school_maxima(self):
        # Default school: Bangla 2nd and ICT in 6-8 should return default 50 marks distribution
        b2 = get_subject_maxima('six_to_eight', 'বাংলা দ্বিতীয় পত্র', school_id=self.school_default.id)
        self.assertEqual(sum(b2.values()), 50)
        self.assertEqual(b2.get('written'), 35)
        self.assertEqual(b2.get('mcq'), 15)

        ict = get_subject_maxima('six_to_eight', 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', school_id=self.school_default.id)
        self.assertEqual(sum(ict.values()), 50)
        self.assertEqual(ict.get('written'), 10)
        self.assertEqual(ict.get('mcq'), 15)
        self.assertEqual(ict.get('practical'), 25)

    def test_custom_school_maxima(self):
        # Custom school: Bangla 2nd and ICT should return configured 100 marks distribution
        b2 = get_subject_maxima('six_to_eight', 'বাংলা দ্বিতীয় পত্র', school_id=self.school_custom.id)
        self.assertEqual(sum(b2.values()), 100)
        self.assertEqual(b2.get('written'), 70)
        self.assertEqual(b2.get('mcq'), 30)

        # English 2nd paper in 9-10 configured as 50 marks in custom school
        e2_bn = get_subject_maxima('nine_ten', 'ইংরেজি দ্বিতীয় পত্র', school_id=self.school_custom.id)
        self.assertEqual(sum(e2_bn.values()), 50)
        self.assertEqual(e2_bn.get('written'), 35)
        self.assertEqual(e2_bn.get('mcq'), 15)

        ict = get_subject_maxima('six_to_eight', 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', school_id=self.school_custom.id)
        self.assertEqual(sum(ict.values()), 100)
        self.assertEqual(ict.get('written'), 50)
        self.assertEqual(ict.get('mcq'), 25)
        self.assertEqual(ict.get('practical'), 25)

        # Unconfigured subject in custom school should fall back to default (e.g., Mathematics = 100)
        math = get_subject_maxima('six_to_eight', 'গণিত', school_id=self.school_custom.id)
        self.assertEqual(sum(math.values()), 100)
