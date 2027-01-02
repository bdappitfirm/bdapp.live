import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Box, Typography, Paper, Stack, Button, TextField, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress, FormControl, InputLabel, Select, OutlinedInput, Checkbox, ListItemText } from '@mui/material';
import AssessmentIcon from '@mui/icons-material/Assessment';
import PrintIcon from '@mui/icons-material/Print';
import { scopedGet } from '../utils/schoolApi';
import { useAcademics } from '../context/AcademicsContext';
import { useSchool } from '../context/SchoolContext';
import { primaryWrittenMax } from '../utils/primaryMaxima';
import { getMediaUrl } from '../utils/media';
import { filterClassroomsByYear, filterSectionsByYear } from '../utils/classroomUtils';

// ক্লাস রেজাল্টস প্রিন্ট/জেনারেট করার সময় বাংলা-ইংরেজি ভাষার হেডার ও বিষয়ের নামের অনুবাদ
// বাংলা (১ম+২য়) কলামে বিষয়ের নাম ও অংশ (সিকিউ/এমসিকিউ/মোট) পাশাপাশি না লিখে
// উপরে নাম, নিচে অংশ হিসেবে দেখানো হয় — তাই base/part আলাদা করে রাখা হয়েছে
const MERGED_COL_LABELS = {
  'merged-bangla-cq': { bn: 'বাংলা (১ম+২য়)-সিকিউ', en: 'Bangla (1st+2nd)-CQ', bnBase: 'বাংলা (১ম+২য়)', bnPart: 'সিকিউ', enBase: 'Bangla (1st+2nd)', enPart: 'CQ' },
  'merged-bangla-mcq': { bn: 'বাংলা (১ম+২য়)-এমসিকিউ', en: 'Bangla (1st+2nd)-MCQ', bnBase: 'বাংলা (১ম+২য়)', bnPart: 'এমসিকিউ', enBase: 'Bangla (1st+2nd)', enPart: 'MCQ' },
  'merged-bangla': { bn: 'বাংলা (১ম+২য়)-মোট', en: 'Bangla (1st+2nd)-Total', bnBase: 'বাংলা (১ম+২য়)', bnPart: 'মোট', enBase: 'Bangla (1st+2nd)', enPart: 'Total' },
  'merged-english': { bn: 'ইংরেজি (১ম+২য়)', en: 'English (1st+2nd)' },
  'merged-optional': { bn: 'কৃষি/উচ্চতর', en: 'Agriculture/Higher Math' },
  religion_merged: { bn: 'ধর্ম', en: 'Religion' },
};

// ক্রম গুরুত্বপূর্ণ: নির্দিষ্ট/দীর্ঘ নাম আগে, সাধারণ নাম পরে (যেমন 'বাংলাদেশ' আগে, 'বাংলা' পরে)
const SUBJECT_EN_LABELS = [
  ['বাংলাদেশ ও বিশ্বপরিচয়', 'Bangladesh & Global Studies'],
  ['বাংলাদেশ ও বিশ্বপরিচয়', 'Bangladesh & Global Studies'],
  ['তথ্য ও যোগাযোগ প্রযুক্তি', 'ICT'],
  ['উচ্চতর গণিত', 'Higher Mathematics'],
  ['কৃষি শিক্ষা', 'Agriculture'],
  ['গার্হস্থ্য বিজ্ঞান', 'Home Science'],
  ['পদার্থবিজ্ঞান', 'Physics'],
  ['রসায়ন', 'Chemistry'],
  ['রসায়ন', 'Chemistry'],
  ['জীববিজ্ঞান', 'Biology'],
  ['হিসাববিজ্ঞান', 'Accounting'],
  ['ফিন্যান্স ও ব্যাংকিং', 'Finance & Banking'],
  ['ব্যবসায় উদ্যোগ', 'Business Entrepreneurship'],
  ['ব্যবসায় শিক্ষা', 'Business Studies'],
  ['পৌরনীতি ও নাগরিকতা', 'Civics & Citizenship'],
  ['ভূগোল ও পরিবেশ', 'Geography & Environment'],
  ['ইসলাম ও নৈতিক শিক্ষা', 'Islamic Studies'],
  ['হিন্দু ধর্ম', 'Hindu Religion'],
  ['বাংলা', 'Bangla'],
  ['ইংরেজি', 'English'],
  ['ইংরেজী', 'English'],
  ['গণিত', 'Mathematics'],
  ['ধর্ম', 'Religion'],
  ['বিজ্ঞান', 'Science'],
  ['ইতিহাস', 'History'],
  ['ভূগোল', 'Geography'],
  ['পৌরনীতি', 'Civics'],
  ['অর্থনীতি', 'Economics'],
  ['ফিন্যান্স', 'Finance'],
  ['ব্যবসায়', 'Business'],
  ['ব্যবসায়', 'Business'],
  ['কৃষি', 'Agriculture'],
  ['গার্হস্থ্য', 'Home Science'],
  ['আরবি', 'Arabic'],
  ['আরবী', 'Arabic'],
  ['চিত্রাঙ্কন', 'Drawing'],
  ['চিত্রাংকন', 'Drawing'],
  ['চিত্রাঙ্কণ', 'Drawing'],
  ['চিত্রাংকণ', 'Drawing'],
  ['অংকন', 'Drawing'],
  ['অঙ্কন', 'Drawing'],
  ['শারীরিক শিক্ষা', 'Physical Education'],
  ['ক্যারিয়ার', 'Career Education'],
  ['বই পড়া', 'Book Reading'],
];

// প্রিন্ট হেডারে পরীক্ষার ফলাফল শিরোনাম
const EXAM_RESULT_TITLES = {
  half_yearly: { bn: 'অর্ধ-বার্ষিক পরীক্ষার ফলাফল', en: 'Half Yearly Examination Result' },
  annual: { bn: 'বার্ষিক পরীক্ষার ফলাফল', en: 'Annual Examination Result' },
  pre_test: { bn: 'প্রাক-নির্বাচনী পরীক্ষার ফলাফল', en: 'Pre-Test Examination Result' },
  test: { bn: 'নির্বাচনী পরীক্ষার ফলাফল', en: 'Test Examination Result' },
  model: { bn: 'মডেল টেস্ট পরীক্ষার ফলাফল', en: 'Model Test Examination Result' },
  first_term: { bn: 'প্রথম সাময়িক পরীক্ষার ফলাফল', en: 'First Term Examination Result' },
  terminal: { bn: 'টার্মিনাল পরীক্ষার ফলাফল', en: 'Terminal Examination Result' },
};

// বিষয়ের নাম বাংলা থেকে ইংরেজিতে রূপান্তর (তালিকায় যত নির্দিষ্ট/দীর্ঘ নাম, তত আগে থাকবে)
const translateSubjectLabel = (label) => {
  const src = String(label || '');
  for (const [bnName, enName] of SUBJECT_EN_LABELS) {
    if (src.includes(bnName)) return enName;
  }
  return src;
};

// মার্ক ব্রেকডাউনে (যেমন 51+50) '+' চিহ্নের পরে invisible ব্রেক পয়েন্ট (ZWSP) বসানো হয়,
// যাতে কলাম ছোট হলে সংখ্যার মাঝখান থেকে না ভেঙে প্লাসের পরেই নিচে নামে (যেমন 51+ / 50)
const withMarksBreak = (s) => String(s ?? '').replace(/\+/g, '+\u200B');

// টেবিল হেডারের স্থির লেবেলের অনুবাদ
const HEAD_LABELS = {
  roll: { bn: 'রোল', en: 'Roll' },
  section: { bn: 'শাখা', en: 'Section' },
  name: { bn: 'Name', en: 'Name' },
  tutorial: { bn: 'টিউটোরিয়াল', en: 'Tutorial' },
  coreTotal: { bn: 'টোটাল', en: 'Total' },
  score70: { bn: '70%', en: '70%' },
  ca: { bn: 'CA', en: 'CA' },
  cc: { bn: 'CC', en: 'CC' },
  grandTotal: { bn: 'মোট', en: 'Total' },
  gpa: { bn: 'জিপিএ', en: 'GPA' },
  grade: { bn: 'গ্রেড', en: 'Grade' },
  merit: { bn: 'মেধাক্রম', en: 'Merit' },
  newRoll: { bn: 'নতুন রোল', en: 'New Roll' },
};

// শ্রেণির নাম বাংলা থেকে ইংরেজিতে (যেমন 'দশম শ্রেণি' → 'Class Ten')
const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
const CLASS_ORDINAL_EN = [
  ['একাদশ', 'Eleven'], ['দ্বাদশ', 'Twelve'], ['দ্বাদশ', 'Twelve'],
  ['প্রথম', 'One'], ['দ্বিতীয়', 'Two'], ['দ্বিতীয়', 'Two'], ['দিতীয়', 'Two'],
  ['তৃতীয়', 'Three'], ['তৃতীয়', 'Three'], ['চতুর্থ', 'Four'], ['পঞ্চম', 'Five'],
  ['ষষ্ঠ', 'Six'], ['সপ্তম', 'Seven'], ['অষ্টম', 'Eight'], ['নবম', 'Nine'], ['দশম', 'Ten'],
  ['শিশু', 'Shishu'], ['প্লে', 'Play'], ['নার্সারি', 'Nursery'], ['নার্সারী', 'Nursery'], ['কেজি', 'KG'],
];
const translateClassName = (name) => {
  const src = String(name || '');
  for (const [bn, en] of CLASS_ORDINAL_EN) {
    if (src.includes(bn)) return `Class ${en}`;
  }
  return src.replace(/[০-৯]/g, d => BN_DIGITS[d]);
};

// শাখার নাম বাংলা থেকে ইংরেজিতে (ক→A, খ→B, ...)
const SECTION_EN = { 'ক': 'A', 'খ': 'B', 'গ': 'C', 'ঘ': 'D', 'ঙ': 'E' };
const translateSectionName = (name) => {
  const src = String(name || '').trim();
  if (SECTION_EN[src]) return SECTION_EN[src];
  if (src === 'সব শাখা' || src === 'All' || src === '') return 'All';
  if (src.includes('বিজ্ঞান')) return 'Science';
  if (src.includes('ব্যবসায়') || src.includes('ব্যবসায়')) return 'Commerce';
  if (src.includes('মানবিক')) return 'Humanities';
  return src;
};

const getSubjectMaxima = (name, isNT, group = '', subjectMarkConfigs = [], wHint = 0, mHint = 0, pHint = 0, totHint = 0) => {
  let lower = String(name || '').toLowerCase();
  const g = String(group || '').toLowerCase();
  const isPrimaryMode = !isNT && (g === 'primary' || g.includes('প্রাথমিক'));
  const groupCategory = isNT ? 'nine_ten' : (isPrimaryMode ? 'primary' : 'six_to_eight');

  // 1. DYNAMIC SCHOOL SETTINGS MATCH (SubjectMarkConfig):
  if (Array.isArray(subjectMarkConfigs) && subjectMarkConfigs.length > 0 && lower) {
    const canonicalKey = (str) => {
      const strNorm = String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (strNorm.includes('ict') || strNorm.includes('তথ্য') || strNorm.includes('যোগাযোগ') || strNorm.includes('আইসিটি')) return 'ict';
      if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('২য়') || strNorm.includes('২য়') || strNorm.includes('2nd') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('দ্বীতিয়') || strNorm.includes('second') || strNorm.includes('2nd') || strNorm.includes('২য়') || strNorm.includes('দ্বীতিয়') || strNorm.includes('second') || strNorm.includes('2nd') || strNorm.includes('২য়') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('দ্বীতিয়') || strNorm.includes('second') || strNorm.includes('2nd') || strNorm.includes('২য়') || strNorm.includes('দ্বীতিয়') || strNorm.includes('second') || strNorm.includes('2nd') || strNorm.includes('২য়') || strNorm.includes('দ্বিতীয়') || strNorm.includes('দ্বিতীয়'))) return 'bangla_2nd';
      if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('১ম') || strNorm.includes('1st') || strNorm.includes('first') || strNorm.includes('প্রথম'))) return 'bangla_1st';
      return strNorm;
    };

    const targetKey = canonicalKey(lower);
    const matchedCfg = subjectMarkConfigs.find(cfg => {
      const cfgCat = cfg.category;
      if (cfgCat && cfgCat !== 'all' && cfgCat !== groupCategory) return false;
      const cfgKey = canonicalKey(cfg.subject_name);
      return cfgKey === targetKey || (cfgKey.length > 3 && targetKey.includes(cfgKey)) || (targetKey.length > 3 && cfgKey.includes(targetKey));
    });

    if (matchedCfg) {
      const full = matchedCfg.full_marks || 100;
      const w = matchedCfg.written_max != null ? parseFloat(matchedCfg.written_max) : null;
      const m = matchedCfg.mcq_max != null ? parseFloat(matchedCfg.mcq_max) : null;
      const p = matchedCfg.practical_max != null ? parseFloat(matchedCfg.practical_max) : null;

      const wVal = w != null && !isNaN(w) ? w : 0;
      const mVal = m != null && !isNaN(m) ? m : 0;
      const pVal = p != null && !isNaN(p) ? p : 0;

      if (wVal > 0 || mVal > 0 || pVal > 0) {
        return { cq: wVal, mcq: mVal, pr: pVal };
      } else if (full) {
        return { cq: full, mcq: 0, pr: 0 };
      }
    }
  }

  // PRIMARY board default when the school has no manual config for this subject.
  if (isPrimaryMode) {
      return { cq: primaryWrittenMax(name), mcq: 30, pr: 0 };
  }

  // Handle combined subjects (e.g. Physics/Geography/Accounting)
  if (lower.includes('/') && g) {
      const parts = lower.split('/');
      const sciPool = ['physics', 'chemistry', 'biology', 'higher', 'পদার্থ', 'রসায়ন', 'রসায়ন', 'জীব', 'উচ্চতর'];
      const comPool = ['accounting', 'finance', 'business', 'হিসাব', 'ফিন্যান্স', 'ব্যবসায়', 'ব্যবসায়', 'entrepreneurship', 'উদ্যোগ'];
      const humPool = ['history', 'geography', 'civics', 'economics', 'ইতিহাস', 'ভূগোল', 'পৌরনীতি', 'পৌরণীতি', 'অর্থনীতি'];

      let found = '';
      if (g.includes('science')) found = parts.find(p => sciPool.some(kw => p.includes(kw)));
      else if (g.includes('commerce') || g.includes('business')) found = parts.find(p => comPool.some(kw => p.includes(kw)));
      else if (g.includes('arts') || g.includes('humanities') || g.includes('manobik') || g.includes('মানবিক')) found = parts.find(p => humPool.some(kw => p.includes(kw)));

      if (found) lower = found.trim();
  }

  if (lower.includes('বাংলা') || lower.includes('bangla')) {
    if (isNT && (lower.includes('১ম+২য়') || lower.includes('1st+2nd'))) return { cq: 140, mcq: 60, pr: 0 };
    if (!isNT && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 35, mcq: 15, pr: 0 };
    if (!isNT) return { cq: 70, mcq: 30, pr: 0 };
    return { cq: 70, mcq: 30, pr: 0 };
  }

  if (lower.includes('english') || lower.includes('ইংরেজি') || lower.includes('ইংরেজী') || lower.includes('eng')) {
    if (isNT && (lower.includes('১ম+২য়') || lower.includes('1st+2nd'))) return { cq: 200, mcq: 0, pr: 0 };
    if (isNT) return { cq: 100, mcq: 0, pr: 0 };
    if (!isNT && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 50, mcq: 0, pr: 0 };
    return { cq: 100, mcq: 0, pr: 0 };
  }

  if (lower.includes('ict') || lower.includes('তথ্য') || lower.includes('information') || lower.includes('যোগাযোগ') || lower.includes('আইসিটি')) {
    if (wHint > 25 || totHint > 50 || (wHint + mHint + pHint) > 50) {
      return { cq: 70, mcq: 30, pr: 0 };
    }
    return { cq: 0, mcq: 25, pr: 25 };
  }

  const isPracticalScience = lower.includes('পদার্থ') || lower.includes('physics') || lower.includes('রসায়ন') || lower.includes('রসায়ন') || lower.includes('chemistry') || lower.includes('জীব') || lower.includes('biology') || lower.includes('উচ্চতর') || lower.includes('higher');
  const isAgriHome = lower.includes('কৃষি') || lower.includes('agriculture') || lower.includes('গার্হস্থ্য') || lower.includes('home science') || lower.includes('home economics');
  const isCA = lower.includes('শারীরিক') || lower.includes('physical') || lower.includes('career') || lower.includes('ক্যারিয়ার') || lower.includes('ক্যারিয়ার') || lower.includes('word') || lower.includes('book') || lower.includes('পড়া') || lower.includes('পড়া') || lower.includes('achievement');

  if (isNT) {
    if (isPracticalScience || isAgriHome) return { cq: 50, mcq: 25, pr: 25 };
    if (isCA) return { cq: 0, mcq: 0, pr: 100 };
  } else {
    if (isPracticalScience) return { cq: 50, mcq: 25, pr: 25 };
    if (isAgriHome) return { cq: 35, mcq: 15, pr: 0 };
    if (isCA) return { cq: 0, mcq: 0, pr: 50 };
    if (lower.includes('ধর্ম') || lower.includes('religion') || lower.includes('islam') || lower.includes('hindu') || lower.includes('ইসলাম') || lower.includes('হিন্দ')) return { cq: 70, mcq: 30, pr: 0 };
    return { cq: 70, mcq: 30, pr: 0 };
  }

  return { cq: 70, mcq: 30, pr: 0 };
};

// সাবজেক্ট হেডারের নিচে দেখানোর ব্রেকডাউন লেবেল — সেলের ভেতরে যে ক্রমে মার্ক যোগ হয় (CQ+MCQ, প্রয়োজনে +PRA) সেটিই
const getHeaderBreakLabel = (name, isNT, group, isPrimary) => {
  if (isPrimary) return '';
  const spec = getSubjectMaxima(name, isNT, group);
  const parts = [];
  if (spec.cq > 0) parts.push('CQ');
  if (spec.mcq > 0) parts.push('MCQ');
  if (spec.pr > 0) parts.push('PRA');
  // একক অংশ (শুধু CQ বা শুধু PRA) হলে আলাদা করে দেখানোর দরকার নেই
  return parts.length > 1 ? parts.join('+') : '';
};

// PRIMARY written ceiling: 100 for every subject, 50 for drawing (অংকন) - imported from
// utils/primaryMaxima so this table, the Result Card, the transcript and the merit list all use
// the same maxima as the backend (results/utils.py get_subject_maxima + Result.save()).

const computeGpa = (pct, isPassed = false) => {
  // পাস করেছে কিন্তু শতকরা এখনো ৩৩-এর নিচে (round-off, যেমন ৮/২৫ = ৩২%) — সর্বনিম্ন গ্রেড পয়েন্ট ১.০।
  if (isPassed && pct < 33) pct = 33;
  if (pct >= 80) return 5.0; if (pct >= 70) return 4.0; if (pct >= 60) return 3.5;
  if (pct >= 50) return 3.0; if (pct >= 40) return 2.0; if (pct >= 33) return 1.0;
  return 0.0;
};

