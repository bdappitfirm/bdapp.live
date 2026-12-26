// ResultCard.jsx - Updated: 2026-09-17 (Cache buster)
import React, { useMemo, memo } from 'react';
import { Box, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Grid } from '@mui/material';
import './ResultCard.css';
import ImageWithFallback from './ImageWithFallback';
import fallbackLogo from './fallback_logo.png';
import { getMediaUrl } from '../utils/media';
import { primaryWrittenMax } from '../utils/primaryMaxima';

const toBn = (v) => {
  if (v === null || v === undefined) return '';
  const bnDigits = { '0':'০', '1':'১', '2':'২', '3':'৩', '4':'৪', '5':'৫', '6':'৬', '7':'৭', '8':'৮', '9':'৯' };
  return String(v).replace(/[0-9]/g, match => bnDigits[match] || match);
};

const CLASS_9_10_REGEX = /নবম|দশম|ssc|\b9\b|\b10\b|\bnine\b|\bten\b|\bix\b|\bx\b|class\s*9\b|class\s*10\b|৯ম|১০ম/i;

const getSubjectOrderWeight = (r, isOptional, group = '') => {
  if (!r) return 9999;
  if (isOptional) return 1000;
  const rawName = String(r.subject?.name || r.subject_name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const subLower = rawName.toLowerCase();
  const clean = subLower.replace(/\u200d/g, '').replace(/\s+/g, ' ').trim();
  const g = String(group || '').toLowerCase();

  const isPaper2 = clean.includes('২য়') || clean.includes('২য়') || clean.includes('2nd') || clean.includes('second') || clean.includes('দ্বিতীয়') || clean.includes('দ্বিতীয়');

  // 1. Core Common Subjects
  if (r.id === 'merged-bangla' || (clean.includes('বাংলা') && !clean.includes('বাংলাদেশ') && !clean.includes('দেশ')) || (clean.includes('bangla') && !clean.includes('bangladesh'))) return isPaper2 ? 15 : 10;
  if (r.id === 'merged-english' || clean.includes('english') || clean.includes('ইংরেজি') || clean.includes('ইংরেজী')) return isPaper2 ? 25 : 20;
  if (clean.includes('গণিত') || clean.includes('math')) {
      if (clean.includes('উচ্চতর') || clean.includes('higher')) return 1000;
      return 30;
  }
  if (clean.includes('ইসলাম') || clean.includes('islam') || clean.includes('ধর্ম') || clean.includes('religion')) return 40;
  if (clean.includes('আইসিটি') || clean.includes('ict') || clean.includes('তথ্য')) return 50;
  if (clean.includes('বিজ্ঞান') && !clean.includes('সমাজ') && !clean.includes('পরিচয়')) return 60;
  if (clean.includes('বাংলাদেশ') || clean.includes('বিশ্বপরিচয়') || clean.includes('bgs') || clean.includes('global studies') || clean.includes('bangladesh') || clean.includes('সামাজিক')) return 100;

  // 3. Group Specific Logic
  if (g.includes('science') || g.includes('বিজ্ঞান')) {
      if (clean.includes('পদার্থ') || clean.includes('physics')) return 70;
      if (clean.includes('রসায়ন') || clean.includes('chemistry')) return 80;
      if (clean.includes('জীব') || clean.includes('biology')) return 90;
  } else if (g.includes('commerce') || g.includes('business') || g.includes('ব্যবসায়')) {
      if (clean.includes('বিজ্ঞান') || clean.includes('science')) return 60;
      if (clean.includes('হিসাব') || clean.includes('accounting')) return 70;
      if (clean.includes('ফিন্যান্স') || clean.includes('finance')) return 80;
      if (clean.includes('ব্যবসায়') || clean.includes('business')) return 90;
  } else if (g.includes('arts') || g.includes('humanities') || g.includes('মানবিক')) {
      if (clean.includes('বিজ্ঞান') || clean.includes('science')) return 60;
      if (clean.includes('ইতিহাস') || clean.includes('history')) return 70;
      if (clean.includes('পৌরনীতি') || clean.includes('civics')) return 80;
      if (clean.includes('ভূগোল') || clean.includes('geography')) return 90;
  }

  if (clean.includes('কৃষি') || clean.includes('agriculture') || clean.includes('গার্হস্থ্য') || clean.includes('home science')) return 1000;

  return 200 + clean.length;
};

const sortSubjectsByOrder = (arr, allResults, group = '') => {
  if (!Array.isArray(arr) || arr.length === 0) return arr;

  const weightedArr = arr.map(item => {
    const isOpt = item.is_optional_detected || allResults.some(r => (r.id === item.id || r.subject?.id === item.subject?.id) && r.is_optional_detected);
    return {
      item,
      weight: getSubjectOrderWeight(item, isOpt, group)
    };
  });

  return weightedArr.sort((a, b) => {
    if (a.weight !== b.weight) return a.weight - b.weight;
    const na = String(a.item?.subject?.name || a.item?.subject_name || '').toLowerCase();
    const nb = String(b.item?.subject?.name || b.item?.subject_name || '').toLowerCase();
    return na.localeCompare(nb, 'bn', { sensitivity: 'base' });
  }).map(x => x.item);
};

const SUB_MAP = {
  'হিসাব বিজ্ঞান': 'Accounting',
  'হিসাববিজ্ঞান': 'Accounting',
  'হিসাব': 'Accounting',
  'Accounting': 'Accounting',
  'ব্যবসায় উদ্যোগ': 'Business Entrepreneurship',
  'ব্যবসায় শিক্ষা': 'Business Studies',
  'গণিত': 'Mathematics',
  'উচ্চতর গণিত': 'Higher Mathematics',
  'Science/BGS': 'Science & BGS',
  'Science / BGS': 'Science & BGS',
  'বিজ্ঞান/বিজিএস': 'Science & BGS',
  'বিজ্ঞান / বিজিএস': 'Science & BGS',
  'বিজ্ঞান/বাংলাদেশ ও বিশ্বপরিচয়': 'Science & BGS',
  'বিজ্ঞান': 'Science',
  'সাধারণ বিজ্ঞান': 'Science',
  'বাংলাদেশ ও বিশ্বপরিচয়': 'Bangladesh & Global Studies',
  'বাংলাদেশ ও বিশ্বপরিচয়': 'Bangladesh & Global Studies',
  'বাংলাদেশ ও বিশ্ব পরিচয়': 'Bangladesh & Global Studies',
  'BGS': 'Bangladesh & Global Studies',
  'বাংলাদেশ ও বিশ্বসভ্যতা': 'History of Bangladesh & World Civilization',
  'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা': 'History of Bangladesh & World Civilization',
  'বাংলাদেশ ও বিশ্ব সভ্যতা': 'History of Bangladesh & World Civilization',
  'পৌরনীতি ও নাগরিকতা': 'Civics & Citizenship',
  'পৌরণীতি ও নাগরিকতা': 'Civics & Citizenship',
  'পৌরনীতি': 'Civics',
  'পৌরণীতি': 'Civics',
  'ভূগোল ও পরিবেশ': 'Geography & Environment',
  'ভূগোল': 'Geography',
  'ভুগোল': 'Geography',
  'কৃষি শিক্ষা': 'Agriculture / Home Science',
  'কৃষি': 'Agriculture / Home Science',
  'গার্হস্থ্য বিজ্ঞান': 'Agriculture / Home Science',
  'গার্হস্থ্য': 'Agriculture / Home Science',
  'Home Science': 'Agriculture / Home Science',
  'ইসলাম ও নৈতিক শিক্ষা': 'Religion',
  'ইসলাম শিক্ষা': 'Religion (Islam)',
  'Islam': 'Religion',
  'Hinduism': 'Religion',
  'Hindu': 'Religion',
  'Islam and Moral Education': 'Religion (Islam)',
  'Islam & Moral Education': 'Religion',
  'Islam Moral Education': 'Religion',
  'Religion (Islam)': 'Religion',
  'Religion (Hindu)': 'Religion',
  'হিন্দুধর্ম ও নৈতিক শিক্ষা': 'Religion',
  'হিন্দু ধর্ম শিক্ষা': 'Religion (Hindu)',
  'Hinduism and Moral Education': 'Religion (Hindu)',
  'Hinduism & Moral Education': 'Religion',
  'Hindu Moral Education': 'Religion',
  'খ্রিস্টধর্ম ও নৈতিক শিক্ষা': 'Religion',
  'বৌদ্ধধর্ম ও নৈতিক শিক্ষা': 'Religion',
  'Religion': 'Religion',
  'ধর্ম': 'Religion',
  'তথ্য ও যোগাযোগ প্রযুক্তি': 'ICT',
  'আইসিটি': 'ICT',
  'ict': 'ICT',
  'বাংলা প্রথম পত্র': 'Bangla 1st Paper',
  'বাংলা দ্বিতীয় পত্র': 'Bangla 2nd Paper',
  'ইংরেজি প্রথম পত্র': 'English 1st Paper',
  'ইংরেজি দ্বিতীয় পত্র': 'English 2nd Paper',
  'বাংলা ১ম পত্র': 'Bangla 1st Paper',
  'বাংলা ২য় পত্র': 'Bangla 2nd Paper',
  'ইংরেজি ১ম পত্র': 'English 1st Paper',
  'ইংরেজি ২য় পত্র': 'English 2nd Paper',
  'শারীরিক শিক্ষা ও স্বাস্থ্য': 'Physical Education',
  'শারীরিক শিক্ষা': 'Physical Education',
  'চারু ও কারুকলা': 'Arts & Crafts',
  'চিত্রাঙ্কন': 'Drawing',
  'চিত্রাংকন': 'Drawing',
  'চিত্রাঙ্কণ': 'Drawing',
  'চিত্রাংকণ': 'Drawing',
  'অংকন': 'Drawing',
  'অঙ্কন': 'Drawing',
  'কর্ম ও জীবনমুখী শিক্ষা': 'Work & Life Education',
  'বাংলা-১ম পত্র': 'Bangla 1st Paper',
  'বাংলা-২য় পত্র': 'Bangla 2nd Paper',
  'ইংরেজি-১ম পত্র': 'English 1st Paper',
  'ইংরেজি-২য় পত্র': 'English 2nd Paper',
  'বাংলা-১ম': 'Bangla 1st Paper',
  'বাংলা-২য়': 'Bangla 2nd Paper',
  'ইংরেজি-১ম': 'English 1st Paper',
  'ইংরেজি-২য়': 'English 2nd Paper',
  'হিন্দুধর্ম শিক্ষা': 'Religion (Hindu)',
  'হিন্দু ধর্ম': 'Religion (Hindu)',
  'হিন্দুধর্ম': 'Religion (Hindu)',
  'বৌদ্ধধর্ম শিক্ষা': 'Religion (Buddhist)',
  'খ্রিস্টধর্ম শিক্ষা': 'Religion (Christian)',
  'বাংলা (১ম+২য়)': 'Bangla (1st+2nd)',
  'ইংরেজি (১ম+২য়)': 'English (1st+2nd)',
  'English (1st+2nd)': 'English (1st+2nd)',
  'Bangla (1st+2nd)': 'Bangla (1st+2nd)',
  'Bangladesh and Global Studies': 'BGS',
  'Bangladesh & Global Studies': 'BGS',
  'B.G.S': 'BGS',
  'Science': 'Science',
  'Mathematics': 'Mathematics',
  'General Mathematics': 'Mathematics',
  'Religion & Moral Education': 'Religion',
  'Religion and Moral Education': 'Religion',
  'Information and Communication Technology': 'ICT',
  'Physical Education and Health': 'Physical Education',
  'Arts and Crafts': 'Arts & Crafts',
  'Work and Life Education': 'Work & Life Education',
  'Career Education': 'Career Education',
  'Agriculture Studies': 'Agriculture / Home Science',
  'Agriculture': 'Agriculture / Home Science',
  'Physics': 'Physics',
  'Chemistry': 'Chemistry',
  'Biology': 'Biology',
  'Business Entrepreneurship': 'Business Entrepreneurship',
  'ফিন্যান্স ও ব্যাংকিং': 'Finance & Banking',
  'উচ্চতর গনিত': 'Higher Mathematics',
  'উচ্চতর গণিত ': 'Higher Mathematics',
  'Higher Mathematics': 'Higher Mathematics',
  'Higher Math': 'Higher Mathematics',
  'General Science': 'Science',
  'রসায়ন': 'Chemistry',
  'রসায়ন': 'Chemistry',
  'জীববিজ্ঞান': 'Biology',
  'জীব বিজ্ঞান': 'Biology',
  'বই পড়া': 'Book Reading',
  'বই পড়া': 'Book Reading',
  'ক্যারিয়ার শিক্ষা': 'Career Education',
  'ক্যারিয়ার শিক্ষা': 'Career Education',
  'Word Collection Achievement Test': 'Word Achievement',
  'Word Achievement': 'Word Achievement',
  'Continuous Assessment': 'Continuous Assessment',
  'ধারাবাহিক মূল্যায়ন': 'Continuous Assessment',
  'Life and Work': 'Life and Work',
  'অর্থনীতি': 'Economics',
  'Economics': 'Economics',
  'ইতিহাস': 'History',
  'History': 'History',
  'Bangla-২য় Paper': 'Bangla 2nd Paper',
  'Bangla-১ম Paper': 'Bangla 1st Paper'
};

const BN_TO_EN_PAPER_REGEX_1 = /[- ]?([১1]ম|1st|first|প্রথম)\s*(পত্র|paper|part)?/gi;
const BN_TO_EN_PAPER_REGEX_2 = /[- ]?([২2][য়য]়?|2nd|second|দ্বিতীয়|দ্বীতিয়|second|2nd|দ্বিতীয়)\s*(পত্র|paper|part)?/gi;

const BN_TO_EN_CLASS_MAP = {
  'Class 12': 'Twelve', 'Class 11': 'Eleven', 'Class 10': 'Ten', 'Class 9': 'Nine',
  'Class 8': 'Eight', 'Class 7': 'Seven', 'Class 6': 'Six', 'Class 5': 'Five',
  'Class 4': 'Four', 'Class 3': 'Three', 'Class 2': 'Two', 'Class 1': 'One',
  'দ্বাদশ': 'Twelve', 'একাদশ': 'Eleven', 'দশম': 'Ten', 'নবম': 'Nine',
  'অষ্টম': 'Eight', 'সপ্তম': 'Seven', 'ষষ্ঠ': 'Six', 'পঞ্চম': 'Five',
  'চতুর্থ': 'Four', 'তৃতীয়': 'Three', 'তৃতীয়': 'Three', 'দ্বিতীয়': 'Two', ' his': 'Two', 'দ্বিতীয়': 'Two',
  'প্রথম': 'One', 'প্লে': 'Play', 'শিশু': 'Shishu', 'নার্সারি': 'Nursery',
  '১২শ': 'Twelve', '১১শ': 'Eleven', '১০ম': 'Ten', '৯ম': 'Nine',
  '৮ম': 'Eight', '৭ম': 'Seven', '৬ষ্ঠ': 'Six', '৫ম': 'Five',
  '৪র্থ': 'Four', '৩য়': 'Three', '২য়': 'Two', '১ম': 'One',
  'শ্রেণী': '', 'শ্রেণি': '', 'শেণি': ''
};
const ORD_MAP = { 'Sixth': 'Six', 'Seventh': 'Seven', 'Eighth': 'Eight', 'Ninth': 'Nine', 'Tenth': 'Ten' };

const SEC_MAP = { 'মানবিক': 'Humanities', 'বিজ্ঞান': 'Science', 'ব্যবসায় শিক্ষা': 'Business Studies', 'ব্যবসা': 'Business Studies', 'ব্যবসায়': 'Business Studies', 'ব্যবসায়': 'Business Studies', 'ক': 'A', 'খ': 'B', 'গ': 'C', 'ঘ': 'D', 'এ': 'A', 'বি': 'B', 'সি': 'C', 'ডি': 'D' };

const SVG_BORDER = `url("data:image/svg+xml,%3Csvg width='100' height='100' viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3Cg id='fl'%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4'/%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4' transform='rotate(60)'/%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4' transform='rotate(120)'/%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4' transform='rotate(180)'/%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4' transform='rotate(240)'/%3E%3Cellipse cx='0' cy='-4.2' rx='2.9' ry='4.4' transform='rotate(300)'/%3E%3Ccircle cx='0' cy='0' r='1.7'/%3E%3C/g%3E%3C/defs%3E%3Cg fill='none' stroke='%23000' stroke-width='1.5'%3E%3Cpath d='M0 50 Q 25 0 50 50 T 100 50'/%3E%3Cpath d='M0 50 Q 25 100 50 50 T 100 50'/%3E%3Cpath d='M50 0 Q 0 25 50 50 T 50 100'/%3E%3Cpath d='M50 0 Q 100 25 50 50 T 50 100'/%3E%3Cg transform='rotate(45,50,50)'%3E%3Cpath d='M20 50 Q 35 20 50 50 T 80 50'/%3E%3Cpath d='M20 50 Q 35 80 50 50 T 80 50'/%3E%3Cpath d='M50 20 Q 20 35 50 50 T 50 80'/%3E%3Cpath d='M50 20 Q 80 35 50 50 T 50 80'/%3E%3C/g%3E%3Cuse href='%23fl' x='50' y='12.5'/%3E%3Cuse href='%23fl' x='50' y='87.5'/%3E%3Cuse href='%23fl' x='12.5' y='50'/%3E%3Cuse href='%23fl' x='87.5' y='50'/%3E%3Cuse href='%23fl' x='12.5' y='12.5'/%3E%3Cuse href='%23fl' x='87.5' y='12.5'/%3E%3Cuse href='%23fl' x='12.5' y='87.5'/%3E%3Cuse href='%23fl' x='87.5' y='87.5'/%3E%3C/g%3E%3C/svg%3E")`;

const isCoCurricular = (name, isClassNineOrTen) => {
  const subjStr = String(name || '').replace(/\u200d/g, '').replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();
  const baseList = [
    'শারীরিক শিক্ষা ও স্বাস্থ্য', 'শারীরিক শিক্ষা', 'Physical Education', 'Physical Education and Health',
    'ক্যারিয়ার শিক্ষা', 'ক্যারিয়ার শিক্ষা', 'Career Education', 'ক্যারিয়ার', 'ক্যারিয়ার',
    'Word Collection Achievement Test', 'WCAT', 'Word Achievement', 'বই পড়া', 'বই পড়া',
    'চারু ও কারুকলা', 'Arts and Crafts', 'Continuous Assessment', 'ধারাবাহিক মূল্যায়ন', 'Life and Work',
    'Work and Life', 'Work and Life Education', 'কর্ম ও জীবনমুখী শিক্ষা', 'কর্ম ও জীবনমুখী'
  ];
  if (!isClassNineOrTen && (subjStr.includes('কৃষি') || subjStr.includes('agriculture') || subjStr.includes('গার্হস্থ্য') || subjStr.includes('home economics') || subjStr.includes('home science'))) return true;
  return baseList.some(sub => subjStr.includes(sub.toLowerCase()));
};

const SCI_KW = /physics|chemistry|biology|higher math|পদার্থ|রসায়ন|রসায়|জীব|উচ্চতর|বাংলাদেশ\s*ও\s*বিশ্ব|bgs/i;
const GEN_SCI_KW = /^বিজ্ঞান$|^সাধারণ\s*বিজ্ঞান$|^science$|^general\s*science$/i;
const COM_KW = /accounting|finance|entrepreneurship|business|ব্যবসায়|ব্যবসায়|ব্যবসা|হিসাব|ফিন্যান্স/i;
const HUM_KW = /history|geography|civics|economics|ইতিহাস|ভূগোল|ভুগোল|পৌরনীতি|পৌরণীতি|অর্থনীতি/i;

const classifyPart = (part) => {
  const s = String(part || '').trim();
  if (!s) return null;
  if (SCI_KW.test(s)) return 'science';
  if (GEN_SCI_KW.test(s)) return 'general_science';
  if (COM_KW.test(s)) return 'commerce';
  if (HUM_KW.test(s)) return 'humanities';
  return null;
};

const resolveGroupStr = (g) => {
  const s = String(g || '').toLowerCase();
  if (s.includes('science') || s.includes('বিজ্ঞান')) return 'science';
  if (s.includes('commerce') || s.includes('business') || s.includes('ব্যবসায়') || s.includes('ব্যবসায়') || s.includes('ব্যবসা')) return 'commerce';
  if (s.includes('arts') || s.includes('humanities') || s.includes('মানবিক')) return 'humanities';
  return '';
};

const getEffectiveSubjectForGroup = (subjectName, group) => {
  const name = String(subjectName || '').trim();
  if (!name || !name.includes('/')) return name;
  const g = resolveGroupStr(group);
  const parts = name.split(/\s*\/\s*/).filter(Boolean);
  if (!g) return parts[0] || name;
  for (const p of parts) {
    const c = classifyPart(p);
    if (c === g) return p;
    if (c === 'general_science' && (g === 'commerce' || g === 'humanities')) return p;
  }
  return parts[0] || name;
};

const isOptionalSubject = (r, student, isClassNineOrTen, group = '') => {
  if (!r) return false;
  const sname = String(r.subject?.name || r.subject_name || '').toLowerCase();
  const subjObj = r.subject;
  const sid = String(typeof subjObj === 'object' && subjObj !== null ? (subjObj.id || '') : (subjObj || r.subject_id || ''));

  // 1. Primary Check: Explicitly assigned optional subject ID/Name from student profile
  const assignedOpt = student?.optional_subject;
  const assignedOptId = String(typeof assignedOpt === 'object' && assignedOpt !== null ? (assignedOpt.id || '') : (assignedOpt || ''));
  if (assignedOptId && sid && assignedOptId === sid) return true;

  const assignedOptName = String(typeof assignedOpt === 'object' && assignedOpt !== null ? (assignedOpt.name || '') : '').toLowerCase();
  if (assignedOptName && (sname === assignedOptName || sname.includes(assignedOptName))) return true;

  // 2. For Class 9-10: Group-aware candidate optional detection
  if (isClassNineOrTen) {
    const isHM = sname.includes('উচ্চতর') || sname.includes('higher');
    const isAgri = sname.includes('কৃষি') || sname.includes('agriculture') || sname.includes('গার্হস্থ্য') || sname.includes('home science') || sname.includes('home economics');
    const isSciGroup = group.includes('science') || group.includes('বিজ্ঞান');
    const isCommOrHum = group.includes('commerce') || group.includes('business') || group.includes('ব্যবসায়') || group.includes('ব্যবসায়') || group.includes('ব্যবসা') || group.includes('arts') || group.includes('humanities') || group.includes('মানবিক');

    const totObtained = parseFloat(r.total_obtained) || 0;
    const wMarks = parseFloat(r.written_marks) || 0;
    const mMarks = parseFloat(r.mcq_marks) || 0;
    const pMarks = parseFloat(r.practical_marks) || 0;
    const hasMarks = totObtained > 0 || wMarks > 0 || mMarks > 0 || pMarks > 0;

    if (isAgri) return true;
    if (isHM) {
      if (isCommOrHum) return false;
      // Higher Math is only an optional candidate if the student is Science group OR actually scored marks in it
      if (isSciGroup || hasMarks) return true;
    }
  }

  return sname.includes('optional') || sname.includes('ঐচ্ছিক') || sname.includes('fourth') || sname.includes('৪র্থ');
};

const getSubjectMaxima = (name, isClassNineOrTen, group = '', subjectMarkConfigs = []) => {
  const canonicalKey = (str) => {
    const strNorm = String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (strNorm.includes('ict') || strNorm.includes('তথ্য') || strNorm.includes('যোগাযোগ') || strNorm.includes('আইসিটি')) return 'ict';
    if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('২য়') || strNorm.includes('২য়') || strNorm.includes('2nd') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('দ্বীতিয়') || strNorm.includes('দ্বিতীয়') || strNorm.includes('দ্বিতীয়'))) return 'bangla_2nd';
    if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('১ম') || strNorm.includes('1st') || strNorm.includes('first') || strNorm.includes('প্রথম'))) return 'bangla_1st';
    return strNorm;
  };

  const lowerStr = String(name || '').toLowerCase();
  const groupCategory = isClassNineOrTen
    ? 'nine_ten'
    : (String(group || '').toLowerCase().includes('primary') ? 'primary' : 'six_to_eight');
  
  if (Array.isArray(subjectMarkConfigs) && subjectMarkConfigs.length > 0 && lowerStr) {
    const targetKey = canonicalKey(lowerStr);
    const matchedCfg = subjectMarkConfigs.find(cfg => {
      const cfgCat = cfg.category;
      if (cfgCat && cfgCat !== 'all' && cfgCat !== groupCategory) return false;
      const cfgKey = canonicalKey(cfg.subject_name);
      return cfgKey === targetKey || (cfgKey.length > 3 && targetKey.includes(cfgKey)) || (targetKey.length > 3 && cfgKey.includes(targetKey));
    });
    if (matchedCfg) {
      const w = matchedCfg.written_max != null ? parseFloat(matchedCfg.written_max) : null;
      const m = matchedCfg.mcq_max != null ? parseFloat(matchedCfg.mcq_max) : null;
      const p = matchedCfg.practical_max != null ? parseFloat(matchedCfg.practical_max) : null;
      const wVal = w != null && !isNaN(w) ? w : 0;
      const mVal = m != null && !isNaN(m) ? m : 0;
      const pVal = p != null && !isNaN(p) ? p : 0;
      if (wVal > 0 || mVal > 0 || pVal > 0) {
        return { cq: wVal, mcq: mVal, pr: pVal };
      }
    }
  }

  // PRIMARY board default: written 100 (50 for drawing) + tutorial 30.
  // A school-specific primary config has already returned above and therefore
  // takes precedence (e.g. written 100, tutorial 0).
  if (groupCategory === 'primary') {
    return { cq: primaryWrittenMax(name), mcq: 30, pr: 0 };
  }

  const effectiveName = getEffectiveSubjectForGroup(name, group);
  const lower = String(effectiveName || '').toLowerCase();

  if (lower.includes('বাংলা') || lower.includes('bangla')) {
    if (isClassNineOrTen && (lower.includes('১ম+২য়') || lower.includes('1st+2nd'))) return { cq: 140, mcq: 60, pr: 0 };
    if (!isClassNineOrTen && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('два') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 35, mcq: 15, pr: 0 };
    return { cq: 70, mcq: 30, pr: 0 };
  }

  if (lower.includes('english') || lower.includes('ইংরেজি') || lower.includes('ইংরেজী') || lower.includes('eng')) {
    if (isClassNineOrTen && (lower.includes('১ম+২য়') || lower.includes('1st+2nd'))) return { cq: 200, mcq: 0, pr: 0 };
    if (isClassNineOrTen) return { cq: 100, mcq: 0, pr: 0 };
    if (!isClassNineOrTen && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 50, mcq: 0, pr: 0 };
    return { cq: 100, mcq: 0, pr: 0 };
  }

  if (lower.includes('ict') || lower.includes('তথ্য') || lower.includes('information') || lower.includes('যোগাযোগ') || lower.includes('আইসিটি')) {
    return isClassNineOrTen ? { cq: 0, mcq: 25, pr: 25 } : { cq: 10, mcq: 15, pr: 25 };
  }

  const isPracticalScience = lower.includes('পদার্থ') || lower.includes('physics') || lower.includes('রসায়ন') || lower.includes('রসায়ন') || lower.includes('chemistry') || lower.includes('জীব') || lower.includes('biology') || lower.includes('উচ্চতর') || lower.includes('higher');
  const isAgriHome = lower.includes('কৃষি') || lower.includes('agriculture') || lower.includes('গার্হস্থ্য') || lower.includes('home science') || lower.includes('home economics');
  const isCA = lower.includes('শারীরিক') || lower.includes('physical') || lower.includes('career') || lower.includes('ক্যারিয়ার') || lower.includes('ক্যারিয়ার') || lower.includes('word') || lower.includes('book') || lower.includes('পড়া') || lower.includes('পড়া') || lower.includes('achievement');

  if (isClassNineOrTen) {
    if (isPracticalScience || isAgriHome) return { cq: 50, mcq: 25, pr: 25 };
    if (isCA) return { cq: 0, mcq: 0, pr: 100 };
  } else {
    if (isPracticalScience) return { cq: 50, mcq: 25, pr: 25 };
    if (isAgriHome) return { cq: 35, mcq: 15, pr: 0 };
    if (isCA) return { cq: 0, mcq: 0, pr: 50 };
    if (lower.includes('ধর্ম') || lower.includes('religion') || lower.includes('islam') || lower.includes('hindu') || lower.includes('ইসলাম') || lower.includes('হিন্দ')) return { cq: 70, mcq: 30, pr: 0 };
  }

  return { cq: 70, mcq: 30, pr: 0 };
};

