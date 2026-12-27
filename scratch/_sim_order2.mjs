// Simulate AcademicTranscriptCard sortSubjectsByOrder for the Science student (exam 1725)
// Reproduces the exact items + allRecalculated (including the missing-agriculture placeholder).

const getSubjectOrderWeight = (r, isOptional, group = '') => {
  if (!r) return 9999;
  if (isOptional) return 1000;
  const rawName = String(r.subject?.name || r.subject_name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const subLower = rawName.toLowerCase();
  const clean = subLower.replace(/\u200d/g, '').replace(/\s+/g, ' ').trim();
  const g = String(group || '').toLowerCase();
  const isPaper2 = clean.includes('২য়') || clean.includes('2nd') || clean.includes('second') || clean.includes('দ্বিতীয়');
  if (r.id === 'merged-bangla' || (clean.includes('বাংলা') && !clean.includes('বাংলাদেশ') && !clean.includes('দেশ')) || ((clean.includes('bangla') || clean.includes('bengali')) && !clean.includes('bangladesh'))) return isPaper2 ? 15 : 10;
  if (r.id === 'merged-english' || clean.includes('english') || clean.includes('ইংরেজি')) return isPaper2 ? 25 : 20;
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
  if (clean.includes('কৃষি') || clean.includes('agriculture') || clean.includes('গার্হস্থ্য') || clean.includes('home science')) return 1000;
  return 200 + clean.length;
};

const sortFixed = (arr, allResults, group = '') => {
  const weightedArr = arr.map(item => {
    const isOpt = item.is_optional_detected || allResults.some(r => {
      if (!r.is_optional_detected) return false;
      if (r.id != null && item.id != null && String(r.id) === String(item.id)) return true;
      const rid = r.subject?.id;
      const iid = item.subject?.id;
      return rid != null && iid != null && String(rid) === String(iid);
    });
    return { item, weight: getSubjectOrderWeight(item, isOpt, group) };
  });
  return weightedArr.sort((a, b) => (a.weight - b.weight) ||
    String(a.item?.subject?.name || a.item?.subject_name || '').length - String(b.item?.subject?.name || b.item?.subject_name || '').length
  ).map(x => x.item.subject?.name || x.item.subject_name);
};

const sortOld = (arr, allResults, group = '') => {
  const weightedArr = arr.map(item => {
    const isOpt = item.is_optional_detected || allResults.some(r => (r.id === item.id || r.subject?.id === item.subject?.id) && r.is_optional_detected);
    return { item, weight: getSubjectOrderWeight(item, isOpt, group) };
  });
  return weightedArr.sort((a, b) => (a.weight - b.weight) ||
    String(a.item?.subject?.name || '').length - String(b.item?.subject?.name || '').length
  ).map(x => x.item.subject?.name || x.item.subject_name);
};

// merged display items (as built in buildResultSet)
const merged = [
  { id: 'merged-bangla', subject: { name: 'Bangla (1st+2nd)' }, is_optional_detected: false },
  { id: 'merged-english', subject: { name: 'English (1st+2nd)' }, is_optional_detected: false },
  { id: 419, subject: { id: 419, name: 'গণিত' }, is_optional_detected: false },
  { id: 423, subject: { id: 423, name: 'তথ্য ও যোগাযোগ প্রযুক্তি' }, is_optional_detected: false },
  { id: 1397, subject: { id: 1397, name: 'পদার্থবিজ্ঞান' }, is_optional_detected: false },
  { id: 499, subject: { id: 499, name: 'জীববিজ্ঞান' }, is_optional_detected: false },
  { id: 497, subject: { id: 497, name: 'রসায়ন' }, is_optional_detected: false },
  { id: 421, subject: { id: 421, name: 'বাংলাদেশ ও বিশ্বপরিচয়' }, is_optional_detected: false },
  { id: 1392, subject: { name: 'Religion' }, is_optional_detected: false },
];

// allRecalculated: raw results + synthetic missing-agriculture placeholder (no subject.id)
const allRecalculated = [
  ...merged.map(m => ({ ...m })), // raw results carry ids (merged items are not in allRecalculated, but harmless)
  { id: 'missing-agriculture', subject: { name: 'Agriculture' }, is_optional_detected: true },        // <-- synthetic, NO id
  { id: 32160, subject: { id: 538, name: 'উচ্চতর গণিত' }, is_optional_detected: true },
];

console.log('OLD order:', sortOld(merged, allRecalculated, 'Science'));
console.log('FIXED order:', sortFixed(merged, allRecalculated, 'Science'));
