import fs from 'fs';
const src = fs.readFileSync('frontend/src/components/AcademicTranscriptCard.jsx', 'utf8').split('\n');
// lines 353-420 (1-indexed) => slice(352,420)
const fnCode = src.slice(352, 422).join('\n');
const stub = `const getEffectiveSubjectForGroup = (n) => n;`;
const factory = new Function(`${stub}\n${fnCode}\nreturn { getSubjectMaxima };`);
const { getSubjectMaxima } = factory();

const configs62 = [
  { category: 'nine_ten', subject_name: 'তথ্য ও যোগাযোগ প্রযুক্তি', written_max: null, mcq_max: 25, practical_max: 25 },
  { category: 'six_to_eight', subject_name: 'ইংরেজি-২য় পত্র', written_max: 50, mcq_max: null, practical_max: null },
  { category: 'six_to_eight', subject_name: 'তথ্য ও যোগাযোগ প্রযুক্তি', written_max: 10, mcq_max: 15, practical_max: 25 },
  { category: 'six_to_eight', subject_name: 'বাংলা দ্বিতীয় পত্র', written_max: 35, mcq_max: 15, practical_max: null },
];

for (const isNT of [true, false]) {
  const spec = getSubjectMaxima('তথ্য ও যোগাযোগ প্রযুক্তি', isNT, 'Science', configs62);
  console.log('isNT=', isNT, 'spec=', JSON.stringify(spec));
}
console.log('no-config nine_ten:', JSON.stringify(getSubjectMaxima('তথ্য ও যোগাযোগ প্রযুক্তি', true, 'Science', [])));
console.log('no-config six_eight:', JSON.stringify(getSubjectMaxima('তথ্য ও যোগাযোগ প্রযুক্তি', false, 'Science', [])));