const computeGrade = (pct, isPassed = false) => {
  // পাস করেছে কিন্তু শতকরা এখনো ৩৩-এর নিচে (round-off, যেমন ৮/২৫ = ৩২%) — সর্বনিম্ন গ্রেড 'D'।
  if (isPassed && pct < 33) pct = 33;
  if (pct >= 80) return 'A+'; if (pct >= 70) return 'A'; if (pct >= 60) return 'A-';
  if (pct >= 50) return 'B'; if (pct >= 40) return 'C'; if (pct >= 33) return 'D';
  return 'F';
};

const computeGpa = (pct, isPassed = false) => {
  if (isPassed && pct < 33) pct = 33;
  if (pct >= 80) return 5.0; if (pct >= 70) return 4.0; if (pct >= 60) return 3.5;
  if (pct >= 50) return 3.0; if (pct >= 40) return 2.0; if (pct >= 33) return 1.0;
  return 0.0;
};

const getGradeFromCgpa = (v) => {
  const val = parseFloat(v);
  if (val >= 5.0) return 'A+'; if (val >= 4.0) return 'A'; if (val >= 3.5) return 'A-';
  if (val >= 3.0) return 'B'; if (val >= 2.0) return 'C'; if (val >= 1.0) return 'D';
  return 'F';
};

const transliterateBnToEn = (text) => {
  if (!text) return "";
  const bnToEnMap = {
    'অ': 'O', 'আ': 'A', 'ই': 'I', 'ঈ': 'I', 'উ': 'U', 'ঊ': 'U', 'ঋ': 'Ri', 'এ': 'E', 'ঐ': 'Oi', 'ও': 'O', 'ঔ': 'Ou',
    'ক': 'K', 'খ': 'Kh', 'গ': 'G', 'ঘ': 'Gh', 'ঙ': 'Ng',
    'চ': 'Ch', 'ছ': 'Chh', 'জ': 'Z', 'ঝ': 'Jh', 'ঞ': 'N',
    'ট': 'T', 'ঠ': 'Th', 'ড': 'D', 'ঢ': 'Dh', 'ণ': 'N',
    'ত': 'T', 'থ': 'Th', 'দ': 'D', 'ধ': 'Dh', 'ন': 'N',
    'প': 'P', 'ফ': 'F', 'ব': 'B', 'ভ': 'V', 'ম': 'M',
    'য': 'J', 'র': 'R', 'ল': 'L', 'শ': 'Sh', 'ষ': 'Sh', 'স': 'S', 'হ': 'H',
    'ড়': 'R', 'ঢ়': 'Rh', 'য়': 'Y', 'ৎ': 'T', 'ং': 'Ng', 'ঃ': 'H', 'ঁ': '',
    'া': 'A', 'ি': 'I', 'ী': 'I', 'ু': 'U', 'ূ': 'U', 'ৃ': 'Ri', 'ে': 'E', 'ৈ': 'Oi', 'ো': 'O', 'ৌ': 'Ou', '্': '', '়': ''
  };

  // Special cases for common name parts
  const specialNames = {
    'মোস্তফা': 'Mostofa', 'মরিয়ম': 'Mariyam', 'ওমর': 'Omor', 'ফারুক': 'Faruk',
    'আক্তার': 'Akter', 'খাতুন': 'Khatun', 'বেগম': 'Begum', 'ইসলাম': 'Islam', 'রহমান': 'Rahman',
    'হৃদয়': 'Hridoy', 'লিটন': 'Liton', 'হোসেন': 'Hossain', 'হোসেন': 'Hossain', 'আশরাফুল': 'Ashraful',
    'আলম': 'Alam', 'কিরন': 'Kiron', 'মজুমদার': 'Mojumdar', 'সর্দার': 'Sardar',
    'ইউসুফ': 'Yousuf', 'ফরহাদ': 'Farhad', 'ফখরুল': 'Fakhrul', 'মিয়া': 'Mia',
    'মিয়াজ': 'Miaj', 'ছায়মা': 'Sayma', 'কর্মকার': 'Karmokar', 'কাজল': 'Kajol',
    'সিয়াম': 'Siam', 'আশ্ররাফুল': 'Ashraful',
    'গাজী': 'Gazi', 'গাজি': 'Gazi', 'মিজী': 'Mizi', 'মিজি': 'Mizi', 'রবিউল': 'Robiul', 'মিজানুর': 'Mizanur',
    'পাটওয়ারী': 'Patwary', 'দক্ষিণ': 'Dakshin', 'প্রধানিয়া': 'Prodhania',
    'মাস্টার বাজার': 'Master Bazar', 'নাজমা': 'Nazma', 'বকাউল': 'Bakaul', 'জুবায়েদ': 'Jubayed',
    'রায়': 'Roy', 'চন্দ্র': 'Chandra', 'প্রা': 'Pra', 'কর্দি': 'kardi',
    'বাজার': 'Bazar', 'সূর্য': 'Surjo', 'খোকন': 'Khokan', 'রাজ্জাক': 'Razzak',
    'রোজিনা': 'Rozina', 'মধ্য হামানকর্দি': 'Moddha Hamankardi', 'তপাদার': 'Tapader',
    'আনোয়ারা': 'Anwara', 'হামানকর্দি': 'Hamankardi', 'দেলোয়ার': 'Delowar',
    'চাঁদপুর': 'Chandpur', 'সদর': 'Sadar', 'শাহাতলী': 'Shahatali', 'শাহতলী': 'Shahatali', 'হামানকর্দ্দি': 'Hamankardi',
    'কাকলী': 'Kakali', 'খানম': 'Khanom', 'চক্রবর্তী': 'Chakraborty', 'অপন': 'Apan'
  };

  let words = text.split(/\s+/);
  let translatedWords = words.map(word => {
    // Separate trailing punctuation for specialNames check
    const punctMatch = word.match(/^([\u0980-\u09FF]+)([,.]?)$/);
    if (punctMatch) {
      const baseWord = punctMatch[1];
      const punct = punctMatch[2];
      if (specialNames[baseWord]) return specialNames[baseWord] + punct;
    }

    if (specialNames[word]) return specialNames[word];

    let result = "";
    for (let i = 0; i < word.length; i++) {
      let char = word[i];
      let nextChar = word[i+1];
      let translated = bnToEnMap[char] || char;

      result += translated;

      // Logic for implicit 'o/a' vowels between consonants
      if (bnToEnMap[char] && !isVowel(char) && nextChar && bnToEnMap[nextChar] && !isVowel(nextChar) && char !== '্') {
        // If current and next are consonants, add an implicit vowel based on common names
        if (char === 'ম' || word === 'ওমর') result += "o";
        else if (i === 0) result += "a";
      }
    }
    return result;
  });

  return translatedWords.join(' ');
};