const computeGradeForCGPA = (gpa, fails) => {
  if (fails > 0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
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

// পত্র (১ম/২য়) শনাক্ত করার অভিন্ন প্যাটার্ন — শুধু '১ম/২য়' সংখ্যা নয়, 'প্রথম/দ্বিতীয়' শব্দরূপও ধরে।
// নাহলে "ইংরেজি প্রথম পত্র"-কে combined ভেবে বাদ দেওয়া হয় এবং ১ম পত্রের নম্বর মোট থেকে হারিয়ে যায়।
const SPECIFIC_PAPER_PAT = /(1st|2nd|১ম|২য়|২য়|first|second|প্রথম|দ্বিতীয়|দ্বিতীয়|দিতীয়)/i;

// বিকল্প/ঐচ্ছিক বিষয় (আরবি/সংস্কৃত/পালি/সংস্কৃতি) — ব্যাকএন্ডে (results/signals.py-এর ALT_SUBJECT_KEYWORDS)
// এগুলো "optional/alternative" হিসেবে ধরা হয়; মোটে এই বিষয়ের শুধু ৪০% সীমার উপরের অংশ (excess) যোগ হয়।
// Class Results / Result Card / Merit List — তিন জায়গায় যেন একই মোট আসে সে জন্য এখানেও একই নিয়ম।
const ALT_SUBJECT_PAT = /arabic|আরবি|আরবী|sanskrit|সংস্কৃত|pali|পালি|\bculture\b|সংস্কৃতি|সাঁওতাল|santali/i;

const normalizeSubjKey = (n) => {
    const low = String(n).toLowerCase().trim().replace(/[\u200B-\u200D\uFEFF]/g, '');
    // Use very strict detection for papers to avoid English word matching 'i'
    const is2 = /([- ](২য়|২য়|2nd|second|ii|দ্বি[তত]ীয|দ্বিতীয়|দ্বিতীয়)(\s|$))|(\bii\b)/i.test(low);
    const has1 = /([- ]([১1]ম|1st|first|i|প্রথম)(\s|$))|(\bi\b)/i.test(low);

    if (low.includes('higher') || low.includes('উচ্চতর')) return 'higher';
    if (low.includes('math') || low.includes('গণিত') || low.includes('গনিত')) return 'math';
    if (low.includes('history') || low.includes('ইতিহাস') || low.includes('সভ্যতা')) return 'history';

    // Combined Science & BGS subject check (e.g. Science/BGS or বিজ্ঞান/বিজিএস)
    if (low.includes('/') && (low.includes('science') || low.includes('বিজ্ঞান')) && (low.includes('bgs') || low.includes('বাংলাদেশ') || low.includes('বিজিএস'))) {
        return 'science_bgs';
    }

    if (low.includes('bgs') || (low.includes('বাংলাদেশ') && (low.includes('পরিচয়') || low.includes('পরিচয়') || low.includes('বিজিএস'))) || (low.includes('বাঃ') && low.includes('পরিচয়')) || low.includes('global studies')) return 'bgs';

    if ((low.includes('bangla') || low.includes('বাংলা')) && !low.includes('বাংলাদেশ') && !low.includes('bangladesh')) {
        if (is2 && !has1) return 'bangla_p2';
        if (has1 && !is2) return 'bangla_p1';
        if (is2 && has1) return 'bangla_combined';
        return 'bangla';
    }
    if (low.includes('english') || low.includes('ইংরেজি') || low.includes('ইংরেজী')) {
        if (is2 && !has1) return 'english_p2';
        if (has1 && !is2) return 'english_p1';
        if (is2 && has1) return 'english_combined';
        return 'english';
    }
    if (low.includes('arabic') || low.includes('আরবি')) {
        if (is2 && !has1) return 'arabic_p2';
        if (has1 && !is2) return 'arabic_p1';
        if (is2 && has1) return 'arabic_combined';
        return 'arabic';
    }
    if (/drawing|আঁকা|অংকন|অঙ্কন|চিত্রাংকন|চিত্রাঙ্কন|চিত্রাংকণ|চিত্রাঙ্কণ/i.test(low)) return 'drawing';

    if (low.includes('religion') || low.includes('islam') || low.includes('hindu') || low.includes('ধর্ম') || low.includes('ইসলাম') || low.includes('হিন্দু') || low.includes('moral') || low.includes('নৈতিক')) return 'religion';
    if (low.includes('ict') || low.includes('তথ্য') || low.includes('information') || low.includes('communication') || low.includes('technology')) return 'ict';
    if (low.includes('physics') || low.includes('পদার্থ')) return 'physics';
    if (low.includes('chemistry') || low.includes('রসায়ন') || low.includes('রসায়ন')) return 'chemistry';
    if (low.includes('biology') || low.includes('জীব')) return 'biology';
    if (low.includes('agriculture') || low.includes('কৃষি') || low.includes('home') || low.includes('গার্হস্থ্য')) return 'agriculture';
    if (low.includes('accounting') || low.includes('হিসাব')) return 'accounting';
    if (low.includes('finance') || low.includes('ফিন্যান্স')) return 'finance';
    if (low.includes('business') || low.includes('ব্যবসায়') || low.includes('ব্যবসায়') || low.includes('entrepreneurship') || low.includes('উদ্যোগ')) return 'business';
    if (low.includes('geography') || low.includes('ভূগোল') || low.includes('ভুগোল')) return 'geography';
    if (low.includes('civics') || low.includes('পৌরনীতি') || low.includes('পৌরণীতি')) return 'civics';
    if (low.includes('economics') || low.includes('অর্থনীতি')) return 'economics';
    if (low.includes('career') || low.includes('ক্যারিয়ার') || low.includes('ক্যারিয়ার')) return 'career';
    if (low.includes('physical') || low.includes('শারীরিক') || low.includes('স্বাস্থ্য')) return 'physical_edu';
    if ((low.includes('science') || low.includes('বিজ্ঞান')) && !low.includes('social') && !low.includes('সমাজ')) return 'science';

    if (is2 && !has1) return low.replace(/([২2][য়য়য]|2nd|second|ii|দ্বিতীয়|দ্বিতীয়)/gi, '').replace(/[- ]/g, '').trim() + '_p2';
    if (has1 && !is2) return low.replace(/([১1][ম]|1st|first|i|প্রথম)/gi, '').replace(/[- ]/g, '').trim() + '_p1';

    return low;
};

const isScienceGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('science') || l.includes('বিজ্ঞান'); };
const isCommerceGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('commerce') || l.includes('business') || l.includes('ব্যবসায়') || l.includes('ব্যবসায়'); };
const isHumanitiesGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('arts') || l.includes('humanities') || l.includes('মানবিক'); };

const getExpectedSubjects = (studentGroup, isNT, classSubjs, religionInPlay, onlyPrimary) => {
    // Only subjects that actually exist for THIS class/exam count as "expected".
    // A hardcoded global list previously made Primary classes report phantom subjects:
    // শিশু–২য় teach Arabic instead of Religion and have no ICT/Science/BGS, so those
    // showed up as mandatory and every student was marked "Absent" (and counted as failed).
    const normKeys = new Set(Array.from(classSubjs).map(s => normalizeSubjKey(s)));
    const g = String(studentGroup || '').toLowerCase();
    if (isNT) {
        if (isScienceGroup(g)) {
            ['accounting', 'finance', 'business', 'history', 'geography', 'civics', 'economics', 'sociology', 'logic'].forEach(k => normKeys.delete(k));
        } else if (isCommerceGroup(g)) {
            ['physics', 'chemistry', 'biology', 'bgs', 'history', 'geography', 'civics', 'economics', 'sociology', 'logic'].forEach(k => normKeys.delete(k));
        } else if (isHumanitiesGroup(g)) {
            ['physics', 'chemistry', 'biology', 'bgs', 'accounting', 'finance', 'business'].forEach(k => normKeys.delete(k));
        }
    }
    const classHas = (base) => normKeys.has(base) || Array.from(normKeys).some(k => k.startsWith(base + '_'));
    const subjects = new Set();
    ['math', 'ict'].forEach(k => { if (classHas(k)) subjects.add(k); });
    if (religionInPlay === undefined ? classHas('religion') : religionInPlay) subjects.add('religion');
    const checkPaper = (base) => {
        if (isNT) return [base];
        const normSubjs = Array.from(classSubjs).map(s => normalizeSubjKey(s));
        const hasP1 = normSubjs.some(k => k === base + '_p1');
        const hasP2 = normSubjs.some(k => k === base + '_p2');
        if (hasP1 || hasP2) {
            const res = [];
            if (hasP1) res.push(base + '_p1');
            if (hasP2) res.push(base + '_p2');
            return res;
        }
        return [base];
    };
    checkPaper('bangla').forEach(s => subjects.add(s));
    checkPaper('english').forEach(s => subjects.add(s));

    if (isNT) {
        if (isScienceGroup(g)) {
            ['physics', 'chemistry', 'biology', 'bgs'].forEach(s => subjects.add(s));
        } else if (isCommerceGroup(g)) {
            subjects.add('science');
            ['accounting', 'finance', 'business'].forEach(s => {
                if (classHas(s)) subjects.add(s);
            });
        } else if (isHumanitiesGroup(g)) {
            subjects.add('science');
            ['history', 'geography'].forEach(s => {
                if (classHas(s)) subjects.add(s);
            });
            if (classHas('economics')) subjects.add('economics');
            if (classHas('civics')) subjects.add('civics');
        } else {
            subjects.add('science');
            if (classHas('accounting') || classHas('finance') || classHas('business')) {
                ['accounting', 'finance', 'business'].forEach(s => { if (classHas(s)) subjects.add(s); });
            }
            if (classHas('history') || classHas('geography') || classHas('economics') || classHas('civics')) {
                ['history', 'geography'].forEach(s => { if (classHas(s)) subjects.add(s); });
                if (classHas('economics')) subjects.add('economics');
                if (classHas('civics')) subjects.add('civics');
            }
        }
    } else {
        // PRIMARY: every subject the class actually teaches counts as expected. Without this,
        // subjects outside the core list - আরবি, অংকন, ... - were neither mandatory nor part of a
        // group, so their marks were skipped entirely: they never reached মোট / টিউটোরিয়াল and the
        // merit rank disagreed with the Result Card (a 586-mark student showed মোট 359, rank 1
        // instead of 2). Primary classes have no optional/partial subjects, so this is safe.
        // 6-8 is deliberately NOT included here: those classes do have partial subjects
        // (হিন্দু ধর্ম, শারীরিক শিক্ষা, half-entered papers) and treating them as mandatory would
        // mark students as failed - that needs a separate, school-confirmed change.
        if (onlyPrimary) {
            normKeys.forEach(k => subjects.add(k));
        }
        ['science', 'bgs'].forEach(k => { if (classHas(k)) subjects.add(k); });
    }
    return subjects;
};

const CO_CURRICULAR = [
  'শারীরিক', 'বই পড়া', 'বই পড়া', 'achievement', 'continuous', 'wcat', 'শারিরীক',
  'ক্যারিয়ার', 'ক্যারিয়ার', 'career', 'চারু', 'কারুকলা', 'arts', 'crafts',
  'life and work', 'জীবনমুখী', 'কর্ম', 'word collection', 'ওয়ার্ড কালেকশন',
  'স্বাস্থ্য সুরক্ষা', 'health protection'
];

// ব্যবহারকারীর নির্দেশিত কিছু বিষয় (শারীরিক শিক্ষা ও স্বাস্থ্য, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা,
// জীবন ও জীবিকা, শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি) কখনো শিক্ষার্থীকে ফেল করায় না — নম্বর থাকুক বা না থাকুক।
// নম্বর থাকলে গ্রেড হবে (কখনো 'F' নয়), নম্বর না থাকলে সারি সম্পূর্ণ লুকানো হয় — অনুপস্থিত/ফেল কিছুই দেখানো হয় না।
// GPA/মেধা আগের মতোই অপরিবর্তিত থাকে।
const NEVER_FAIL_KEYWORDS = [
  'শারীরিক', 'physical education',
  'ক্যারিয়ার', 'ক্যারিয়ার', 'career education', 'career',
  'স্বাস্থ্য সুরক্ষা', 'health protection', 'health safety',
  'জীবন ও জীবিকা', 'life and livelihood', 'livelihood',
  'শিল্প ও সংস্কৃতি', 'arts and culture',
  'আরবি', 'আরবী', 'arabic',
  'সংস্কৃতি'
];
const isNeverFailSubject = (name) => {
  const s = String(name || '').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase();
  if (!s) return false;
  if (/\bculture\b/.test(s)) return true;
  return NEVER_FAIL_KEYWORDS.some(k => s.includes(k));
};
const isRelSubj = (n) => /religion|islam|hindu|buddhist|christian|ধর্ম|ইসলাম|হিন্দু|বৌদ্ধ|খ্রিস্ট/i.test(String(n));
const isArabicSubj = (n) => /arabic|আরবি|আরবী/i.test(String(n));
// Early Primary grades (শিশু–২য়) teach Arabic in place of Religion. ৩য়–৫ম DO teach ধর্ম,
// so the substitution must never be applied to them.
const EARLY_PRIMARY_PAT = /প্লে|play|nursery|শিশু|প্রথম|১ম|\b1st\b|\b1\b|দ্বিতীয়|দ্বিতীয়|২য়|২য়|\b2nd\b|\b2\b|class\s*[12]\b|শ্রেণি\s*[১২]|শ্রেণী\s*[১২]/i;
const isEarlyPrimaryName = (n) => EARLY_PRIMARY_PAT.test(String(n || ''));

const getSubjectName = (r, subjectsList = []) => {
    if (r.subject_name) return r.subject_name;
    if (typeof r.subject === 'string' && r.subject.trim() !== '') return r.subject;
    if (r.subject?.name) return r.subject.name;
    if (r.subject_detail?.name) return r.subject_detail.name;
    if (r.subject != null || r.subject_id != null) {
        const sid = String(r.subject?.id || r.subject_id || r.subject || '');
        if (sid) {
            const found = subjectsList.find(s => String(s.id) === sid || String(s.name) === sid);
            if (found) return found.name;
        }
    }
    return '';
};

const inferGroup = (resList, isNT, subjectsList = []) => {
    if (!isNT || !resList || resList.length === 0) return '';
    const count = (regex) => resList.filter(r => {
        const name = getSubjectName(r, subjectsList);
        const hasMarks = (parseFloat(r.written_marks) > 0 || parseFloat(r.mcq_marks) > 0 || parseFloat(r.practical_marks) > 0 || parseFloat(r.total_obtained) > 0);
        return hasMarks && regex.test(String(name).toLowerCase());
    }).length;
    // Core group subjects (excluding optional higher math to avoid misclassifying commerce/humanities)
    const sciCount = count(/physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব/i);
    const comCount = count(/accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i);
    const humCount = count(/history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি/i);
    const takesGeneralScience = resList.some(r => {
        const name = getSubjectName(r, subjectsList).toLowerCase();
        const hasMarks = (parseFloat(r.written_marks) > 0 || parseFloat(r.mcq_marks) > 0 || parseFloat(r.practical_marks) > 0 || parseFloat(r.total_obtained) > 0);
        return hasMarks && (name === 'science' || name === 'বিজ্ঞান' || name === 'general science' || name === 'সাধারণ বিজ্ঞান');
    });

    if (takesGeneralScience && sciCount < 2) {
        if (comCount > humCount) return 'commerce';
        if (humCount > comCount) return 'humanities';
        if (comCount > 0) return 'commerce';
        if (humCount > 0) return 'humanities';
    }

    if (sciCount > 0 && sciCount >= comCount && sciCount >= humCount) return 'science';
    if (comCount > 0 && comCount >= humCount) return 'commerce';
    if (humCount > 0) return 'humanities';
    return '';
};

const isCrossGroupSubject = (subKey, studentGroup, isNT = true) => {
    if (!isNT) return false;
    const lowKey = String(subKey || '').toLowerCase();
    const g = String(studentGroup || '').toLowerCase();
    if (!g) return false;

    const isSciSub = /physics|chemistry|biology|higher|chem|phys|bio|পদার্থ|রসায়ন|রসায়ন|কেমিস্ট্রি|জীব|ফিজিক্স|বায়োলজি|বায়োলজি|উচ্চতর/i.test(lowKey);
    const isComSub = /accounting|finance|entrepreneurship|business|acc|fin|হিসাব|ফিন্যান্স|ব্যবসায়|ব্যবসায়|উদ্যোগ/i.test(lowKey);
    const isHumSub = /history|geography|civics|economics|sociology|logic|ইতিহাস|ভূগোল|ভুগোল|পৌরনীতি|অর্থনীতি|সমাজকর্ম|যুক্তিবিদ্যা/i.test(lowKey);
    const isGenSci = (lowKey === 'science' || lowKey.includes('সাধারণ বিজ্ঞান') || lowKey.includes('general science')) && !isSciSub;
    const isBgsSub = /bgs|bangladesh|global studies|বাংলাদেশ ও বিশ্ব|বিশ্বপরিচয়|বিশ্বপরিচয়|সমাজ|social science/i.test(lowKey);

    const isSciGroup = g.includes('science') || g.includes('বিজ্ঞান');
    const isComGroup = g.includes('commerce') || g.includes('business') || g.includes('ব্যবসায়') || g.includes('ব্যবসায়') || g.includes('ব্যবসা');
    const isHumGroup = g.includes('arts') || g.includes('humanities') || g.includes('মানবিক');

    if (isSciGroup) {
        if (isComSub || isHumSub || isGenSci) return true;
    } else if (isComGroup) {
        if (isSciSub || isHumSub || isBgsSub) return true;
    } else if (isHumGroup) {
        if (isSciSub || isComSub || isBgsSub) return true;
    }
    return false;
};

const inferClassGroupFromAllResults = (allRes, isNT, subjectsList = []) => {
    if (!isNT || !allRes || allRes.length === 0) return '';
    let com = 0, hum = 0, sci = 0;
    allRes.forEach(r => {
        const name = String(getSubjectName(r, subjectsList)).toLowerCase();
        const hasMarks = (parseFloat(r.written_marks) > 0 || parseFloat(r.mcq_marks) > 0 || parseFloat(r.practical_marks) > 0 || parseFloat(r.total_obtained) > 0);
        if (!hasMarks) return;
        if (/accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i.test(name)) com++;
        else if (/history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি/i.test(name)) hum++;
        else if (/physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব/i.test(name)) sci++;
    });
    if (com > sci && com >= hum && com > 0) return 'commerce';
    if (hum > sci && hum >= com && hum > 0) return 'humanities';
    if (sci > com && sci > hum && sci > 0) return 'science';
    return '';
};

const parseRoll = (r) => {
  const eng = String(r || '').replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d));
  const n = parseInt(eng.replace(/\D/g, ''));
  return isNaN(n) ? 999999 : n;
};

