// Simulate AcademicTranscriptCard.getSubjectOrderWeight with real subject names
const getSubjectOrderWeight = (r, isOptional, group = '') => {
  if (!r) return 9999;
  if (isOptional) return 1000;
  const rawName = String(r.subject?.name || r.subject_name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const subLower = rawName.toLowerCase();
  const clean = subLower.replace(/\u200d/g, '').replace(/\s+/g, ' ').trim();
  const g = String(group || '').toLowerCase();
  const isPaper2 = clean.includes('২য়') || clean.includes('২য়') || clean.includes('2nd') || clean.includes('second') || clean.includes('দ্বিতীয়') || clean.includes('দ্বিতীয়');
  if (r.id === 'merged-bangla' || (clean.includes('বাংলা') && !clean.includes('বাংলাদেশ') && !clean.includes('দেশ')) || ((clean.includes('bangla') || clean.includes('bengali')) && !clean.includes('bangladesh'))) return isPaper2 ? 15 : 10;
  if (r.id === 'merged-english' || clean.includes('english') || clean.includes('ইংরেজি') || clean.includes('ইংরেজী')) return isPaper2 ? 25 : 20;
  if (clean.includes('গণিত') || clean.includes('math')) { if (clean.includes('উচ্চতর') || clean.includes('higher')) return 1000; return 30; }
  if (clean.includes('ইসলাম') || clean.includes('islam') || clean.includes('ধর্ম') || clean.includes('religion')) return 40;
  if (clean.includes('আইসিটি') || clean.includes('ict') || clean.includes('তথ্য')) return 50;
  if (clean.includes('বিজ্ঞান') || clean.includes('science')) {
    if (clean.includes('পদার্থ') || clean.includes('physics')) return 65;
    if (clean.includes('রসায়ন') || clean.includes('chemistry')) return 66;
    if (clean.includes('জীব') || clean.includes('biology')) return 67;
    return 60;
  }
  if (clean.includes('বাংলাদেশ') || clean.includes('বিশ্বপরিচয়') || clean.includes('bgs')) return 100;
  if (g.includes('science') || g.includes('বিজ্ঞান')) {
    if (clean.includes('পদার্থ') || clean.includes('physics')) return 70;
    if (clean.includes('রসায়ন') || clean.includes('chemistry')) return 80;
    if (clean.includes('জীব') || clean.includes('biology')) return 90;
  }
  return 200 + clean.length;
};

const list = [
  { id: 'merged-bangla', subject: { name: 'Bangla (1st+2nd)' } },
  { id: 'merged-english', subject: { name: 'English (1st+2nd)' } },
  { subject: { name: 'পদার্থবিজ্ঞান' } },
  { subject: { name: 'জীববিজ্ঞান' } },
  { subject: { name: 'রসায়ন' } },
  { subject: { name: 'বাংলাদেশ ও বিশ্বপরিচয়' } },
  { subject: { name: 'ইসলাম ও নৈতিক শিক্ষা' } },
  { subject: { name: 'তথ্য ও যোগাযোগ প্রযুক্তি' } },
  { subject: { name: 'গণিত' } },
  { subject: { name: 'উচ্চতর গণিত' } },
];

console.log('Weight of রসায়ন chars:', [...'রসায়ন'].map(c => c.codePointAt(0).toString(16)).join(' '));
console.log('Weight of codeliteral রসায়ন:', [...'রসায়ন'].map(c => c.codePointAt(0).toString(16)).join(' '));

for (const it of list) {
  console.log(`${(it.subject.name).padEnd(30)} -> ${getSubjectOrderWeight(it, it.subject.name.includes('উচ্চতর'), 'science')}`);
}