function isVowel(char) {
  return 'অআইঈউঊঋএঐওঔািীুূৃেৈোৌ'.includes(char);
}

const cleanAndDeduplicateName = (fullName) => {
  if (!fullName) return "N/A";
  const words = String(fullName).split(/\s+/).filter(Boolean);
  const uniqueWords = [];
  const seen = new Set();
  for (const w of words) {
    const cleanW = w.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '');
    const lower = cleanW.toLowerCase();
    const isDuplicate = Array.from(seen).some(seenW => {
      return seenW === lower ||
             (seenW.length > 3 && lower.length > 3 && (seenW.includes(lower) || lower.includes(seenW) || seenW.slice(0, 4) === lower.slice(0, 4)));
    });
    if (!isDuplicate && lower.length > 0) {
      seen.add(lower);
      uniqueWords.push(w);
    }
  }
  return uniqueWords.join(' ');
};

const isRelSubj = (subjName) => /religion|islam|hindu|buddhist|christian|ধর্ম|ইসলাম|হিন্দু|বৌদ্ধ|খ্রিস্ট/i.test(String(subjName));

const ResultCard = memo(({ studentData, results: rawResults, overallResult, examination, school, forceLanguage, translatedData, subjectMarkConfigs = [] }) => {
  const student = useMemo(() => studentData?.student || {}, [studentData]);
  const user = useMemo(() => student?.user || {}, [student]);
  const resolvedSchool = useMemo(() => school || {}, [school]);
  const enableAnnualResult = useMemo(() => {
    if (resolvedSchool?.enable_annual_result) return true;
    if (!Array.isArray(rawResults)) return false;
    return rawResults.some(r =>
      (r.ca_marks !== null && r.ca_marks !== undefined && r.ca_marks !== '' && r.ca_marks !== 0 && r.ca_marks !== '0') ||
      (r.hw_marks !== null && r.hw_marks !== undefined && r.hw_marks !== '' && r.hw_marks !== 0 && r.hw_marks !== '0')
    );
  }, [resolvedSchool, rawResults]);

  const hasCaCcColumns = useMemo(() => {
    if (!Array.isArray(rawResults)) return false;
    return rawResults.some(r =>
      (parseFloat(r.ca_marks) || 0) > 0 || (parseFloat(r.hw_marks) || 0) > 0
    );
  }, [rawResults]);

  const sumStr = (s) => String(s || '').split('+').reduce((acc, v) => acc + (parseFloat(v) || 0), 0);

  const filteredRawResults = useMemo(() => {
    if (!Array.isArray(rawResults)) return [];

    let sorted = [...rawResults].sort((a, b) => (parseInt(b.id) || 0) - (parseInt(a.id) || 0));

    // Filter strictly by examination if examination ID is present
    const examId = (typeof examination === 'object' && examination !== null)
                   ? (examination.id || examination.examination_id || '')
                   : (examination || '');
    if (examId) {
      const filteredByExam = sorted.filter(r => {
        const rExamId = (typeof r.examination === 'object' && r.examination !== null)
                        ? (r.examination.id || r.examination.examination_id || '')
                        : (r.examination || r.examination_id || '');
        return !rExamId || String(rExamId) === String(examId);
      });
      if (filteredByExam.length > 0) {
        sorted = filteredByExam;
      }
    } else if (sorted.length > 0) {
      const examGroups = new Map();
      sorted.forEach(r => {
        const eId = (typeof r.examination === 'object' && r.examination !== null)
                    ? (r.examination.id || r.examination.examination_id || 'default')
                    : (r.examination || r.examination_id || 'default');
        if (!examGroups.has(String(eId))) examGroups.set(String(eId), []);
        examGroups.get(String(eId)).push(r);
      });

      if (examGroups.size > 1) {
        let bestExamId = 'default';
        let maxCount = -1;
        examGroups.forEach((groupArr, eId) => {
          if (groupArr.length > maxCount) {
            maxCount = groupArr.length;
            bestExamId = eId;
          }
        });
        const bestGroup = examGroups.get(bestExamId);
        if (bestGroup && bestGroup.length > 0) {
          sorted = bestGroup;
        }
      }
    }

    // 2. Religion suppression
    const relResults = sorted.filter(r => isRelSubj(r.subject?.name || r.subject_name));
    let suppressedIds = new Set();
    if (relResults.length > 1) {
      const withMarks = relResults.map(r => ({
        sid: String(r.subject?.id || r.subject || r.subject_name),
        total: (parseFloat(r.total_obtained) || (sumStr(r.written_marks)||0) + (sumStr(r.mcq_marks)||0) + (sumStr(r.practical_marks)||0))
      })).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

      if (withMarks.length > 0) {
        const bestRelSubId = withMarks[0].sid;
        relResults.forEach(r => {
          const rid = String(r.subject?.id || r.subject || r.subject_name);
          if (rid !== bestRelSubId) suppressedIds.add(rid);
        });
      } else {
        const islam = relResults.find(r => /islam|ইসলাম/i.test(r.subject?.name || r.subject_name));
        const primaryRel = islam || relResults[0];
        const pid = String(primaryRel.subject?.id || primaryRel.subject || primaryRel.subject_name);
        relResults.forEach(r => {
          const rid = String(r.subject?.id || r.subject || r.subject_name);
          if (rid !== pid) suppressedIds.add(rid);
        });
      }
    }

    return sorted.filter(r => !suppressedIds.has(String(r.subject?.id || r.subject || r.subject_name)));
  }, [rawResults, examination]);

  const shouldSkip = useMemo(() => {
    const fn = (user?.first_name || '').trim();
    const ln = (user?.last_name || '').trim();
    const username = (user?.username || '').trim();
    const fullName = `${fn} ${ln}`.trim().toUpperCase();

    // Only skip if there's absolutely no identifying info or explicitly marked as TC
    const isTC = fullName === 'TC' || fn.toUpperCase() === 'TC' || ln.toUpperCase() === 'TC' || username.toUpperCase() === 'TC';
    return (!fn && !ln && !username) || isTC;
  }, [user]);

  const labels = useMemo(() => ({
    en: {
      reportTitle: "ACADEMIC TRANSCRIPT",
      studentName: "Name of Student",
      fatherName: "Father's Name",
      motherName: "Mother's Name",
      rollNo: "Roll",
      class: "Class",
      section: "Section",
      group: "Group",
      meritPosition: "Merit Position",
      examination: "Examination",
      subjectName: "Name of Subjects",
      letterGrade: "Letter Grade",
      gradePoint: "Grade Point",
      gpa: "GPA",
      total: "TOTAL",
      mainSubjectsTitle: "Name of Subjects",
      optionalSubjectsTitle: "Optional Subject",
      coCurricularTitle: "Continuous Assessment Subjects",
      passed: "✓ PASSED",
      failed: "✗ FAILED",
      classTeacherSig: "Class Teacher",
      guardianSig: "Guardian",
      headmaster: "Head Master",
      examinationTypes: {
        'half_yearly': 'Half Yearly Examination',
        'annual': 'Annual Examination',
        'test': 'Class Test',
        'terminal': 'Terminal Examination',
        'model': 'Model Test',
        'pre_test': 'Pre-Test Examination'
      },
      merit: "Merit",
      totalObtainedMarks: "Total Obtained Marks",
      noOptionalSubject: "No Optional Subject",
      absent: "Absent",
      written: "CQ",
      tutorial: "TUTORIAL"
    },
    bn: {
      reportTitle: "একাডেমিক ট্রান্সক্রিপ্ট",
      studentName: "শিক্ষার্থীর নাম",
      fatherName: "পিতার নাম",
      motherName: "মাতার নাম",
      rollNo: "রোল",
      class: "শ্রেণি",
      section: "শাখা",
      group: "বিভাগ",
      meritPosition: "মেধাক্রম",
      examination: "পরীক্ষা",
      subjectName: "বিষয়ের নাম",
      letterGrade: "লেটার গ্রেড",
      gradePoint: "গ্রেড পয়েন্ট",
      gpa: "জিপিএ",
      total: "মোট",
      mainSubjectsTitle: "বিষয়ের নাম",
      optionalSubjectsTitle: "ঐচ্ছিক বিষয়",
      coCurricularTitle: "ধারাবাহিক মূল্যায়ন বিষয়সমূহ",
      passed: "✓ উত্তীর্ণ",
      failed: "✗ অনুত্তীর্ণ",
      classTeacherSig: "শ্রেণি শিক্ষক",
      guardianSig: "অভিভাবক",
      headmaster: "প্রধান শিক্ষক",
      examinationTypes: {
        'half_yearly': 'অর্ধ-বার্ষিক পরীক্ষা',
        'annual': 'বার্ষিক পরীক্ষা',
        'test': 'ক্লাস টেস্ট',
        'terminal': 'টার্মিনাল পরীক্ষা',
        'model': 'মডেল টেস্ট',
        'pre_test': 'প্রাক-নির্বাচনী পরীক্ষা'
      },
      merit: "মেধাস্থান",
      totalObtainedMarks: "মোট প্রাপ্ত নম্বর",
      noOptionalSubject: "কোনো ঐচ্ছিক বিষয় নেই",
      absent: "অনুপস্থিত",
      written: "লিখিত",
      tutorial: "টিউটোরিয়াল"
    }
  }), []);

  const studentName = useMemo(() => {
    if (forceLanguage === 'en') {
      let fnEn = (user?.first_name_en || '').trim();
      let lnEn = (user?.last_name_en || '').trim();

      // If English names exist, clean and de-duplicate
      if (fnEn || lnEn) {
        return cleanAndDeduplicateName(`${fnEn} ${lnEn}`) || "N/A";
      }
    }

    // Fallback: If English names don't exist, try to transliterate Bangla name
    let fn = (user?.first_name || '').trim();
    let ln = (user?.last_name || '').trim();
    const fullNameBn = `${fn} ${ln}`.trim();

    if (forceLanguage === 'en') {
        return transliterateBnToEn(fullNameBn) || user?.username || "N/A";
    }

    return cleanAndDeduplicateName(fullNameBn) || user?.username || "N/A";
  }, [user, forceLanguage]);

  const schoolName = useMemo(() => {
    if (forceLanguage === 'bn') {
      return (resolvedSchool?.bn_name || resolvedSchool?.name || "BD School");
    }

    let name = resolvedSchool?.name_en || resolvedSchool?.name || "BD School";
    // Always translate to English for Result Card
    const bnToEn = {
      'শ্রীরামপুর': 'SRIRAMPUR', 'ভাটরা': 'BHATRA',
      'উচ্চ বিদ্যালয়': 'HIGH SCHOOL', 'উচ্চ বিদ্যালয়': 'HIGH SCHOOL', 'উচ্চ বিদ্যা লয়': 'HIGH SCHOOL', 'উচ্চ বিদ্যা লয়': 'HIGH SCHOOL',
      'মাধ্যমিক বিদ্যালয়': 'SECONDARY SCHOOL', 'মাধ্যমিক বিদ্যালয়': 'SECONDARY SCHOOL',
      'সরকারি': 'GOVT.', 'সরকারী': 'GOVT.',
      'বালিকা': 'GIRLS', 'বালক': 'BOYS',
      'মাদ্রাসা': 'MADRASAH', 'প্রাথমিক': 'PRIMARY',
      'হামানকর্দ্দি': 'HAMANKARDI', 'হামান কর্দ্দি': 'HAMANKARDI', 'হামা নকর্দ্দি': 'HAMANKARDI', 'পল্লী মঙ্গল': 'POLLI MONGOL',
      'দ্বারকানাথ': 'DWARKANATH', 'হাই স্কুল': 'HIGH SCHOOL', 'হাইস্কুল': 'HIGH SCHOOL', 'ডি.এন.': 'D.N.',
      'বহরিয়া': 'BAHORIA'
    };
    Object.entries(bnToEn).forEach(([bn, en]) => {
      // Escape dots for regex
      const safeBn = bn.replace(/\./g, '\\.');
      name = name.replace(new RegExp(safeBn, 'g'), en);
    });
    return name.toUpperCase();
  }, [resolvedSchool, forceLanguage]);

  const schoolFontSize = useMemo(() => {
    if (!schoolName || schoolName === "N/A") return '48px !important';
    const words = schoolName.split(/\s+/).filter(Boolean).length;
    if (words <= 3) return '48px !important';
    if (words === 4) return '36px !important';
    return '28px !important';
  }, [schoolName]);

  const l = labels[forceLanguage] || labels.en;
  const formatNum = (v) => forceLanguage === 'bn' ? toBn(v) : v;

  const isClassNineOrTen = useMemo(() => {
    try {
      const sources = [student?.classroom?.name, examination?.classroom?.name, examination?.name, student?.classroom?.display_name].filter(Boolean).map(s => String(s).toLowerCase());
      const text = sources.join(' ');
      return CLASS_9_10_REGEX.test(text);
    } catch (_) { return false; }
  }, [student, examination]);

  const inferredGroup = useMemo(() => {
    const stripInv = (s) => String(s || '').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '');
    const clsSources = [
      student?.classroom?.name,
      student?.classroom_name,
      examination?.classroom?.name,
      examination?.classroom_name,
      studentData?.classroom_name,
      studentData?.student?.classroom?.name,
      typeof student?.classroom === 'string' ? student.classroom : ''
    ].filter(Boolean).map(s => stripInv(s).toLowerCase());
    const clsText = clsSources.join(' ');
    const PRIMARY_REGEX = /play|shishu|nursery|প্লে|শিশু|প্রথম|১ম|\bone\b|\b[1-5]\b|দ্বীতিয়|দ্বিতীয়|দ্বিতীয়|২য়|\btwo\b|two|তৃতীয়|তৃতীয়|৩য়|\bthree\b|three|চতুর্থ|৪র্থ|\bfour\b|four|পঞ্চম|৫ম|\bfive\b|five|class\s*[1-5]\b/i;
    if (!isClassNineOrTen && PRIMARY_REGEX.test(clsText)) {
      return 'primary';
    }

    const results = Array.isArray(rawResults) ? rawResults : (studentData?.results || []);
    // Class 6-8 also uses MCQ marks (real MCQ, not a primary tutorial), so the
    // "has MCQ + written<=100 + Bangla" heuristic below MUST NOT classify it as
    // primary. That mistake hid MCQ/PR columns and under-counted Class 6-8 totals.
    const SIX_TO_EIGHT_REGEX = /ষষ্ঠ|six|\b6\b|সপ্তম|seven|\b7\b|অষ্টম|eight|\b8\b/i;
    if (SIX_TO_EIGHT_REGEX.test(clsText)) return '';

    if (!isClassNineOrTen && results.length > 0) {
      const anyMcqTutorial = results.some(r => (parseFloat(r.mcq_marks) || 0) > 0);
      const allWrittenPrimary = results.every(r => {
        const w = parseFloat(r.written_marks);
        return !isFinite(w) || w <= 100;
      });
      const hasBangla = results.some(r => /bangla|বাংলা/.test(String(r.subject?.name || r.subject_name || '')));
      if (anyMcqTutorial && allWrittenPrimary && hasBangla) return 'primary';
    }

    const sources = [
        student?.student_group,
        student?.group,
        studentData?.student_group,
        studentData?.group,
        studentData?.student?.student_group,
        studentData?.student?.group,
        overallResult?.group,
        student?.section_name,
        student?.classroom_name,
        typeof student?.section === 'string' ? student.section : student?.section?.name,
        typeof student?.classroom === 'string' ? student.classroom : student?.classroom?.name,
        studentData?.section_name,
        studentData?.classroom_name,
        examination?.classroom?.name,
        examination?.name
    ];

    for (const src of sources) {
        if (!src) continue;
        const resolved = resolveGroupStr(src);
        if (resolved) {
            return resolved === 'science' ? 'Science'
                 : resolved === 'commerce' ? 'Business Studies'
                 : resolved === 'humanities' ? 'Humanities' : '';
        }
    }

    // Fallback for Class 9-10
    if (isClassNineOrTen && results.length > 0) {
      const countPerGroup = { science: 0, commerce: 0, humanities: 0 };
      results.forEach(r => {
          const w = parseFloat(r.written_marks);
          const m = parseFloat(r.mcq_marks);
          const p = parseFloat(r.practical_marks);
          const tot = parseFloat(r.total_obtained);
          const hasInput = (!isNaN(w) && w > 0) || (!isNaN(m) && m > 0) || (!isNaN(p) && p > 0) || (!isNaN(tot) && tot > 0);
          if (!hasInput) return;

          const rawName = r.subject?.name || r.subject_name || '';
          const parts = String(rawName).includes('/')
              ? String(rawName).split(/\s*\/\s*/).filter(Boolean)
              : [rawName];
          const seen = new Set();
          parts.forEach(pt => {
              const c = classifyPart(pt);
              if (c && !seen.has(c)) { countPerGroup[c] += 1; seen.add(c); }
          });
      });

      const scienceCount = countPerGroup.science;
      const commerceCount = countPerGroup.commerce;
      const humanitiesCount = countPerGroup.humanities;

      if (scienceCount > 0 && scienceCount >= commerceCount && scienceCount >= humanitiesCount) return 'Science';
      if (commerceCount > 0 && commerceCount >= humanitiesCount) return 'Business Studies';
      if (humanitiesCount > 0) return 'Humanities';
    }

    // Ultra-safe fallback: If NOT 9-10, AND has primary-ish marks pattern (any result with mcq_marks tutorial
    // non-zero while practical is zero AND written max is 50 or 100) → treat as primary (the backend primary group uses mcq_marks
    // to store tutorial, whereas 6-8 / 9-10 use mcq_marks as real MCQ and practical is often zero.
    // Primary telltale: 100-based written marks + any tutorial mark for multiple subjects, so if ANY result has mcq > 0
    // and written <= 100, treat as primary (since 6-8 also has mcq but usually in different spec).
    // Additionally: if not 9-10 and not 6-8 matched regex, assume primary (covers all Play/Shishu/1-5 range)
    if (!isClassNineOrTen && PRIMARY_REGEX.test(clsText)) {
      return 'primary';
    }

    return '';
  }, [rawResults, studentData, isClassNineOrTen, student, examination, overallResult]);

  const allRecalculated = useMemo(() => {
    const actualResults = filteredRawResults.length > 0 ? filteredRawResults :
                          (Array.isArray(studentData?.results) ? studentData.results :
                          (Array.isArray(student?.results) ? student.results :
                          (Array.isArray(overallResult?.results) ? overallResult.results : [])));

    if (actualResults.length === 0) return [];

    return actualResults.map(r => {
      const w = sumStr(r.written_marks);
      const m = sumStr(r.mcq_marks);
      const p = sumStr(r.practical_marks);

      const isPrimaryGroup = !isClassNineOrTen && inferredGroup === 'primary';
      const spec = getSubjectMaxima(r.subject?.name || r.subject_name, isClassNineOrTen, inferredGroup, resolvedSchool?.subject_mark_configs || []);

      let totalPossible = spec.cq + spec.mcq + spec.pr || 100;
      let obtained = (w + m + p) > 0 ? (w + m + p) : (parseFloat(r.total_obtained) || 0);

      if (isPrimaryGroup) {
          // PRIMARY written ceiling: 100 for every subject, 50 for drawing (অংকন) - the same
          // maxima the backend uses (results/utils.py + Result.save()). The spec above describes
          // the 6-8 distribution (e.g. Bangla cq 70) and must NOT be used for primary, otherwise a
          // written mark of 49/100 was printed as an 'A' while the database grades it 'C'.
          // The টিউটোরিয়াল (mcq_marks) is deliberately NOT part of totalPossible.
           const primaryName = String(r.subject?.name || r.subject_name || '').toLowerCase();
           // Use the school's configured written maximum; when no config is
           // present this equals the board default (100, or 50 for drawing).
          totalPossible = spec.cq > 0 ? spec.cq : primaryWrittenMax(primaryName);
           obtained = w;
      } else {
          // Ignore any value in a component whose configured maximum is zero
          // (e.g. school 19's Class 9-10 ICT is MCQ 25 + Practical 25 only,
          // so an old written entry must not inflate the total).
          const activeW = spec.cq > 0 ? w : 0;
          const activeM = spec.mcq > 0 ? m : 0;
          const activeP = spec.pr > 0 ? p : 0;
          const activeSum = activeW + activeM + activeP;
          obtained = activeSum > 0 ? activeSum : (parseFloat(r.total_obtained) || 0);
          if (obtained > totalPossible) obtained = totalPossible;
      }

      const isActuallyAbsent = isPrimaryGroup ?
          ((r.written_marks === null || r.written_marks === undefined || String(r.written_marks).trim() === '') && !(parseFloat(r.total_obtained) > 0)) :
          ((r.written_marks === null || r.written_marks === undefined || String(r.written_marks).trim() === '') &&
           (r.mcq_marks === null || r.mcq_marks === undefined || String(r.mcq_marks).trim() === '') &&
           (r.practical_marks === null || r.practical_marks === undefined || String(r.practical_marks).trim() === '') &&
           !(parseFloat(r.total_obtained) > 0));

      const percentage = totalPossible > 0 ? (obtained / totalPossible) * 100 : 0;

      // পাস/ফেল শুধু মোট নম্বরের ৩৩% দিয়েই নির্ধারিত হয় (CQ/MCQ/ব্যবহারিক অংশভিত্তিক শর্ত বাদ)।
      const totPass = isPrimaryGroup ? (w >= Math.round(totalPossible * 0.33 - 0.5)) : (obtained >= Math.round(totalPossible * 0.33 - 0.5));

      let isPassed = !isActuallyAbsent && totPass;
      let shownGrade = isPassed ? computeGrade(percentage, isPassed) : 'F';
      let shownGpa = isPassed ? computeGpa(percentage, isPassed).toFixed(2) : '0.00';
      // Result.save() is authoritative for annual 70%+CA+HW grading. Local raw
      // percentage (e.g. 15+15=30/100) would mark a subject F even though its
      // final total (21 + 10 + 10 = 41) is a pass with GP 2.00. Show the stored
      // grade/GPA/pass flag so Result Card, Class Results and Merit List agree.
      if (r.is_passed !== undefined && r.grade !== undefined && r.gpa !== undefined) {
        isPassed = Boolean(r.is_passed);
        shownGrade = r.grade || shownGrade;
        const serverGpa = Number(r.gpa);
        shownGpa = Number.isFinite(serverGpa) ? serverGpa.toFixed(2) : shownGpa;
      }

      // Subject TOTAL is the sum of only the components enabled by the school
      // config (e.g. written 60 + tutorial 25 is 85 for default primary, but
       // written-only config gives 60). Grade/GPA remain based on written marks
       // for primary, exactly like Result.save().
      const primaryTotal = isPrimaryGroup
        ? ((spec.cq > 0 ? w : 0) + (spec.mcq > 0 ? m : 0) + (spec.pr > 0 ? p : 0))
        : null;
      const subjectTotal = isPrimaryGroup
        ? (primaryTotal > 0 ? primaryTotal : (parseFloat(r.total_obtained) || 0))
        : obtained;
      return { ...r, total_obtained: subjectTotal, display_total: subjectTotal, isActuallyAbsent, total_possible: totalPossible, grade: shownGrade, gpa: shownGpa, is_passed: isPassed, is_optional_detected: isOptionalSubject(r, student, isClassNineOrTen, inferredGroup), spec };
    });
  }, [filteredRawResults, studentData, student, overallResult, isClassNineOrTen, inferredGroup, resolvedSchool]);

  const displayResults = useMemo(() => {
    const resultsMap = new Map();
    const getPaperKey = (nm) => {
      const low = nm.toLowerCase();
      const p = /(১ম|1st|first|প্রথম|\bi\b| 1)/i.test(low) ? '1' :
                /(২য়|২য়|2nd|second|দ্বিতীয়|দ্বিতীয়|\bii\b| 2)/i.test(low) ? '2' : '';
      const b = low.replace(/(১ম|২য়|২য়|1st|2nd|first|second|প্রথম|দ্বিতীয়|দ্বিতীয়|paper|পত্র|\bi\b|\bii\b| 1| 2)/gi, '').replace(/\s*\(.*?\)\s*/g, '').trim();
      return b + (p ? `_p${p}` : '');
    };
    allRecalculated.forEach(r => {
        const name = (r.subject?.name || r.subject_name || '').toLowerCase().trim();

        // Safe normalization logic
        const getNormKey = (nm) => {
            let low = nm.toLowerCase().trim();

            // Force Merge all religion names into one key
            if (low.includes('religion') || low.includes('ধর্ম') || low.includes('islam') || low.includes('hindu') || low.includes('ইসলাম') || low.includes('হিন্দু') || low.includes('buddhist') || low.includes('christian')) {
                return 'religion';
            }

            // Merge Business subjects
            if (low.includes('business') || low.includes('ব্যবসায়') || low.includes('ব্যবসায়') || low.includes('entrepreneurship') || low.includes('উদ্যোগ')) {
                return 'business';
            }

            // Merge Finance subjects
            if (low.includes('finance') || low.includes('ফিন্যান্স')) {
                return 'finance';
            }

            // Merge Accounting subjects
            if (low.includes('accounting') || low.includes('হিসাব')) {
                return 'accounting';
            }

            const partsToRemove = [/continuous assessment/g, /achievement test/g, /ব্যবহারিক/g, /প্রাকটিক্যাল/g, /practical/g, /ধারাবাহিক মূল্যায়ন/g];
            partsToRemove.forEach(p => { low = low.replace(p, ''); });

            // 1. Try exact match in SUB_MAP with original name (preserving parentheses for paper identification)
            for (const [bn, en] of Object.entries(SUB_MAP)) {
                if (low === bn.toLowerCase().trim() || low === en.toLowerCase().trim()) {
                    const base = en.toLowerCase();
                    return isClassNineOrTen ? getPaperKey(low) : base;
                }
            }

            // 2. Cleanup Noise and Parentheses for secondary matching
            const lowCleaned = low.trim().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

            // 3. Try match in SUB_MAP with cleaned name
            for (const [bn, en] of Object.entries(SUB_MAP)) {
                if (lowCleaned === bn.toLowerCase().trim() || lowCleaned === en.toLowerCase().trim()) {
                    const base = en.toLowerCase();
                    return isClassNineOrTen ? getPaperKey(low) : base;
                }
            }

            // 4. Final Fallback (Call getPaperKey on RAW low if Class 9-10 to catch parentheses paper info)
            return isClassNineOrTen ? getPaperKey(low) : lowCleaned;
        };

        const normKey = getNormKey(name);
        if (!normKey) return;
        if (resultsMap.has(normKey)) return;

        // Skip redundant combined records if specific papers exist (Matches Merit List logic)
        const isCombined = !name.match(/(1st|2nd|১ম|২য়|২য়|first|second|প্রথম|দ্বিতীয়|দ্বিতীয়)/i);
        const hasSpecificPapers = allRecalculated.some(x => {
            const xName = (x.subject?.name || x.subject_name || '').toLowerCase();
            return getNormKey(xName).startsWith(normKey.split('_')[0]) && xName.match(/(1st|2nd|১ম|২য়|২য়|first|second|প্রথম|দ্বিতীয়|দ্বিতীয়)/i);
        });
        if (isClassNineOrTen && isCombined && hasSpecificPapers) return;

        if (!resultsMap.has(normKey)) {
            let baseRecord = { ...r };
            // Ensure merged religion is always named "Religion"
            if (normKey === 'religion') {
                baseRecord.subject = { name: 'ধর্ম' };
                baseRecord.subject_name = 'Religion';
            }
            resultsMap.set(normKey, { ...baseRecord,
                sumW: parseFloat(r.written_marks) || 0,
                sumM: parseFloat(r.mcq_marks) || 0,
                sumP: parseFloat(r.practical_marks) || 0,
                anyMarks: !r.isActuallyAbsent
            });
        } else {
            const w2 = parseFloat(r.written_marks) || 0;
            const m2 = parseFloat(r.mcq_marks) || 0;
            const p2 = parseFloat(r.practical_marks) || 0;
            const hasInputCurrent = !r.isActuallyAbsent;

            // Always take the latest entry (newest ID)
            resultsMap.set(normKey, { ...r,
                sumW: w2, sumM: m2, sumP: p2,
                anyMarks: hasInputCurrent,
                total_obtained: parseFloat(r.total_obtained) || (w2 + m2 + p2)
            });
        }
    });
    const cleanResults = Array.from(resultsMap.values());
    let studentGroup = inferredGroup;

    if (isClassNineOrTen && (!studentGroup || studentGroup === '')) {
        let sci = 0, com = 0, hum = 0;
        cleanResults.forEach(r => {
            const name = (r.subject?.name || r.subject_name || '').toLowerCase();
            const w = parseFloat(r.written_marks);
            const m = parseFloat(r.mcq_marks);
            const p = parseFloat(r.practical_marks);
            const tot = parseFloat(r.total_obtained);
            const hasMarks = (!isNaN(w) && w > 0) || (!isNaN(m) && m > 0) || (!isNaN(p) && p > 0) || (!isNaN(tot) && tot > 0);
            if (!hasMarks) return;
            if (/physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব/i.test(name)) sci++;
            else if (/accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i.test(name)) com++;
            else if (/history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি/i.test(name)) hum++;
        });
        if (sci > 0 && sci >= com && sci >= hum) studentGroup = 'Science';
        else if (com > 0 && com >= hum) studentGroup = 'Business Studies';
        else if (hum > 0) studentGroup = 'Humanities';
    }

    const filteredResults = cleanResults.filter(r => {
        const name = (r.subject?.name || r.subject_name || '').toLowerCase();
        // ১. সহ-পাঠ্যক্রম বাদে সাধারণ বিষয়ের ক্ষেত্রে: সহ-পাঠ্যক্রমগুলো সব সময় দেখানো হয়
        if (isCoCurricular(r.subject?.name || r.subject_name, isClassNineOrTen)) return true;

        // ২. গ্রুপ ভিত্তিক সহাবস্থান লজিক: নিজ গ্রুপের বাইরের বিষয়গুলো হাইড করা
        if (isClassNineOrTen) {
            const group = String(studentGroup).toLowerCase();
            const isScienceSub = /physics|chemistry|biology|higher|পদার্থ|রসায়ন|জীব|উচ্চতর/i.test(name);
            const isCommerceSub = /accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i.test(name);
            const isHumanitiesSub = /history|geography|civics|ইতিহাস|ভূগোল|ভুগোল|পৌরনীতি|economics|অর্থনীতি/i.test(name);
            const isBGS = /bgs|bangladesh|global studies|বাংলাদেশ ও বিশ্ব|বিশ্বপরিচয়|বিশ্বপরিচয়/i.test(name);
            const isGeneralScience = /^(science|বিজ্ঞান|general science|সাধারণ বিজ্ঞান)$/i.test(name.trim()) || (name.includes('science') && !isScienceSub && !isCommerceSub && !isBGS);
            const isAgriHomeSub = /agriculture|home|কৃষি|গার্হস্থ্য/i.test(name);
            const isCombined = name.includes('/');

            if (group.includes('science') || group.includes('বিজ্ঞান')) {
                const belongs = isScienceSub || isBGS || isAgriHomeSub || isCombined;
                if ((isCommerceSub || isHumanitiesSub || isGeneralScience) && !belongs) return false;
            } else if (group.includes('commerce') || group.includes('business') || group.includes('ব্যবসায়') || group.includes('ব্যবসায়')) {
                const belongs = isCommerceSub || isGeneralScience || isAgriHomeSub || isCombined;
                if ((isScienceSub || isHumanitiesSub || isBGS) && !belongs) return false;
            } else if (group.includes('arts') || group.includes('humanities') || group.includes('মানবিক')) {
                const belongs = isHumanitiesSub || isGeneralScience || isAgriHomeSub || isCombined;
                if ((isScienceSub || isCommerceSub || isBGS) && !belongs) return false;
            }
        }

        return true;
    });


    let mainResults = filteredResults.filter(r => !isCoCurricular(r.subject?.name || r.subject_name, isClassNineOrTen) && !r.is_optional_detected);
    let optionalResults = filteredResults.filter(r => r.is_optional_detected);

    // For Class 9-10, limit to exactly one optional subject if multiple exist
    if (isClassNineOrTen && optionalResults.length > 0) {
      // 1. Priority: Check student profile assigned optional subject
      const assignedOpt = student?.optional_subject;
      const assignedOptId = String(assignedOpt?.id || assignedOpt || '');
      const assignedOptName = String(assignedOpt?.name || '').toLowerCase();

      const isCommOrHum = studentGroup.includes('commerce') || studentGroup.includes('business') || studentGroup.includes('ব্যবসায়') || studentGroup.includes('ব্যবসায়') || studentGroup.includes('ব্যবসা') || studentGroup.includes('arts') || studentGroup.includes('humanities') || studentGroup.includes('মানবিক');

      let primary = optionalResults.find(r => {
        const matchesId = assignedOptId && String(r.subject?.id || r.subject) === assignedOptId;
        const matchesName = assignedOptName && (r.subject?.name || r.subject_name || '').toLowerCase().includes(assignedOptName);
        if (!matchesId && !matchesName) return false;

        // Guard: An assigned Higher Math for Commerce/Humanities is INVALID if student has 0 marks in it
        const isHM = /higher|উচ্চতর/i.test(r.subject?.name || r.subject_name || '');
        const hasMarks = !r.isActuallyAbsent && (parseFloat(r.total_obtained) > 0 || (parseFloat(r.written_marks)||0) > 0);
        if (isCommOrHum && isHM && !hasMarks) return false;

        return true;
      });

      // 2. Fallback: If no valid assignment matches, pick optional subject WITH ACTUAL MARKS (>0)
      if (!primary) {
        const withMarks = optionalResults.filter(r => !r.isActuallyAbsent && (
          parseFloat(r.total_obtained) > 0 || (parseFloat(r.written_marks)||0) > 0 || (parseFloat(r.mcq_marks)||0) > 0 || (parseFloat(r.practical_marks)||0) > 0
        ));
        if (withMarks.length > 0) {
          if (isCommOrHum) {
            primary = withMarks.find(r => /agriculture|home|কৃষি|গার্হস্থ্য/i.test(r.subject?.name || r.subject_name || '')) || withMarks.filter(r => !/higher|উচ্চতর/i.test(r.subject?.name || r.subject_name || ''))[0];
          } else {
            primary = withMarks.find(r => /higher|উচ্চতর/i.test(r.subject?.name || r.subject_name || '')) || withMarks[0];
          }
        }
      }

      if (primary) {
        optionalResults = [primary];
      } else {
        optionalResults = [];
      }
    }

    if (isClassNineOrTen && optionalResults.length === 0 && student?.optional_subject) {
      const assignedOpt = student.optional_subject;
      const optName = typeof assignedOpt === 'object' ? (assignedOpt.name || 'Agriculture') : 'Agriculture';
      const optId = typeof assignedOpt === 'object' ? assignedOpt.id : assignedOpt;

      const groupStr = String(studentGroup).toLowerCase();
      const isCommOrHum = groupStr.includes('commerce') || groupStr.includes('business') || groupStr.includes('ব্যবসায়') || groupStr.includes('ব্যবসায়') || groupStr.includes('ব্যবসা') || groupStr.includes('arts') || groupStr.includes('humanities') || groupStr.includes('মানবিক');
      const isHM = /higher|উচ্চতর/i.test(optName);

      if (!(isCommOrHum && isHM)) {
        optionalResults = [{
          id: `assigned-opt-missing-${optId}`,
          subject: typeof assignedOpt === 'object' ? assignedOpt : { id: optId, name: optName },
          subject_name: optName,
          written_marks: null,
          mcq_marks: null,
          practical_marks: null,
          total_obtained: 0,
          grade: 'F',
          gpa: '0.00',
          is_passed: false,
          isActuallyAbsent: true,
          total_marks: 100,
          is_optional_detected: true
        }];
      }
    }

    let coCurricularResults = filteredResults.filter(r => isCoCurricular(r.subject?.name || r.subject_name, isClassNineOrTen));
    const buildResultSet = () => {
      const merged = [];
      const handledSubjectIds = new Set();

      // বাংলা ও ইংরেজি ১ম+২য় পত্র থাকলে সব শ্রেণিতেই এক ইউনিটে (একসাথে) দেখানো ও পাশ-ফেল বিচার হয়।
      // শুধু এক পত্র/একক বিষয় (যেমন প্রাথমিকের বাংলা) হলে merge ছাড়া আগের মতোই থাকে।
      const hasTwoPapers = (list) => list.length > 1 || list.some(r => /১ম|২য়|২য়|1st|2nd|first|second|প্রথম|দ্বিতীয়|দ্বিতীয়/i.test(String(r.subject?.name || r.subject_name || '')));
      const isBanglaName = (sname) => (sname.includes('বাংলা') || sname.includes('bangla')) && !sname.includes('বাংলাদেশ') && !sname.includes('দেশ') && !sname.includes('bgs');
      const isEnglishName = (sname) => sname.includes('english') || sname.includes('ইংরেজি') || sname.includes('ইংরেজী');
      const markHandledByTest = (test) => {
        mainResults.forEach(r => {
          const sname = (r.subject?.name || r.subject_name || '').toLowerCase().trim();
          if (!test(sname)) return;
          const sid = r.subject?.id || r.subject;
          if (sid) handledSubjectIds.add(String(sid));
          if (sname) handledSubjectIds.add(sname);
        });
      };

      const getPaperNum = (nm) => {
        const low = String(nm || '').toLowerCase();
        if (/(১ম|1st|first|প্রথম|\bi\b| 1)/i.test(low)) return 1;
        if (/(২য়|২য়|2nd|second|দ্বিতীয়|দ্বিতীয়|\bii\b| 2)/i.test(low)) return 2;
        return 1;
      };

      const papers = {
        bangla: (() => {
            const list = mainResults.filter(r => {
                const subjLower = String(r.subject?.name || r.subject_name || '').toLowerCase();
                return (subjLower.includes('বাংলা') || subjLower.includes('bangla')) && !subjLower.includes('বাংলাদেশ') && !subjLower.includes('দেশ') && !subjLower.includes('bgs');
            });
            const paperMap = new Map();
            list.forEach(r => {
                const pNum = getPaperNum(r.subject?.name || r.subject_name);
                const existing = paperMap.get(pNum);
                if (!existing || (parseFloat(r.total_obtained) || 0) > (parseFloat(existing.total_obtained) || 0)) {
                    paperMap.set(pNum, r);
                }
            });
            return Array.from(paperMap.values()).sort((a, b) => getPaperNum(a.subject?.name || a.subject_name) - getPaperNum(b.subject?.name || b.subject_name)).slice(0, 2);
        })(),
        english: (() => {
            const list = mainResults.filter(r => {
                const subjLower = String(r.subject?.name || r.subject_name || '').toLowerCase();
                return subjLower.includes('english') || subjLower.includes('ইংরেজি') || subjLower.includes('ইংরেজী');
            });
            const paperMap = new Map();
            list.forEach(r => {
                const pNum = getPaperNum(r.subject?.name || r.subject_name);
                const existing = paperMap.get(pNum);
                if (!existing || (parseFloat(r.total_obtained) || 0) > (parseFloat(existing.total_obtained) || 0)) {
                    paperMap.set(pNum, r);
                }
            });
            return Array.from(paperMap.values()).sort((a, b) => getPaperNum(a.subject?.name || a.subject_name) - getPaperNum(b.subject?.name || b.subject_name)).slice(0, 2);
        })()
      };

      const getMergedPassStatus = (paperList, totPossible) => {
        const anyMarks = paperList.some(r => !r.isActuallyAbsent);
        if (!anyMarks) return false;

        const sumObtained = paperList.reduce((s, r) => s + (parseFloat(r.total_obtained) || 0), 0);
        // সব শ্রেণিতে একই নিয়ম: দুই পত্রের সম্মিলিত মোট নম্বর যৌথ সর্বোচ্চের ৩৩% হলেই দুই পত্রই পাশ,
        // নাহলে দুই পত্রই ফেল (CQ/MCQ/practical আলাদা করে পাশ-ফেল হয় না)।
        const totPass = sumObtained >= Math.round(totPossible * 0.33 - 0.5);
        return totPass;
      };

      if (hasTwoPapers(papers.bangla)) {
        markHandledByTest(isBanglaName);
        const sumObtained = papers.bangla.reduce((s, r) => s + r.total_obtained, 0);
        const totalPossible = papers.bangla.length > 1 ? papers.bangla.reduce((s, r) => s + r.total_possible, 0) : (papers.bangla[0]?.total_possible || 100);
        const anyMarks = papers.bangla.some(r => !r.isActuallyAbsent);
        const allPassed = getMergedPassStatus(papers.bangla, totalPossible);

        const sumCa = papers.bangla.reduce((s, r) => s + (parseFloat(r.ca_marks) || 0), 0);
        const anyCa = papers.bangla.some(r => r.ca_marks !== null && r.ca_marks !== undefined && r.ca_marks !== '' && r.ca_marks !== '--');
        const caVal = anyCa ? sumCa : null;

        const sumHw = papers.bangla.reduce((s, r) => s + (parseFloat(r.hw_marks) || 0), 0);
        const anyHw = papers.bangla.some(r => r.hw_marks !== null && r.hw_marks !== undefined && r.hw_marks !== '' && r.hw_marks !== '--');
        const hwVal = anyHw ? sumHw : null;

        merged.push({ id: 'merged-bangla', subject: { name: 'Bangla (1st+2nd)' }, written_marks: anyMarks ? papers.bangla.map(r => (r.written_marks !== null && r.written_marks !== '') ? r.written_marks : '0').join('+') : null, mcq_marks: anyMarks ? papers.bangla.map(r => (r.mcq_marks !== null && r.mcq_marks !== '') ? r.mcq_marks : '0').join('+') : null, practical_marks: '--', ca_marks: caVal, hw_marks: hwVal, total_obtained: sumObtained, display_total: anyMarks ? Math.round(sumObtained) : null, total_possible: totalPossible, grade: allPassed ? computeGrade((sumObtained/totalPossible)*100, allPassed) : 'F', gpa: allPassed ? computeGpa((sumObtained/totalPossible)*100, allPassed).toFixed(2) : '0.00', is_passed: allPassed, spec: { cq: 1, mcq: 1, pr: 0 }, isActuallyAbsent: !anyMarks });
      }
      if (hasTwoPapers(papers.english)) {
        markHandledByTest(isEnglishName);
        const sumObtained = papers.english.reduce((s, r) => s + r.total_obtained, 0);
        const totalPossible = papers.english.length > 1 ? papers.english.reduce((s, r) => s + r.total_possible, 0) : (papers.english[0]?.total_possible || 100);
        const anyMarks = papers.english.some(r => !r.isActuallyAbsent);
        const allPassed = getMergedPassStatus(papers.english, totalPossible);

        const sumCa = papers.english.reduce((s, r) => s + (parseFloat(r.ca_marks) || 0), 0);
        const anyCa = papers.english.some(r => r.ca_marks !== null && r.ca_marks !== undefined && r.ca_marks !== '' && r.ca_marks !== '--');
        const caVal = anyCa ? sumCa : null;

        const sumHw = papers.english.reduce((s, r) => s + (parseFloat(r.hw_marks) || 0), 0);
        const anyHw = papers.english.some(r => r.hw_marks !== null && r.hw_marks !== undefined && r.hw_marks !== '' && r.hw_marks !== '--');
        const hwVal = anyHw ? sumHw : null;

        merged.push({ id: 'merged-english', subject: { name: 'English (1st+2nd)' }, written_marks: anyMarks ? papers.english.map(r => (r.written_marks !== null && r.written_marks !== '') ? r.written_marks : '0').join('+') : null, mcq_marks: anyMarks ? papers.english.map(r => (r.mcq_marks !== null && r.mcq_marks !== '') ? r.mcq_marks : '0').join('+') : null, practical_marks: '--', ca_marks: caVal, hw_marks: hwVal, total_obtained: sumObtained, display_total: anyMarks ? Math.round(sumObtained) : null, total_possible: totalPossible, grade: allPassed ? computeGrade((sumObtained/totalPossible)*100, allPassed) : 'F', gpa: allPassed ? computeGpa((sumObtained/totalPossible)*100, allPassed).toFixed(2) : '0.00', is_passed: allPassed, spec: { cq: 1, mcq: 0, pr: 0 }, isActuallyAbsent: !anyMarks });
      }
      mainResults.forEach(r => {
          const sid = r.subject?.id || r.subject;
          const sname = (r.subject?.name || r.subject_name || '').toLowerCase().trim();
          if (!handledSubjectIds.has(String(sid)) && !handledSubjectIds.has(sname)) merged.push(r);
      });
      return { main: sortSubjectsByOrder(merged, allRecalculated, studentGroup), optional: sortSubjectsByOrder(optionalResults, allRecalculated, studentGroup), coCurricular: sortSubjectsByOrder(coCurricularResults, allRecalculated, studentGroup) };
    };
    return buildResultSet();
  }, [allRecalculated, isClassNineOrTen, student, inferredGroup]);

  const isPrimary = useMemo(() => {
    return !isClassNineOrTen && inferredGroup === 'primary';
  }, [inferredGroup, isClassNineOrTen]);

  const isFirstGrade = useMemo(() => {
    const classText = [
      student?.classroom?.name,
      student?.classroom_name,
      examination?.classroom?.name,
      typeof student?.classroom === 'string' ? student.classroom : '',
    ].filter(Boolean).map(s => String(s).toLowerCase()).join(' ');
    return /প্রথম|১ম|\bfirst\b|\bone\b|class\s*[-:]?\s*1\b|শ্রেণি\s*[-:]?\s*1\b/i.test(classText);
  }, [student, examination]);

  const displayMainSubjects = useMemo(() => {
    // First grade has no Religion subject; its blank legacy result row must
    // not create a phantom "Religion — absent" line on the card.
    return isFirstGrade
      ? displayResults.main.filter(r => !isRelSubj(r.subject?.name || r.subject_name))
      : displayResults.main;
  }, [displayResults.main, isFirstGrade]);

  const primaryTotals = useMemo(() => {
    if (!isPrimary) return null;
    let writtenSum = 0;
    let totalSum = 0;
    displayMainSubjects.forEach(r => {
      writtenSum += (parseFloat(r.written_marks) || 0);
      totalSum += (parseFloat(r.total_obtained) || 0);
    });
    return {
      written: Math.round(writtenSum),
      grandTotal: Math.round(totalSum)
    };
  }, [displayMainSubjects, isPrimary]);

  const finalSummary = useMemo(() => {
    // All screens (Class Results, Merit List, Result Card) must show the SAME
    // stored overall result. Do not rebuild CGPA here for primary: that made
    // the card disagree with the merit list after school-specific configs.
    if (overallResult && (overallResult.total_marks_obtained !== undefined || overallResult.totalObtained !== undefined)) {
      const obt = parseFloat(overallResult.total_marks_obtained ?? overallResult.totalObtained ?? 0);
      const poss = parseFloat(overallResult.total_marks_possible ?? overallResult.totalPossible ?? (displayResults.main.length * 100));
      const cg = Number(overallResult.cgpa ?? overallResult.gpa ?? 0) || 0;
      const passed = overallResult.is_passed === true;
      return {
        obtained: Math.round(obt),
        possible: Math.round(poss),
        cgpa: cg.toFixed(2),
        isPassed: passed,
        grade: passed ? (overallResult.grade || getGradeFromCgpa(cg)) : 'F'
      };
    }

    let totalObtained = 0, totalPossible = 0, sumGpa = 0, count = 0, hasFail = overallResult?.failed_subjects_count > 0;
    displayResults.main.forEach(r => {
      totalObtained += r.total_obtained; totalPossible += r.total_possible;
      const gpa = parseFloat(r.gpa);
      const isAbsent = r.isActuallyAbsent === true;
      const hasMarks = (parseFloat(r.total_obtained) || 0) > 0 ||
                       (parseFloat(r.written_marks) || 0) > 0 ||
                       (parseFloat(r.mcq_marks) || 0) > 0 ||
                       (parseFloat(r.practical_marks) || 0) > 0;
      if (isAbsent) { hasFail = true; sumGpa += 0; count++; return; }
      if (!Number.isFinite(gpa)) return;
      if (r.neverFail) { sumGpa += gpa; count++; return; } if (gpa <= 0) { hasFail = true; sumGpa += 0; count++; return; }
      sumGpa += gpa; count++;
    });
    const opt = displayResults.optional[0];
    let bonus = 0;
    if (opt) {
      const optGpa = parseFloat(opt.gpa);
      bonus = Math.max(0, optGpa - 2.0);
      const optObtained = opt.total_obtained;
      const optThreshold = opt.total_possible * 0.4;
      if (optObtained > optThreshold) totalObtained += (optObtained - optThreshold);
    }
    const cgpa = (count > 0 && !hasFail) ? Math.min(5.0, (sumGpa + bonus) / count) : 0;
    const finalCgpaStr = cgpa.toFixed(2);
    return { obtained: Math.round(totalObtained), possible: Math.round(totalPossible), cgpa: finalCgpaStr, isPassed: !hasFail && count > 0, grade: getGradeFromCgpa(finalCgpaStr) };
  }, [displayResults.main, displayResults.optional, overallResult, inferredGroup, isClassNineOrTen]);

  const cleanClassName = useMemo(() => {
    let name = (student?.classroom?.name || '');
    if (forceLanguage === 'en') {
        Object.keys(BN_TO_EN_CLASS_MAP).forEach(key => { name = name.replace(new RegExp(key, 'gi'), BN_TO_EN_CLASS_MAP[key]); });
        name = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
        Object.keys(ORD_MAP).forEach(key => { name = name.replace(new RegExp(key, 'gi'), ORD_MAP[key]); });
    } else {
        // For Bangla, try to keep it Bangla
        const EN_TO_BN_CLASS_MAP = Object.fromEntries(Object.entries(BN_TO_EN_CLASS_MAP).map(([k, v]) => [v.toLowerCase(), k]).filter(([k,v]) => k));
        const lower = name.toLowerCase();
        name = EN_TO_BN_CLASS_MAP[lower] || name;
    }
    return name || 'N/A';
  }, [student, forceLanguage]);

  const displaySection = useMemo(() => {
    let sec = String(student?.section?.name || '').trim();
    if (forceLanguage === 'en') {
        return SEC_MAP[sec] || sec;
    } else {
        const REVERSE_SEC_MAP = Object.fromEntries(Object.entries(SEC_MAP).map(([k, v]) => [v.toLowerCase(), k]));
        return REVERSE_SEC_MAP[sec.toLowerCase()] || sec;
    }
  }, [student, forceLanguage]);

  const formatMark = (val) => {
    if (val === null || val === undefined || val === '' || val === '--') {
      return <span style={{ color: 'red', fontWeight: 'normal' }}>{l.absent}</span>;
    }
    const clean = (v) => {
      const nV = parseFloat(v);
      if (isNaN(nV)) return v;
      return nV % 1 === 0 ? String(Math.round(nV)) : nV.toFixed(2);
    };
    const sVal = String(val);
    if (sVal.includes('+')) {
      return formatNum(sVal.split('+').map(clean).join('+'));
    }
    return formatNum(clean(sVal));
  };

  const scaleCAMark = (rawCaVal, isCombinedPaper = false) => {
    if (rawCaVal === null || rawCaVal === undefined || rawCaVal === '' || rawCaVal === '--') return null;
    const num = parseFloat(rawCaVal);
    if (isNaN(num)) return null;

    const targetMax = isCombinedPaper ? 40 : 20;
    if (num <= targetMax) return Math.round(num);

    let examMax = 100;
    if (isCombinedPaper) {
      examMax = num > 100 ? 200 : 100;
    } else {
      examMax = num > 50 ? 100 : (num > 20 ? 50 : 20);
    }

    return Math.round((num / examMax) * targetMax);
  };

  const scaleCCMark = (rawCcVal, isCombinedPaper = false) => {
    if (rawCcVal === null || rawCcVal === undefined || rawCcVal === '' || rawCcVal === '--') return null;
    const num = parseFloat(rawCcVal);
    if (isNaN(num)) return null;

    const targetMax = isCombinedPaper ? 20 : 10;
    if (num <= targetMax) return Math.round(num);

    let examMax = 50;
    if (isCombinedPaper) {
      examMax = num > 50 ? 100 : (num > 20 ? 50 : 20);
    } else {
      examMax = num > 20 ? 50 : (num > 10 ? 20 : 10);
    }

    return Math.round((num / examMax) * targetMax);
  };
  const displayGroup = useMemo(() => {
    const g = String(inferredGroup).toLowerCase();
    if (forceLanguage === 'en') {
        if (g.includes('science') || g.includes('বিজ্ঞান')) return 'Science';
        if (g.includes('arts') || g.includes('humanities') || g.includes('মানবিক')) return 'Humanities';
        if (g.includes('commerce') || g.includes('business') || g.includes('ব্যবসায়') || g.includes('ব্যবসা') || g.includes('ব্যবসায়')) return 'Business Studies';
        return displaySection;
    } else {
        if (g.includes('science') || g.includes('বিজ্ঞান')) return 'বিজ্ঞান';
        if (g.includes('arts') || g.includes('humanities') || g.includes('মানবিক')) return 'মানবিক';
        if (g.includes('commerce') || g.includes('business') || g.includes('ব্যবসায়') || g.includes('ব্যবসা') || g.includes('ব্যবসায়')) return 'ব্যবসায় শিক্ষা';
        return displaySection;
    }
  }, [inferredGroup, forceLanguage, displaySection]);

  const studentPhotoUrl = getMediaUrl(user?.photo || user?.photo_url);
  const logoUrl = getMediaUrl(resolvedSchool?.logo || fallbackLogo);

  const displayExam = useMemo(() => {
    const rawYear = examination?.academic_year || examination?.year || new Date().getFullYear();
    const year = forceLanguage === 'bn' ? toBn(String(rawYear)) : String(rawYear);
    let name = examination?.name || examination?.exam_name || '';
    const exType = examination?.exam_type;

    if (!name && exType) {
        name = l.examinationTypes?.[exType] || exType;
    }

    if (!name) {
        name = forceLanguage === 'bn' ? 'অর্ধ-বার্ষিক পরীক্ষা' : 'Half Yearly Examination';
    }

    const nameMapEn = {
      'প্রাক-নির্বাচনী': 'Pre-Test Examination',
      'প্রাক-নির্বাচনী পরীক্ষা': 'Pre-Test Examination',
      'নির্বাচনী': 'Test Examination',
      'নির্বাচনী পরীক্ষা': 'Test Examination',
      'নির্বাচনী Examination': 'Test Examination',
      'অর্ধ-বার্ষিক': 'Half Yearly Examination',
      'বার্ষিক': 'Annual Examination',
      'দ্বিতীয় প্রান্তিক': 'Second Term Examination',
      'দ্বিতীয় প্রান্তিক': 'Second Term Examination',
      'প্রথম প্রান্তিক': 'First Term Examination',
      'বার্ষিক পরীক্ষা': 'Annual Examination',
      'অর্ধ-বার্ষিক পরীক্ষা': 'Half Yearly Examination',
      'টার্মিনাল পরীক্ষা': 'Terminal Examination',
      'মডেল টেস্ট': 'Model Test'
    };
    const nameMapBn = { 'Pre-Test': 'প্রাক-নির্বাচনী পরীক্ষা', 'Pre-Test Examination': 'প্রাক-নির্বাচনী পরীক্ষা', 'Test': 'নির্বাচনী (টেস্ট) পরীক্ষা', 'Half Yearly': 'অর্ধ-বার্ষিক পরীক্ষা', 'Annual': 'বার্ষিক পরীক্ষা' };

    if (forceLanguage === 'bn' && nameMapBn[name]) name = nameMapBn[name];
    if (forceLanguage === 'en') {
      if (nameMapEn[name]) {
        name = nameMapEn[name];
      } else {
        name = name
          .replace(/প্রাক[-_\s]?নির্বাচনী/gi, 'Pre-Test')
          .replace(/দ্বিতীয়|দ্বিতীয়/gi, 'Second')
          .replace(/প্রথম/gi, 'First')
          .replace(/প্রান্তিক/gi, 'Term')
          .replace(/অর্ধ[-_\s]?বার্ষিক/gi, 'Half Yearly')
          .replace(/বার্ষিক/gi, 'Annual')
          .replace(/নির্বাচনী/gi, 'Test')
          .replace(/পরীক্ষা/gi, 'Examination')
          .replace(/টার্মিনাল/gi, 'Terminal')
          .replace(/মডেল টেস্ট/gi, 'Model Test');
      }
    }

    if (name && year && !name.includes(year)) return `${name} - ${year}`;
    return name || year;
  }, [examination, l.examinationTypes, forceLanguage]);

  const displayAttendance = useMemo(() => {
    const summary = studentData?.attendance_summary;
    if (!summary || !summary.monthly_data) return summary ? { present: summary.total_present, absent: summary.total_absent } : null;

    const manualWorkingDays = { 1: 21, 2: 9, 3: 3, 4: 17, 5: 15, 6: 18, 7: 22, 8: 22, 9: 22, 10: 22, 11: 22, 12: 22 };

    const isHalfYearly = examination?.exam_type === 'half_yearly' ||
                        /half|অর্ধ/i.test(String(examination?.name || ''));

    let pSum = 0;
    let totalWorkDays = 0;

    // Determine which months to count
    const endMonth = isHalfYearly ? 6 : 12;

    for (let m = 1; m <= endMonth; m++) {
      const mData = summary.monthly_data[m] || summary.monthly_data[String(m)];
      // Only count months that have a non-empty presence input
      if (mData && mData.present !== '' && mData.present !== undefined && mData.present !== null) {
        const pVal = (parseInt(mData.present, 10) || 0);
        pSum += pVal;
        totalWorkDays += (manualWorkingDays[m] || 0);
      }
    }

    // Absence = Total Work Days in period - Total Presence
    const absent = Math.max(0, totalWorkDays - pSum);

    return { present: pSum, absent: absent };
  }, [studentData, examination]);

  if (shouldSkip) return null;

  const safeStudentName = (studentName || "N/A").toUpperCase();
  const safeFatherName = cleanAndDeduplicateName(forceLanguage === 'en' ? (student?.father_name_en || student?.father_name || "N/A") : (student?.father_name || student?.father_name_en || "N/A")).toUpperCase();
  const safeMotherName = cleanAndDeduplicateName(forceLanguage === 'en' ? (student?.mother_name_en || student?.mother_name || "N/A") : (student?.mother_name || student?.mother_name_en || "N/A")).toUpperCase();

  const translateSubject = (name) => {
    if (!name) return "";
    const nameStr = String(name);
    const _resolved = getEffectiveSubjectForGroup(nameStr, inferredGroup);

    if (_resolved === 'Bangla (1st+2nd)' || nameStr === 'Bangla (1st+2nd)') return forceLanguage === 'bn' ? 'বাংলা (১ম+২য়)' : 'Bangla (1st+2nd)';
    if (_resolved === 'English (1st+2nd)' || nameStr === 'English (1st+2nd)') return forceLanguage === 'bn' ? 'ইংরেজি (১ম+২য়)' : 'English (1st+2nd)';
    if (_resolved === 'Religion' || nameStr === 'Religion') return forceLanguage === 'bn' ? 'ধর্ম' : 'Religion';

    // (group-aware resolution via _resolved handles combined names)

    if (forceLanguage === 'en') {
      // 1. Normalize and Deep Clean (group-aware via _resolved)
      const _src = (_resolved && _resolved.trim()) ? _resolved : nameStr;
      const clean = _src
        .replace(/[\u200b-\u200d\ufeff\u00a0]/g, '') // Remove invisible characters
        .replace(/\s*\(.*?\)\s*/g, ' ')             // Remove parentheses and content
        .replace(/\s+/g, ' ')                        // Normalize spaces
        .trim();

      // 2. Exact Map Check (High Priority)
      if (SUB_MAP[clean]) return SUB_MAP[clean];

      // 3. Special Compound Subject Protection (Accounting, Home Science, Science/BGS, etc.)
      const low = clean.toLowerCase();
      // Combined Science & BGS check
      if (low.includes('/') && (low.includes('science') || low.includes('বিজ্ঞান')) && (low.includes('bgs') || low.includes('বাংলাদেশ') || low.includes('বিজিএস'))) {
        return 'Science & BGS';
      }
      // Accounting check: if it has "হিসাব" AND ("বিজ্ঞান" OR "science" OR "studies")
      if ((low.includes('হিসাব') || low.includes('account')) &&
          (low.includes('বিজ্ঞান') || low.includes('science') || low.includes('studies'))) {
        return 'Accounting';
      }

      // Home Science / Agriculture check
      if (low.includes('agriculture') || low.includes('কৃষি')) return forceLanguage === 'bn' ? 'কৃষি শিক্ষা' : 'Agriculture';
      if (low.includes('home science') || low.includes('গার্হস্থ্য')) return forceLanguage === 'bn' ? 'গার্হস্থ্য বিজ্ঞান' : 'Home Science';

      // Business Entrepreneurship/Studies
      if ((low.includes('ব্যবসায়') || low.includes('ব্যবসায়') || low.includes('business')) &&
          (low.includes('উদ্যোগ') || low.includes('entrepreneurship'))) {
        return 'Business Entrepreneurship';
      }
      if ((low.includes('ব্যবসায়') || low.includes('ব্যবসায়') || low.includes('business')) &&
          (low.includes('শিক্ষা') || low.includes('studies'))) {
        return 'Business Studies';
      }

      if (low.includes('ফিন্যান্স') || low.includes('finance')) return 'Finance & Banking';
      if (low.includes('পৌরনীতি') || low.includes('civics')) return 'Civics & Citizenship';
      if (low.includes('ভূগোল') || low.includes('geography')) return 'Geography & Environment';
      if (low.includes('অর্থনীতি') || low.includes('economics')) return 'Economics';
      if (low.includes('ইতিহাস') || low.includes('history')) return 'History';

      let sName = clean;

      // 4. Paper/Part Translation
      sName = sName.replace(BN_TO_EN_PAPER_REGEX_1, ' 1st Paper').replace(BN_TO_EN_PAPER_REGEX_2, ' 2nd Paper');

      // 5. Basic Word Translation
      sName = sName.replace(/বাংলা(?!দেশ)/g, 'Bangla')
                   .replace(/বাংলাদেশ/g, 'Bangladesh')
                   .replace(/ইংরেজি/g, 'English')
                   .replace(/ইংরেজী/g, 'English')
                   .replace(/পদার্থ/g, 'Physics')
                   .replace(/রসায়ন|রসায়ন/g, 'Chemistry')
                   .replace(/জীববিজ্ঞান|জীব বিজ্ঞান/g, 'Biology')
                   .replace(/গণিত/g, 'Mathematics')
                   .replace(/ধর্ম/g, 'Religion')
                   .replace(/বিজ্ঞান/g, 'Science');

      // 6. Post-translation cleanup (Remove double spaces and fix double "Paper")
      sName = sName.replace(/\s+/g, ' ').replace(/Paper\s*Paper/gi, 'Paper').trim();

      // Standalone "বিজ্ঞান" replacement (safely)
      if (sName === 'বিজ্ঞান' || sName === 'সাধারণ বিজ্ঞান') return 'Science';

      return sName;
    }
    else if (forceLanguage === 'bn') {
      let sName = (_resolved && _resolved.trim()) ? _resolved : name;
      const lowName = String(sName).toLowerCase();
      if (lowName.includes('agriculture') || lowName.includes('home science') || lowName.includes('কৃষি') || lowName.includes('গার্হস্থ্য')) {
        return 'কৃষি / গার্হস্থ্য বিজ্ঞান';
      }

      const entries = Object.entries(SUB_MAP);
      for (const [bn, en] of entries) {
        if (String(sName).toLowerCase() === String(en).toLowerCase() || String(sName).toLowerCase() === String(bn).toLowerCase()) {
          sName = bn;
          break;
        }
        if (String(sName).toLowerCase().includes(en.toLowerCase()) && en.length > 5) {
          sName = bn;
          break;
        }
      }
      if (typeof sName === 'string') {
        sName = sName.replace(/1st Paper/gi, '১ম পত্র').replace(/2nd Paper/gi, '২য় পত্র');
        sName = sName.replace(/1st/gi, '১ম').replace(/2nd/gi, '২য়');
        sName = sName.replace(/Bangla/gi, 'বাংলা').replace(/English/gi, 'ইংরেজি');
      }
      return sName;
    }
    return name;
  };

  return (
    <Box className="result-card-container" sx={{
      width: '200mm', height: '286mm', mx: 'auto', bgcolor: '#fff4e5', position: 'relative',
      boxSizing: 'border-box', overflow: 'visible',
      boxShadow: 'none !important', filter: 'none !important', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact',
      borderWidth: '25px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      borderImage: `${SVG_BORDER} 25 25 25 25 round`,
      transition: 'none !important',
      '& *': { transition: 'none !important' },
      '&::after': { content: '""', position: 'absolute', top: '0px', left: '0px', right: '0px', bottom: '0px', border: '1.5px solid #000', pointerEvents: 'none', zIndex: 15 },
      '@media print': {
        margin: 'auto !important',
        paddingTop: '0mm !important',
        bgcolor: '#fff4e5 !important',
        height: '282mm !important',
        width: '196mm !important',
        maxWidth: '196mm !important',
        maxHeight: '282mm !important',
        boxShadow: 'none !important',
        filter: 'none !important',
        position: 'relative !important',
        left: 'auto !important',
        right: 'auto !important',
        top: 'auto !important',
        bottom: 'auto !important',
        transform: 'none !important',
        pageBreakInside: 'avoid !important',
        breakInside: 'avoid-page !important',
        borderImage: `${SVG_BORDER} 22 22 22 22 round !important`,
        borderWidth: '22px !important',
        borderStyle: 'solid !important',
        borderColor: 'transparent !important',
        overflow: 'visible !important'
      }
    }}>
      <Box sx={{ p: '5mm', height: '100%', width: '100%', boxSizing: 'border-box', position: 'relative', display: 'flex', flexDirection: 'column' }}>
        <Box sx={{
          position: 'absolute !important',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          opacity: 0.1,
          zIndex: 0,
          pointerEvents: 'none',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          overflow: 'hidden',
          '@media print': {
            position: 'absolute !important',
            top: '0 !important',
            left: '0 !important',
            width: '100% !important',
            height: '100% !important',
            opacity: '0.12 !important',
            filter: 'none !important',
            WebkitPrintColorAdjust: 'exact !important'
          }
        }}>
          <img src={logoUrl} alt="" style={{ width: '70%', maxWidth: '450px', height: 'auto', display: 'block' }} />
        </Box>

        <Box className="result-card-main-content" sx={{
          position: 'relative',
          zIndex: 2,
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          pt: '0mm',
          pb: '5mm',
          '@media print': {
            pb: '0mm'
          }
        }}>
          <Box sx={{ textAlign: 'center', mb: 0.5, mt: '-15px', height: '95px', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'visible' }}>
            <Typography className="school-name-header" sx={{
              fontSize: schoolFontSize,
              letterSpacing: schoolName.length > 30 ? '-1.0px' : 'normal',
              lineHeight: 1.3,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'visible',
              padding: '10px 0',
              '@media print': {
                fontSize: schoolFontSize,
                lineHeight: 1.3,
              }
            }}>{schoolName.toUpperCase()}</Typography>
            {resolvedSchool?.ein && (<Typography sx={{ fontSize: '12px', color: '#000 !important', fontWeight: 'bold', mb: 0.2 }}>EIIN: {resolvedSchool.ein}</Typography>)}
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.2, mt: 0.5 }}>
            <Box sx={{ width: '110px', height: '135px', border: '1.5px solid #000', p: '2px', bgcolor: '#fff' }}>
              <ImageWithFallback src={studentPhotoUrl} fallbackSrc={logoUrl} alt="Student" width="100%" height="100%" />
            </Box>
            <Box sx={{ width: '100px', display: 'flex', justifyContent: 'center' }}>
                <ImageWithFallback src={logoUrl} alt="Logo" width="90px" height="auto" />
            </Box>
            <Box sx={{ width: '135px' }}>
              <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #000', bgcolor: 'transparent', boxShadow: 'none' }}>
                <Table size="small" sx={{ '& td, & th': { fontSize: '9.5px', py: '4px', px: '2px', border: '0.5px solid #000', fontWeight: 'bold', lineHeight: 1.1 } }}>
                  <TableHead><TableRow sx={{ bgcolor: '#fff4e5' }}><TableCell align="center">{forceLanguage === 'bn' ? 'নম্বর' : 'Range'}</TableCell><TableCell align="center">{forceLanguage === 'bn' ? 'গ্রেড' : 'G'}</TableCell><TableCell align="center">{forceLanguage === 'bn' ? 'পয়েন্ট' : 'GP'}</TableCell></TableRow></TableHead>
                  <TableBody>{[ ['80-100','A+','5.0'],['70-79','A','4.0'],['60-69','A-','3.5'],['50-59','B','3.0'],['40-49','C','2.0'],['33-39','D','1.0'],['00-32','F','0.0'] ].map((r, i) => (
                      <TableRow key={i}><TableCell align="center">{formatNum(r[0])}</TableCell><TableCell align="center">{r[1]}</TableCell><TableCell align="center">{formatNum(r[2])}</TableCell></TableRow>
                    ))}</TableBody>
                </Table>
              </TableContainer>
            </Box>
          </Box>

          <Box sx={{ textAlign: 'center', mb: '20px', mt: '-35px' }}>
            <Typography sx={{ fontWeight: 900, fontSize: '16px', letterSpacing: 0.5, color: '#000', textDecoration: 'underline' }}>{l.reportTitle}</Typography>
            <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#000 !important', fontSize: '0.95rem', mt: 0.2 }}>{displayExam}</Typography>
          </Box>

          <Box sx={{ mb: 0.8, ml: 1, pr: 2 }}>
              <Grid container spacing={1} justifyContent="space-between">
                  <Grid size={8}>
                      <Box sx={{ display: 'flex', mb: 0.8, alignItems: 'center' }}><Typography sx={{ fontSize: '13px', minWidth: '130px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{l.studentName}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>: {safeStudentName}</Typography></Box>
                      <Box sx={{ display: 'flex', mb: 0.8, alignItems: 'center' }}><Typography sx={{ fontSize: '13px', minWidth: '130px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{l.fatherName}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>: {safeFatherName}</Typography></Box>
                      <Box sx={{ display: 'flex', alignItems: 'center' }}><Typography sx={{ fontSize: '13px', minWidth: '130px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{l.motherName}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>: {safeMotherName}</Typography></Box>
                  </Grid>
                  <Grid size={4} sx={{ pl: 1, pr: 1 }}>
                      <Box sx={{ display: 'flex', mb: 0.8, alignItems: 'center', justifyContent: 'flex-start' }}><Typography sx={{ fontSize: '13px', minWidth: '60px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{l.class}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap' }}>: {cleanClassName}</Typography></Box>
                      <Box sx={{ display: 'flex', mb: 0.8, alignItems: 'center', justifyContent: 'flex-start' }}><Typography sx={{ fontSize: '13px', minWidth: '60px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{isClassNineOrTen ? l.group : l.section}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap' }}>: {isClassNineOrTen ? displayGroup : displaySection}</Typography></Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}><Typography sx={{ fontSize: '13px', minWidth: '60px', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{l.rollNo}</Typography><Typography sx={{ fontSize: '13px', fontWeight: 'bold', fontStyle: 'italic', whiteSpace: 'nowrap' }}>: {formatNum(parseInt(student.roll_number, 10) || student.roll_number)}</Typography></Box>
                  </Grid>
              </Grid>
          </Box>

          <TableContainer component={Paper} elevation={0} sx={{
            mb: 0.2,
            border: '1.5px solid #000',
            borderRadius: 0,
            bgcolor: 'transparent',
            boxShadow: 'none',
            overflow: 'hidden',
            '& table': { tableLayout: 'fixed', width: '100%' }
          }}>
            <Table size="small" sx={{
              borderCollapse: 'collapse',
              bgcolor: 'transparent',
              '& td, & th': {
                border: '1px solid #000 !important',
                py: displayResults.main.length > 12 ? 0.2 : 0.4,
                px: 0.5,
                fontSize: displayResults.main.length > 12 ? '10.5px' : '12px',
                lineHeight: 1.1
              }
            }}>
              {hasCaCcColumns ? (
                <>
                  <TableHead><TableRow sx={{ bgcolor: '#fff4e5' }}>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '30px' }}>Sl</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', width: '135px' }}>{l.subjectName}</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>CQ</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>MCQ</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '35px' }}>PR</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>TOTAL</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>70%</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>CA</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>CC</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>TOTAL</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '35px' }}>GP</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>Grade</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '85px' }}>GPA</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {displayMainSubjects.map((r, idx) => {
                      const sName = translateSubject(r.subject?.name || r.subject_name);
                      const isFail = r.grade === 'F';
                      const isCombined = (r.id === 'merged-bangla' || r.id === 'merged-english' || (r.total_possible && r.total_possible >= 200));
                      const w = sumStr(r.written_marks) || 0;
                      const m = sumStr(r.mcq_marks) || 0;
                      const p = sumStr(r.practical_marks) || 0;

                      const scaledCa = scaleCAMark(r.ca_marks, isCombined);
                      const scaledCc = scaleCCMark(r.hw_marks, isCombined);
                      const caValForSum = scaledCa !== null ? scaledCa : 0;
                      const ccValForSum = scaledCc !== null ? scaledCc : 0;

                      // কনফিগ-সচেতন মোট: যেসব অংশের সর্বোচ্চ ০, সেগুলোর নম্বর বাদ
                      const activeW = (r.spec?.cq === undefined || r.spec.cq > 0) ? w : 0;
                      const activeM = (r.spec?.mcq === undefined || r.spec.mcq > 0) ? m : 0;
                      const activeP = (r.spec?.pr === undefined || r.spec.pr > 0) ? p : 0;
                      const coreTotal = activeW + activeM + activeP;
                      const score70 = Math.round(coreTotal * 0.70);
                      let grandTotal = Math.round(score70 + caValForSum + ccValForSum);
                      const subjMaxTotal = r.total_possible || 100;
                      if (grandTotal > subjMaxTotal) grandTotal = subjMaxTotal;
                      // গ্রেড ও GPA সবসময় চূড়ান্ত TOTAL (৭০% + CA + CC) ভিত্তিক — CA/CC না থাকলে (Absent)
                      // সেগুলো শূন্য ধরে শুধু ৭০% থেকেই হিসাব হয়, তাই CA/CC অনুপস্থিত/ফেল হলেও কখনো ভুলভাবে
                      // 'F' দেখায় না (Class Results / Merit List / Result.save()-এর সঙ্গে হুবহু মিল)।
                      const gradePct = subjMaxTotal > 0 ? (grandTotal / subjMaxTotal) * 100 : 0;
                      const caCcGrade = (!r.isActuallyAbsent && r.is_passed) ? computeGrade(gradePct, true) : 'F';
                      const caCcGpa = (!r.isActuallyAbsent && r.is_passed) ? computeGpa(gradePct, true).toFixed(2) : '0.00';
                      const hasCq = (r.spec?.cq !== undefined ? r.spec.cq > 0 : w > 0);
                      const hasPr = (r.spec?.pr !== undefined ? r.spec.pr > 0 : p > 0);
                      const hasMcq = (r.spec?.mcq !== undefined ? r.spec.mcq > 0 : m > 0);
                      return (
                        <TableRow key={r.id || idx}>
                          <TableCell align="center">{idx + 1}</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>{sName}</TableCell>
                          <TableCell align="center" sx={{ color: isFail && r.spec?.cq > 0 ? 'red' : 'inherit' }}>{hasCq ? formatMark(r.written_marks) : '--'}</TableCell>
                          <TableCell align="center" sx={{ color: isFail && r.spec?.mcq > 0 ? 'red' : 'inherit' }}>{hasMcq ? formatMark(r.mcq_marks) : '--'}</TableCell>
                          <TableCell align="center" sx={{ color: isFail && r.spec?.pr > 0 ? 'red' : 'inherit' }}>{hasPr ? formatMark(r.practical_marks) : '--'}</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.isActuallyAbsent ? formatMark(null) : formatMark(coreTotal)}</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.isActuallyAbsent ? formatMark(null) : formatMark(score70)}</TableCell>
                          <TableCell align="center">{scaledCa !== null ? formatMark(scaledCa) : formatMark(null)}</TableCell>
                          <TableCell align="center">{scaledCc !== null ? formatMark(scaledCc) : formatMark(null)}</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.isActuallyAbsent ? formatMark(null) : formatMark(grandTotal)}</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: caCcGrade === 'F' ? 'red' : 'inherit' }}>{formatNum(caCcGpa)}</TableCell>
                          <TableCell align="center" sx={{ color: caCcGrade === 'F' ? 'red' : 'inherit', fontWeight: 'bold' }}>{caCcGrade}</TableCell>
                          {idx === 0 && (
                            <TableCell align="center" rowSpan={Math.max(1, displayMainSubjects.length + 1)} sx={{ fontWeight: 900, borderLeft: '1.5px solid #000 !important', verticalAlign: 'middle', color: '#000' }}>
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', color: 'inherit' }}>{formatNum(finalSummary.cgpa)}</Typography>
                                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', color: 'inherit' }}>{finalSummary.grade}</Typography>
                                {!finalSummary.isPassed && (
                                  <Typography sx={{ fontWeight: 900, fontSize: '0.85rem', color: 'inherit', lineHeight: 1.1 }}>
                                    {forceLanguage === 'bn' ? 'ফলাফল: অনুত্তীর্ণ' : 'Result: Failed'}
                                  </Typography>
                                )}
                                <Typography sx={{ fontWeight: 900, fontSize: '0.85rem', color: 'inherit', lineHeight: 1.1 }}>
                                  {`${l.merit}: ${formatNum(overallResult?.rank ?? overallResult?.rank_in_section ?? studentData?.rank ?? studentData?.rank_in_section ?? '--')}`}
                                </Typography>
                              </Box>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                    {displayMainSubjects.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={12} align="center" sx={{ py: 4, fontStyle: 'italic', color: '#666' }}>No results available for the main subjects.</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 900, borderLeft: '1.5px solid #000 !important', verticalAlign: 'middle' }}>
                           <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.2rem' }}>{formatNum("0.00")}</Typography>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.2rem' }}>F</Typography>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.0rem' }}>{l.merit}: --</Typography>
                           </Box>
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow>
                      <TableCell colSpan={9} align="right" sx={{ fontWeight: 'bold', fontSize: '13px' }}>
                        {l.totalObtainedMarks}:
                      </TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold', fontSize: '13px' }}>{formatNum(finalSummary.obtained)}</TableCell>
                      <TableCell colSpan={3} />
                      {displayMainSubjects.length === 0 && <TableCell sx={{ borderLeft: '1.5px solid #000 !important' }}></TableCell>}
                    </TableRow>
                  </TableBody>
                </>
              ) : (
                <>
                  <TableHead><TableRow sx={{ bgcolor: '#fff4e5' }}>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '30px' }}>Sl</TableCell>
                    <TableCell sx={{ fontWeight: 'bold', width: isPrimary ? '180px' : '125px' }}>{l.subjectName}</TableCell>
                    {isPrimary ? (
                      <TableCell align="center" sx={{ fontWeight: 'bold', width: '50px' }}>{l.written}</TableCell>
                    ) : (
                      <>
                        <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>CQ</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>MCQ</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 'bold', width: '35px' }}>PR</TableCell>
                      </>
                    )}
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>Total</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '40px' }}>GP</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '45px' }}>Grade</TableCell>
                    <TableCell align="center" sx={{ fontWeight: 'bold', width: '80px' }}>GPA</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {displayMainSubjects.map((r, idx) => {
                      const sName = translateSubject(r.subject?.name || r.subject_name);
                      const isFail = r.grade === 'F';
                      return (
                        <TableRow key={r.id || idx}>
                          <TableCell align="center">{idx + 1}</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>{sName}</TableCell>
                          {isPrimary ? (
                            <TableCell align="center">{formatMark(r.written_marks)}</TableCell>
                          ) : (
                            <>
                              <TableCell align="center" sx={{ color: isFail && r.spec?.cq > 0 ? 'red' : 'inherit' }}>{r.spec?.cq > 0 ? formatMark(r.written_marks) : '--'}</TableCell>
                              <TableCell align="center" sx={{ color: isFail && r.spec?.mcq > 0 ? 'red' : 'inherit' }}>{r.spec?.mcq > 0 ? formatMark(r.mcq_marks) : '--'}</TableCell>
                              <TableCell align="center" sx={{ color: isFail && r.spec?.pr > 0 ? 'red' : 'inherit' }}>{r.spec?.pr > 0 ? formatMark(r.practical_marks) : '--'}</TableCell>
                            </>
                          )}
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>
                            {r.isActuallyAbsent ? formatMark(null) : formatMark(Math.round(r.total_obtained))}
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(r.gpa)}</TableCell>
                          <TableCell align="center" sx={{ color: isFail ? 'red' : 'inherit', fontWeight: 'bold' }}>{r.grade}</TableCell>
                          {idx === 0 && (
                            <TableCell align="center" rowSpan={Math.max(1, displayMainSubjects.length + 1)} sx={{ fontWeight: 900, borderLeft: '1.5px solid #000 !important', verticalAlign: 'middle', color: '#000' }}>
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', color: 'inherit' }}>{formatNum(finalSummary.cgpa)}</Typography>
                                <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', color: 'inherit' }}>{finalSummary.grade}</Typography>
                                {!finalSummary.isPassed && (
                                  <Typography sx={{ fontWeight: 900, fontSize: '0.85rem', color: 'inherit', lineHeight: 1.1 }}>
                                    {forceLanguage === 'bn' ? 'ফলাফল: অনুত্তীর্ণ' : 'Result: Failed'}
                                  </Typography>
                                )}
                                <Typography sx={{ fontWeight: 900, fontSize: '0.85rem', color: 'inherit', lineHeight: 1.1 }}>
                                  {`${l.merit}: ${formatNum(overallResult?.rank ?? overallResult?.rank_in_section ?? studentData?.rank ?? studentData?.rank_in_section ?? '--')}`}
                                </Typography>
                              </Box>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                    {displayMainSubjects.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={isPrimary ? 5 : 8} align="center" sx={{ py: 4, fontStyle: 'italic', color: '#666' }}>No results available for the main subjects.</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 900, borderLeft: '1.5px solid #000 !important', verticalAlign: 'middle' }}>
                           <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.2rem' }}>{formatNum("0.00")}</Typography>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.2rem' }}>F</Typography>
                             <Typography sx={{ fontWeight: 900, fontSize: '1.0rem' }}>{l.merit}: --</Typography>
                           </Box>
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow>
                      <TableCell colSpan={isPrimary ? 2 : 4} align="right" sx={{ fontWeight: 'bold', fontSize: '13px' }}>
                        {isPrimary ? (forceLanguage === 'bn' ? 'মোট প্রাপ্ত নম্বর (লিখিত):' : 'Total Obtained Marks (Written):') : `${l.totalObtainedMarks}:`}
                      </TableCell>
                      {isPrimary ? (
                        <>
                          <TableCell align="center" sx={{ fontWeight: 'bold', fontSize: '13px' }}>{formatNum(primaryTotals.written)}</TableCell>
                          <TableCell colSpan={1} align="center" sx={{ fontWeight: 'bold', fontSize: '12px' }}>
                            {forceLanguage === 'bn' ? `সর্বমোট = ${formatNum(primaryTotals.grandTotal)}` : `Grand Total = ${formatNum(primaryTotals.grandTotal)}`}
                          </TableCell>
                          <TableCell colSpan={3} />
                        </>
                      ) : (
                        <>
                          <TableCell align="center" sx={{ fontWeight: 'bold', fontSize: '13px' }}>
                            {formatNum(displayMainSubjects.reduce((acc, r) => acc + ((sumStr(r.written_marks) || 0) + (sumStr(r.mcq_marks) || 0) + (sumStr(r.practical_marks) || 0)), 0))}
                          </TableCell>
                          <TableCell align="center" sx={{ fontWeight: 'bold', fontSize: '13px' }}>{formatNum(finalSummary.obtained)}</TableCell>
                          <TableCell colSpan={2} />
                        </>
                      )}
                      {displayMainSubjects.length === 0 && <TableCell sx={{ borderLeft: '1.5px solid #000 !important' }}></TableCell>}
                    </TableRow>
                  </TableBody>
                </>
              )}
            </Table>
          </TableContainer>

          {/* Section below main table: split into 2 columns if !hasCaCcColumns */}
          {!hasCaCcColumns ? (
            <Box sx={{ display: 'flex', gap: 1.5, mt: 1, mb: 1, alignItems: 'flex-start' }}>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                {isClassNineOrTen && (
                  <Box>
                    <Typography sx={{ fontWeight: 'bold', fontSize: '13px', mb: 0.3 }}>{l.optionalSubjectsTitle}</Typography>
                    <TableContainer component={Paper} elevation={0} sx={{ border: '1.5px solid #000', borderRadius: 0, bgcolor: 'transparent', boxShadow: 'none' }}>
                      <Table size="small" sx={{ '& td, & th': { border: '1px solid #000 !important', py: 0.3, px: 0.8, fontSize: '11px' } }}>
                        <TableBody>
                          {displayResults.optional.length > 0 ? displayResults.optional.map((r, idx) => {
                            const optName = translateSubject(r.subject?.name || r.subject_name);
                            const isFail = r.grade === 'F';
                            return (
                              <TableRow key={r.id || idx}>
                                <TableCell align="center" sx={{ width: '30px' }}>{formatNum(displayResults.main.length + idx + 1)}</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>{optName}</TableCell>
                                <TableCell align="center" sx={{ width: '50px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(Math.round(r.total_obtained))}</TableCell>
                                <TableCell align="center" sx={{ width: '45px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(r.gpa)}</TableCell>
                                <TableCell align="center" sx={{ width: '45px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.grade}</TableCell>
                                <TableCell align="center" sx={{ width: '90px', fontWeight: 'bold', fontSize: '9.5px' }}>{parseFloat(r.gpa) > 2.0 ? `GP Above 2: ${formatNum((parseFloat(r.gpa) - 2).toFixed(2))}` : '--'}</TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow><TableCell colSpan={6} align="center">{l.noOptionalSubject}</TableCell></TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}

                {displayResults.coCurricular.length > 0 && (
                  <Box>
                    <Typography sx={{ fontWeight: 'bold', fontSize: '13px', mb: 0.3 }}>{l.coCurricularTitle}</Typography>
                    <TableContainer component={Paper} elevation={0} sx={{ border: '1.5px solid #000', borderRadius: 0, bgcolor: 'transparent', boxShadow: 'none' }}>
                      <Table size="small" sx={{ '& td, & th': { border: '1px solid #000 !important', py: 0.3, px: 0.8, fontSize: '11px' } }}>
                        <TableBody>{displayResults.coCurricular.map((r, idx) => {
                          const coName = translateSubject(r.subject?.name || r.subject_name);
                          const isFail = r.grade === 'F';
                          return (
                          <TableRow key={r.id || idx}>
                            <TableCell align="center" sx={{ width: '30px' }}>{formatNum(displayResults.main.length + displayResults.optional.length + idx + 1)}</TableCell>
                            <TableCell sx={{ fontWeight: 'bold' }}>{coName}</TableCell>
                            <TableCell align="center" sx={{ width: '50px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(Math.round(r.total_obtained))}</TableCell>
                            <TableCell align="center" sx={{ width: '45px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(r.gpa)}</TableCell>
                            <TableCell align="center" sx={{ width: '45px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.grade}</TableCell>
                            <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.is_passed ? l.passed : l.failed}</TableCell>
                          </TableRow>
                        );})}</TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </Box>

              {/* Right Side: Colorful Attendance Card filling empty space */}
              {displayAttendance && (Number(displayAttendance.present) > 0 || Number(displayAttendance.absent) > 0) && (
                <Box sx={{
                  width: '230px',
                  minWidth: '210px',
                  border: '1.5px solid #1565c0',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  boxShadow: '0 2px 6px rgba(21, 101, 192, 0.15)',
                  bgcolor: '#ffffff',
                  alignSelf: 'stretch',
                  display: 'flex',
                  flexDirection: 'column'
                }}>
                  <Box sx={{
                    bgcolor: '#1565c0',
                    color: '#ffffff',
                    px: 1.2,
                    py: 0.6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <Typography sx={{ fontWeight: 'bold', fontSize: '12.5px', letterSpacing: '0.2px' }}>
                      📋 {forceLanguage === 'bn' ? 'হাজিরা সংক্রান্ত তথ্য' : 'Attendance Info'}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, p: 1.2, bgcolor: '#f8fafd', flex: 1, justifyContent: 'center' }}>
                    {(Number(displayAttendance.present) + Number(displayAttendance.absent) > 0) && (
                      <Box sx={{ textAlign: 'center', pb: 0.5, borderBottom: '1px dashed #bbdefb' }}>
                        <Typography sx={{ fontSize: '11px', color: '#37474f', fontWeight: 'bold' }}>
                          {forceLanguage === 'bn' ? 'মোট কর্মদিবস:' : 'Total Work Days:'} <span style={{ color: '#0d47a1', fontSize: '12px' }}>{formatNum(Number(displayAttendance.present) + Number(displayAttendance.absent))}</span>
                        </Typography>
                      </Box>
                    )}

                    <Box sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      bgcolor: '#e8f5e9',
                      border: '1px solid #81c784',
                      borderRadius: '16px',
                      px: 1.2,
                      py: 0.5
                    }}>
                      <Typography sx={{ fontSize: '11.5px', fontWeight: 'bold', color: '#1b5e20' }}>
                        {forceLanguage === 'bn' ? 'মোট উপস্থিতি:' : 'Presence:'}
                      </Typography>
                      <Box sx={{
                        bgcolor: '#2e7d32',
                        color: '#ffffff',
                        px: 1,
                        py: 0.2,
                        borderRadius: '10px',
                        fontWeight: 'bold',
                        fontSize: '12px',
                        minWidth: '28px',
                        textAlign: 'center'
                      }}>
                        {formatNum(displayAttendance.present)}
                      </Box>
                    </Box>

                    <Box sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      bgcolor: '#ffebee',
                      border: '1px solid #e57373',
                      borderRadius: '16px',
                      px: 1.2,
                      py: 0.5
                    }}>
                      <Typography sx={{ fontSize: '11.5px', fontWeight: 'bold', color: '#b71c1c' }}>
                        {forceLanguage === 'bn' ? 'মোট অনুপস্থিতি:' : 'Absence:'}
                      </Typography>
                      <Box sx={{
                        bgcolor: '#c62828',
                        color: '#ffffff',
                        px: 1,
                        py: 0.2,
                        borderRadius: '10px',
                        fontWeight: 'bold',
                        fontSize: '12px',
                        minWidth: '28px',
                        textAlign: 'center'
                      }}>
                        {formatNum(displayAttendance.absent)}
                      </Box>
                    </Box>
                  </Box>
                </Box>
              )}
            </Box>
          ) : (
            <>
              {isClassNineOrTen && (
                <>
                  <Typography sx={{ fontWeight: 'bold', fontSize: '15px', mb: 0.5 }}>{l.optionalSubjectsTitle}</Typography>
                  <TableContainer component={Paper} elevation={0} sx={{ mb: 0.5, border: '1.5px solid #000', borderRadius: 0, bgcolor: 'transparent', boxShadow: 'none' }}>
                    <Table size="small" sx={{ '& td, & th': { border: '1px solid #000 !important', py: 0.5, px: 1, fontSize: '12px' } }}>
                      <TableBody>
                        {displayResults.optional.length > 0 ? displayResults.optional.map((r, idx) => {
                          const optName = translateSubject(r.subject?.name || r.subject_name);
                          const isFail = r.grade === 'F';
                          return (
                            <TableRow key={r.id || idx}>
                              <TableCell align="center" sx={{ width: '40px' }}>{formatNum(displayResults.main.length + idx + 1)}</TableCell>
                              <TableCell sx={{ fontWeight: 'bold' }}>{optName}</TableCell>
                              <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(Math.round(r.total_obtained))}</TableCell>
                              <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.grade}</TableCell>
                              <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(r.gpa)}</TableCell>
                              <TableCell align="center" sx={{ width: '110px', fontWeight: 'bold', fontSize: '10px' }}>{parseFloat(r.gpa) > 2.0 ? `GP Above 2: ${formatNum((parseFloat(r.gpa) - 2).toFixed(2))}` : '--'}</TableCell>
                            </TableRow>
                          );
                        }) : (
                          <TableRow><TableCell colSpan={6} align="center">{l.noOptionalSubject}</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}

              {displayResults.coCurricular.length > 0 && (
                <>
                  <Typography sx={{ fontWeight: 'bold', fontSize: '15px', mb: 0.5 }}>{l.coCurricularTitle}</Typography>
                  <TableContainer component={Paper} elevation={0} sx={{ mb: 1, border: '1.5px solid #000', borderRadius: 0, bgcolor: 'transparent', boxShadow: 'none' }}>
                    <Table size="small" sx={{ '& td, & th': { border: '1px solid #000 !important', py: 0.5, px: 1, fontSize: '12px' } }}>
                      <TableBody>{displayResults.coCurricular.map((r, idx) => {
                        const coName = translateSubject(r.subject?.name || r.subject_name);
                        const isFail = r.grade === 'F';
                        return (
                        <TableRow key={r.id || idx}>
                          <TableCell align="center" sx={{ width: '40px' }}>{formatNum(displayResults.main.length + displayResults.optional.length + idx + 1)}</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>{coName}</TableCell>
                          <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(Math.round(r.total_obtained))}</TableCell>
                          <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.grade}</TableCell>
                          <TableCell align="center" sx={{ width: '80px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{formatNum(r.gpa)}</TableCell>
                          <TableCell align="center" sx={{ width: '110px', fontWeight: 'bold', color: isFail ? 'red' : 'inherit' }}>{r.is_passed ? l.passed : l.failed}</TableCell>
                        </TableRow>
                      );})}</TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}

              {/* Attendance Summary for Annual Result Enabled */}
              {displayAttendance && (Number(displayAttendance.present) > 0 || Number(displayAttendance.absent) > 0) && (
                <Box sx={{ mt: 1, mb: 1, border: '1.5px solid #000', p: 1, borderRadius: 0, bgcolor: '#fdfaea' }}>
                  <Typography sx={{ fontWeight: 'bold', fontSize: '14px', mb: 0.5, textDecoration: 'underline', color: '#000', display: 'block' }}>
                    {forceLanguage === 'bn' ? 'হাজিরা সংক্রান্ত তথ্য:' : 'Attendance Information:'}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 4 }}>
                    <Typography sx={{ fontSize: '13px', color: '#000' }}>
                      {forceLanguage === 'bn' ? 'মোট উপস্থিতি:' : 'Total Presence:'} <b>{formatNum(displayAttendance.present)}</b>
                    </Typography>
                    <Typography sx={{ fontSize: '13px', color: '#000' }}>
                      {forceLanguage === 'bn' ? 'মোট অনুপস্থিতি:' : 'Total Absence:'} <b>{formatNum(displayAttendance.absent)}</b>
                    </Typography>
                  </Box>
                </Box>
              )}
            </>
          )}
                  {(Number(displayAttendance.present) + Number(displayAttendance.absent) > 0) && (
                    <Typography sx={{ fontSize: '11px', opacity: 0.95 }}>
                      {forceLanguage === 'bn' ? 'মোট কর্মদিবস:' : 'Total Work Days:'} {formatNum(Number(displayAttendance.present) + Number(displayAttendance.absent))}
                    </Typography>
                  )}
                </Box>
                <Box sx={{ display: 'flex', gap: 2, p: 1, bgcolor: '#f8fafd', justifyContent: 'flex-start', alignItems: 'center', flexWrap: 'wrap' }}>
                  <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    bgcolor: '#e8f5e9',
                    border: '1px solid #81c784',
                    borderRadius: '20px',
                    px: 1.5,
                    py: 0.5
                  }}>
                    <Typography sx={{ fontSize: '12px', fontWeight: 'bold', color: '#1b5e20' }}>
                      {forceLanguage === 'bn' ? 'মোট উপস্থিতি:' : 'Total Presence:'}
                    </Typography>
                    <Box sx={{
                      bgcolor: '#2e7d32',
                      color: '#ffffff',
                      px: 1.2,
                      py: 0.2,
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      minWidth: '28px',
                      textAlign: 'center'
                    }}>
                      {formatNum(displayAttendance.present)}
                    </Box>
                  </Box>

                  <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    bgcolor: '#ffebee',
                    border: '1px solid #e57373',
                    borderRadius: '20px',
                    px: 1.5,
                    py: 0.5
                  }}>
                    <Typography sx={{ fontSize: '12px', fontWeight: 'bold', color: '#b71c1c' }}>
                      {forceLanguage === 'bn' ? 'মোট অনুপস্থিতি:' : 'Total Absence:'}
                    </Typography>
                    <Box sx={{
                      bgcolor: '#c62828',
                      color: '#ffffff',
                      px: 1.2,
                      py: 0.2,
                      borderRadius: '12px',
                      fontWeight: 'bold',
                      fontSize: '13px',
                      minWidth: '28px',
                      textAlign: 'center'
                    }}>
                      {formatNum(displayAttendance.absent)}
                    </Box>
                  </Box>
                </Box>
              </Box>
            ) : (
              <Box sx={{ mt: 1, mb: 1, border: '1.5px solid #000', p: 1, borderRadius: 0, bgcolor: '#fdfaea' }}>
                <Typography sx={{ fontWeight: 'bold', fontSize: '14px', mb: 0.5, textDecoration: 'underline', color: '#000', display: 'block' }}>
                  {forceLanguage === 'bn' ? 'হাজিরা সংক্রান্ত তথ্য:' : 'Attendance Information:'}
                </Typography>
                <Box sx={{ display: 'flex', gap: 4 }}>
                  <Typography sx={{ fontSize: '13px', color: '#000' }}>
                    {forceLanguage === 'bn' ? 'মোট উপস্থিতি:' : 'Total Presence:'} <b>{formatNum(displayAttendance.present)}</b>
                  </Typography>
                  <Typography sx={{ fontSize: '13px', color: '#000' }}>
                    {forceLanguage === 'bn' ? 'মোট অনুপস্থিতি:' : 'Total Absence:'} <b>{formatNum(displayAttendance.absent)}</b>
                  </Typography>
                </Box>
              </Box>
            )
          )}

          <Box className="result-card-signatures" sx={{
            position: 'relative',
            mt: 'auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            px: 2,
            pb: 0,
            mb: '20px',
            zIndex: 20,
            '@media print': {
              position: 'relative !important',
              left: 'auto !important',
              right: 'auto !important',
              bottom: 'auto !important',
              mt: 'auto !important',
              mb: '5mm !important',
              pageBreakInside: 'avoid',
              breakInside: 'avoid-page'
            }
          }}>
             <Box sx={{ textAlign: 'center', width: '150px' }}><Box sx={{ height: '30px' }} /><Typography sx={{ borderTop: '1px solid #000', fontSize: '11px', fontWeight: 'bold' }}>{l.guardianSig}</Typography></Box>
             <Box sx={{ textAlign: 'center', width: '150px' }}><Box sx={{ height: '30px' }} /><Typography sx={{ borderTop: '1px solid #000', fontSize: '11px', fontWeight: 'bold' }}>{l.classTeacherSig}</Typography></Box>
             <Box sx={{ textAlign: 'center', width: '200px' }}><Box sx={{ height: '30px', position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'flex-end' }}>{resolvedSchool?.principal_signature && <img src={getMediaUrl(resolvedSchool.principal_signature)} alt="" style={{ maxHeight: '40px', mixBlendMode: 'multiply' }} />}</Box><Typography sx={{ borderTop: '1px solid #000', fontSize: '11px', fontWeight: 'bold' }}>{l.headmaster}</Typography></Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
});

export default ResultCard;