const normalizeExamType = (type, name = '') => {
  const t = (type || '').toLowerCase().trim();
  const n = (name || '').toLowerCase().trim();
  const combined = `${n} ${t}`.trim();
  if (/pre[-_\s]?test|প্রাক[-_\s]?নির্বাচনী/i.test(combined)) return 'pre_test';
  if (/half[-_\s]?yearly|semi|mid|অর্ধ[-_\s]?বার্ষিক/i.test(combined)) return 'half_yearly';
  // 'প্রান্তিক' (প্রথম/দ্বিতীয় প্রান্তিক) = terminal। নাম থেকে আগে নির্ধারণ করা হয়, যাতে পুরোনো ভুল
  // exam_type ('annual') একে ছাপিয়ে না দেয়।
  if (/প্রান্তিক|টার্মিনাল|terminal/i.test(n)) return 'terminal';
  if (/annual|final|বার্ষিক/i.test(combined)) return 'annual';
  if (/model|মডেল/i.test(combined)) return 'model';
  if (/first[-_\s]?term|প্রথম[-_\s]?সাময়িক/i.test(combined)) return 'first_term';
  if (/terminal|টার্মিনাল/i.test(combined)) return 'terminal';
  if (/test|নির্বাচনী|টেস্ট/i.test(combined)) return 'test';
  if (['half_yearly', 'pre_test', 'annual', 'test', 'model', 'first_term', 'terminal'].includes(t)) {
    return t;
  }
  return t || 'other';
};

// Strict, single source of truth for "does this examination belong to the selected year?".
// An exam with no resolvable year can never be attributed to a specific year, so it must NOT
// match any year - otherwise it would leak into every year's report.
const examMatchesYear = (exam, year) => {
  if (year === undefined || year === null || year === '') return true;
  const exY = exam?.year ?? exam?.academic_year ?? null;
  if (exY === null || exY === undefined || exY === '') return false;
  return String(exY) === String(year);
};

export default function ClassResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { classrooms, subjects: contextSubjects, refreshClassrooms } = useAcademics();
  const { school: schoolInfo } = useSchool();
  const isMounted = React.useRef(true);
  const [selectedClass, setSelectedClass] = useState(() => {
    return new URLSearchParams(window.location.search).get('classroom') || '';
  });
  const [sections, setSections] = useState([]);
  const [selectedSections, setSelectedSections] = useState(() => {
    const p = new URLSearchParams(window.location.search).get('section') || '';
    return p ? p.split(',').filter(Boolean) : [];
  });
  const selectedSection = selectedSections.length === 1 ? selectedSections[0] : '';
  const [selectedYear, setSelectedYear] = useState(() => {
    return new URLSearchParams(window.location.search).get('year') || new Date().getFullYear();
  });
  const pendingClassRef = React.useRef('');
  const pendingSectionRef = React.useRef('');

  // SAFETY: Only apply pending classroom/section after async lists finish loading.
  // Prevents MUI Select "out-of-range value" error on URL-hydration with query params.
  useEffect(() => {
    const pending = pendingClassRef.current;
    if (!pending) return;
    if (classrooms.some(c => String(c.id) === String(pending))) {
      setSelectedClass(String(pending));
      pendingClassRef.current = '';
    }
  }, [classrooms]);
  useEffect(() => {
    const pending = pendingSectionRef.current;
    if (!pending) return;
    const pendingArr = pending.split(',').filter(Boolean);
    if (pendingArr.some(p => sections.some(s => String(s.id) === String(p)))) {
      setSelectedSections(pendingArr.filter(p => sections.some(s => String(s.id) === String(p))));
      pendingSectionRef.current = '';
    }
  }, [sections]);

  const [students, setStudents] = useState([]);
  const [classSubjectsList, setClassSubjectsList] = useState([]);
  const [subjectMarkConfigs, setSubjectMarkConfigs] = useState([]);
  const [resultsByStudent, setResultsByStudent] = useState(new Map());
  const [overallTotals, setOverallTotals] = useState(new Map());
  const [loading, setLoading] = useState(false);
  const [selectedExam, setSelectedExam] = useState(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get('exam') || p.get('examination') || 'annual';
  });
  // ক্লাস রেজাল্টস প্রিন্ট/জেনারেট করার সময় কোন ভাষায় দেখানো হবে ('bn' | 'en')
  const [resultLang, setResultLang] = useState('bn');
  // নতুন রোল কলাম ডিফল্টভাবে হায়েড; "নতুন রোল" বাটনে ক্লিক করলে মেধাক্রমের বদলে নতুন রোল কলাম দেখানো হয়।
  const [showNewRoll, setShowNewRoll] = useState(false);
  const [sectionSelectOpen, setSectionSelectOpen] = useState(false);
  // প্রিন্ট ওরিয়েন্টেশন: <head>-এ দুটি @page স্টাইলশিট আগে থেকেই থাকা অবস্থায় ক্লিক হ্যান্ডলারেই
  // সিঙ্ক্রোনাসভাবে একটি চালু করা হয়, তারপর সাথে সাথে window.print() — setTimeout দিয়ে ডিলে করলে
  // Chrome ইউজার-অ্যাক্টিভেশন হারিয়ে @page size উপেক্ষা করে ডিফল্ট (পোট্রয়েট) প্রিন্ট করে।
  const printLandscapeRef = useRef(null);
  const printPortraitRef = useRef(null);

  useEffect(() => {
    const makeSheet = (id, orientation) => {
      const el = document.createElement('style');
      el.id = id;
      el.textContent = `@media print { @page { size: A4 ${orientation}; margin: 5mm; } }`;
      document.head.appendChild(el);
      return el;
    };
    const landscapeEl = makeSheet('cr-print-landscape', 'landscape');
    const portraitEl = makeSheet('cr-print-portrait', 'portrait');
    printLandscapeRef.current = landscapeEl;
    printPortraitRef.current = portraitEl;
    if (landscapeEl.sheet) landscapeEl.sheet.disabled = false;
    if (portraitEl.sheet) portraitEl.sheet.disabled = true;
    return () => {
      landscapeEl.remove();
      portraitEl.remove();
    };
  }, []);

  // ওরিয়েন্টেশন বদলে প্রিন্ট — সম্পূর্ণ সিঙ্ক্রোনাস, তাই কোন ডিলে/স্টেট-আপডেট লাগে না
  const handleOrientationPrint = useCallback((orientation) => {
    const landscapeEl = printLandscapeRef.current;
    const portraitEl = printPortraitRef.current;
    if (landscapeEl?.sheet) landscapeEl.sheet.disabled = orientation !== 'landscape';
    if (portraitEl?.sheet) portraitEl.sheet.disabled = orientation !== 'portrait';
    window.print();
  }, []);

  // "বাংলায় জেনারেট করুন" / "ইংরেজীতে জেনারেট করুন" — flushSync দিয়ে সিঙ্ক্রোনাস রেন্ডার করে সাথে সাথে প্রিন্ট
  const handleGenerate = useCallback((lang) => {
    flushSync(() => setResultLang(lang));
    window.print();
  }, []);

  const isClassNineOrTen = useMemo(() => {
    const cls = classrooms.find(c => String(c.id) === String(selectedClass));
    if (!cls) return false;
    const text = String(cls.name || '').toLowerCase();
    return /নবম|দশম|ssc|nine|ten|\bix\b|\bx\b|নাইন|টেন|৯|১০|\b9\b|\b10\b/i.test(text);
  }, [selectedClass, classrooms]);

  // ষষ্ঠ–অষ্টম শ্রেণি: বাংলা ১ম+২য় ও ইংরেজি ১ম+২য় একসাথে হিসাব হয়, এবং দুই পত্রের
  // সিকিউ(CQ)+এমসিকিউ(MCQ) একসাথে (combined) পাশ-ফেল নির্ধারিত হয় (নবম-দশমের মতো আলাদা নয়)।
  const isClassSixToEight = useMemo(() => {
    if (isClassNineOrTen) return false;
    const cls = classrooms.find(c => String(c.id) === String(selectedClass));
    if (!cls) return false;
    const text = String(cls.name || '').toLowerCase();
    return /ষষ্ঠ|সপ্তম|অষ্টম|six|seven|eight|\b6\b|\b7\b|\b8\b/i.test(text);
  }, [selectedClass, classrooms, isClassNineOrTen]);

  const currentGroupFromURL = useMemo(() => {
    const sec = sections.find(s => String(s.id) === String(selectedSection));
    const text = String(sec?.name || '').toLowerCase();
    if (text.includes('commerce') || text.includes('business') || text.includes('ব্যবসায়') || text.includes('ব্যবসায়')) return 'Commerce';
    if (text.includes('arts') || text.includes('humanities') || text.includes('মানবিক')) return 'Humanities';
    if (text.includes('science') || text.includes('বিজ্ঞান')) return 'Science';
    return '';
  }, [selectedSection, sections]);

  const studentListFiltered = useMemo(() => {
    return students.filter(s => {
        const fn = (s.user?.first_name || '').toUpperCase();
        const ln = (s.user?.last_name || '').toUpperCase();
        const fullName = (fn + ' ' + ln).trim();
        const isTC = fullName.includes('TC') || fn.includes('TC') || ln.includes('TC');
        const hasNoInfo = !fn && !ln && !s.roll_number;

        if (selectedSections.length > 0) {
            const stuSecId = String(s.section?.id || s.section || s.section_id || '');
            if (!selectedSections.map(String).includes(stuSecId)) return false;
        }
        return !isTC && !hasNoInfo;
    }).sort((a, b) => parseRoll(a.roll_number) - parseRoll(b.roll_number));
  }, [students, selectedSections.join(',')]);

  const detectedGroup = useMemo(() => {
    if (!isClassNineOrTen) return '';

    // ১. সিলেক্টেড সেকশনের নাম বা ইউআরএল গ্রুপ সবার আগে প্রাধান্য পাবে (সবচেয়ে নির্ভরযোগ্য)
    if (currentGroupFromURL) {
        const urlG = currentGroupFromURL.toLowerCase();
        if (urlG.includes('science') || urlG.includes('বিজ্ঞান')) return 'science';
        if (urlG.includes('commerce') || urlG.includes('business') || urlG.includes('ব্যবসায়') || urlG.includes('ব্যবসায়')) return 'commerce';
        if (urlG.includes('arts') || urlG.includes('humanities') || urlG.includes('মানবিক')) return 'humanities';
    }

    // ১.১ সেকশন অবজেক্ট থেকে সরাসরি সার্চ
    if (selectedSection) {
        const sec = sections.find(s => String(s.id) === String(selectedSection));
        if (sec?.name) {
            const secName = String(sec.name).toLowerCase();
            if (secName.includes('science') || secName.includes('বিজ্ঞান')) return 'science';
            if (secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়')) return 'commerce';
            if (secName.includes('arts') || secName.includes('humanities') || secName.includes('মানবিক')) return 'humanities';
        }
    }

    // ২. শিক্ষার্থীদের প্রোফাইল থেকে গ্রুপ চেক করা
    const firstWithGroup = studentListFiltered.find(s => s.student_group || s.group);
    if (firstWithGroup?.student_group || firstWithGroup?.group) {
        let g = (firstWithGroup.student_group || firstWithGroup.group).toLowerCase();
        if (g.includes('science') || g.includes('বিজ্ঞান')) return 'science';
        if (g.includes('commerce') || g.includes('business') || g.includes('ব্যবসায়') || g.includes('ব্যবসায়')) return 'commerce';
        if (g.includes('arts') || g.includes('humanities') || g.includes('মানবিক')) return 'humanities';
    }

    // ৩. সেকশনের সকল রেজাল্ট ডাটা থেকে ইনফার করা
    if (resultsByStudent.size > 0) {
        let sciCount = 0, comCount = 0, humCount = 0;
        for (const resList of resultsByStudent.values()) {
            const inferred = inferGroup(resList, true, contextSubjects);
            if (inferred === 'commerce') comCount++;
            else if (inferred === 'humanities') humCount++;
            else if (inferred === 'science') sciCount++;
        }
        if (comCount >= sciCount && comCount >= humCount && comCount > 0) return 'commerce';
        if (humCount >= sciCount && humCount >= comCount && humCount > 0) return 'humanities';
        if (sciCount > comCount && sciCount > humCount && sciCount > 0) return 'science';

        // ৩.১ ফলাফলের মাধ্যমে যদি গ্রুপ বের করা যায় (যেমন: ব্যবসায় সাবজেক্টের নম্বর থাকলে)
        let hasComSubjs = false, hasHumSubjs = false, hasSciSubjs = false;
        for (const resList of resultsByStudent.values()) {
            for (const r of resList) {
                const tot = parseFloat(r.total_obtained) || 0;
                const sumParts = (parseFloat(r.written_marks)||0) + (parseFloat(r.mcq_marks)||0) + (parseFloat(r.practical_marks)||0);
                if (tot > 0 || sumParts > 0) {
                    const name = String(getSubjectName(r, contextSubjects)).toLowerCase();
                    if (/accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i.test(name)) hasComSubjs = true;
                    if (/history|geography|civics|economics|ইতিহাস|ভূগোল|পৌরনীতি|অর্থনীতি/i.test(name)) hasHumSubjs = true;
                    if (/physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব/i.test(name)) hasSciSubjs = true;
                }
            }
        }
        if (hasComSubjs && !hasSciSubjs) return 'commerce';
        if (hasHumSubjs && !hasSciSubjs) return 'humanities';
        if (hasSciSubjs && !hasComSubjs && !hasHumSubjs) return 'science';
    }

    return '';
  }, [selectedSection, sections, studentListFiltered, currentGroupFromURL, isClassNineOrTen, resultsByStudent, contextSubjects]);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const updateUrl = useCallback((updates) => {
    const params = new URLSearchParams(window.location.search);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === '' || val === null || val === undefined) params.delete(key);
      else params.set(key, String(val));
    });
    const newSearch = params.toString();
    if (window.location.search.substring(1) !== newSearch) {
      navigate({ search: newSearch }, { replace: true });
    }
  }, [navigate]);

  useEffect(() => { if (id) refreshClassrooms(id); }, [id, refreshClassrooms]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const qClass = params.get('classroom') || '';
    const qSection = params.get('section') || '';
    const qYear = params.get('year') || '';
    const qExam = params.get('exam') || params.get('examination') || '';

    if (qClass && qClass !== selectedClass) {
      const ok = classrooms.some(c => String(c.id) === String(qClass));
      if (ok) setSelectedClass(String(qClass));
      else pendingClassRef.current = qClass;
    }
    if (qSection !== undefined && qSection !== selectedSections.join(',')) {
      const secArr = qSection ? qSection.split(',').filter(Boolean) : [];
      setSelectedSections(secArr);
    }
    if (qYear && String(qYear) !== String(selectedYear)) setSelectedYear(qYear);
    if (qExam && qExam !== selectedExam) setSelectedExam(qExam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  const handleClassChange = (cVal) => {
    setSelectedClass(cVal);
    setSelectedSections([]);
    updateUrl({ classroom: cVal, section: '' });
  };

  const handleSectionChange = (val) => {
    let newSecs = [];
    if (Array.isArray(val)) {
      if (val.includes('ALL')) {
        const last = val[val.length - 1];
        if (last === 'ALL') {
          newSecs = [];
          setSectionSelectOpen(false);
        } else {
          newSecs = val.filter(v => v !== 'ALL');
        }
      } else {
        newSecs = val;
      }
    } else if (val === 'ALL' || !val) {
      newSecs = [];
      setSectionSelectOpen(false);
    } else {
      newSecs = [val];
    }
    setSelectedSections(newSecs);
    updateUrl({ section: newSecs.join(',') });
  };

  const handleExamChange = (exVal) => {
    setSelectedExam(exVal);
    updateUrl({ exam: exVal });
  };

  const handleYearChange = (yVal) => {
    setSelectedYear(yVal);
    updateUrl({ year: yVal });
  };

  const lastFetched = React.useRef("");
  const fetchController = React.useRef(null);
  const runIdRef = React.useRef(0);

  useEffect(() => {
    if (!id || !selectedClass) return;

    const fetchKey = `${id}-${selectedClass}-${selectedSections.join(',')}-${selectedExam}-${selectedYear}`;
    // Same selection re-running (e.g. class meta/grade detection finishing) must not
    // wipe the already-visible rows — only a genuinely new selection clears the table.
    const isNewSelection = fetchKey !== lastFetched.current;
    if (fetchController.current) fetchController.current.abort();
    fetchController.current = new AbortController();
    // Per-run token: any state write from a superseded/aborted run is ignored.
    const runId = ++runIdRef.current;
    const currentSchoolId = id;
    const isStale = () => !isMounted.current || currentSchoolId !== id || runIdRef.current !== runId;

    // Strict isolation: clear whatever was rendered before the moment the selection
    // changes, so a failed / aborted / early-returned fetch can never leave another
    // exam's (or another year's) data on screen.
    if (isNewSelection) {
        setResultsByStudent(new Map());
        setOverallTotals(new Map());
        setLoading(true);
    }

    (async () => {
        try {
            // Run initial metadata queries in parallel for high speed (0ms-300ms)
            const [secRes, subRes, stuRes, examRes, cfgRes] = await Promise.all([
                scopedGet('/api/academics/sections/', currentSchoolId, { classroom: selectedClass }).catch(() => ({ data: [] })),
                scopedGet('/api/academics/subjects/', currentSchoolId, { classroom: selectedClass, section: selectedSections.length > 0 ? selectedSections.join(',') : undefined, page_size: 200 }).catch(() => ({ data: [] })),
                scopedGet('/api/academics/enrollments/', currentSchoolId, { academic_year: selectedYear, classroom: selectedClass, section: selectedSections.length > 0 ? selectedSections.join(',') : undefined }).catch(() => ({ data: [] })),
                scopedGet('/api/results/examinations/', currentSchoolId, { ...(selectedClass ? { classroom: selectedClass } : {}), page_size: 100 }).catch(() => ({ data: [] })),
                scopedGet('/api/subject-mark-configs/', currentSchoolId, { page_size: 200 }).catch(() => ({ data: [] }))
            ]);

            if (isStale()) return;

            const fetchedSections = Array.isArray(secRes.data) ? secRes.data : (secRes.data?.results || []);
            setSections(fetchedSections);

            const assignedList = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.results || []);
            setClassSubjectsList(assignedList);

            const fetchedCfgs = Array.isArray(cfgRes.data) ? cfgRes.data : (cfgRes.data?.results || cfgRes.data?.subject_mark_configs || []);
            setSubjectMarkConfigs(fetchedCfgs);

            // Year/class roster comes from immutable enrollment snapshots, not
            // the pupil's current class (which changes after promotion).
            const fetchedEnrollments = Array.isArray(stuRes.data) ? stuRes.data : (stuRes.data?.results || []);
            const fetchedStudents = fetchedEnrollments.map(row => row.student ? ({
                ...row.student,
                classroom: row.classroom || row.student.classroom,
                section: row.section !== undefined ? row.section : row.student.section,
                roll_number: row.roll_number,
                enrollment_id: row.id,
                enrollment_status: row.status,
            }) : row).filter(Boolean);
            setStudents(fetchedStudents);

            if (selectedSections.length > 0) {
                const secIds = selectedSections.map(String);
                const anyStudentInSection = fetchedStudents.some(s =>
                    secIds.includes(String(s.section?.id || s.section || '')));
                if (!anyStudentInSection && fetchedStudents.length > 0) {
                    setSelectedSections([]);
                    updateUrl({ section: '' });
                    return;
                }
            }

            const activeStudents = fetchedStudents.filter(s => {
                const fn = (s.user?.first_name || '').toUpperCase();
                const ln = (s.user?.last_name || '').toUpperCase();
                const fullName = (fn + ' ' + ln).trim();
                const isTC = fullName.includes('TC') || fn.includes('TC') || ln.includes('TC');
                const hasNoInfo = !fn && !ln && !s.roll_number;

                if (selectedSections.length > 0) {
                    const stuSecId = String(s.section?.id || s.section || s.section_id || '');
                    if (!selectedSections.map(String).includes(stuSecId)) return false;
                }

                return !isTC && !hasNoInfo;
            });

            if (activeStudents.length === 0) {
                lastFetched.current = fetchKey;
                if (isNewSelection) {
                    setResultsByStudent(new Map());
                    setOverallTotals(new Map());
                }
                setLoading(false);
                return;
            }

            // Fetch Examination Results in parallel for all matching exam IDs
            const examList = Array.isArray(examRes.data) ? examRes.data : (Array.isArray(examRes.data?.results) ? examRes.data.results : []);
            const matchingExams = examList.filter(ex => {
                const clsId = String(typeof ex.classroom === 'object' ? (ex.classroom?.id || ex.classroom?.classroom_id || '') : (ex.classroom || ex.classroom_id || ''));
                const matchesExamSelect = String(ex.id) === String(selectedExam)
                    || normalizeExamType(ex.exam_type, ex.name) === normalizeExamType(selectedExam);
                return (!selectedClass || clsId === String(selectedClass))
                    && matchesExamSelect
                    && examMatchesYear(ex, selectedYear);
            });
            const examIds = matchingExams.map(ex => ex.id);

            let allResults = [];
            if (examIds.length > 0) {
                const resultFetches = examIds.map(eId =>
                    scopedGet('/api/results/results/', currentSchoolId, {
                        classroom: selectedClass || undefined,
                        section: selectedSections.length > 0 ? selectedSections.join(',') : undefined,
                        year: selectedYear,
                        examination: eId,
                        page_size: 10000
                    }).catch(() => ({ data: [] }))
                );
                const resultResponses = await Promise.all(resultFetches);
                if (isStale()) return;

                resultResponses.forEach((res, index) => {
                    const eId = examIds[index];
                    const data = res.data;
                    const arr = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : []);
                    const scoped = arr.filter(r => {
                        const rid = typeof r.examination === 'object'
                            ? (r.examination?.id ?? r.examination?.examination_id)
                            : (r.examination ?? r.examination_id);
                        return String(rid) === String(eId);
                    });
                    allResults = allResults.concat(scoped);
                });
            }

            // Authoritative overall totals & merit — read the SAME StudentOverallResult rows the
            // Result Card and Merit List use, so Class Results' মোট / GPA / মেধাক্রম can never
            // disagree with them.
            let backendOverallByStudent = {};
            try {
                const matchedExamType = normalizeExamType(matchingExams[0]?.exam_type, matchingExams[0]?.name);
                const overallRes = await scopedGet('/api/results/overall/combined_rank_list_by_exam_type/', currentSchoolId, {
                    exam_type: matchedExamType,
                    classroom: selectedClass,
                    year: selectedYear,
                    page_size: 2000
                });
                const oArr = Array.isArray(overallRes.data) ? overallRes.data : (overallRes.data?.results || []);
                oArr.forEach(o => {
                    const osid = String(o?.student?.id ?? o?.student_id ?? o?.student ?? '');
                    if (osid) backendOverallByStudent[osid] = o;
                });
            } catch (_) {}

            if (isStale()) return;

        const classSubjects = new Set();
        allResults.forEach(r => {
            const sn = String(r.subject?.name || r.subject_name || '').toLowerCase();
            if (!CO_CURRICULAR.some(c => sn.includes(c.toLowerCase()))) classSubjects.add(sn);
        });

        const allResultsSorted = (Array.isArray(allResults) ? [...allResults] : []).sort((a, b) => (parseInt(a.id) || 0) - (parseInt(b.id) || 0));

        const cleanedMap = new Map();
        const sumStr = (s) => String(s || '').split('+').reduce((acc, v) => acc + (parseFloat(v) || 0), 0);

        for (const s of activeStudents) {
            const stuRes = allResultsSorted.filter(r => String(r.student?.id || r.student) === String(s.id));

            // Religion suppression for table display (Matches Merit List logic)
            const relResults = stuRes.filter(r => isRelSubj(r.subject?.name || r.subject_name));
            let suppressedIds = new Set();
            if (relResults.length > 1) {
                const withMarks = relResults.map(r => {
                    const w = sumStr(r.written_marks), m = sumStr(r.mcq_marks), p = sumStr(r.practical_marks);
                    const hasActual = (r.written_marks !== '' && r.written_marks !== null) || (r.mcq_marks !== '' && r.mcq_marks !== null) || (r.practical_marks !== '' && r.practical_marks !== null);
                    const total = (w + m + p) > 0 ? (w + m + p) : (parseFloat(r.total_obtained) || 0);
                    return { sid: String(r.subject?.id || r.subject || r.subject_name), total, hasActual };
                }).filter(x => x.total > 0).sort((a, b) => {
                    if (a.hasActual !== b.hasActual) return a.hasActual ? -1 : 1;
                    return b.total - a.total;
                });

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

            const subjectMap = new Map();
            stuRes.forEach(r => {
                const sid = String(r.subject?.id || r.subject || r.subject_name);
                if (suppressedIds.has(sid)) return;

                const rawName = String(r.subject_name || r.subject?.name || '').toLowerCase().trim();
                let key = normalizeSubjKey(rawName);

                // Skip redundant combined records if specific papers exist (Matches Merit List logic)
                const isCombined = !SPECIFIC_PAPER_PAT.test(rawName);
                const hasSpecificPapers = stuRes.some(x => {
                    const xName = String(x.subject?.name || x.subject_name || '').toLowerCase();
                    const xKey = normalizeSubjKey(xName);
                    // Match by prefix (e.g., english_p1 matches english) or exact match
                    return (xKey.startsWith(key.split('_')[0]) && SPECIFIC_PAPER_PAT.test(xName)) || xKey === key + '_p1' || xKey === key + '_p2';
                });
                if (isClassNineOrTen && isCombined && hasSpecificPapers) return;

                const hasActualMarks = (r.written_marks !== '' && r.written_marks !== null && r.written_marks !== undefined) ||
                                       (r.mcq_marks !== '' && r.mcq_marks !== null && r.mcq_marks !== undefined) ||
                                       (r.practical_marks !== '' && r.practical_marks !== null && r.practical_marks !== undefined) ||
                                       (r.total_obtained !== '' && r.total_obtained !== null && r.total_obtained !== undefined && parseFloat(r.total_obtained) > 0);

                const w = sumStr(r.written_marks);
                const m = sumStr(r.mcq_marks);
                const p = sumStr(r.practical_marks);
                const dbTotal = parseFloat(r.total_obtained) || 0;
                const rTotal = (w + m + p) > 0 ? (w + m + p) : dbTotal;
                const hasInput = hasActualMarks && rTotal > 0;

                // Prefer record with marks (Aggressive Deduplication)
                const existing = subjectMap.get(key);
                if (!existing || (hasActualMarks && !existing.hasActualMarks) || (hasActualMarks === !!existing.hasActualMarks && rTotal > (existing.total_obtained || 0))) {
                    subjectMap.set(key, { ...r, sumW: w, sumM: m, sumP: p, hasMarks: hasInput, hasActualMarks, total_obtained: rTotal, standard_key: key });
                }
            });
            cleanedMap.set(String(s.id), Array.from(subjectMap.values()));
        }
        setResultsByStudent(cleanedMap);

        const totals = new Map();
        for (const stu of activeStudents) {
            const sid = String(stu.id);
            const resList = cleanedMap.get(sid) || [];
            const virtualMap = new Map();
            resList.forEach(r => {
                const key = r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name || '');
                if (!virtualMap.has(key)) virtualMap.set(key, []);
                virtualMap.get(key).push(r);
            });

            const getGroupFromContext = () => {
                const secObj = fetchedSections.find(s => String(s.id) === String(stu?.section?.id || stu?.section));
                const text = String(secObj?.name || '').toLowerCase();
                if (text.includes('commerce') || text.includes('business') || text.includes('ব্যবসায়') || text.includes('ব্যবসায়')) return 'commerce';
                if (text.includes('humanities') || text.includes('arts') || text.includes('মানবিক')) return 'humanities';
                if (text.includes('science') || text.includes('বিজ্ঞান')) return 'science';
                return '';
            };

            // Detect class-level group as fallback
            let classLevelGroup = '';
            const groupCounts = { science: 0, commerce: 0, humanities: 0 };
            activeStudents.forEach(s => {
                const g = (s?.student_group || s?.group || '').toLowerCase();
                if (g.includes('science')) groupCounts.science++;
                else if (g.includes('commerce') || g.includes('business')) groupCounts.commerce++;
                else if (g.includes('arts') || g.includes('humanities')) groupCounts.humanities++;
            });
            if (groupCounts.science >= groupCounts.commerce && groupCounts.science >= groupCounts.humanities && groupCounts.science > 0) classLevelGroup = 'science';
            else if (groupCounts.commerce >= groupCounts.humanities && groupCounts.commerce > 0) classLevelGroup = 'commerce';
            else if (groupCounts.humanities > 0) classLevelGroup = 'humanities';

            const classGroupFromAllResults = inferClassGroupFromAllResults(allResults, isClassNineOrTen, contextSubjects);
            const sectionGroup = getGroupFromContext();
            const explicitGroup = (stu?.student_group || stu?.group || '').toLowerCase();
            const inferredStuGroup = inferGroup(resList, isClassNineOrTen, contextSubjects);
            const group = (
                inferredStuGroup ||
                explicitGroup ||
                sectionGroup ||
                currentGroupFromURL ||
                classGroupFromAllResults ||
                classLevelGroup
            ).toLowerCase();
            // ধর্ম is part of the curriculum wherever it is ASSIGNED to the class (৩য়–৫ম), even
            // before any marks exist. Exception: শিশু–২য় teach Arabic instead, so a stale religion
            // assignment there must not make ধর্ম mandatory.
            const religionAssigned = assignedList.some(s => isRelSubj(s?.name));
            const arabicAssigned = assignedList.some(s => isArabicSubj(s?.name));
            const religionHasResults = allResults.some(r => isRelSubj(r.subject?.name || r.subject_name || ''));
            const classLabelForReligion = (classrooms.find(c => String(c.id) === String(selectedClass)) || {}).name || '';
            const religionInPlay = religionAssigned &&
                !(arabicAssigned && !religionHasResults && isEarlyPrimaryName(classLabelForReligion));
            let expectedKeys = getExpectedSubjects(group, isClassNineOrTen, classSubjects, religionInPlay, isPrimaryClass);
            // বাংলা ১ম+২য় ও ইংরেজি ১ম+২য় — সব শ্রেণিতেই একসাথে একটি বিষয় হিসেবে ধরা হয়। base key
            // ('bangla'/'english') expected-এর শুরুতে যোগ করা হয় যাতে merge আগে প্রসেস হয় ও বিষয়টি mandatory হয়।
            if (!isClassNineOrTen) {
                const mergedExpected = [];
                if (['bangla', 'bangla_p1', 'bangla_p2', 'bangla_combined'].some(k => expectedKeys.has(k))) mergedExpected.push('bangla');
                if (['english', 'english_p1', 'english_p2', 'english_combined'].some(k => expectedKeys.has(k))) mergedExpected.push('english');
                if (mergedExpected.length) expectedKeys = new Set([...mergedExpected, ...expectedKeys]);
            }
            const takenRelId = resList.find(r => isRelSubj(r.subject?.name || r.subject_name) && (parseFloat(r.total_obtained) > 0))?.subject?.id || resList.find(r => isRelSubj(r.subject?.name || r.subject_name) && (parseFloat(r.total_obtained) > 0))?.subject;

            let fails = 0, hasAnyMarks = false, totalPoints = 0, subjectCount = 0;

            const hmList = resList.filter(r => /higher|উচ্চতর/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
            const agriList = resList.filter(r => /agriculture|home|কৃষি|গার্হস্থ্য/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
            const bioList = resList.filter(r => /biology|জীব/.test(String(r.subject?.name || r.subject_name).toLowerCase()));

            // Optional subject priority logic:
            const assignedOpt = stu?.optional_subject;
            const assignedOptId = String(assignedOpt?.id || assignedOpt || '');
            const assignedOptName = String(assignedOpt?.name || '').toLowerCase();

            let showHM = false, showAgri = false;

            if (assignedOptId || assignedOptName) {
                const isHMAssigned = (assignedOptId && hmList.some(r => String(r.subject?.id || r.subject) === assignedOptId)) || (assignedOptName && (assignedOptName.includes('higher') || assignedOptName.includes('উচ্চতর')));
                const isAgriAssigned = (assignedOptId && (agriList.some(r => String(r.subject?.id || r.subject) === assignedOptId) || bioList.some(r => String(r.subject?.id || r.subject) === assignedOptId))) || (assignedOptName && (assignedOptName.includes('agri') || assignedOptName.includes('কৃষি') || assignedOptName.includes('bio') || assignedOptName.includes('জীব')));
                if (isHMAssigned) showHM = true;
                else if (isAgriAssigned) showAgri = true;
                else {
                    const hmTotal = hmList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);
                    const agriTotal = agriList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);
                    showHM = isClassNineOrTen && (hmTotal >= agriTotal && hmTotal > 0);
                    showAgri = isClassNineOrTen && (agriTotal > hmTotal && agriTotal > 0);
                }
            } else {
                const hmTotal = hmList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);
                const agriTotal = agriList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);
                showHM = isClassNineOrTen && (hmTotal >= agriTotal && hmTotal > 0);
                showAgri = isClassNineOrTen && (agriTotal > hmTotal && agriTotal > 0);
            }

            const isCommerceOrHumanities = group.includes('commerce') || group.includes('business') || group.includes('ব্যবসায়') || group.includes('arts') || group.includes('humanities') || group.includes('মানবিক');
            if (isCommerceOrHumanities) {
                const isHMAssigned = (assignedOptId && hmList.some(r => String(r.subject?.id || r.subject) === assignedOptId)) || (assignedOptName && assignedOptName.includes('higher'));
                if (!isHMAssigned) showHM = false;
            }

            const studentKeys = new Set();
            resList.forEach(r => {
                const k = r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name || '');
                if (k) studentKeys.add(k);
            });
            const allKeys = new Set([...expectedKeys, ...studentKeys, 'higher', 'agriculture', 'civics', 'economics', 'geography', 'science', 'bgs', 'science_bgs']);
            let electiveCounted = false;
            const processedResultIds = new Set();
            let studentTotalTutorial = 0;
            let studentTotalCore = 0, studentTotal70 = 0, studentTotalCA = 0, studentTotalCC = 0, studentTotalGrand = 0;
            const classHasBgs = (Array.isArray(allResults) ? allResults : []).some(r => normalizeSubjKey(r.subject?.name || r.subject_name) === 'bgs');

            allKeys.forEach(key => {
                if (isCrossGroupSubject(key, group, isClassNineOrTen)) return;
                if (key === 'higher' && !showHM) return;
                if (key === 'agriculture' && !showAgri) return;

                let papers = virtualMap.get(key) || [];
                if (key === 'bangla' || key === 'english') {
                    const merged = [
                        ...(virtualMap.get(key + '_p1') || []),
                        ...(virtualMap.get(key + '_p2') || []),
                        ...(virtualMap.get(key + '_combined') || []),
                        ...(virtualMap.get(key) || [])
                    ];
                    if (merged.length > 0) papers = merged;
                }
                if ((key.endsWith('_p1') || key.endsWith('_p2') || key.endsWith('_combined')) && papers.length === 0) {
                    const base = key.replace(/_(p1|p2|combined)$/, '');
                    const fallback = virtualMap.get(base) || [];
                    if (fallback.length > 0) papers = fallback;
                }

                // Surgical Fallback for combined subjects (e.g. Science/BGS, Physics/Geography/Accounting)
                if (papers.length === 0) {
                    for (let [, vPapers] of virtualMap.entries()) {
                        if (vPapers.length > 0) {
                            const vName = String(vPapers[0].subject_name || vPapers[0].subject?.name || '').toLowerCase();
                            if (vName.includes('/') && vName.includes(key)) {
                                papers = vPapers;
                                break;
                            }
                        }
                    }
                }

                const isRel = isRelSubj(key);
                let isMandatory = expectedKeys.has(key);

                // Group Pools for automatic inclusion
                const sciPool = ['physics', 'chemistry', 'biology'];
                const comPool = ['accounting', 'finance', 'business'];
                const humPool = ['history', 'geography', 'civics', 'economics'];

                const belongsToGroup = isClassNineOrTen && (
                                       (isScienceGroup(group) && sciPool.includes(key)) ||
                                       (isCommerceGroup(group) && comPool.includes(key)) ||
                                       (isHumanitiesGroup(group) && humPool.includes(key))
                );

                // Elective logic for Humanities (Civics/Economics)
                if (isClassNineOrTen && isHumanitiesGroup(group)) {
                    if (key === 'civics' || key === 'economics') {
                        if (papers.length > 0 && !electiveCounted) {
                            isMandatory = true;
                            electiveCounted = true;
                        } else if (key === 'civics' && virtualMap.has('economics')) {
                            isMandatory = false;
                        } else if (key === 'economics' && virtualMap.has('civics')) {
                            isMandatory = false;
                        } else if (key === 'civics' && !electiveCounted && !virtualMap.has('economics')) {
                            isMandatory = true;
                            electiveCounted = true;
                        } else {
                            isMandatory = false;
                        }
                    }
                }

                if (papers.length === 0) {
                    if (isMandatory) {
                        // never-fail বিষয় (শারীরিক শিক্ষা, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা, জীবন ও জীবিকা,
                        // শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি): নম্বর না থাকলে ফেল/অনুপস্থিত কিছুই গোনা হয় না।
                        if (isNeverFailKey(key)) return;
                        if (isRel && takenRelId) return;
                        if (isClassNineOrTen) {
                            const hasCombined = virtualMap.size > 0 && Array.from(virtualMap.values()).some(vPapers =>
                                vPapers.some(r => {
                                    const vName = String(r.subject_name || r.subject?.name || '').toLowerCase();
                                    return vName.includes('/') && vName.includes(key);
                                })
                            );
                            if (hasCombined) return;

                            const takesSciGroup = virtualMap.has('physics') || virtualMap.has('chemistry') || virtualMap.has('biology');
                            if (isScienceGroup(group) && takesSciGroup) { if (key === 'science') return; }
                            else {
                                if (['physics', 'chemistry', 'biology'].includes(key)) return;
                                if (key === 'bgs' && !classHasBgs) return;
                            }
                            if (!isCommerceGroup(group) && ['accounting', 'finance', 'business', 'entrepreneurship'].includes(key)) return;
                            if (!isHumanitiesGroup(group) && ['history', 'geography', 'civics', 'economics', 'sociology', 'logic'].includes(key)) return;
                        }
                        if (!isClassNineOrTen && (key === 'bangla' || key === 'english')) {
                            if (virtualMap.has(key + '_p1') || virtualMap.has(key + '_p2')) return;
                        }
                        fails++; // Mark as fail if mandatory subject is missing/absent
                    }
                    return;
                }

                let totalW = 0, totalM = 0, totalP = 0, totalObtained = 0, totalPossible = 0, cqM = 0, mcqM = 0, prM = 0;
                let primaryGradePossible = 0;
                let isAnyPaperPresentForSub = false;
                let hasUnprocessedPaper = false;
                // প্রতিটি পত্র আলাদাভাবে ৭০-এ স্কেল করে যোগ (ব্যাকএন্ড Result.save() ও রেজাল্ট কার্ডের নিয়ম)
                let score70PerPaper = 0;

                papers.forEach(r => {
                    const rid = String(r.id || r.subject?.id || r.subject || r.subject_name);
                    if (processedResultIds.has(rid)) return;
                    processedResultIds.add(rid);
                    hasUnprocessedPaper = true;

                    if (r.hasMarks) { hasAnyMarks = true; isAnyPaperPresentForSub = true; }
                    const w = r.sumW, m = r.sumM, pr = r.sumP;
                    const subjName = r.subject?.name || r.subject_name;
                    // PRIMARY settings can turn the 30-mark tutorial off entirely.
                    // getSubjectMaxima checks SubjectMarkConfig for category 'primary'
                    // first, then falls back to the board-default written+tutorial.
                    const spec = getSubjectMaxima(
                        subjName, isClassNineOrTen,
                        isPrimaryClass ? 'primary' : group, subjectMarkConfigs
                    );
                    const paperMax = (spec.cq + spec.mcq + spec.pr || 100);
                    if (isPrimaryClass) primaryGradePossible += spec.cq || 0;

                    // কনফিগে যেসব অংশের সর্বোচ্চ নম্বর ০ (অংশটি পরীক্ষায় নেই), সেগুলোর নম্বর মোটে বাদ
                    // দেওয়া হয় — যাতে Class Results / Merit List / ব্যাকএন্ড (Result.save) একই মোট দেয়
                    // (ইংরেজি ২য় পত্রে MCQ বাদ → ৯১; আগে ভুলভাবে ১২১ ধরা পড়ছিল)।
                    const effW = spec.cq > 0 ? w : 0;
                    const effM = spec.mcq > 0 ? m : 0;
                    const effP = spec.pr > 0 ? pr : 0;
                    let obtained = (effW + effM + effP) > 0 ? (effW + effM + effP) : (parseFloat(r.total_obtained) || 0);
                    // Surgical Cap: ensure obtained marks do not exceed total possible
                    if (obtained > paperMax) obtained = paperMax;

                    totalW += effW; totalM += effM; totalP += effP; totalObtained += obtained;
                    totalPossible += paperMax;
                    cqM += spec.cq; mcqM += spec.mcq; prM += spec.pr;
                    // পত্রভিত্তিক ৭০-স্কেল (১ম ও ২য় পত্র আলাদা) — রেজাল্ট কার্ডের মোটের সঙ্গে সামঞ্জস্য
                    score70PerPaper += Math.round(((effW + effM + effP) / (paperMax || 100)) * 70);
                });

                if (!hasUnprocessedPaper) return;

                if (isMandatory || belongsToGroup) {
                    if (!isRel || (isRel && !takenRelId) || (isRel && papers.length > 0)) {
                         subjectCount++;
                    }
                }
                if ((isClassNineOrTen || isClassSixToEight) && (key === 'bangla' || key === 'english')) {
                     const defaultMax = isClassNineOrTen ? 200 : 150;
                     totalPossible = Math.max(totalPossible, defaultMax);
                     if (totalObtained > totalPossible) totalObtained = totalPossible;
                }

                // PRIMARY: the টিউটোরিয়াল mark must never decide pass/fail or the grade points -
                // the written mark is judged against the written maximum (100, 50 for drawing),
                // exactly like ResultCard.jsx and Result.save(). মোট keeps written + tutorial.
                const gradeBasis = isPrimaryClass ? totalW : totalObtained;
                const gradePossible = isPrimaryClass ? primaryGradePossible : totalPossible;
                const totPass = gradeBasis >= Math.round(gradePossible * 0.33 - 0.5);

                const neverFailSubj = isNeverFailKey(key, papers);
                let isSubjectPassed;
                if (neverFailSubj && isAnyPaperPresentForSub) {
                    // never-fail বিষয়: নম্বর থাকলে কখনো ফেল নয় (নম্বর কম হলেও পাশ দেখানো হয়)।
                    isSubjectPassed = true;
                } else if (!isAnyPaperPresentForSub) {
                    isSubjectPassed = false;
                } else {
                    isSubjectPassed = totPass;
                    if (isClassNineOrTen && key !== 'bangla' && key !== 'english') {
                        let passCq = cqM > 0 ? (cqM === 50 ? 16 : Math.round(cqM * 0.33)) : 0;
                        let passMcq = mcqM > 0 ? (mcqM === 25 ? 8 : Math.round(mcqM * 0.33)) : 0;
                        let passPr = prM > 0 ? (prM === 25 ? 8 : Math.round(prM * 0.33)) : 0;
                        // For grace matching: if sum of components - 1 == total pass, we might have grace,
                        // but normally backend decides pass/fail exactly.
                        // We will just do the strict component check here.
                        if ((cqM > 0 && totalW < passCq) || (mcqM > 0 && totalM < passMcq) || (prM > 0 && totalP < passPr)) {
                            isSubjectPassed = false;
                        }
                    }
                }

                const isAgricultureSub = (key === 'higher' || key === 'agriculture');

                const isCombinedSubj = (key === 'bangla' || key === 'english' || totalPossible >= 200);
                const coreObtained = (totalW + totalM + totalP);
                const target70Max = (totalPossible || 100) >= 200 ? 140 : 70;
                const score70Subj = Math.round((coreObtained / (totalPossible || 100)) * target70Max);

                const rawCa = papers.reduce((s, r) => s + (parseFloat(r.ca_marks) || 0), 0);
                const anyCa = papers.some(r => r.ca_marks !== null && r.ca_marks !== undefined && r.ca_marks !== '' && r.ca_marks !== '--');
                const scaledCaSubj = anyCa ? scaleCAMark(rawCa, isCombinedSubj) : null;

                const rawCc = papers.reduce((s, r) => s + (parseFloat(r.hw_marks) || 0), 0);
                const anyCc = papers.some(r => r.hw_marks !== null && r.hw_marks !== undefined && r.hw_marks !== '' && r.hw_marks !== '--');
                const scaledCcSubj = anyCc ? scaleCCMark(rawCc, isCombinedSubj) : null;

                const caValForSum = scaledCaSubj !== null ? scaledCaSubj : 0;
                const ccValForSum = scaledCcSubj !== null ? scaledCcSubj : 0;

                const hasCaCc = anyCa || anyCc;
                // স্কুলে annual/CA-CC ব্যবস্থা চালু থাকলে পুরো পরীক্ষা একই ৭০%+CA+CC স্কেলে হয় (ব্যাকএন্ড
                // Result.save()-এর is_annual_with_ca_hw মিল)। তাই কোনো বিষয়ে CA/CC না থাকলেও (Absent)
                // শূন্য ধরে ৭০% থেকে হিসাব হয় — কখনো ভুলভাবে 'F' বা অসামঞ্জস্য মোট আসে না।
                const useCaCcComposition = Boolean(schoolInfo?.enable_annual_result) || hasCaCc;
                const subjGrandTotal = Math.round(score70Subj + caValForSum + ccValForSum);
                // গ্রেড-এর ভিত্তি এই বিষয়ের TOTAL-এর পূর্ণমান (৭০% অংশ + CA cap + CC cap)। সম্মিলিত বিষয়ে
                // (বাংলা/ইংরেজি ১ম+২য় = ২০০) পূর্ণমান ১০০ ছাড়ায় — কাঁচা total সরাসরি computeGpa-তে দিলে
                // ভুলভাবে ৫.০০ (A+) আসে; তাই শতকরা হিসেবে পাঠানো হয় (১৪৩/২০০ ≈ ৭১% → ৪.০০)।
                const subjMaxTotal = target70Max + (isCombinedSubj ? 40 : 20) + (isCombinedSubj ? 20 : 10);
                const subjGradePct = subjMaxTotal > 0 ? (subjGrandTotal / subjMaxTotal) * 100 : 0;
                // মোট (grand total): প্রতি পত্র আলাদাভাবে ৭০-স্কেল করে যোগ — রেজাল্ট কার্ড ও ব্যাকএন্ডের সঙ্গে হুবহু মিল।
                // score70Subj (combined) শুধু GPA-র জন্য রাখা হয়েছে, মোটের যোগফলে ব্যবহার হয় না।
                const grandContrib = useCaCcComposition
                  ? Math.round(score70PerPaper + caValForSum + ccValForSum)
                  : Math.round(totalObtained || coreObtained);
                const effectiveGp = (isSubjectPassed && gradePossible > 0) ? (useCaCcComposition ? computeGpa(subjGradePct, true) : computeGpa((gradeBasis / gradePossible) * 100, true)) : 0;

                const isAltSubj = ALT_SUBJECT_PAT.test(String(key));
                if ((key === 'higher' && showHM) || (key === 'agriculture' && showAgri) || isAltSubj) {
                    const threshold = totalPossible * 0.4;
                    const optExcess = Math.max(0, grandContrib - threshold);
                    totalPoints += Math.max(0, effectiveGp - 2.0);
                    studentTotalTutorial += totalM;
                    studentTotalCore += coreObtained;
                    // Board rule: only the part of the optional (4th)/alternative subject above 40%
                    // of its full marks counts toward the grand total — identical to Merit List /
                    // Result Card / backend (signals.py)। মোটের ৭০% কলামেও একই excess যোগ হয়,
                    // যাতে ৭০% + CA + CC = মোট।
                    studentTotalGrand += optExcess;
                    studentTotal70 += optExcess;
                } else if (isMandatory || belongsToGroup) {
                    if (!isClassNineOrTen && isAgricultureSub) return;
                    if (isRel && takenRelId && !isAnyPaperPresentForSub && !papers.some(r => String(r.subject?.id || r.subject) === String(takenRelId))) return;
                    totalPoints += effectiveGp;
                    studentTotalTutorial += totalM;
                    studentTotalCore += coreObtained;
                    studentTotal70 += score70PerPaper;
                    studentTotalCA += caValForSum;
                    studentTotalCC += ccValForSum;
                    studentTotalGrand += grandContrib;
                    if (!isAnyPaperPresentForSub || !isSubjectPassed) { if (!neverFailSubj && !(isClassNineOrTen === false && (key.includes('শারীরিক') || key.includes('physical')))) { fails++; } }
                }
            });

            if (!hasAnyMarks) fails = 999;
            const effectiveSubjectCount = (subjectCount > 0 ? subjectCount : 1);
            const finalCgpa = (effectiveSubjectCount > 0 && fails === 0) ? Math.min(5.0, totalPoints / effectiveSubjectCount) : 0;

            // Prefer the backend's stored overall row (canonical total / CGPA / merit) so all
            // three views agree; the local computation above remains a per-subject breakdown and
            // a fallback for students the backend has not summarised yet.
            const apiRow = backendOverallByStudent[sid];
            const backendTotal = apiRow ? Number(apiRow.total_marks_obtained) || 0 : null;
            // ব্যাকএন্ডের মোটই চূড়ান্ত (Merit List / Result Card-এর সঙ্গে অভিন্ন)। ডান দিকের
            // ৭০% + CA + CC তিনটি কলাম যোগ করলে যেন হুবহু এই মোট আসে, তাই ব্যাকএন্ড-মোট থাকলে
            // ৭০% কলামটি মোট থেকে CA ও CC বাদ দিয়ে বের করা হয় (নাহলে লোকাল হিসাব)।
            const grandValue = apiRow ? Math.round(backendTotal) : Math.round(studentTotalGrand);
            const caOut = Math.round(studentTotalCA);
            const ccOut = Math.round(studentTotalCC);
            const score70Out = apiRow ? Math.max(0, grandValue - caOut - ccOut) : Math.round(studentTotal70);
            const failsForPoints = apiRow ? (apiRow.failed_subjects_count !== null ? Number(apiRow.failed_subjects_count) : fails) : fails;
            totals.set(sid, {
              total: grandValue,
              totalCore: Math.round(studentTotalCore),
              total70: score70Out,
              totalCA: caOut,
              totalCC: ccOut,
              totalGrand: grandValue,
              totalTutorial: Math.round(studentTotalTutorial),
              rawScore: apiRow ? backendTotal : studentTotalGrand,
              points: (apiRow && failsForPoints === 0) ? (Number(apiRow.cgpa) || 0) : finalCgpa,
              fails: failsForPoints,
              backendRank: apiRow ? (apiRow.rank ?? null) : null,
              backendNewRoll: apiRow ? (apiRow.new_roll ?? null) : null,
              isAbsent: !hasAnyMarks,
              roll: parseRoll(stu.roll_number),
              group
            });
        }
        if (!isStale()) {
            lastFetched.current = fetchKey;
            setResultsByStudent(cleanedMap);
            setOverallTotals(totals);
        }
    } catch (err) {
        if (err.name !== 'AbortError') console.error("Fetch error:", err);
        // Strict: a failed load must show nothing - never the previous exam's results.
        // Aborted/superseded runs are ignored entirely so they can't wipe a newer load.
        if (!isStale() && isNewSelection) {
            setResultsByStudent(new Map());
            setOverallTotals(new Map());
        }
    } finally {
        if (!isStale()) setLoading(false);
    }
    })();
    return () => { if (fetchController.current) fetchController.current.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, selectedClass, selectedSections.join(','), selectedExam, selectedYear, isClassNineOrTen, isClassSixToEight]);

  // never-fail বিষয়সমূহের normalized কী-সেট — অ্যাসাইনড বিষয় ও শিক্ষার্থীর ফলাফলের নাম থেকে তৈরি।
  // এই বিষয়গুলো নম্বর থাকুক বা না থাকুক, কখনো ফেল/অনুপস্থিত-ফেল হিসেবে দেখানো হয় না।
  const neverFailKeys = useMemo(() => {
    const s = new Set();
    const reg = (nm) => { const v = String(nm || ''); if (isNeverFailSubject(v)) s.add(normalizeSubjKey(v)); };
    (classSubjectsList || []).forEach(x => reg(x?.name));
    Array.from((resultsByStudent || new Map()).values()).forEach(list => (list || []).forEach(r => reg(r.subject?.name || r.subject_name)));
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsByStudent, classSubjectsList]);

  const isNeverFailKey = useCallback((key, papers = []) =>
      neverFailKeys.has(String(key).toLowerCase()) ||
      isNeverFailSubject((papers || []).map(p => p.subject?.name || p.subject_name || '').join(' ')) ||
      isNeverFailSubject(key),
      [neverFailKeys]);

  const displaySubjects = useMemo(() => {
    const set = new Set();
    const g = detectedGroup;

    // Detect active group from detectedGroup, currentGroupFromURL, or section name
    const secObj = sections.find(s => String(s.id) === String(selectedSection));
    const secName = String(secObj?.name || '').toLowerCase();
    let activeGroup = (g || currentGroupFromURL || '').toLowerCase();
    if (!activeGroup && secName) {
        if (secName.includes('science') || secName.includes('বিজ্ঞান')) activeGroup = 'science';
        else if (secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়')) activeGroup = 'commerce';
        else if (secName.includes('arts') || secName.includes('humanities') || secName.includes('মানবিক')) activeGroup = 'humanities';
    }

    // Helper: check if ANY student in current resultsByStudent has actual positive marks in key (>0)
    const hasAnyRealMarks = (key) => {
        return Array.from(resultsByStudent.values()).some(list =>
            list.some(r => {
                const k = r.standard_key || normalizeSubjKey(r.subject_name || r.subject?.name || '');
                if (k !== key) return false;
                const w = parseFloat(r.written_marks);
                const m = parseFloat(r.mcq_marks);
                const p = parseFloat(r.practical_marks);
                const tot = parseFloat(r.total_obtained);
                const validPartSum = (!isNaN(w) ? w : 0) + (!isNaN(m) ? m : 0) + (!isNaN(p) ? p : 0);
                const validTot = !isNaN(tot) ? tot : 0;
                return validPartSum > 0 || validTot > 0 || r.hasInput === true || r.hasMarks === true || r.hasActualMarks === true;
            })
        );
    };

    const subjectsWithMarks = new Map(); // key -> label

    // 1. Populate ALL subjects assigned to this classroom / section
    if (selectedClass) {
        const listToUse = classSubjectsList.length > 0 ? classSubjectsList : contextSubjects;
        if (Array.isArray(listToUse)) {
            listToUse.forEach(sub => {
                const linkedClasses = Array.isArray(sub.classrooms) ? sub.classrooms : [];
                const isLinked = classSubjectsList.length > 0 || linkedClasses.length === 0 || linkedClasses.some(c => String(c.id || c) === String(selectedClass));
                if (isLinked) {
                    const rawName = String(sub.name || '');
                    const key = normalizeSubjKey(rawName);
                    if (!subjectsWithMarks.has(key)) {
                        subjectsWithMarks.set(key, rawName);
                    }
                }
            });
        }
    }

    // 2. Populate from result entries
    resultsByStudent.forEach(list => list.forEach(r => {
        const rawName = String(r.subject_name || r.subject?.name || '');
        if (!rawName) return;
        const key = r.standard_key || normalizeSubjKey(rawName);
        if (hasAnyRealMarks(key)) {
            if (!subjectsWithMarks.has(key)) {
                subjectsWithMarks.set(key, rawName);
            }
        }
    }));

    const hasCombinedScienceBgs = Array.from(subjectsWithMarks.values()).some(label => {
        const low = String(label).toLowerCase();
        return low.includes('/') && (low.includes('science') || low.includes('বিজ্ঞান') || low.includes('bgs') || low.includes('বিজিএস'));
    });

    // Fallback compulsory subjects only if no subjects exist at all
    if (subjectsWithMarks.size === 0) {
        if (!subjectsWithMarks.has('math')) subjectsWithMarks.set('math', 'গণিত');
        if (!subjectsWithMarks.has('religion')) subjectsWithMarks.set('religion', 'ধর্ম');
    }

    // The ধর্ম column follows the subjects ASSIGNED to this class (the curriculum), not whether
    // marks happen to exist yet — ৩য়/৪র্থ/৫ম do teach ধর্ম even before any marks are entered.
    // Exception: early Primary (শিশু–২য়) teach Arabic instead, so a stale religion assignment
    // there must not create a phantom "ধর্ম" column full of "Absent".
    const religionAssignedToClass = (classSubjectsList || []).some(s => isRelSubj(s?.name));
    const arabicAssignedToClass = (classSubjectsList || []).some(s => isArabicSubj(s?.name));
    const classHasReligionResults = Array.from(resultsByStudent.values()).some(list =>
        list.some(r => isRelSubj(r.subject_name || r.subject?.name || '')));
    const classLabelForReligion = (classrooms.find(c => String(c.id) === String(selectedClass)) || {}).name || '';
    const religionReplacedByArabic = arabicAssignedToClass && !classHasReligionResults && isEarlyPrimaryName(classLabelForReligion);
    const classHasReligion = religionAssignedToClass && !religionReplacedByArabic;

    // বাংলা/ইংরেজির ১ম+২য় পত্র সব শ্রেণিতে একসাথে (combine) দেখানো ও হিসাব করা হয় — ৯-১০ ও ৬-৮ তে
    // সর্বদা; অন্য শ্রেণিতে (প্রাথমিক/অন্যান্য) শুধু যখন সত্যিকারের দুই পত্র (p1/p2) উপস্থিত থাকে।
    const swmKeysLc = Array.from(subjectsWithMarks.keys()).map(k => String(k).toLowerCase());
    const combineBangla = isClassNineOrTen || isClassSixToEight || swmKeysLc.some(k => k === 'bangla_p1' || k === 'bangla_p2' || k === 'bangla_combined');
    const combineEnglish = isClassNineOrTen || isClassSixToEight || swmKeysLc.some(k => k === 'english_p1' || k === 'english_p2' || k === 'english_combined');

    const allLabels = Array.from(subjectsWithMarks.values());
    // নবম-দশমে কৃষি শিক্ষা ও উচ্চতর গণিত আলাদা কলাম না হয়ে একটিমাত্র "কৃষিউচ্চতর" কলামে দেখানো হয়
    let optionalPresent = false;
    subjectsWithMarks.forEach((label, key) => {
        // বাংলা ও ইংরেজি আলাদা কলামে না দেখিয়ে মার্জ করা কলামে দেখানো হয় (সব শ্রেণি)
        if ((key.startsWith('bangla') && combineBangla) || (key.startsWith('english') && combineEnglish)) return;
        // নবম-দশমে কৃষি শিক্ষা / উচ্চতর গণিত আলাদা কলাম হিসেবে বাদ দিয়ে মার্জড কলামে যাবে
        if (isClassNineOrTen && (key === 'higher' || key === 'agriculture')) { optionalPresent = true; return; }

        const hasRealMarks = hasAnyRealMarks(key);

        // If combined Science/BGS paper exists, exclude standalone science or bgs ONLY if no real marks exist
        if (hasCombinedScienceBgs && (key === 'science' || key === 'bgs') && !label.includes('/') && !hasRealMarks) return;

        if (isClassNineOrTen) {
            // If NO student in the current view has real entered marks (>0) for this subject:
            if (!hasRealMarks) {
                // 1. Group-specific strict exclusion for empty subjects:
                if (activeGroup && isCrossGroupSubject(key, activeGroup, true)) {
                    return;
                }

                // 2. Strict Universal Rule: If NO student in the current view has actual positive marks (>0) in an optional/elective subject, HIDE IT!
                const isCompulsoryCore = ['math', 'religion', 'ict', 'religion_merged', 'merged-bangla', 'merged-english'].includes(key) ||
                                         (activeGroup === 'science' && key === 'bgs') ||
                                         (activeGroup && activeGroup !== 'science' && key === 'science');
                if (!isCompulsoryCore) {
                    return;
                }
            }
        }

        // বাংলা ও ইংরেজি আলাদা কলামে না দেখিয়ে মার্জ করা কলামে দেখানো হয় (সব শ্রেণি)
        if ((key.startsWith('bangla') && combineBangla) || (key.startsWith('english') && combineEnglish)) return;

        // সম্মিলিত সাবজেক্ট থাকলে একক সাবজেক্ট কলাম বাদ দেওয়া (স্কুল আইডি ৬৩-র মতো কেস)
        if (isClassNineOrTen && !label.includes('/') && key !== 'science' && key !== 'bgs' && key !== 'math' && key !== 'religion' && key !== 'ict') {
            const hasCombined = allLabels.some(l => {
                if (!l.includes('/')) return false;
                const lowL = l.toLowerCase();
                // Avoid matching combined optional subjects like 'কৃষি শিক্ষা/গার্হস্থ্য বিজ্ঞান' for 'বিজ্ঞান'
                if (lowL.includes('কৃষি') || lowL.includes('গার্হস্থ্য') || lowL.includes('agri') || lowL.includes('home')) return false;
                return lowL.includes(key) || (label.length > 2 && lowL.includes(label.toLowerCase().trim().split(' ')[0]));
            });
            if (hasCombined) return;
        }

        // ধর্ম সমন্বয়: হিন্দু ধর্ম বা ইসলাম শিক্ষা যাই হোক, সব 'ধর্ম' হিসেবে দেখাবো
        if (isRelSubj(label)) {
            if (classHasReligion) set.add({ label: 'ধর্ম', key: 'religion_merged' });
            return;
        }

        set.add({ label, key }); // Store both label and standardized key
    });

    const getWeight = (name) => {
        const n = name.toLowerCase();
        if (n.includes('bgs') || n.includes('বাংলাদেশ') || n.includes('global') || n.includes('world') || n.includes('বিশ্ব') || n.includes('social')) {
            if (!n.includes('bangla') && !n.includes('pure science')) return 60;
        }
        // 'পত্র ক্রম' — normalizeSubjKey-এর কী (_p1/_p2) থেকেও দ্বিতীয় পত্র শনাক্ত করা হয়,
        // নাহলে বাংলা/ইংরেজিতে কী মিলে গিয়ে দ্বিতীয় পত্র আগে এসে যেত (নাম-বর্ণানুক্রমে 'দ' < 'প')।
        const isPaper2 = n.includes('_p2') || n.includes('২য়') || n.includes('২য়') || n.includes('2nd') || n.includes('second') || n.includes('ii');
        if ((n.includes('bangla') || n.includes('বাংলা')) && !n.includes('বাংলাদেশ') && !n.includes('bangladesh')) return isPaper2 ? 12 : 11;
        if (n.includes('english') || n.includes('ইংরেজি')) return isPaper2 ? 22 : 21;
        if (n.includes('math') || n.includes('গণিত') || n.includes('গনিত')) return (n.includes('উচ্চতর') || n.includes('higher')) ? 1000 : 30;
        if (n.includes('religion') || n.includes('islam') || n.includes('hindu') || n.includes('ধর্ম') || n.includes('ইসলাম') || n.includes('হিন্দু') || n.includes('moral')) return 40;
        if (n.includes('ict') || n.includes('তথ্য')) return 50;
        if (n.includes('physics') || n.includes('পদার্থ')) return 70;
        if (n.includes('chemistry') || n.includes('রসায়ন') || n.includes('রসায়ন')) return 80;
        if (n.includes('biology') || n.includes('জীব')) return 90;
        if (n.includes('science') || n.includes('বিজ্ঞান')) return 100;
        if (n.includes('accounting') || n.includes('হিসাব')) return 120;
        if (n.includes('finance') || n.includes('ফিন্যান্স')) return 130;
        if (n.includes('business') || n.includes('ব্যবসায়') || n.includes('entrepreneurship') || n.includes('উদ্যোগ')) return 140;
        if (n.includes('history') || n.includes('ইতিহাস') || n.includes('সভ্যতা')) return 150;
        if (n.includes('geography') || n.includes('ভূগোল') || n.includes('ভুগোল')) return 160;
        if (n.includes('civics') || n.includes('পৌরনীতি') || n.includes('পৌরণীতি')) return 170;
        if (n.includes('economics') || n.includes('অর্থনীতি')) return 180;
        if (n.includes('agriculture') || n.includes('কৃষি') || n.includes('home') || n.includes('গার্হস্থ্য')) return 190;
        return 500;
    };
    // শুধু ক্লাসে বিষয়টি অ্যাসাইন করা থাকলেই কলাম তৈরি হবে না — এই ক্লাস/সেকশনে অন্তত একজন
    // শিক্ষার্থীর নাম্বার এন্ট্রি (CQ/MCQ/ব্যবহারিক বা মোট) থাকলে তবেই সেই বিষয়ের কলাম দেখানো হয়।
    // নইলে যেমন "বিজ্ঞান"/"কৃষি শিক্ষা" ধরনের কলাম পূর্ণ "Absent"/"--" নিয়ে দেখা যেত।
    const hasEnteredMarks = (subKey) => {
        const key = String(subKey).toLowerCase();
        const base = key.split('_')[0];
        return Array.from(resultsByStudent.values()).some(list =>
            list.some(r => {
                const nameMatch = (key === 'religion_merged')
                    ? isRelSubj(r.subject?.name || r.subject_name)
                    : (String(r.standard_key || '').toLowerCase() === key ||
                       String(r.standard_key || '').toLowerCase().split('_')[0] === base);
                if (!nameMatch) return false;
                // ফ্ল্যাগ না থাকলেও সত্যিকারের নাম্বার থাকলে কলাম তৈরি হবে (flag নির্ভরতা কমাতে)
                if (r.hasActualMarks || r.hasMarks) return true;
                const w = parseFloat(r.written_marks), m = parseFloat(r.mcq_marks);
                const p = parseFloat(r.practical_marks), t = parseFloat(r.total_obtained);
                return (w > 0) || (m > 0) || (p > 0) || (t > 0);
            })
        );
    };

    const subjects = [];
    // নবম-দশমেও বাংলা/ইংরেজি কলাম কেবল অন্তত একজন শিক্ষার্থীর নাম্বার থাকলে দেখানো হয়।
    if (isClassNineOrTen) {
        if (hasEnteredMarks('bangla')) subjects.push({ label: 'বাংলা (১ম+২য়)', key: 'merged-bangla' });
        if (hasEnteredMarks('english')) subjects.push({ label: 'ইংরেজি (১ম+২য়)', key: 'merged-english' });
    }
    // ৬-১০ ও (দুই পত্র থাকলে) অন্যান্য শ্রেণি: বাংলা ও ইংরেজির ১ম+২য় পত্র একসাথে একটি কলামে
    else if (combineBangla || combineEnglish) {
        if (combineBangla && hasEnteredMarks('bangla')) subjects.push({ label: 'বাংলা (১ম+২য়)', key: 'merged-bangla' });
        if (combineEnglish && hasEnteredMarks('english')) subjects.push({ label: 'ইংরেজি (১ম+২য়)', key: 'merged-english' });
    }
    // নবম-দশমে কৃষি শিক্ষা ও উচ্চতর গণিত একই "কৃষিউচ্চতর" কলামে (নাম্বার থাকলে তবেই)
    if (isClassNineOrTen && optionalPresent && (hasEnteredMarks('higher') || hasEnteredMarks('agriculture'))) {
        subjects.push({ label: 'AgriHigher', key: 'merged-optional' });
    }
    Array.from(set).forEach(s => {
        if (!hasEnteredMarks(s.key)) return;
        subjects.push(s);
    });
    return subjects.sort((a, b) => getWeight(a.key) - getWeight(b.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsByStudent, isClassNineOrTen, isClassSixToEight, detectedGroup, selectedSection, sections, currentGroupFromURL, selectedClass, contextSubjects, classSubjectsList, classrooms]);

  const currentClassLabel = classrooms.find(c => String(c.id) === String(selectedClass))?.name || '---';
  const currentSectionLabel = useMemo(() => {
    if (selectedSections.length === 0) return 'সব শাখা';
    const names = sections.filter(s => selectedSections.map(String).includes(String(s.id))).map(s => s.name);
    return names.length > 0 ? names.join(', ') : 'সব শাখা';
  }, [selectedSections.join(','), sections]);

  // ইংরেজিতে জেনারেট করলে স্কুলের নাম/ঠিকানা, শ্রেণি ও শাখাও ইংরেজিতে দেখানো হয় (_en ফিল্ড না থাকলে বাংলা ফলব্যাক)
  const headerSchoolName = resultLang === 'en' ? (schoolInfo?.name_en || schoolInfo?.name) : schoolInfo?.name;
  const headerSchoolAddress = resultLang === 'en' ? (schoolInfo?.address_en || schoolInfo?.address) : (schoolInfo?.address || '');
  const headerClassLabel = resultLang === 'en' ? translateClassName(currentClassLabel) : currentClassLabel;
  const headerSectionLabel = resultLang === 'en' ? translateSectionName(currentSectionLabel) : currentSectionLabel;
  // হেডারের ব্রেকডাউন লেবেল (CQ+MCQ+PRA) নির্ণয়ে ব্যবহৃত শাখা/গ্রুপ
  const headerGroup = (detectedGroup || currentGroupFromURL || '').toLowerCase();

  const isPrimaryClass = useMemo(() => {
      const lbl = currentClassLabel.toLowerCase();
      return !(/ষষ্ঠ|six|\b6\b|সপ্তম|seven|\b7\b|অষ্টম|eight|\b8\b|নবম|nine|\b9\b|দশম|ten|\b10\b|ssc|ix|x/i.test(lbl));
  }, [currentClassLabel]);

  const getResultsMap = useCallback((sid, stuGroup = '') => {
    let list = resultsByStudent.get(String(sid)) || [];

    // Religion suppression for table display
    const relResults = list.filter(r => isRelSubj(r.subject?.name || r.subject_name));
    let suppressedKeys = new Set();
    if (relResults.length > 1) {
        const withMarks = relResults.filter(r => (parseFloat(r.total_obtained) > 0));
        if (withMarks.length > 0) {
            const bestRelKey = (withMarks[0].standard_key || normalizeSubjKey(withMarks[0].subject?.name || withMarks[0].subject_name)).toLowerCase();
            relResults.forEach(r => {
                const rKey = (r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name)).toLowerCase();
                if (rKey !== bestRelKey) suppressedKeys.add(rKey);
            });
        } else {
            const islam = relResults.find(r => /islam|ইসলাম/i.test(r.subject?.name || r.subject_name));
            const primaryRel = islam || relResults[0];
            const pKey = (primaryRel.standard_key || normalizeSubjKey(primaryRel.subject?.name || primaryRel.subject_name)).toLowerCase();
            relResults.forEach(r => {
                const rKey = (r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name)).toLowerCase();
                if (rKey !== pKey) suppressedKeys.add(rKey);
            });
        }
    }

    // Alternative Subjects (Arabic / Sanskrit / Pali / Culture) suppression
    const altSubjResults = list.filter(r => /arabic|sanskrit|pali|আরবি|আরবী|সংস্কৃত|সংস্কৃতি|পালি/i.test(r.subject?.name || r.subject_name));
    if (altSubjResults.length > 1) {
        const withMarks = altSubjResults.filter(r => (parseFloat(r.total_obtained) > 0));
        if (withMarks.length > 0) {
            const bestAltKey = (withMarks[0].standard_key || normalizeSubjKey(withMarks[0].subject?.name || withMarks[0].subject_name)).toLowerCase();
            altSubjResults.forEach(r => {
                const rKey = (r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name)).toLowerCase();
                if (rKey !== bestAltKey) suppressedKeys.add(rKey);
            });
        } else {
            const arabic = altSubjResults.find(r => /arabic|আরবি|আরবী/i.test(r.subject?.name || r.subject_name));
            const primaryAlt = arabic || altSubjResults[0];
            const pKey = (primaryAlt.standard_key || normalizeSubjKey(primaryAlt.subject?.name || primaryAlt.subject_name)).toLowerCase();
            altSubjResults.forEach(r => {
                const rKey = (r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name)).toLowerCase();
                if (rKey !== pKey) suppressedKeys.add(rKey);
            });
        }
    }

    if (isClassNineOrTen) {
        const hmList = list.filter(r => /higher|উচ্চতর/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
        const agriList = list.filter(r => /agriculture|home|কৃষি|গার্হস্থ্য/.test(String(r.subject?.name || r.subject_name).toLowerCase()));

        const assignedOpt = list.find(r => r.student)?.student?.optional_subject;
        const assignedOptId = String(assignedOpt?.id || assignedOpt || '');

        let showHM = false;
        const hmTotal = hmList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);
        const agriTotal = agriList.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);

        if (assignedOptId) {
            const isHMAssigned = hmList.some(r => String(r.subject?.id || r.subject) === assignedOptId);
            const isAgriAssigned = agriList.some(r => String(r.subject?.id || r.subject) === assignedOptId);
            if (isHMAssigned) showHM = true;
            else if (isAgriAssigned) showHM = false;
            else showHM = hmTotal >= agriTotal;
        } else {
            showHM = hmTotal >= agriTotal;
        }

        if (hmTotal > 0 || agriTotal > 0) {
            list = list.filter(r => { const ln = String(r.subject?.name || r.subject_name).toLowerCase(); if (/higher|উচ্চতর/.test(ln)) return showHM; if (/agriculture|home|কৃষি|গার্হস্থ্য/.test(ln)) return !showHM; return true; });
        }
    }
    const m = new Map(), b = [], e = [], rel = [], opt = [];
    // বাংলা/ইংরেজির দুই পত্র (p1/p2) থাকলে সব শ্রেণিতেই একসাথে একটি কলামে মার্জ করা হয়।
    const listKeysLc = list.map(r => String(r.standard_key || normalizeSubjKey(r.subject_name || r.subject?.name || '')).toLowerCase());
    const hasPaperPair = (base) => listKeysLc.some(k => k === base + '_p1' || k === base + '_p2' || k === base + '_combined');
    const combineBangla = isClassNineOrTen || isClassSixToEight || hasPaperPair('bangla');
    const combineEnglish = isClassNineOrTen || isClassSixToEight || hasPaperPair('english');
    list.forEach(r => {
        const key = (r.standard_key || normalizeSubjKey(r.subject_name || r.subject?.name || '')).toLowerCase();
        if (suppressedKeys.has(key)) return;

        if (isRelSubj(r.subject?.name || r.subject_name)) {
            rel.push(r);
            return;
        }

        if (key.startsWith('bangla') && combineBangla) { b.push(r); return; }
        if (key.startsWith('english') && combineEnglish) { e.push(r); return; }
        // কৃষি শিক্ষা ও উচ্চতর গণিত একই "কৃষিউচ্চতর" কলামে যাবে (শুধু নবম-দশম)
        if (isClassNineOrTen && (key === 'higher' || key === 'agriculture')) { opt.push(r); return; }

        const w = parseFloat(r.written_marks)||0, mcq = parseFloat(r.mcq_marks)||0, pr = parseFloat(r.practical_marks)||0, has = r.hasMarks;

        const spec = getSubjectMaxima(
            r.subject_name || r.subject?.name || '', isClassNineOrTen,
            isPrimaryClass ? 'primary' : stuGroup, subjectMarkConfigs,
            w, mcq, pr, parseFloat(r.total_obtained) || (w + mcq + pr)
        );
        const totalPossible = (spec.cq + spec.mcq + spec.pr || 100);

        const activeW = spec.cq > 0 ? w : 0;
        const activeM = spec.mcq > 0 ? mcq : 0;
        const activeP = spec.pr > 0 ? pr : 0;
        const activeSum = activeW + activeM + activeP;

        // Consistent with ResultCard and MeritList: fallback to total_obtained if sum of parts is 0
        let tot = activeSum > 0 ? activeSum : (parseFloat(r.total_obtained) || 0);
        if (tot > totalPossible) tot = totalPossible;

        const p = [];
        const hasW = r.written_marks !== '' && r.written_marks !== null && r.written_marks !== undefined;
        const hasM = r.mcq_marks !== '' && r.mcq_marks !== null && r.mcq_marks !== undefined;
        const hasP = r.practical_marks !== '' && r.practical_marks !== null && r.practical_marks !== undefined;

        if (spec.cq > 0) p.push(hasW ? Math.round(w) : '0');
        if (spec.mcq > 0 && !isPrimaryClass) p.push(hasM ? Math.round(mcq) : '0');
        if (spec.pr > 0) p.push(hasP ? Math.round(pr) : '0');

        // PRIMARY: pass/fail comes from the written mark against the written maximum (100, or 50
        // for drawing) - the same rule as ResultCard.jsx. The tutorial never flips a subject here.
        const passBasis = isPrimaryClass ? w : tot;
        const passPossible = isPrimaryClass
            ? (spec.cq > 0 ? spec.cq : primaryWrittenMax(r.subject?.name || r.subject_name || ''))
            : totalPossible;
        // পাস/ফেল শুধু মোট নম্বরের ৩৩% দিয়েই নির্ধারিত হয় (অংশভিত্তিক শর্ত বাদ)।
        const totPass = passBasis >= Math.round(passPossible * 0.33 - 0.5);
        let isPassed = has && totPass;

        if (isClassNineOrTen && key !== 'bangla' && key !== 'english' && !isPrimaryClass) {
            let passCq = spec.cq > 0 ? (spec.cq === 50 ? 16 : Math.round(spec.cq * 0.33)) : 0;
            let passMcq = spec.mcq > 0 ? (spec.mcq === 25 ? 8 : Math.round(spec.mcq * 0.33)) : 0;
            let passPr = spec.pr > 0 ? (spec.pr === 25 ? 8 : Math.round(spec.pr * 0.33)) : 0;
            if ((spec.cq > 0 && w < passCq) || (spec.mcq > 0 && mcq < passMcq) || (spec.pr > 0 && pr < passPr)) {
                isPassed = false;
            }
        }

        // never-fail বিষয় (শারীরিক শিক্ষা, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা, জীবন ও জীবিকা,
        // শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি): নম্বর থাকলে কখনো ফেল নয়; নম্বর না থাকলে ঘর ফাঁকা থাকে।
        const isNeverFailRow = isNeverFailKey(key, [r]);

        // PRIMARY: the subject cell shows the written and the টিউটোরিয়াল part SIDE BY SIDE and
        // never adds them together - e.g. বাংলা "86+28", or "28" when only the tutorial part was
        // entered, or "86" when only the written part was. The separate টিউটোরিয়াল column (its own
        // total) and the মোট column (written + tutorial) are unchanged, and the pass check above
        // stays written-only.
        const wEntered = r.written_marks !== '' && r.written_marks !== null && r.written_marks !== undefined;
        const tEntered = r.mcq_marks !== '' && r.mcq_marks !== null && r.mcq_marks !== undefined;
        const primaryParts = [];
        if (wEntered) primaryParts.push(Math.round(w));
        // A school-specific primary config with mcq_max=0 means there is no
        // tutorial; do not display or count a leftover tutorial value then.
        if (tEntered && spec.mcq > 0) primaryParts.push(Math.round(mcq));
        const primaryDisplay = primaryParts.length ? primaryParts.join('+') : '0';

        const displayStr = !has ? (isNeverFailRow ? '' : 'Absent')
            : isPrimaryClass ? primaryDisplay
            : (tot > 0
                ? (p.length > 1 ? `${p.join('+')} = ${Math.round(tot)}` : String(Math.round(tot)))
                : '0');

        m.set(key, { total: tot, display: displayStr, is_passed: isNeverFailRow ? true : isPassed, hasMarks: has });
    });
    const merge = (arr, key) => {
        if (arr.length === 0) return null;
        const getPN = (nm) => {
            const low = String(nm || '').toLowerCase();
            if (low.includes('১ম') || low.includes('1st') || low.includes('first') || low.includes('প্রথম')) return 1;
            if (low.includes('২য়') || low.includes('২য়') || low.includes('2nd') || low.includes('second') || low.includes('ii') || low.includes('দ্বীতিয়') || low.includes('second') || low.includes('2nd') || low.includes('২য়') || low.includes('второй') || low.includes('দ্বিতীয়') || low.includes('দ্বিতীয়')) return 2;
            return 1;
        };
        arr.sort((a, b) => getPN(a.subject?.name || a.subject_name) - getPN(b.subject?.name || b.subject_name));
        const anyM = arr.some(r => r.hasMarks);
        let cqM = 0, mcqM = 0, prM = 0, sumW = 0, sumM = 0, sumP = 0;
        // প্রতি পত্রের প্রকৃত মোট: কনফিগে যেসব অংশের সর্বোচ্চ ০ (অংশটি পরীক্ষায় নেই), সেগুলোর নম্বর বাদ।
        // ফলে ইংরেজি (১ম+২য়) = ৯৪+৯১ = ১৮৫ (আগে ভুলে ৯৪+১২১ = ২১৫ হতো)।
        const perPaperTotals = [];
        arr.forEach(r => {
            const spec = getSubjectMaxima(r.subject?.name || r.subject_name, isClassNineOrTen, isPrimaryClass ? 'primary' : stuGroup, subjectMarkConfigs);
            cqM += spec.cq; mcqM += spec.mcq; prM += spec.pr;
            const w = parseFloat(r.written_marks) || 0;
            const mcq = parseFloat(r.mcq_marks) || 0;
            const pr = parseFloat(r.practical_marks) || 0;
            sumW += w; sumM += mcq; sumP += pr;
            const eff = (spec.cq > 0 ? w : 0) + (spec.mcq > 0 ? mcq : 0) + (spec.pr > 0 ? pr : 0);
            perPaperTotals.push(eff > 0 ? eff : (parseFloat(r.total_obtained) || 0));
        });
        const sum = perPaperTotals.reduce((s, v) => s + v, 0);
        let disp = 'Absent';
        if (anyM) {
            if (isPrimaryClass) {
                disp = sumW > 0 ? String(Math.round(sumW)) : '0';
            } else if (key === 'religion_merged') {
                // ধর্ম: সিকিউ, এমসিকিউ (ও ব্যবহারিক থাকলে তা) সহ ব্রেকডাউন দেখানো হয়,
                // নাহলে এমসিকিউ কখনো চোখে পড়ে না (যেমন ৭৩ = ৫১+২২)
                const parts = [];
                if (cqM > 0) parts.push(Math.round(sumW));
                if (mcqM > 0) parts.push(Math.round(sumM));
                if (prM > 0) parts.push(Math.round(sumP));
                if (sum === 0) disp = 'Absent'; else disp = (parts.length > 1 ? `${parts.join('+')} = ${Math.round(sum)}` : String(Math.round(sum)));
            } else {
                const p = perPaperTotals.map(v => Math.round(v));
                if (sum === 0) disp = 'Absent'; else disp = (p.length > 1 ? `${p.join('+')} = ${Math.round(sum)}` : String(Math.round(sum)));
            }
        }
        // পাস/ফেল শুধু মোট নম্বরের ৩৩% (সম্মিলিত বিষয়ে যৌথ মোট)।
        const totP = sum >= Math.round((cqM+mcqM+prM)*0.33-0.5);
        const mergedPassed = totP;
        return { total: sum, display: disp, is_passed: anyM && mergedPassed, hasMarks: anyM };
    };
    // কৃষি শিক্ষা ও উচ্চতর গণিত একই "কৃষিউচ্চতর" কলামে — সেলে সিকিউ+এমসিকিউ+ব্যবহারিক ব্রেকডাউন সহ
    const mergeOptional = (arr) => {
        let cqM = 0, mcqM = 0, prM = 0, sumW = 0, sumM = 0, sumP = 0;
        arr.forEach(r => {
            const spec = getSubjectMaxima(r.subject?.name || r.subject_name, isClassNineOrTen, isPrimaryClass ? 'primary' : stuGroup, subjectMarkConfigs);
            cqM += spec.cq; mcqM += spec.mcq; prM += spec.pr;
            sumW += (parseFloat(r.written_marks) || 0);
            sumM += (parseFloat(r.mcq_marks) || 0);
            sumP += (parseFloat(r.practical_marks) || 0);
        });
        const anyM = arr.some(r => r.hasMarks);
        let tot = sumW + sumM + sumP;
        if (tot === 0) tot = arr.reduce((s, r) => s + (parseFloat(r.total_obtained) || 0), 0);
        let disp = 'Absent';
        if (anyM) {
            const parts = [];
            if (cqM > 0) parts.push(Math.round(sumW));
            if (mcqM > 0) parts.push(Math.round(sumM));
            if (prM > 0) parts.push(Math.round(sumP));
            disp = parts.length > 1 ? `${parts.join('+')} = ${Math.round(tot)}` : String(Math.round(tot));
        }
        // পাস/ফেল শুধু মোট নম্বরের ৩৩%।
        const totP = (cqM + mcqM + prM) === 0 || tot >= Math.round((cqM + mcqM + prM) * 0.33 - 0.5);
        let mergedPassed = anyM && totP;

        if (isClassNineOrTen) {
            let passCq = cqM > 0 ? (cqM === 50 ? 16 : Math.round(cqM * 0.33)) : 0;
            let passMcq = mcqM > 0 ? (mcqM === 25 ? 8 : Math.round(mcqM * 0.33)) : 0;
            let passPr = prM > 0 ? (prM === 25 ? 8 : Math.round(prM * 0.33)) : 0;
            if ((cqM > 0 && sumW < passCq) || (mcqM > 0 && sumM < passMcq) || (prM > 0 && sumP < passPr)) {
                mergedPassed = false;
            }
        }

        return { total: tot, display: disp, is_passed: mergedPassed, hasMarks: anyM };
    };
    if (combineBangla || combineEnglish) {
        if (b.length > 0) {
            const getPN = (nm) => {
                const low = String(nm || '').toLowerCase();
                if (low.includes('১ম') || low.includes('1st') || low.includes('first') || low.includes('প্রথম')) return 1;
                if (low.includes('২য়') || low.includes('২য়') || low.includes('2nd') || low.includes('second') || low.includes('ii') || low.includes('দ্বিতীয়') || low.includes('second') || low.includes('2nd') || low.includes('২য়') || low.includes('দ্বিতীয়')) return 2;
                return 1;
            };
            b.sort((x, y) => getPN(x.subject?.name || x.subject_name) - getPN(y.subject?.name || y.subject_name));

            if (isClassNineOrTen) {
                // বাংলা (১ম+২য়) তিনটি কলামে: সিকিউ, এমসিকিউ ও মোট
                // ১ম ও ২য় পত্র আলাদা করে দেখানো হয় (যেমন ৪০+৩৫), যোগফল একক সংখ্যায় নয়
                const mergedB = merge(b, 'merged-bangla');
                const anyBM = b.some(r => r.hasMarks);
                const cqParts = b.map(r => Math.round(parseFloat(r.written_marks) || 0));
                const mcqParts = b.map(r => Math.round(parseFloat(r.mcq_marks) || 0));
                const sumBW = cqParts.reduce((s, v) => s + v, 0);
                const sumBM = mcqParts.reduce((s, v) => s + v, 0);
                const cqDisp = anyBM ? (cqParts.length > 1 ? cqParts.join('+') : String(sumBW)) : 'Absent';
                const mcqDisp = anyBM ? (mcqParts.length > 1 ? mcqParts.join('+') : String(sumBM)) : 'Absent';
                m.set('merged-bangla-cq', { total: sumBW, display: cqDisp, is_passed: true, hasMarks: anyBM });
                m.set('merged-bangla-mcq', { total: sumBM, display: mcqDisp, is_passed: true, hasMarks: anyBM });
                m.set('merged-bangla', mergedB);
            } else {
                // ৬-৮: বাংলা ১ম+২য় একটি কলামে (CQ+MCQ যৌথভাবে হিসাব)
                m.set('merged-bangla', merge(b, 'merged-bangla'));
            }
        }
        if (e.length > 0) m.set('merged-english', merge(e, 'merged-english'));
        if (isClassNineOrTen && opt.length > 0) m.set('merged-optional', mergeOptional(opt));
    }
    if (rel.length > 0) m.set('religion_merged', merge(rel, 'religion_merged'));
    return m;
  }, [resultsByStudent, isClassNineOrTen, isClassSixToEight, isPrimaryClass, subjectMarkConfigs, isNeverFailKey]);

  const meritRanks = useMemo(() => {
    const sectionGroups = new Map();
    studentListFiltered.forEach(stu => {
        const sid = String(stu.id);
        const data = overallTotals.get(sid) || {
            total: 0,
            rawScore: 0,
            points: 0,
            fails: 999,
            isAbsent: true,
            roll: parseRoll(stu.roll_number)
        };

        const secId = (selectedSections.length > 0 ? 'single' : (stu.section?.id || stu.section || 'other'));
        if (!sectionGroups.has(secId)) sectionGroups.set(secId, []);
        sectionGroups.get(secId).push({
            ...data, sid,
            sectionKey: String(stu.section?.id || stu.section || ''),
        });
    });

    const ranks = new Map();
    sectionGroups.forEach(scores => {
        scores.sort((a, b) => {
            if (a.isAbsent !== b.isAbsent) return a.isAbsent ? 1 : -1;
            const aPassed = (a.fails === 0);
            const bPassed = (b.fails === 0);
            if (aPassed !== bPassed) return aPassed ? -1 : 1;
            if (a.fails !== b.fails) return a.fails - b.fails;
            if (Math.abs(b.points - a.points) > 0.0001) return b.points - a.points;
            if (Math.abs(b.rawScore - a.rawScore) > 0.01) return b.rawScore - a.rawScore;
            const rollDiff = (Number(a.roll) || 0) - (Number(b.roll) || 0);
            if (rollDiff) return rollDiff;
            const secDiff = String(a.sectionKey || '').localeCompare(String(b.sectionKey || ''), undefined, { numeric: true });
            if (secDiff) return secDiff;
            return String(a.sid).localeCompare(String(b.sid));
        });
        // ফেল করা শিক্ষার্থীরাও মেধাক্রম পাবে — কম বিষয়ে ফেল, তারপর GPA, তারপর মোট নম্বর
        // যেসব শিক্ষার্থী কোনো বিষয়েই অংশ নেয়নি (অনুপস্থিত/isAbsent), তারা মেধাক্রমের বদলে '--' পাবে
        let seenRanked = 0;
        scores.forEach((s) => {
            if (s.isAbsent) {
                ranks.set(s.sid, '--');
                return;
            }
            seenRanked++;
            const useCombinedRank = selectedSections.length > 1 || selectedSections.length === 0;
            // এক মেধাক্রম একজনকেই: সমান GPA/নম্বরে রোল/শাখা দিয়ে আগে-পরে ঠিক হয়।
            ranks.set(s.sid, (useCombinedRank || s.backendRank == null || s.backendRank === '') ? seenRanked : Number(s.backendRank));
        });
    });
    return ranks;
  }, [overallTotals, studentListFiltered, selectedSections.join(',')]);

  // নতুন রোল: মেধাক্রমের মতোই শাখাভিত্তিক, তবে জিপিএর বদলে মোট নম্বর (rawScore) সর্বোচ্চ থেকে
  // অনুযায়ী ক্রম। ফেল-সংখ্যা (সব পাশ / ১ ফেল / ২ ফেল ...) অনুযায়ী আলাদা তালিকা, প্রতিটি তালিকা স্বতন্ত্রভাবে ১..N।
  const newRolls = useMemo(() => {
    const sectionGroups = new Map();
    studentListFiltered.forEach(stu => {
        const sid = String(stu.id);
        const data = overallTotals.get(sid) || {
            rawScore: 0,
            fails: 999,
            points: 0,
            isAbsent: true,
            roll: parseRoll(stu.roll_number),
            backendNewRoll: null
        };
        const secId = (selectedSections.length > 0 ? 'single' : (stu.section?.id || stu.section || 'other'));
        if (!sectionGroups.has(secId)) sectionGroups.set(secId, []);
        sectionGroups.get(secId).push({ ...data, sid });
    });

    const rolls = new Map();
    sectionGroups.forEach(items => {
        items.forEach(it => { if (it.isAbsent) rolls.set(it.sid, '--'); });
        // ইউনিক ১..N: আগে সব পাশ, তারপর ১ ফেল, ২ ফেল ... ; প্রতিটিতে সর্বোচ্চ মোট নম্বর (rawScore)
        // আগে, মোট নম্বর এক হলে জিপিএ (points), জিপিএও এক হলে ছোট রোল আগে।
        const ordered = items.filter(it => !it.isAbsent).slice().sort((a, b) => {
            const fa = Number(a.fails) || 0, fb = Number(b.fails) || 0;
            if (fa !== fb) return fa - fb;
            if (Math.abs((b.rawScore || 0) - (a.rawScore || 0)) > 0.01) return (b.rawScore || 0) - (a.rawScore || 0);
            if (Math.abs((Number(b.points) || 0) - (Number(a.points) || 0)) > 0.01) return (Number(b.points) || 0) - (Number(a.points) || 0);
            return (Number(a.roll) || 0) - (Number(b.roll) || 0);
        });
        ordered.forEach((it, i) => {
            // ব্যাকএন্ডের সঞ্চিত new_roll authoritative (রেজাল্ট কার্ডের সাথে অভিন্ন); না থাকলে লোকাল ক্রম fallback।
            rolls.set(it.sid, (it.backendNewRoll != null && it.backendNewRoll !== '') ? Number(it.backendNewRoll) : (i + 1));
        });
    });
    return rolls;
  }, [overallTotals, studentListFiltered, selectedSections.join(',')]);

  const studentListSortedByRoll = useMemo(() => { return [...studentListFiltered].sort((a, b) => (parseInt(a.roll_number) || 999) - (parseInt(b.roll_number) || 999)); }, [studentListFiltered]);
  // একাধিক শাখা একসাথে দেখা হলে (একাধিক শাখা সিলেক্ট বা "সব শাখা") রোল কলামের পরে "শাখা" কলাম দেখানো হয়;
  // শুধু একটি শাখা হলে কলামটি দেখানো হয় না।
  const showSectionColumn = useMemo(() => {
    const ids = new Set();
    studentListFiltered.forEach(stu => {
      const id = stu?.section?.id ?? stu?.section ?? stu?.section_id;
      if (id !== undefined && id !== null && id !== '') ids.add(String(id));
    });
    return ids.size > 1;
  }, [studentListFiltered]);


  const currentExamLabel = useMemo(() => {
    const titles = EXAM_RESULT_TITLES[selectedExam] || { bn: 'সকল পরীক্ষার ফলাফল', en: 'All Examinations Result' };
    return titles[resultLang] || titles.bn;
  }, [selectedExam, resultLang]);

  const showCaCc = Boolean(schoolInfo?.enable_annual_result);

  return (
    <Box sx={{ p: 3 }}>
      <Stack className="no-print" direction="row" justifyContent="space-between" sx={{ mb: 3 }}>
        <Typography variant="h4"><AssessmentIcon sx={{ mr: 1, verticalAlign: 'middle' }} /> Class Results</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" onClick={() => navigate(-1)}>Back</Button>
          <Button
            variant={showNewRoll ? 'contained' : 'outlined'}
            color={showNewRoll ? 'success' : 'inherit'}
            onClick={() => setShowNewRoll(v => !v)}
          >নতুন রোল</Button>
          <Button variant="contained" color="secondary" startIcon={<PrintIcon />} onClick={() => window.print()}>প্রিন্ট (Print)</Button>
          <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => handleOrientationPrint('landscape')}>ল্যান্ডস্কেপ মোডে প্রিন্ট করুন</Button>
          <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => handleOrientationPrint('portrait')}>পোট্রয়েট মোডে প্রিন্ট করুন</Button>
          <Button variant="contained" color={resultLang === 'bn' ? 'primary' : 'inherit'} startIcon={<PrintIcon />} onClick={() => handleGenerate('bn')}>বাংলায় জেনারেট করুন</Button>
          <Button variant="contained" color={resultLang === 'en' ? 'primary' : 'inherit'} startIcon={<PrintIcon />} onClick={() => handleGenerate('en')}>ইংরেজীতে জেনারেট করুন</Button>
        </Stack>
      </Stack>
      <Paper className="no-print" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" spacing={2}>
          <TextField select label="Class" value={selectedClass} onChange={e => handleClassChange(e.target.value)} sx={{ minWidth: 200 }}>
            {filterClassroomsByYear(classrooms, selectedYear).map(c => <MenuItem key={c.id} value={String(c.id)}>{c.name}</MenuItem>)}
          </TextField>
          <FormControl sx={{ minWidth: 180 }} disabled={!selectedClass}>
            <InputLabel id="cr-section-label">Section / শাখা</InputLabel>
            <Select
              labelId="cr-section-label"
              multiple
              open={sectionSelectOpen}
              onOpen={() => setSectionSelectOpen(true)}
              onClose={() => setSectionSelectOpen(false)}
              value={selectedSections}
              onChange={e => handleSectionChange(e.target.value)}
              input={<OutlinedInput label="Section / শাখা" />}
              renderValue={(selected) => {
                if (!selected || selected.length === 0) return "সকল শাখা (All)";
                const names = sections.filter(s => selected.includes(String(s.id))).map(s => s.name);
                return names.length > 0 ? names.join(', ') : "সকল শাখা (All)";
              }}
              sx={{ bgcolor: 'white' }}
            >
              <MenuItem value="ALL">
                <Checkbox checked={selectedSections.length === 0} />
                <ListItemText primary="সকল শাখা (All Sections)" />
              </MenuItem>
              {filterSectionsByYear(sections, selectedYear).map(s => (
                <MenuItem key={s.id} value={String(s.id)}>
                  <Checkbox checked={selectedSections.includes(String(s.id))} />
                  <ListItemText primary={s.name} />
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField select label="Exam" value={selectedExam} onChange={e => handleExamChange(e.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="half_yearly">অর্ধ-বার্ষিক</MenuItem>
            <MenuItem value="annual">বার্ষিক</MenuItem>
            <MenuItem value="pre_test">প্রাক-নির্বাচনী</MenuItem>
            <MenuItem value="test">নির্বাচনী / টেস্ট</MenuItem>
            <MenuItem value="model">মডেল টেস্ট</MenuItem>
            <MenuItem value="first_term">প্রথম সাময়িক</MenuItem>
            <MenuItem value="terminal">টার্মিনাল</MenuItem>
          </TextField>
          <TextField type="number" label="Year" value={selectedYear} onChange={e => handleYearChange(e.target.value)} sx={{ width: 100 }} />
        </Stack>
      </Paper>
      <Box className="print-only" sx={{ display: 'none', textAlign: 'center', mb: 3, borderBottom: '2px solid black', pb: 2, "@media print": { display: 'block' } }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, mb: 1 }}>{schoolInfo?.logo && <img src={getMediaUrl(schoolInfo.logo)} alt="Logo" style={{ height: '80px' }} />}<Box><Typography variant="h5" sx={{ fontWeight: 800, fontSize: '1.6rem' }}>{headerSchoolName}</Typography><Typography variant="body1" sx={{ fontSize: '1rem' }}>{headerSchoolAddress}</Typography></Box></Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, fontSize: '1.4rem' }}>
            {resultLang === 'en' ? `${currentExamLabel} | Year: ${selectedYear}` : `${currentExamLabel} | বছর: ${selectedYear}`}
          </Typography>
          <Typography variant="h6" sx={{ fontSize: '1rem' }}>
            {resultLang === 'en'
              ? `${headerClassLabel} | Section: ${headerSectionLabel}`
              : `${headerClassLabel} | শাখা: ${headerSectionLabel}`}
          </Typography>
      </Box>
      {loading ? <CircularProgress /> : (
        <TableContainer component={Paper} sx={{ boxShadow: 'none', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <Table className="class-results-table" size="small" sx={{ borderCollapse: 'collapse', '& td, & th': { border: '1.2px solid black !important', fontSize: { xs: '0.8rem', print: '7pt' }, py: 0.5, px: 0.3 } }}>
            <TableHead><TableRow sx={{ bgcolor: '#eee', "@media print": { bgcolor: '#eee !important', WebkitPrintColorAdjust: 'exact' } }}>
              <TableCell className="cr-roll" align="center">{HEAD_LABELS.roll[resultLang]}</TableCell>
              {showSectionColumn && <TableCell className="cr-section" align="center">{HEAD_LABELS.section[resultLang]}</TableCell>}
              <TableCell className="cr-name">{HEAD_LABELS.name[resultLang]}</TableCell>
              {displaySubjects.map(s => {
                const baseLbl = MERGED_COL_LABELS[s.key] ? MERGED_COL_LABELS[s.key][resultLang] : (resultLang === 'en' ? translateSubjectLabel(s.label) : s.label);
                // বাংলা ইতিমধ্যেই আলাদা CQ/MCQ/Total কলামে ভাগ করা, তাই সেখানে আলাদা ব্রেকডাউন লাগে না
                const isMergedBanglaCol = s.key.startsWith('merged-bangla');
                // বাংলা (১ম+২য়) কলামে উপরে বিষয়ের নাম, নিচে অংশ (সিকিউ/এমসিকিউ/মোট) — পাশাপাশি নয়
                const banglaBase = isMergedBanglaCol && MERGED_COL_LABELS[s.key]?.enBase ? (resultLang === 'en' ? MERGED_COL_LABELS[s.key].enBase : MERGED_COL_LABELS[s.key].bnBase) : '';
                const banglaPart = isMergedBanglaCol && MERGED_COL_LABELS[s.key]?.enPart ? (resultLang === 'en' ? MERGED_COL_LABELS[s.key].enPart : MERGED_COL_LABELS[s.key].bnPart) : '';
                const breakName = s.key === 'merged-optional' ? 'কৃষি শিক্ষা'
                  : s.key === 'merged-english' ? 'english'
                  : s.key === 'religion_merged' ? 'ধর্ম'
                  : s.label;
                const breakLbl = isMergedBanglaCol ? '' : getHeaderBreakLabel(breakName, isClassNineOrTen, headerGroup, isPrimaryClass);
                return (
                  <TableCell key={s.key} className="cr-subj-head" align="center" sx={{ fontWeight: 'bold' }}>
                    {banglaBase ? (<>{banglaBase}{' '}<span className="cr-hdr-part" style={{ fontSize: '9pt', fontWeight: 'normal' }}>{banglaPart}</span></>) : (<>{baseLbl}
                    {breakLbl ? (<><br /><span style={{ fontSize: '9pt', fontWeight: 'normal' }}>{breakLbl}</span></>) : null}</>)}
                  </TableCell>
                );
              })}
              {showCaCc ? (
                <>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.coreTotal[resultLang]}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.score70[resultLang]}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.ca[resultLang]}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.cc[resultLang]}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.grandTotal[resultLang]}</TableCell>
                </>
              ) : (
                <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.grandTotal[resultLang]}</TableCell>
              )}
              <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.gpa[resultLang]}</TableCell>
              <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.grade[resultLang]}</TableCell>
              {showNewRoll
                ? <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.newRoll[resultLang]}</TableCell>
                : <TableCell align="center" sx={{ fontWeight: 'bold' }}>{HEAD_LABELS.merit[resultLang]}</TableCell>}
            </TableRow></TableHead>
            <TableBody>{studentListSortedByRoll.map(stu => {
              const stuData = overallTotals.get(String(stu.id));
              const stuGroup = (stuData?.group || stu?.student_group || stu?.group || currentGroupFromURL).toLowerCase();
              const stuResList = resultsByStudent.get(String(stu.id)) || [];
              const isSubMandatory = (subKey) => {
                  if (subKey.includes('merged')) return true;
                  const lowKey = subKey.toLowerCase();
                  if (lowKey === 'math') return true;
                  if (lowKey === 'religion_merged' || lowKey === 'religion') return true;
                  if (lowKey === 'ict') return true;

                  // If student has a combined paper covering this key (e.g. Science/BGS), standalone key is not mandatory
                  const hasCombinedMarks = stuResList.some(r => {
                      const vName = String(r.subject_name || r.subject?.name || '').toLowerCase();
                      return vName.includes('/') && (vName.includes(lowKey) || (lowKey === 'science' && (vName.includes('bgs') || vName.includes('বিজিএস'))) || (lowKey === 'bgs' && (vName.includes('science') || vName.includes('বিজ্ঞান'))));
                  });
                  if (hasCombinedMarks) return false;

                  if (isClassNineOrTen) {
                      const isHM = /higher|উচ্চতর/.test(lowKey), isAgri = /agriculture|home|কৃষি|গার্হস্থ্য/.test(lowKey);
                      if (isHM || isAgri) {
                          // Check if student HAS marks in either
                          const hms = stuResList.filter(r => /higher|উচ্চতর/.test(String(r.subject?.name || r.subject_name).toLowerCase())), agris = stuResList.filter(r => /agriculture|home|কৃষি|গার্হস্থ্য/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
                          const hmT = hms.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0), agriT = agris.reduce((s, r) => s + (parseFloat(r.total_obtained)||0), 0);

                          if (hmT > 0 && agriT > 0) { return hmT >= agriT ? isHM : isAgri; }
                          if (hmT > 0) return isHM;
                          if (agriT > 0) return isAgri;

                          // Default fallback if no marks in either
                          return stuGroup.includes('science') ? isHM : isAgri;
                      }
                      const isSciGrp = stuGroup.includes('science') || stuGroup.includes('বিজ্ঞান');
                      const isComGrp = stuGroup.includes('commerce') || stuGroup.includes('business') || stuGroup.includes('ব্যবসায়') || stuGroup.includes('ব্যবসায়') || stuGroup.includes('ব্যবসা');
                      const isHumGrp = stuGroup.includes('arts') || stuGroup.includes('humanities') || stuGroup.includes('মানবিক');

                      if (isSciGrp) {
                          if (['accounting', 'finance', 'business', 'history', 'geography', 'civics'].some(x=>lowKey.includes(x)) || lowKey === 'science') return false;
                          return true;
                      } else if (isComGrp) {
                          if (['physics', 'chemistry', 'biology', 'bgs', 'history', 'geography', 'civics', 'economics', 'রসায়ন', 'রসায়ন', 'কেমিস্ট্রি', 'পদার্থ', 'জীব', 'উচ্চতর', 'সমাজ', 'বাংলাদেশ ও বিশ্ব'].some(x=>lowKey.includes(x))) return false;
                          return true;
                      } else if (isHumGrp) {
                          if (['physics', 'chemistry', 'biology', 'bgs', 'accounting', 'finance', 'business', 'রসায়ন', 'রসায়ন', 'কেমিস্ট্রি', 'পদার্থ', 'জীব', 'উচ্চতর', 'সমাজ', 'বাংলাদেশ ও বিশ্ব'].some(x=>lowKey.includes(x))) return false;
                          return true;
                      } else {
                          if (['physics', 'chemistry', 'biology', 'bgs', 'accounting', 'finance', 'business', 'history', 'geography', 'civics', 'রসায়ন', 'রসায়ন', 'কেমিস্ট্রি', 'পদার্থ', 'জীব', 'উচ্চতর', 'সমাজ', 'বাংলাদেশ ও বিশ্ব'].some(x=>lowKey.includes(x))) return false;
                          return true;
                      }
                  }
                  return /bangla|english|math|religion|ict|science|bgs|তথ্য|বাংলাদেশ|বিজ্ঞান/i.test(lowKey);
              };
              return (
                <TableRow key={stu.id} sx={{ pageBreakInside: 'avoid' }}>
                  <TableCell className="cr-roll" align="center">{stu.roll_number}</TableCell>
                  {showSectionColumn && (() => {
                    const secObj = sections.find(sec => String(sec.id) === String(stu?.section?.id ?? stu?.section));
                    const secName = secObj?.name || stu?.section?.name || '—';
                    return <TableCell className="cr-section" align="center">{resultLang === 'en' ? translateSectionName(secName) : secName}</TableCell>;
                  })()}
                  <TableCell className="cr-name" sx={{ fontWeight: 'bold' }}>{resultLang === 'en' ? `${stu.user?.first_name_en || stu.user?.first_name || ''} ${stu.user?.last_name_en || stu.user?.last_name || ''}`.trim() : `${stu.user?.first_name || ''} ${stu.user?.last_name || ''}`.trim()}</TableCell>
                  {(() => { const resMap = getResultsMap(stu.id, stuGroup); return displaySubjects.map(sub => {
                      const r = resMap.get(sub.key);
                      const isCrossGroup = isCrossGroupSubject(sub.key, stuGroup, isClassNineOrTen);
                      const mandatory = !isCrossGroup && isSubMandatory(sub.key);
                      const isOpt = /higher|উচ্চতর|agriculture|home|কৃষি|গার্হস্থ্য/.test(sub.key);
                      // never-fail বিষয় কখনো ফেল/অনুপস্থিত-ফেল দেখানো হয় না।
                      const neverFailCell = isNeverFailKey(sub.key);
                      const isF = !isCrossGroup && !isOpt && !neverFailCell && ((r && r.hasMarks && r.is_passed === false) || (!r && mandatory && stuData && !stuData.isAbsent));
                      let display;
                      if (isCrossGroup) {
                          display = <span style={{ color: '#aaa' }}>--</span>;
                      } else if (neverFailCell && (!r || !r.hasMarks || r.display === 'Absent')) {
                          display = <span style={{ color: '#aaa' }}>--</span>;
                      } else if (r?.display === 'Absent' || (!r && mandatory)) {
                          display = <span className="cr-fail-text" style={{ color: '#d32f2f', fontWeight: 'bold' }}>{resultLang === 'en' ? 'Absent*' : 'অনুপস্থিত*'}</span>;
                      } else if (!r && !mandatory) {
                          display = <span style={{ color: '#aaa' }}>--</span>;
                      } else {
                          display = withMarksBreak(r?.display || '');
                      }
                      return <TableCell key={sub.key} align="center" className={isF ? "cr-fail-cell" : ""} sx={{ color: isF ? '#d32f2f' : 'inherit', fontWeight: isF ? 'bold' : 'normal' }}>{display}{isF ? '*' : ''}</TableCell>;
                  }); })()}
                  {showCaCc ? (
                    <>
                      <TableCell align="center" className={(stuData?.fails > 0 || stuData?.isAbsent) ? "cr-fail-cell" : ""} sx={{ fontWeight: 'bold', color: (stuData?.fails > 0 || stuData?.isAbsent) ? '#d32f2f' : 'inherit' }}>{stuData?.totalCore || 0}</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold' }}>{stuData?.total70 || 0}</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold' }}>{stuData?.totalCA || 0}</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold' }}>{stuData?.totalCC || 0}</TableCell>
                      <TableCell align="center" className={(stuData?.fails > 0 || stuData?.isAbsent) ? "cr-fail-cell" : ""} sx={{ fontWeight: 'bold', color: (stuData?.fails > 0 || stuData?.isAbsent) ? '#d32f2f' : 'inherit' }}>{stuData?.totalGrand || 0}</TableCell>
                    </>
                  ) : (
                    <TableCell align="center" className={(stuData?.fails > 0 || stuData?.isAbsent) ? "cr-fail-cell" : ""} sx={{ fontWeight: 'bold', color: (stuData?.fails > 0 || stuData?.isAbsent) ? '#d32f2f' : 'inherit' }}>{stuData?.totalGrand || stuData?.totalCore || 0}</TableCell>
                  )}
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{stuData?.isAbsent ? '--' : (Number(stuData?.points) || 0).toFixed(2)}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{stuData?.isAbsent ? '--' : computeGradeForCGPA(Number(stuData?.points) || 0, stuData?.fails || 0)}</TableCell>
                  <TableCell align="center" className={stuData?.isAbsent ? "cr-fail-cell" : ""} sx={{ fontWeight: 'bold', color: stuData?.isAbsent ? '#d32f2f' : 'inherit' }}>
                    {showNewRoll
                      ? (newRolls.get(String(stu.id)) || '--')
                      : (meritRanks.get(String(stu.id)) || '--')}
                  </TableCell>
                </TableRow>
              );
            })}</TableBody>
          </Table>
          <Typography className="cr-footnote" sx={{ fontSize: '8pt', mt: 1, color: '#555', fontStyle: 'italic', px: 1 }}>
            * চিহ্নিত নম্বর বা শব্দ অনুত্তীর্ণ (ফেল) বা অনুপস্থিত নির্দেশ করে। (* Indicates Failed subject or Absent)
          </Typography>
        </TableContainer>
      )}
      <style>{`.cr-hdr-part { display: block; } .cr-fail-cell, .cr-fail-text { color: #c62828 !important; font-weight: bold !important; } @media print { .cr-fail-cell, .cr-fail-text { color: #c62828 !important; font-weight: bold !important; text-decoration: underline !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } .cr-hdr-part { display: inline !important; } .no-print { display: none !important; } body { background: white !important; margin: 0 !important; padding: 5mm !important; } .print-only { display: block !important; } .MuiTableContainer-root { overflow: visible !important; width: 100% !important; } .class-results-table { width: 100% !important; table-layout: fixed !important; } .class-results-table th, .class-results-table td { word-break: break-word !important; line-height: 1.1 !important; } .class-results-table th.cr-roll, .class-results-table td.cr-roll { width: 4% !important; } .class-results-table th.cr-section, .class-results-table td.cr-section { width: 5% !important; } .class-results-table th.cr-name, .class-results-table td.cr-name { width: 15% !important; } .class-results-table th.cr-subj-head { writing-mode: vertical-rl !important; white-space: nowrap !important; word-break: normal !important; overflow-wrap: normal !important; font-size: 9pt !important; line-height: 1 !important; padding: 1px !important; } .class-results-table th:not(.cr-subj-head) { vertical-align: bottom !important; } } @media print and (monochrome), print and (max-color: 1), print and (color: 0) { .cr-fail-cell, .cr-fail-text { color: #000000 !important; font-weight: bold !important; text-decoration: underline !important; } }`}</style>
    </Box>
  );
}
