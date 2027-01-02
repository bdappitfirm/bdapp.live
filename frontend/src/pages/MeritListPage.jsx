import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress, Grid, FormControl, InputLabel, Select, MenuItem, Button, Stack, OutlinedInput, Checkbox, ListItemText } from '@mui/material';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { scopedGet } from '../utils/schoolApi';
import { useAcademics } from '../context/AcademicsContext';
import { useSchool } from '../context/SchoolContext';
import PrintIcon from '@mui/icons-material/Print';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { getMediaUrl } from '../utils/media';
import { bengaliToEnglishNumber } from '../utils/helpers';
import { primaryWrittenMax, isPrimaryClassName } from '../utils/primaryMaxima';
import { filterClassroomsByYear, filterSectionsByYear } from '../utils/classroomUtils';

const HEAD_LABELS = {
  roll: { bn: 'রোল', en: 'Roll' },
  name: { bn: 'শিক্ষার্থীর নাম', en: 'Student Name' },
  section: { bn: 'শাখা', en: 'Section' },
  total: { bn: 'মোট নম্বর', en: 'Total Marks' },
  gpa: { bn: 'GPA', en: 'GPA' },
  merit: { bn: 'মেধাক্রম', en: 'Merit Position' },
  newRoll: { bn: 'নতুন রোল', en: 'New Roll' },
  failedSubs: { bn: 'ফেইল করা বিষয়সমূহ', en: 'Failed Subjects' }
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

// --- SHARED LOGIC ENGINE (MIRROR OF CLASSRESULTSPAGE) ---
const getSubjectMaxima = (name, isNT, group = '', subjectMarkConfigs = []) => {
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

  // PRIMARY board default when the school has no manual subject config.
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
    if (!isNT && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 35, mcq: 15, pr: 0 };
    return { cq: 70, mcq: 30, pr: 0 };
  }
  if (lower.includes('english') || lower.includes('ইংরেজি') || lower.includes('ইংরেজী') || lower.includes('eng')) {
    if (isNT && (lower.includes('১ম+২য়') || lower.includes('1st+2nd'))) return { cq: 200, mcq: 0, pr: 0 };
    if (isNT) return { cq: 100, mcq: 0, pr: 0 };
    if (!isNT && (lower.includes('২য়') || lower.includes('২য়') || lower.includes('2nd') || lower.includes('second') || lower.includes('ii') || lower.includes('দ্বিতীয়') || lower.includes('দ্বিতীয়'))) return { cq: 50, mcq: 0, pr: 0 };
    return { cq: 100, mcq: 0, pr: 0 };
  }
  if (lower.includes('ict') || lower.includes('তথ্য') || lower.includes('information') || lower.includes('যোগাযোগ')) {
    return isNT ? { cq: 0, mcq: 25, pr: 25 } : { cq: 10, mcq: 15, pr: 25 };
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
  }
  return { cq: 70, mcq: 30, pr: 0 };
};

const computeGpa = (pct, isPassed = false) => {
  // পাস করেছে কিন্তু শতকরা এখনো ৩৩-এর নিচে (round-off, যেমন ৮/২৫ = ৩২%) — সর্বনিম্ন গ্রেড পয়েন্ট ১.০।
  if (isPassed && pct < 33) pct = 33;
  if (pct >= 80) return 5.0; if (pct >= 70) return 4.0; if (pct >= 60) return 3.5;
  if (pct >= 50) return 3.0; if (pct >= 40) return 2.0; if (pct >= 33) return 1.0;
  return 0.0;
};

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
    if ((low.includes('science') || low.includes('বিজ্ঞান')) && !low.includes('social') && !low.includes('সমাজ')) return 'science';

    if (is2 && !has1) return low.replace(/([২2][য়য়য]|2nd|second|ii|দ্বিতীয়|দ্বিতীয়)/gi, '').replace(/[- ]/g, '').trim() + '_p2';
    if (has1 && !is2) return low.replace(/([১1][ম]|1st|first|i|প্রথম)/gi, '').replace(/[- ]/g, '').trim() + '_p1';

    return low;
};

const isScienceGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('science') || l.includes('বিজ্ঞান'); };
const isCommerceGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('commerce') || l.includes('business') || l.includes('ব্যবসায়') || l.includes('ব্যবসায়'); };
const isHumanitiesGroup = (g) => { const l = String(g || '').toLowerCase(); return l.includes('arts') || l.includes('humanities') || l.includes('মানবিক'); };

const getExpectedSubjects = (studentGroup, isNT, classSubjs, religionInPlay, onlyPrimary) => {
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
        if (onlyPrimary) {
            normKeys.forEach(k => subjects.add(k));
        }
        ['science', 'bgs'].forEach(k => { if (classHas(k)) subjects.add(k); });
    }
    return subjects;
};

const CO_CURRICULAR = [
  'শারীরিক', 'বই পড়া', 'achievement', 'continuous', 'wcat', 'শারিরীক',
  'ক্যারিয়ার', 'ক্যারিয়ার', 'career', 'চারু', 'কারুকলা', 'arts', 'crafts',
  'life and work', 'জীবনমুখী', 'কর্ম', 'word collection', 'ওয়ার্ড কালেকশন'
];

// ব্যবহারকারীর নির্দেশিত কিছু বিষয় (শারীরিক শিক্ষা ও স্বাস্থ্য, ক্যারিয়ার শিক্ষা, স্বাস্থ্য সুরক্ষা,
// জীবন ও জীবিকা, শিল্প ও সংস্কৃতি, আরবি, সংস্কৃতি) কখনো শিক্ষার্থীকে ফেল করায় না — নম্বর থাকুক বা না থাকুক।
// GPA/মেধা আগের মতোই অপরিবর্তিত থাকে; শুধু ফেল-তালিকা থেকে বাদ পড়ে।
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
const EARLY_PRIMARY_PAT = /প্লে|play|nursery|শিশু|প্রথম|১ম|\b1st\b|\b1\b|দ্বিতীয়|দ্বিতীয়|২য়|২য়|\b2nd\b|\b2\b|class\s*[12]\b|শ্রেণি\s*[১২]|শ্রেণী\s*[১২]/i;
const isEarlyPrimaryName = (n) => EARLY_PRIMARY_PAT.test(String(n || ''));

const translateSub = (n) => {
    const low = String(n).toLowerCase().trim();
    if (low.includes('bangla')) return 'বাংলা';
    if (low.includes('english')) return 'ইংরেজি';
    if (low.includes('math')) return 'গণিত';
    if (low.includes('islam') || low.includes('hindu') || low.includes('religion') || low.includes('ধর্ম')) return 'ধর্ম';
    if (low.includes('ict')) return 'আইসিটি';
    if (low.includes('bgs') || low.includes('বাংলাদেশ')) return 'বিজিএস';
    if (low.includes('science') || low.includes('বিজ্ঞান')) return 'বিজ্ঞান';
    if (low.includes('physics')) return 'পদার্থ';
    if (low.includes('chemistry')) return 'রসায়ন';
    if (low.includes('biology')) return 'জীববিজ্ঞান';
    if (low.includes('accounting') || low.includes('হিসাব')) return 'হিসাববিজ্ঞান';
    if (low.includes('finance') || low.includes('ফিন্যান্স')) return 'ফিন্যান্স ও ব্যাংকিং';
    if (low.includes('business') || low.includes('ব্যবসায়') || low.includes('ব্যবসায়') || low.includes('entrepreneurship') || low.includes('উদ্যোগ')) return 'ব্যবসায় উদ্যোগ';
    if (low.includes('geography') || low.includes('ভূগোল')) return 'ভূগোল ও পরিবেশ';
    if (low.includes('history') || low.includes('ইতিহাস')) return 'ইতিহাস';
    if (low.includes('civics') || low.includes('পৌরনীতি')) return 'পৌরনীতি ও নাগরিকতা';
    if (low.includes('economics') || low.includes('অর্থনীতি')) return 'অর্থনীতি';
    if (low.includes('agriculture') || low.includes('কৃষি') || low.includes('home') || low.includes('গার্হস্থ্য')) return 'কৃষি/গার্হস্থ্য';
    return n;
};

const getSubjectName = (r, subjectsList = []) => {
    if (r.subject_name) return r.subject_name;
    if (r.subject?.name) return r.subject.name;
    if (r.subject_detail?.name) return r.subject_detail.name;
    if (r.subject != null || r.subject_id != null) {
        const sid = String(r.subject?.id || r.subject || r.subject_id || '');
        const found = subjectsList.find(s => String(s.id) === sid);
        if (found) return found.name;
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
    const sciCount = count(/physics|chemistry|biology|পদার্থ|রসায়ন|রসায়ন|জীব/i);
    const comCount = count(/accounting|finance|entrepreneurship|business|ব্যবসায়|হিসাব|ফিন্যান্স|ব্যবসায়/i);
    const humCount = count(/history|geography|civics|ইতিহাস|ভূগোল|পৌরনীতি|economics|অর্থনীতি/i);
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
    if (sciCount > 0 && sciCount > comCount && sciCount > humCount) return 'science';
    if (comCount > 0 && comCount >= humCount && comCount >= sciCount) return 'commerce';
    if (humCount > 0 && humCount >= comCount && humCount >= sciCount) return 'humanities';
    return '';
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
  const eng = bengaliToEnglishNumber(String(r || ''));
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

const getSectionId = (st) => {
  if (!st) return '';
  if (typeof st.section === 'object' && st.section !== null) {
    return String(st.section.id || st.section_id || '');
  }
  return String(st.section || st.section_id || '');
};

const getSectionName = (st, sectionList = []) => {
  if (!st) return 'N/A';
  if (typeof st.section === 'object' && st.section !== null && st.section.name) {
    return st.section.name;
  }
  const secId = getSectionId(st);
  if (secId) {
    const found = sectionList.find(sec => String(sec.id) === secId);
    if (found?.name) return found.name;
  }
  return 'N/A';
};

const isStudentInSection = (st, selectedSecs, sectionList = []) => {
  if (!selectedSecs || selectedSecs.length === 0) return true;
  const secIds = selectedSecs.map(v => String(v).trim());
  const stuSecId = String(getSectionId(st)).trim();
  if (secIds.includes(stuSecId)) return true;

  const stuSecName = String(getSectionName(st, sectionList)).trim().toLowerCase();
  if (stuSecName && secIds.map(v => String(v).toLowerCase().trim()).includes(stuSecName)) return true;

  return false;
};

const MeritListPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { classrooms, subjects: contextSubjects, refreshClassrooms } = useAcademics();
  const { school: schoolInfo } = useSchool();

  const [sections, setSections] = useState([]);

  // Lazy initialize state from URL to prevent resets
  const initialUrl = new URLSearchParams(window.location.search);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSections, setSelectedSections] = useState(() => {
    const secParam = initialUrl.get('section') || '';
    return secParam ? secParam.split(',').filter(Boolean) : [];
  });
  const selectedSection = selectedSections.length === 1 ? selectedSections[0] : '';
  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedExam, setSelectedExam] = useState(() => {
    return initialUrl.get('exam') || initialUrl.get('examination') || 'annual';
  });
  const [selectedYear, setSelectedYear] = useState(() => {
    return parseInt(initialUrl.get('year')) || new Date().getFullYear();
  });
  const pendingClassRef = useRef(initialUrl.get('classroom') || '');
  const pendingSectionRef = useRef(initialUrl.get('section') || '');
  const pendingGroupRef = useRef(initialUrl.get('group') || '');

  // SAFETY-1: Only set selectedClass once the classroom option actually
  // exists in the `classrooms` array.  Otherwise Select gets out-of-range value.
  useEffect(() => {
    const pending = pendingClassRef.current;
    if (!pending) return;
    const ok = classrooms.some(c => String(c.id) === String(pending));
    if (ok) {
      setSelectedClass(String(pending));
      pendingClassRef.current = '';
    }
  }, [classrooms]);

  // SAFETY-2: Only set selectedSection once the section option exists.
  useEffect(() => {
    const pending = pendingSectionRef.current;
    if (!pending) return;
    const pendingArr = pending.split(',').filter(Boolean);
    if (pendingArr.some(p => sections.some(s => String(s.id) === String(p)))) {
      setSelectedSections(pendingArr.filter(p => sections.some(s => String(s.id) === String(p))));
      pendingSectionRef.current = '';
    }
  }, [sections]);

  // SAFETY-3: Apply pending group value (immediate: group MenuItems are static, not async)
  useEffect(() => {
    const pending = pendingGroupRef.current;
    if (pending) {
      setSelectedGroup(String(pending));
      pendingGroupRef.current = '';
    }
  }, []);

  const [students, setStudents] = useState([]);
    const [subjectMarkConfigs, setSubjectMarkConfigs] = useState([]);
  const [rankings, setRankings] = useState([]);
  const [loading, setLoading] = useState(false);
  // নতুন রোল কলাম ডিফল্টভাবে হায়েড; "নতুন রোল" বাটনে ক্লিক করলে মেধাক্রমের বদলে নতুন রোল কলাম দেখানো হয়।
  const [showNewRoll, setShowNewRoll] = useState(false);
  const [sectionSelectOpen, setSectionSelectOpen] = useState(false);
  const [resultLang, setResultLang] = useState('bn');

  const isMounted = useRef(true);
  const lastFetched = useRef("");

  useEffect(() => {
    isMounted.current = true;
    if (id) refreshClassrooms(id);
    return () => { isMounted.current = false; };
  }, [id, refreshClassrooms]);

  // স্কুল-সংজ্ঞায়িত বিষয়ভিত্তিক সর্বোচ্চ নম্বর (SubjectMarkConfig) লোড করা হয়,
  // যাতে ক্লাস রেজাল্ট / রেজাল্ট কার্ডের সঙ্গে মিল রেখে পত্রের মোট হিসাব হয়
  // (যেমন শুধু লিখিত কনফিগ করা ইংরেজি ২য় পত্রে MCQ নম্বর বাদ যায়)।
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!id) return;
      const r = await scopedGet('/api/subject-mark-configs/', id, { page_size: 200 }).catch(() => ({ data: [] }));
      if (cancelled || !isMounted.current) return;
      const cfgs = Array.isArray(r.data) ? r.data : (r.data?.results || r.data?.subject_mark_configs || []);
      setSubjectMarkConfigs(cfgs);
    })();
    return () => { cancelled = true; };
  }, [id]);

  // Sync state with URL changes (back button support)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const qClass = params.get('classroom') || '';
    const qSection = params.get('section') || '';
    const qGroup = params.get('group') || '';
    const qYear = parseInt(params.get('year')) || new Date().getFullYear();

    // Only apply qClass if the classroom option EXISTS in the loaded list.
    if (qClass !== selectedClass) {
      const isValid = !qClass || classrooms.some(c => String(c.id) === String(qClass));
      if (isValid) setSelectedClass(qClass);
      else pendingClassRef.current = qClass;
    }
    if (qSection !== undefined && qSection !== selectedSections.join(',')) {
      const secArr = qSection ? qSection.split(',').filter(Boolean) : [];
      setSelectedSections(secArr);
    }
    if (qGroup !== selectedGroup) setSelectedGroup(qGroup);
    if (qYear !== selectedYear) setSelectedYear(qYear);
  }, [location.search, selectedClass, selectedSection, selectedGroup, selectedYear, classrooms, sections]);

  // Helper to update URL
  const updateUrl = useCallback((updates) => {
    const params = new URLSearchParams(window.location.search);
    Object.entries(updates).forEach(([key, val]) => {
        if (val === '' || val === null || val === undefined) params.delete(key);
        else params.set(key, val);
    });
    const newSearch = params.toString();
    if (window.location.search.substring(1) !== newSearch) {
        navigate({ search: newSearch }, { replace: true });
    }
  }, [navigate]);

  const fetchResultsController = useRef(null);

  const isNT = useMemo(() => {
    const cls = classrooms.find(c => String(c.id) === String(selectedClass));
    if (!cls) return false;
    const text = String(cls.name || '').toLowerCase();
    return /নবম|দশম|ssc|nine|ten|\bix\b|\bx\b|নাইন|টেন|৯|১০|\b9\b|\b10\b/i.test(text);
  }, [selectedClass, classrooms]);

  // ষষ্ঠ–অষ্টম: বাংলা ১ম+২য় ও ইংরেজি ১ম+২য় একসাথে হিসাব; দুই পত্রের CQ+MCQ একসাথে পাশ-ফেল।
  const isSixToEight = useMemo(() => {
    if (isNT) return false;
    const cls = classrooms.find(c => String(c.id) === String(selectedClass));
    if (!cls) return false;
    const text = String(cls.name || '').toLowerCase();
    return /ষষ্ঠ|সপ্তম|অষ্টম|six|seven|eight|\b6\b|\b7\b|\b8\b/i.test(text);
  }, [selectedClass, classrooms, isNT]);

  // শিশু–পঞ্চম (everything that is not 6-10): the subject's own maxima are written 100/50 plus a
  // separate 30-mark tutorial, so the merit CGPA/order must not use the class 6-8 distribution.
  const isPrimary = useMemo(() => {
    const cls = classrooms.find(c => String(c.id) === String(selectedClass));
    if (!cls) return false;
    return isPrimaryClassName(cls.name);
  }, [selectedClass, classrooms]);

  const effectiveGroup = useMemo(() => {
    if (!isNT) return '';
    if (selectedGroup) return selectedGroup.toLowerCase();
    if (selectedSections.length === 1) {
        const secObj = sections.find(s => String(s.id) === String(selectedSections[0]));
        const secName = String(secObj?.name || '').toLowerCase();
        if (secName.includes('science') || secName.includes('বিজ্ঞান')) return 'science';
        if (secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়')) return 'commerce';
        if (secName.includes('arts') || secName.includes('humanities') || secName.includes('মানবিক')) return 'humanities';
    }
    return '';
  }, [isNT, selectedGroup, selectedSections.join(','), sections]);

  const studentListFiltered = useMemo(() => {
    return students.filter(s => {
        const fn = (s.user?.first_name || '').toUpperCase();
        const ln = (s.user?.last_name || '').toUpperCase();
        const fullName = (fn + ' ' + ln).trim();
        const isTC = fullName.includes('TC') || fn.includes('TC') || ln.includes('TC');
        const hasNoInfo = !fn && !ln && !s.roll_number;

        if (!isStudentInSection(s, selectedSections, sections)) return false;

        if (isNT && effectiveGroup) {
            const targetG = effectiveGroup.toLowerCase();
            const stuG = String(s.student_group || s.group || '').toLowerCase();
            const secObj = sections.find(sec => String(sec.id) === getSectionId(s));
            const secName = String(secObj?.name || getSectionName(s, sections)).toLowerCase();

            let matchesGroup = false;
            if (targetG === 'science') {
                matchesGroup = stuG.includes('science') || stuG.includes('বিজ্ঞান') || secName.includes('science') || secName.includes('বিজ্ঞান');
            } else if (targetG === 'commerce') {
                matchesGroup = stuG.includes('commerce') || stuG.includes('business') || stuG.includes('ব্যবসায়') || stuG.includes('ব্যবসায়') || secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়');
            } else if (targetG === 'humanities' || targetG === 'arts') {
                matchesGroup = stuG.includes('humanities') || stuG.includes('arts') || stuG.includes('মানবিক') || secName.includes('humanities') || secName.includes('arts') || secName.includes('মানবিক');
            }

            if (!matchesGroup) return false;
        }

        return !isTC && !hasNoInfo;
    }).sort((a, b) => parseRoll(a.roll_number) - parseRoll(b.roll_number));
  }, [students, selectedSection, effectiveGroup, isNT, sections]);

  useEffect(() => {
    if (!id || !selectedClass) return;

    const fetchKey = `${id}-${selectedClass}-${selectedSection}-${selectedGroup}-${effectiveGroup}-${selectedExam}-${selectedYear}`;
    lastFetched.current = fetchKey;
    if (fetchResultsController.current) fetchResultsController.current.abort();
    fetchResultsController.current = new AbortController();

    setLoading(true); setRankings([]);

    (async () => {
        try {
            // 1. Fetch Sections (ALWAYS run so section dropdown options load)
            const secRes = await scopedGet('/api/academics/sections/', id, { classroom: selectedClass });
            if (!isMounted.current) return;
            const fetchedSections = Array.isArray(secRes.data) ? secRes.data : (secRes.data?.results || []);
            setSections(fetchedSections);

            if (selectedSections.length === 0) {
              setStudents([]);
              setRankings([]);
              setLoading(false);
              return;
            }

            // 1b. Fetch Subjects for this class/section (used to decide Religion vs Arabic & primary curriculum)
            const subRes = await scopedGet('/api/academics/subjects/', id, { classroom: selectedClass, section: selectedSections.length > 0 ? selectedSections.join(',') : undefined, page_size: 200 }).catch(() => ({ data: [] }));
            if (!isMounted.current) return;
            const assignedList = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.results || []);

            // Determine effective group dynamically inside async fetch
            let activeGroup = effectiveGroup;
            if (!activeGroup && isNT && selectedSection) {
                const secObj = fetchedSections.find(s => String(s.id) === String(selectedSection));
                const secName = String(secObj?.name || '').toLowerCase();
                if (secName.includes('science') || secName.includes('বিজ্ঞান')) activeGroup = 'science';
                else if (secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়')) activeGroup = 'commerce';
                else if (secName.includes('arts') || secName.includes('humanities') || secName.includes('মানবিক')) activeGroup = 'humanities';
            }

            // 2. Fetch Students
            const stuRes = await scopedGet('/api/academics/enrollments/', id, {
                classroom: selectedClass,
                academic_year: selectedYear,
                section: selectedSections.length > 0 ? selectedSections.join(',') : undefined,
                group: activeGroup,
            });
            if (!isMounted.current) return;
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

            const activeStudents = fetchedStudents.filter(s => {
                const fn = (s.user?.first_name || '').toUpperCase();
                const ln = (s.user?.last_name || '').toUpperCase();
                const fullName = (fn + ' ' + ln).trim();
                const isTC = fullName.includes('TC') || fn.includes('TC') || ln.includes('TC');
                const hasNoInfo = !fn && !ln && !s.roll_number;

                if (!isStudentInSection(s, selectedSections, fetchedSections)) return false;

                if (isNT && activeGroup) {
                    const targetG = activeGroup.toLowerCase();
                    const stuG = String(s.student_group || s.group || '').toLowerCase();
                    const secObj = fetchedSections.find(sec => String(sec.id) === getSectionId(s));
                    const secName = String(secObj?.name || getSectionName(s, fetchedSections)).toLowerCase();

                    let matchesGroup = false;
                    if (targetG === 'science') {
                        matchesGroup = stuG.includes('science') || stuG.includes('বিজ্ঞান') || secName.includes('science') || secName.includes('বিজ্ঞান');
                    } else if (targetG === 'commerce') {
                        matchesGroup = stuG.includes('commerce') || stuG.includes('business') || stuG.includes('ব্যবসায়') || stuG.includes('ব্যবসায়') || secName.includes('commerce') || secName.includes('business') || secName.includes('ব্যবসায়') || secName.includes('ব্যবসায়');
                    } else if (targetG === 'humanities' || targetG === 'arts') {
                        matchesGroup = stuG.includes('humanities') || stuG.includes('arts') || stuG.includes('মানবিক') || secName.includes('humanities') || secName.includes('arts') || secName.includes('মানবিক');
                    }

                    if (!matchesGroup) return false;
                }

                return !isTC && !hasNoInfo;
            }).sort((a, b) => parseRoll(a.roll_number) - parseRoll(b.roll_number));

            if (activeStudents.length === 0) {
                setRankings([]);
                setLoading(false);
                return;
            }

            // 3. Fetch Examinations & Results strictly by matching examination ID
            const examRes = await scopedGet('/api/results/examinations/', id, { ...(selectedClass ? { classroom: selectedClass } : {}), page_size: 100 }).catch(() => ({ data: [] }));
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

            if (examIds.length === 0) {
                setRankings([]);
                setLoading(false);
                return;
            }

            let allResults = [];
            for (const eId of examIds) {
                let page = 1, hasNext = true;
                while (hasNext && page <= 25) {
                    const params = {
                        classroom: selectedClass || undefined,
                        section: selectedSections.length > 0 ? selectedSections.join(',') : undefined,
                        group: activeGroup,
                        year: selectedYear,
                        examination: eId,
                        page,
                        page_size: 500
                    };

                    const res = await scopedGet('/api/results/results/', id, params).catch(() => ({ data: [] }));
                    if (!isMounted.current) return;
                    const data = res.data;
                    const arr = Array.isArray(data) ? data : (Array.isArray(data?.results) ? data.results : []);
                    // Strict: keep only rows that actually belong to the examination we asked
                    // for - a foreign row can never be ranked even if the API (or a cache)
                    // were to return one.
                    const scoped = arr.filter(r => {
                        const rid = typeof r.examination === 'object'
                            ? (r.examination?.id ?? r.examination?.examination_id)
                            : (r.examination ?? r.examination_id);
                        return String(rid) === String(eId);
                    });
                    allResults = allResults.concat(scoped);
                    if (data.next) page++; else hasNext = false;
                }
            }

            // Authoritative overall totals & merit — read the SAME StudentOverallResult rows the
            // backend ranks (calculate_ranks) and the Result Card use, so this page's মোট নম্বর /
            // GPA / মেধাক্রম can never diverge from Class Results and the Result Card.
            let backendOverallByStudent = {};
            try {
                const matchedExamType = normalizeExamType(matchingExams[0]?.exam_type, matchingExams[0]?.name);
                const overallRes = await scopedGet('/api/results/overall/combined_rank_list_by_exam_type/', id, {
                    exam_type: matchedExamType,
                    classroom: selectedClass,
                    section: selectedSections.length > 0 ? selectedSections.join(',') : undefined,
                    year: selectedYear,
                    page_size: 2000
                });
                const oArr = Array.isArray(overallRes.data) ? overallRes.data : (overallRes.data?.results || []);
                oArr.forEach(o => {
                    const osid = String(o?.student?.id ?? o?.student_id ?? o?.student ?? '');
                    if (osid) backendOverallByStudent[osid] = o;
                });
            } catch (_) {}

            if (!isMounted.current) return;

            const currentGroupFromURL = (() => {
                const secObj = sections.find(sec => String(sec.id) === String(selectedSection));
                const text = (String(secObj?.name || '') + ' ' + String(selectedGroup || '')).toLowerCase();
                if (text.includes('commerce') || text.includes('business') || text.includes('ব্যবসায়') || text.includes('ব্যবসায়')) return 'Commerce';
                if (text.includes('arts') || text.includes('humanities') || text.includes('মানবিক')) return 'Humanities';
                if (text.includes('science') || text.includes('বিজ্ঞান')) return 'Science';
                return '';
            })();

            const classSubjects = new Set();
            allResults.forEach(r => {
                const sn = String(r.subject?.name || r.subject_name || '').toLowerCase();
                if (!CO_CURRICULAR.some(c => sn.includes(c.toLowerCase()))) classSubjects.add(sn);
            });

            // never-fail বিষয়সমূহের normalized কী — অ্যাসাইনড বিষয় ও ফলাফলের নাম থেকে তৈরি।
            // এই বিষয়গুলো নম্বর থাকুক বা না থাকুক, কখনো শিক্ষার্থীর ফেল-তালিকায় যুক্ত হয় না।
            const neverFailKeys = new Set();
            const _regNeverFail = (nm) => { const v = String(nm || ''); if (isNeverFailSubject(v)) neverFailKeys.add(normalizeSubjKey(v)); };
            (assignedList || []).forEach(x => _regNeverFail(x?.name));
            (allResults || []).forEach(r => _regNeverFail(r.subject?.name || r.subject_name));
            const isNeverFailKey = (key, papers = []) =>
                neverFailKeys.has(String(key).toLowerCase()) ||
                isNeverFailSubject((papers || []).map(p => p.subject?.name || p.subject_name || '').join(' ')) ||
                isNeverFailSubject(key);

            const allResultsSorted = [...allResults].sort((a, b) => (parseInt(a.id) || 0) - (parseInt(b.id) || 0));
            const sumStr = (s) => String(s || '').split('+').reduce((acc, v) => acc + (parseFloat(v) || 0), 0);

            const finalData = [];
            for (const s of activeStudents) {
                const stuRes = allResultsSorted.filter(r => String(r.student?.id || r.student) === String(s.id));

                // Religion check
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
                        relResults.forEach(r => { if (String(r.subject?.id || r.subject || r.subject_name) !== bestRelSubId) suppressedIds.add(String(r.subject?.id || r.subject || r.subject_name)); });
                    }
                }

                // Alternative Language/Culture suppression
                const altSubjResults = stuRes.filter(r => /arabic|sanskrit|pali|আরবি|আরবী|সংস্কৃত|সংস্কৃতি|পালি/i.test(r.subject?.name || r.subject_name));
                if (altSubjResults.length > 1) {
                    const withMarks = altSubjResults.map(r => {
                        const w = sumStr(r.written_marks), m = sumStr(r.mcq_marks), p = sumStr(r.practical_marks);
                        const hasActual = (r.written_marks !== '' && r.written_marks !== null) || (r.mcq_marks !== '' && r.mcq_marks !== null) || (r.practical_marks !== '' && r.practical_marks !== null);
                        const total = (w + m + p) > 0 ? (w + m + p) : (parseFloat(r.total_obtained) || 0);
                        return { sid: String(r.subject?.id || r.subject || r.subject_name), total, hasActual };
                    }).filter(x => x.total > 0).sort((a, b) => {
                        if (a.hasActual !== b.hasActual) return a.hasActual ? -1 : 1;
                        return b.total - a.total;
                    });
                    if (withMarks.length > 0) {
                        const bestAltSubId = withMarks[0].sid;
                        altSubjResults.forEach(r => { if (String(r.subject?.id || r.subject || r.subject_name) !== bestAltSubId) suppressedIds.add(String(r.subject?.id || r.subject || r.subject_name)); });
                    }
                }
                const takenRelId = relResults.find(r => !suppressedIds.has(String(r.subject?.id || r.subject || r.subject_name)) && (sumStr(r.written_marks) + sumStr(r.mcq_marks) + sumStr(r.practical_marks) + (parseFloat(r.total_obtained)||0)) > 0)?.subject?.id;

                const subjectMap = new Map();
                stuRes.forEach(r => {
                    const sid = String(r.subject?.id || r.subject || r.subject_name);
                    if (suppressedIds.has(sid)) return;

                    const rawName = String(r.subject_name || r.subject?.name || '').toLowerCase().trim();
                    let key = normalizeSubjKey(rawName);

                    const isCombined = !rawName.match(/(1st|2nd|১ম|২য়|২য়|first|second|প্রথম|দ্বীতিয়|দ্বিতীয়|paper|পত্র)/i);
                    const hasSpecificPapers = stuRes.some(x => {
                        const xName = String(x.subject?.name || x.subject_name || '').toLowerCase();
                        const xKey = normalizeSubjKey(xName);
                        return (xKey.startsWith(key.split('_')[0]) && xName.match(/(1st|2nd|১ম|২য়|২য়|first|second|প্রথম|দ্বীতিয়|দ্বিতীয়|paper|পত্র)/i)) || xKey === key + '_p1' || xKey === key + '_p2';
                    });
                    if (isNT && isCombined && hasSpecificPapers) return;

                    const w = sumStr(r.written_marks), m = sumStr(r.mcq_marks), p = sumStr(r.practical_marks);
                    const rTotal = (w + m + p) > 0 ? (w + m + p) : (parseFloat(r.total_obtained) || 0);
                    const hasActualMarks = (r.written_marks !== '' && r.written_marks !== null) || (r.mcq_marks !== '' && r.mcq_marks !== null) || (r.practical_marks !== '' && r.practical_marks !== null);

                    const existing = subjectMap.get(key);
                    if (!existing || (hasActualMarks && !existing.hasActualMarks) || (hasActualMarks === !!existing.hasActualMarks && rTotal > (existing.total_obtained || 0))) {
                        subjectMap.set(key, { ...r, sumW: w, sumM: m, sumP: p, hasActualMarks, total_obtained: rTotal, standard_key: key });
                    }
                });

                const resList = Array.from(subjectMap.values());
                const virtualMap = new Map();
                resList.forEach(r => {
                    const key = r.standard_key || normalizeSubjKey(r.subject?.name || r.subject_name || '');
                    if (!virtualMap.has(key)) virtualMap.set(key, []);
                    virtualMap.get(key).push(r);
                });

                const getGroupFromContext = () => {
                    const secObj = sections.find(sec => String(sec.id) === String(s?.section?.id || s?.section));
                    const text = String(secObj?.name || '').toLowerCase();
                    if (text.includes('commerce') || text.includes('business') || text.includes('ব্যবসায়') || text.includes('ব্যবসায়')) return 'commerce';
                    if (text.includes('humanities') || text.includes('arts') || text.includes('মানবিক')) return 'humanities';
                    if (text.includes('science') || text.includes('বিজ্ঞান')) return 'science';
                    return '';
                };

                let classLevelGroup = '';
                const groupCounts = { science: 0, commerce: 0, humanities: 0 };
                activeStudents.forEach(st => {
                    const g = (st?.student_group || st?.group || '').toLowerCase();
                    if (g.includes('science')) groupCounts.science++;
                    else if (g.includes('commerce') || g.includes('business')) groupCounts.commerce++;
                    else if (g.includes('arts') || g.includes('humanities')) groupCounts.humanities++;
                });
                if (groupCounts.science >= groupCounts.commerce && groupCounts.science >= groupCounts.humanities && groupCounts.science > 0) classLevelGroup = 'science';
                else if (groupCounts.commerce >= groupCounts.humanities && groupCounts.commerce > 0) classLevelGroup = 'commerce';
                else if (groupCounts.humanities > 0) classLevelGroup = 'humanities';

                const classGroupFromAllResults = inferClassGroupFromAllResults(allResults, isNT, contextSubjects);
                const sectionGroup = getGroupFromContext();
                const inferredStuGroup = inferGroup(resList, isNT, contextSubjects);
                const explicitGroup = (s?.student_group || s?.group || '').toLowerCase();
                const group = (
                    inferredStuGroup ||
                    explicitGroup ||
                    (selectedGroup || '') ||
                    sectionGroup ||
                    currentGroupFromURL ||
                    classGroupFromAllResults ||
                    classLevelGroup
                ).toLowerCase();
                const religionAssigned = assignedList.some(s => isRelSubj(s?.name));
                const arabicAssigned = assignedList.some(s => isArabicSubj(s?.name));
                const religionHasResults = allResults.some(r => isRelSubj(r.subject?.name || r.subject_name || ''));
                const classLabelForReligion = (classrooms.find(c => String(c.id) === String(selectedClass)) || {}).name || '';
                const religionInPlay = religionAssigned &&
                    !(arabicAssigned && !religionHasResults && isEarlyPrimaryName(classLabelForReligion));
                let expectedKeys = getExpectedSubjects(group, isNT, classSubjects, religionInPlay, isPrimary);
                // বাংলা ১ম+২য় ও ইংরেজি ১ম+২য় — সব শ্রেণিতেই একসাথে একটি বিষয় হিসেবে ধরা হয়। base key
                // ('bangla'/'english') expected-এর শুরুতে যোগ — merge আগে ও mandatory হিসেবে।
                if (!isNT) {
                    const mergedExpected = [];
                    if (['bangla', 'bangla_p1', 'bangla_p2', 'bangla_combined'].some(k => expectedKeys.has(k))) mergedExpected.push('bangla');
                    if (['english', 'english_p1', 'english_p2', 'english_combined'].some(k => expectedKeys.has(k))) mergedExpected.push('english');
                    if (mergedExpected.length) expectedKeys = new Set([...mergedExpected, ...expectedKeys]);
                }

                let score = 0, fails = 0, failedList = [], hasAnyMarks = false, totalPoints = 0, subCount = 0;

                const hmList = resList.filter(r => /higher|উচ্চতর/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
                const agriList = resList.filter(r => /agriculture|home|কৃষি|গার্হস্থ্য/.test(String(r.subject?.name || r.subject_name).toLowerCase()));
                const bioList = resList.filter(r => /biology|জীব/.test(String(r.subject?.name || r.subject_name).toLowerCase()));

                const assignedOpt = s?.optional_subject;
                const assignedOptId = String(assignedOpt?.id || assignedOpt || '');
                const assignedOptName = String(assignedOpt?.name || '').toLowerCase();

                let showHM = false, showAgri = false;
                if (assignedOptId || assignedOptName) {
                    const isHMAssigned = (assignedOptId && hmList.some(r => String(r.subject?.id || r.subject) === assignedOptId)) || (assignedOptName && (assignedOptName.includes('higher') || assignedOptName.includes('উচ্চতর')));
                    const isAgriAssigned = (assignedOptId && (agriList.some(r => String(r.subject?.id || r.subject) === assignedOptId) || bioList.some(r => String(r.subject?.id || r.subject) === assignedOptId))) || (assignedOptName && (assignedOptName.includes('agri') || assignedOptName.includes('কৃষি') || assignedOptName.includes('bio') || assignedOptName.includes('জীব')));
                    if (isHMAssigned) showHM = true;
                    else if (isAgriAssigned) showAgri = true;
                    else {
                        const hmTotal = hmList.reduce((sum, r) => sum + (parseFloat(r.total_obtained)||0), 0);
                        const agriTotal = agriList.reduce((sum, r) => sum + (parseFloat(r.total_obtained)||0), 0);
                        showHM = isNT && (hmTotal >= agriTotal && hmTotal > 0);
                        showAgri = isNT && (agriTotal > hmTotal && agriTotal > 0);
                    }
                } else {
                    const hmTotal = hmList.reduce((sum, r) => sum + (parseFloat(r.total_obtained)||0), 0);
                    const agriTotal = agriList.reduce((sum, r) => sum + (parseFloat(r.total_obtained)||0), 0);
                    showHM = isNT && (hmTotal >= agriTotal && hmTotal > 0);
                    showAgri = isNT && (agriTotal > hmTotal && agriTotal > 0);
                }

                const isCommOrHum = group.includes('commerce') || group.includes('business') || group.includes('ব্যবসায়') || group.includes('arts') || group.includes('humanities') || group.includes('মানবিক');
                if (isCommOrHum) {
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

                allKeys.forEach(key => {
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

                    const sciPool = ['physics', 'chemistry', 'biology'];
                    const comPool = ['accounting', 'finance', 'business'];
                    const humPool = ['history', 'geography', 'civics', 'economics'];

                    const belongsToGroup = (isScienceGroup(group) && sciPool.includes(key)) ||
                                           (isCommerceGroup(group) && comPool.includes(key)) ||
                                           (isHumanitiesGroup(group) && humPool.includes(key));

                    if (isNT && isHumanitiesGroup(group)) {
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
                            // never-fail বিষয়: নম্বর না থাকলেও ফেল-তালিকায় যুক্ত হয় না।
                            if (isNeverFailKey(key)) return;
                            if (isRel && takenRelId) return;
                            if (isNT) {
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
                                    if (key === 'bgs') {
                                        const classHasBgs = allResults.some(r => normalizeSubjKey(r.subject?.name || r.subject_name) === 'bgs');
                                        if (!classHasBgs) return;
                                    }
                                }
                                if (!isCommerceGroup(group) && ['accounting', 'finance', 'business', 'entrepreneurship'].includes(key)) return;
                                if (!isHumanitiesGroup(group) && ['history', 'geography', 'civics', 'economics', 'sociology', 'logic'].includes(key)) return;
                            }
                            fails++; failedList.push(translateSub(key));
                        }
                        return;
                    }

                    let tW=0, tM=0, tP=0, tO=0, tPossible=0, cqM=0, mcqM=0, prM=0, pPresent=false, wPoss=0;
                    let hasUnprocessedPaper = false;
                    // প্রতিটি পত্র আলাদাভাবে ৭০-এ স্কেল করে যোগ (ব্যাকএন্ড Result.save() ও রেজাল্ট কার্ডের নিয়ম)
                    let score70PerPaper = 0;

                    papers.forEach(r => {
                        const rid = String(r.id || r.subject?.id || r.subject || r.subject_name);
                        if (processedResultIds.has(rid)) return;
                        processedResultIds.add(rid);
                        hasUnprocessedPaper = true;

                        const hasActualMarks = (r.written_marks !== '' && r.written_marks !== null) || (r.mcq_marks !== '' && r.mcq_marks !== null) || (r.practical_marks !== '' && r.practical_marks !== null);
                        if (hasActualMarks || r.total_obtained > 0) { hasAnyMarks = true; pPresent = true; }
                        const sName = r.subject?.name || r.subject_name;
                        // PRIMARY: written 100 (50 for drawing) + a separate 30-mark tutorial in
                        // mcq_marks - the shared maxima describe 6-8 and under-scored primary
                        // subjects, which made the merit list CGPA/order disagree with the card.
                        const spec = getSubjectMaxima(sName, isNT, isPrimary ? 'primary' : group, subjectMarkConfigs);
                        const pMax = (spec.cq + spec.mcq + spec.pr || 100);
                        // কনফিগ-সচেতন প্রকৃত মোট: যে অংশের সর্বোচ্চ নম্বর ০ (অংশটি পরীক্ষায় নেই), তার নম্বর মোটে বাদ।
                        // ফলে শুধু-লিখিত ইংরেজি ২য় পত্রে ৯১+৩০=১২১ নয়, ৯১ ধরা হয় (ক্লাস রেজাল্ট/কার্ডের সমান)।
                        const effW = spec.cq > 0 ? r.sumW : 0;
                        const effM = spec.mcq > 0 ? r.sumM : 0;
                        const effP = spec.pr > 0 ? r.sumP : 0;
                        const effTotal = (effW + effM + effP) > 0 ? (effW + effM + effP) : (parseFloat(r.total_obtained) || 0);
                        tW += r.sumW; tM += r.sumM; tP += r.sumP; tO += Math.min(effTotal, pMax);
                        tPossible += pMax; cqM += spec.cq; mcqM += spec.mcq; prM += spec.pr;
                        wPoss += (isPrimary && spec.cq > 0) ? spec.cq : primaryWrittenMax(sName);
                        // পত্রভিত্তিক ৭০-স্কেল (১ম ও ২য় পত্র আলাদা) — রেজাল্ট কার্ডের মোটের সঙ্গে সামঞ্জস্য
                        score70PerPaper += Math.round((effTotal / (pMax || 100)) * 70);
                    });

                    if (!hasUnprocessedPaper) return;

                    if (isMandatory || belongsToGroup) {
                        if (!isRel || (isRel && !takenRelId) || (isRel && papers.length > 0)) subCount++;
                    }
                    if ((isNT || isSixToEight) && (key === 'bangla' || key === 'english')) tPossible = Math.max(tPossible, isNT ? 200 : 150);

                    // পাস/ফেল শুধু মোট নম্বরের ৩৩% দিয়েই নির্ধারিত হয় (অংশভিত্তিক শর্ত বাদ)।
                    const totPass = isPrimary
                        ? tW >= Math.round((wPoss || 100) * 0.33 - 0.5)
                        : tO >= Math.round(tPossible * 0.33 - 0.5);

                    // never-fail বিষয়: নম্বর থাকলে কখনো ফেল নয় (নম্বর কম হলেও পাশ)।
                    const neverFailSubj = isNeverFailKey(key, papers);
                    let isSubjectPassed = pPresent;
                    if (neverFailSubj && pPresent) {
                        isSubjectPassed = true;
                    } else if (!pPresent) {
                        isSubjectPassed = false;
                    } else {
                        isSubjectPassed = totPass;
                        if (isNT && key !== 'bangla' && key !== 'english') {
                            let passCq = cqM > 0 ? (cqM === 50 ? 16 : Math.round(cqM * 0.33)) : 0;
                            let passMcq = mcqM > 0 ? (mcqM === 25 ? 8 : Math.round(mcqM * 0.33)) : 0;
                            let passPr = prM > 0 ? (prM === 25 ? 8 : Math.round(prM * 0.33)) : 0;
                            if ((cqM > 0 && tW < passCq) || (mcqM > 0 && tM < passMcq) || (prM > 0 && tP < passPr)) {
                                isSubjectPassed = false;
                            }
                        }
                    }

                    const isCombinedSubj = (key === 'bangla' || key === 'english' || tPossible >= 200);
                    const coreObtained = (tW + tM + tP);
                    const target70Max = (tPossible || 100) >= 200 ? 140 : 70;
                    const score70Subj = Math.round((coreObtained / (tPossible || 100)) * target70Max);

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
                    // Result.save()-এর is_annual_with_ca_hw মিল)। CA/CC না থাকলে (Absent) শূন্য ধরে ৭০%
                    // থেকে হিসাব — কখনো ভুলভাবে 'F' বা অসামঞ্জস্য মোট আসে না।
                    const useCaCcComposition = Boolean(schoolInfo?.enable_annual_result) || hasCaCc;
                    const subjGrandTotal = useCaCcComposition ? Math.round(score70Subj + caValForSum + ccValForSum) : Math.round(tO || coreObtained);
                    // গ্রেড-এর ভিত্তি এই বিষয়ের TOTAL-এর পূর্ণমান (৭০% অংশ + CA cap + CC cap)। সম্মিলিত বিষয়ে
                    // (বাংলা/ইংরেজি ১ম+২য় = ২০০) পূর্ণমান ১০০ ছাড়ায় — কাঁচা total সরাসরি computeGpa-তে দিলে
                    // ভুলভাবে ৫.০০ (A+) আসে; তাই শতকরা হিসেবে পাঠানো হয় (১৪৩/২০০ ≈ ৭১% → ৪.০০)।
                    const subjMaxTotal = target70Max + (isCombinedSubj ? 40 : 20) + (isCombinedSubj ? 20 : 10);
                    const subjGradePct = subjMaxTotal > 0 ? (subjGrandTotal / subjMaxTotal) * 100 : 0;
                    // মোট (total): CA/CC থাকলে ৭০%-এ স্কেল, অন্যথায় প্রকৃতপ্রাপ্ত মোট নম্বর।
                    const grandContrib = useCaCcComposition ? Math.round(score70PerPaper + caValForSum + ccValForSum) : Math.round(tO || coreObtained);
                    const effectiveGp = (isSubjectPassed && (isPrimary ? wPoss > 0 : tPossible > 0)) ? (useCaCcComposition ? computeGpa(subjGradePct, true) : computeGpa(((isPrimary ? (wPoss > 0 ? tW / wPoss : 0) : (tPossible > 0 ? tO / tPossible : 0)) * 100), true)) : 0;

                    if ((key === 'higher' && showHM) || (key === 'agriculture' && showAgri)) {
                        const threshold = tPossible * 0.4;
                        if (grandContrib > threshold) { score += (grandContrib - threshold); }
                        totalPoints += Math.max(0, effectiveGp - 2.0);
                    } else if (isMandatory || belongsToGroup) {
                        if (!isNT && (key === 'higher' || key === 'agriculture')) return;
                        if (isRel && takenRelId && !pPresent && !papers.some(r => String(r.subject?.id || r.subject) === String(takenRelId))) return;
                        score += grandContrib; totalPoints += effectiveGp;
                        if (!isSubjectPassed) {
                            if (!neverFailSubj && !(isNT === false && (key.includes('শারীরিক') || key.includes('physical')))) {
                                fails++; failedList.push(translateSub(key));
                            }
                        }
                    }
                });

                if (!hasAnyMarks) fails = 999;
                const finalCgpa = (subCount > 0 && fails === 0) ? Math.min(5.0, totalPoints / subCount) : 0;

                // Prefer the backend's stored overall row (canonical total / CGPA / merit) so the
                // three views never disagree. The local computation above stays as a fallback for
                // students the backend has not summarised yet.
                const apiRow = backendOverallByStudent[String(s.id)];
                const backendTotal = apiRow ? Number(apiRow.total_marks_obtained) || 0 : null;
                const backendFails = apiRow ? apiRow.failed_subjects_count !== null ? Number(apiRow.failed_subjects_count) : null : null;

                finalData.push({
                    student: s,
                    total: apiRow ? Math.round(backendTotal) : Math.round(score),
                    rawScore: apiRow ? backendTotal : score,
                    points: (apiRow && (backendFails === 0 || (backendFails === null && fails === 0))) ? (Number(apiRow.cgpa) || 0) : finalCgpa,
                    fails: apiRow ? backendFails !== null ? backendFails : fails : fails,
                    failedList: (apiRow && Array.isArray(apiRow.failed_subjects_list))
                        ? apiRow.failed_subjects_list
                        : Array.from(new Set(failedList)),
                    backendRank: apiRow ? (apiRow.rank ?? null) : null,
                    backendNewRoll: apiRow ? (apiRow.new_roll ?? null) : null,
                    isAbsent: !hasAnyMarks,
                    roll: parseRoll(s.roll_number),
                    section_name: getSectionName(s, fetchedSections),
                    section_id: getSectionId(s)
                });
            }

            // Section index map for logical order when "সব শাখা" is selected
            const sectionIndexMap = new Map();
            fetchedSections.forEach((sec, idx) => {
                sectionIndexMap.set(String(sec.id), idx);
            });

            // Merit comparison: present first, fewer fails, higher GPA, higher total, roll tie-breaker
            const compareMerit = (a, b) => {
                if (a.isAbsent !== b.isAbsent) return a.isAbsent ? 1 : -1;
                const aPassed = (a.fails === 0);
                const bPassed = (b.fails === 0);
                if (aPassed !== bPassed) return aPassed ? -1 : 1;
                if (a.fails !== b.fails) return a.fails - b.fails;
                if (Math.abs(b.points - a.points) > 0.0001) return b.points - a.points;
                if (Math.abs(b.rawScore - a.rawScore) > 0.01) return b.rawScore - a.rawScore;
                const rollDiff = (Number(a.roll) || 0) - (Number(b.roll) || 0);
                if (rollDiff) return rollDiff;
                const secDiff = String(a.section_id ?? '').localeCompare(String(b.section_id ?? ''), undefined, { numeric: true });
                if (secDiff) return secDiff;
                return String(a.student?.id ?? '').localeCompare(String(b.student?.id ?? ''), undefined, { numeric: true });
            };

            // Ranks calculation
            const bySection = new Map();
            finalData.forEach(d => {
                const sid = selectedSections.length > 0 ? 'all' : (d.section_id || 'none');
                if (!bySection.has(sid)) bySection.set(sid, []);
                bySection.get(sid).push(d);
            });
            const ranked = [];
            // মেধাক্রম সবসময় ব্যাকএন্ডের সঞ্চিত মান (যা রেজাল্ট কার্ডও দেখায়) — নির্বাচিত শাখা
            // যতই হোক, তালিকা আর কার্ড কখনো আলাদা হবে না। ব্যাকএন্ড সারি না থাকলে লোকাল হিসাব fallback।
            bySection.forEach(list => {
                list.sort(compareMerit);
                let seenRanked = 0;
                list.forEach((it) => {
                    if (it.isAbsent) {
                        // অনুপস্থিত শিক্ষার্থীরা সবার নিচে থাকবে (compareMerit ইতিমধ্যে শেষে রাখে)
                        it.browserRank = Number.MAX_SAFE_INTEGER;
                        ranked.push(it);
                        return;
                    }
                    seenRanked++;
                    // When multiple sections are selected (or no section selected), use the combinedRank
                    // so multiple sections share a single combined merit sequence (1, 2, 3, 4...).
                    // When a single section is selected, prefer stored backendRank if present.
                    const useCombinedRank = selectedSections.length > 1 || selectedSections.length === 0;
                    it.browserRank = (useCombinedRank || it.backendRank == null || it.backendRank === '')
                        ? seenRanked
                        : Number(it.backendRank);
                    ranked.push(it);
                });

                // নতুন রোল: শাখাভিত্তিক ইউনিক ১..N (দুইজন কখনও একই নতুন রোল পাবে না)। ক্রম: আগে সব
                // পাশ, তারপর ১ ফেল, ২ ফেল ... ; প্রতিটি ধাপে সর্বোচ্চ মোট নম্বর (rawScore) আগে,
                // মোট নম্বর এক হলে জিপিএ (points), জিপিএও এক হলে ছোট রোল আগে। ব্যাকএন্ডের সঞ্চিত
                // new_roll authoritative (রেজাল্ট কার্ডের সাথে অভিন্ন); না থাকলে লোকাল ক্রম fallback।
                const rollOrder = list.filter(it => !it.isAbsent).slice().sort((a, b) => {
                    const fa = Number(a.fails) || 0, fb = Number(b.fails) || 0;
                    if (fa !== fb) return fa - fb;
                    if (Math.abs((b.rawScore || 0) - (a.rawScore || 0)) > 0.01) return (b.rawScore || 0) - (a.rawScore || 0);
                    if (Math.abs((Number(b.points) || 0) - (Number(a.points) || 0)) > 0.01) return (Number(b.points) || 0) - (Number(a.points) || 0);
                    return (Number(a.roll) || 0) - (Number(b.roll) || 0);
                });
                rollOrder.forEach((it, i) => {
                    const useCombinedRoll = selectedSections.length > 1 || selectedSections.length === 0;
                    it.newRoll = (useCombinedRoll || it.backendNewRoll == null || it.backendNewRoll === '')
                        ? (i + 1)
                        : Number(it.backendNewRoll);
                });
                list.forEach(it => { if (it.isAbsent) it.newRoll = '--'; });
            });

            if (isMounted.current) {
                // Final display sorting for Merit List page:
                // 1. When "সব শাখা" is selected: group strictly by section_id using sectionIndexMap (valid sections first, unassigned/N/A sections last).
                // 2. Within each section (and when a single section is selected): sort strictly by browserRank (Merit order 1, 2, 3... with absent/unranked students at the bottom).
                const finalSorted = [...ranked].sort((a, b) => {
                    if (selectedSections.length === 0) {
                        if (a.section_id !== b.section_id) {
                            const idxA = (a.section_id && sectionIndexMap.has(a.section_id)) ? sectionIndexMap.get(a.section_id) : 9999;
                            const idxB = (b.section_id && sectionIndexMap.has(b.section_id)) ? sectionIndexMap.get(b.section_id) : 9999;
                            if (idxA !== idxB) return idxA - idxB;
                            return (a.section_name || '').localeCompare(b.section_name || '');
                        }
                    }
                    return (a.browserRank || 9999) - (b.browserRank || 9999);
                });
                setRankings(finalSorted);
            }
        } catch (e) {
            console.error(e);
        } finally {
            if (isMounted.current) setLoading(false);
        }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, selectedClass, selectedSections.join(','), selectedGroup, selectedExam, selectedYear, studentListFiltered.length, isNT, isSixToEight, subjectMarkConfigs]);

  // নতুন রোল বাটন চালু থাকলে সিরিয়াল (প্রদর্শন ক্রম) হবে নতুন রোল অনুযায়ী;
  // বন্ধ থাকলে মেধাক্রম (browserRank) অনুযায়ী। "সব শাখা" (selectedSections.length === 0) নির্বাচিত
  // থাকলে শাখা-ভিত্তিক গ্রুপিং বজায় থাকে; নির্দিষ্ট একাধিক শাখা নির্বাচিত থাকলে গ্রুপিং করা হয় না
  // (নাহলে অন্য শাখার শিক্ষার্থীরা একসাথে এসে তালিকার ক্রম বদলে যায়)।
  const displayRankings = useMemo(() => {
    if (!showNewRoll) return rankings;
    const groupBySection = selectedSections.length === 0;
    const secOrder = new Map();
    sections.forEach((sec, idx) => secOrder.set(String(sec.id), idx));
    return [...rankings].sort((a, b) => {
      if (groupBySection && a.section_id !== b.section_id) {
        const idxA = (a.section_id && secOrder.has(a.section_id)) ? secOrder.get(a.section_id) : 9999;
        const idxB = (b.section_id && secOrder.has(b.section_id)) ? secOrder.get(b.section_id) : 9999;
        if (idxA !== idxB) return idxA - idxB;
        return (a.section_name || '').localeCompare(b.section_name || '');
      }
      if (a.isAbsent !== b.isAbsent) return a.isAbsent ? 1 : -1;
      const na = (a.newRoll === '--' || a.newRoll == null) ? Number.MAX_SAFE_INTEGER : Number(a.newRoll);
      const nb = (b.newRoll === '--' || b.newRoll == null) ? Number.MAX_SAFE_INTEGER : Number(b.newRoll);
      if (na !== nb) return na - nb;
      return (a.browserRank || 9999) - (b.browserRank || 9999);
    });
  }, [rankings, showNewRoll, selectedSections.length, sections]);

  const currentClassLabel = classrooms.find(c => String(c.id) === String(selectedClass))?.name || '---';
  const currentSectionLabel = useMemo(() => {
    if (selectedSections.length === 0) return 'কোনো শাখা সিলেক্ট করা হয়নি';
    const names = sections.filter(s => selectedSections.map(String).includes(String(s.id))).map(s => s.name);
    return names.length > 0 ? names.join(', ') : 'কোনো শাখা সিলেক্ট করা হয়নি';
  }, [selectedSections.join(','), sections]);

  const currentExamLabel = useMemo(() => {
    if (selectedExam === 'half_yearly') return resultLang === 'en' ? 'Half Yearly Examination' : 'অর্ধ-বার্ষিক পরীক্ষা';
    if (selectedExam === 'annual') return resultLang === 'en' ? 'Annual Examination' : 'বার্ষিক পরীক্ষা';
    if (selectedExam === 'pre_test') return resultLang === 'en' ? 'Pre-Test Examination' : 'প্রাক-নির্বাচনী পরীক্ষা';
    if (selectedExam === 'test') return resultLang === 'en' ? 'Test Examination' : 'নির্বাচনী (টেস্ট) পরীক্ষা';
    if (selectedExam === 'model') return resultLang === 'en' ? 'Model Test' : 'মডেল টেস্ট পরীক্ষা';
    if (selectedExam === 'first_term') return resultLang === 'en' ? 'First Term Examination' : 'প্রথম সাময়িক পরীক্ষা';
    if (selectedExam === 'terminal') return resultLang === 'en' ? 'Terminal Examination' : 'টার্মিনাল পরীক্ষা';
    return resultLang === 'en' ? 'All Examinations' : 'সকল পরীক্ষা';
  }, [selectedExam, resultLang]);

  return (
    <Box sx={{ p: 3, bgcolor: '#f5f5f5', minHeight: '100vh' }} className="merit-list-root">
      <Stack className="no-print" direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold' }}>{resultLang === 'en' ? 'Merit List' : 'মেধাতালিকা (Merit List)'} <VerifiedUserIcon color="success" sx={{ verticalAlign: 'middle', ml: 1 }} /></Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button variant="outlined" onClick={() => navigate(-1)}>Back</Button>
          <Button variant={showNewRoll ? 'contained' : 'outlined'} color={showNewRoll ? 'success' : 'inherit'} onClick={() => setShowNewRoll(v => !v)}>নতুন রোল</Button>
          <Button variant="contained" color="secondary" startIcon={<PrintIcon />} onClick={() => window.print()}>প্রিন্ট (Print)</Button>
          <Button variant="contained" color={resultLang === 'bn' ? 'primary' : 'inherit'} startIcon={<PrintIcon />} onClick={() => setResultLang('bn')}>বাংলায়</Button>
          <Button variant="contained" color={resultLang === 'en' ? 'primary' : 'inherit'} startIcon={<PrintIcon />} onClick={() => setResultLang('en')}>ইংরেজীতে</Button>
        </Stack>
      </Stack>

      <Paper className="no-print" sx={{ p: 2, mb: 3, borderTop: '4px solid #2e7d32' }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={2.5}><FormControl fullWidth><InputLabel>শ্রেণি</InputLabel><Select value={selectedClass} onChange={e => {
              const val = e.target.value;
              updateUrl({ classroom: val, section: '', group: '' });
          }} sx={{ height: '56px' }}>{filterClassroomsByYear(classrooms, selectedYear).map(c => <MenuItem key={c.id} value={String(c.id)}>{c.name}</MenuItem>)}</Select></FormControl></Grid>
          <Grid item xs={12} md={2}>
            <FormControl fullWidth disabled={!selectedClass}>
              <InputLabel id="ml-section-label">শাখা</InputLabel>
              <Select
                labelId="ml-section-label"
                multiple
                open={sectionSelectOpen}
                onOpen={() => setSectionSelectOpen(true)}
                onClose={() => setSectionSelectOpen(false)}
                value={selectedSections}
                onChange={e => {
                  const val = e.target.value;
                  let newSecs = [];
                  const availableSecIds = filterSectionsByYear(sections, selectedYear).map(s => String(s.id));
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
                }}
                input={<OutlinedInput label="শাখা" />}
                renderValue={(selected) => {
                  if (!selected || selected.length === 0) return "শাখা সিলেক্ট করুন (Select Section)";
                  const names = sections.filter(s => selected.includes(String(s.id))).map(s => s.name);
                  return names.length > 0 ? names.join(', ') : "শাখা সিলেক্ট করুন (Select Section)";
                }}
                sx={{ height: '56px' }}
              >
                <MenuItem value="ALL">
                  <Checkbox checked={filterSectionsByYear(sections, selectedYear).length > 0 && filterSectionsByYear(sections, selectedYear).every(s => selectedSections.includes(String(s.id)))} />
                  <ListItemText primary="সব শাখা (Select All Sections)" />
                </MenuItem>
                {filterSectionsByYear(sections, selectedYear).map(s => (
                  <MenuItem key={s.id} value={String(s.id)}>
                    <Checkbox checked={selectedSections.includes(String(s.id))} />
                    <ListItemText primary={s.name} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12} md={2.5}>
            <FormControl fullWidth>
              <InputLabel>পরীক্ষা</InputLabel>
              <Select value={selectedExam} onChange={e => {
                const val = e.target.value;
                setSelectedExam(val);
                updateUrl({ exam: val });
              }} sx={{ height: '56px' }}>
                <MenuItem value="half_yearly">অর্ধ-বার্ষিক</MenuItem>
                <MenuItem value="annual">বার্ষিক</MenuItem>
                <MenuItem value="pre_test">প্রাক-নির্বাচনী</MenuItem>
                <MenuItem value="test">নির্বাচনী / টেস্ট</MenuItem>
                <MenuItem value="model">মডেল টেস্ট</MenuItem>
                <MenuItem value="first_term">প্রথম সাময়িক</MenuItem>
                <MenuItem value="terminal">টার্মিনাল</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          {(() => {
              const cls = classrooms.find(c => String(c.id) === String(selectedClass));
              const isNineTen = cls ? /নবম|দশম|ssc|\b9\b|\b10\b|\bnine\b|\bten\b|\bix\b|\bx\b|class\s*9|class\s*10|৯ম|১০ম/i.test(cls.name.toLowerCase()) : false;
              if (isNineTen) {
                  return (
                    <Grid item xs={12} md={2}>
                      <FormControl fullWidth>
                        <InputLabel>বিভাগ</InputLabel>
                        <Select value={selectedGroup} onChange={e => {
                            const val = e.target.value;
                            updateUrl({ group: val });
                        }} sx={{ height: '56px' }}>
                          <MenuItem value="">সব বিভাগ</MenuItem>
                          <MenuItem value="science">বিজ্ঞান (Science)</MenuItem>
                          <MenuItem value="commerce">ব্যবসায় শিক্ষা (Commerce)</MenuItem>
                          <MenuItem value="humanities">মানবিক (Humanities)</MenuItem>
                        </Select>
                      </FormControl>
                    </Grid>
                  );
              }
              return null;
          })()}

          <Grid item xs={12} md={2}><FormControl fullWidth><InputLabel>সাল</InputLabel><Select value={String(selectedYear)} onChange={e => {
              const val = e.target.value;
              updateUrl({ year: val });
          }} sx={{ height: '56px' }}>{[2024, 2025, 2026].map(y => <MenuItem key={y} value={String(y)}>{y}</MenuItem>)}</Select></FormControl></Grid>
        </Grid>
      </Paper>

      <Box className="print-only" sx={{ display: 'none', textAlign: 'center', mb: 3, borderBottom: '2px solid black', pb: 2, "@media print": { display: 'block' } }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, mb: 1 }}>{schoolInfo?.logo && <img src={getMediaUrl(schoolInfo.logo)} alt="Logo" style={{ height: '80px' }} />}<Box><Typography variant="h5" sx={{ fontWeight: 800, fontSize: '1.6rem' }}>{schoolInfo?.name}</Typography><Typography variant="body1" sx={{ fontSize: '1.0rem' }}>{schoolInfo?.address || ''}</Typography></Box></Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mt: 1, textDecoration: 'underline' }}>{resultLang === 'en' ? 'Merit List' : 'মেধাতালিকা (Merit List)'}</Typography>
          <Typography variant="h6">
            {resultLang === 'en'
              ? `Class: ${currentClassLabel} | Section: ${currentSectionLabel} | Exam: ${currentExamLabel} | Year: ${selectedYear}`
              : `শ্রেণি: ${currentClassLabel} | শাখা: ${currentSectionLabel} | পরীক্ষা: ${currentExamLabel} | বছর: ${selectedYear}`}
          </Typography>
      </Box>

      {loading ? <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress color="success" /><Typography sx={{ mt: 2, fontWeight: 'bold' }}>তথ্য প্রস্তুত করা হচ্ছে...</Typography></Box> : selectedSections.length === 0 ? (
        <Paper className="no-print" sx={{ p: 4, textAlign: 'center', bgcolor: '#e8f5e9', border: '2px dashed #2e7d32', borderRadius: 2, my: 3 }}>
          <VerifiedUserIcon sx={{ fontSize: 48, color: '#2e7d32', mb: 1 }} />
          <Typography variant="h6" sx={{ color: '#1b5e20', fontWeight: 'bold', mb: 1 }}>
            মেধাতালিকা দেখার জন্য শাখা সিলেক্ট করুন
          </Typography>
          <Typography variant="body1" sx={{ color: '#388e3c' }}>
            উপরে <b>"শাখা"</b> ড্রপডাউন মেনু থেকে এক বা একাধিক শাখা সিলেক্ট করুন। সিলেক্ট করার সাথে সাথেই লোকাল ডিভাইস থেকে তাত্ক্ষণিকভাবে মেধাতালিকা প্রদর্শিত হবে।
          </Typography>
        </Paper>
      ) : rankings.length > 0 ? (
        <TableContainer component={Paper} sx={{ boxShadow: 3, width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', borderRadius: 2 }}>
          <Table size="small" sx={{ width: '100%', borderCollapse: 'collapse', '& td, & th': { border: '1px solid #ddd', py: 1.2, px: 1.5 } }}>
            <TableHead><TableRow sx={{ bgcolor: '#2e7d32', "& th": { color: 'white !important', fontWeight: 'bold' }, "@media print": { bgcolor: '#eee !important', "& th": { color: 'black !important' }, WebkitPrintColorAdjust: 'exact' } }}>
              <TableCell align="center">{HEAD_LABELS.roll[resultLang]}</TableCell>
              <TableCell>{HEAD_LABELS.name[resultLang]}</TableCell>
              {selectedSections.length > 1 && <TableCell align="center">{HEAD_LABELS.section[resultLang]}</TableCell>}
              <TableCell align="center">{HEAD_LABELS.total[resultLang]}</TableCell>
              <TableCell align="center">{HEAD_LABELS.gpa[resultLang]}</TableCell>
              {showNewRoll ? <TableCell align="center">{HEAD_LABELS.newRoll[resultLang]}</TableCell> : <TableCell align="center">{HEAD_LABELS.merit[resultLang]}</TableCell>}
              <TableCell>{HEAD_LABELS.failedSubs[resultLang]}</TableCell>
            </TableRow></TableHead>
            <TableBody>{displayRankings.map((r, idx) => (
              <React.Fragment key={r.student.id}>
                {!selectedSections.length && (idx === 0 || displayRankings[idx-1].section_id !== r.section_id || displayRankings[idx-1].section_name !== r.section_name) && (
                  <TableRow sx={{ bgcolor: '#f0f4f0' }}>
                    <TableCell colSpan={6} sx={{ fontWeight: 'bold', textAlign: 'center', py: 1 }}>শাখা: {r.section_name}</TableCell>
                  </TableRow>
                )}
                <TableRow sx={{ pageBreakInside: 'avoid', "&:hover": { bgcolor: '#f5f5f5' }, bgcolor: r.isAbsent ? '#fff9f9' : 'inherit' }}>
                  <TableCell align="center">{r.student.roll_number}</TableCell>
                  <TableCell sx={{ fontWeight: 'bold' }}>{r.student.user?.first_name} {r.student.user?.last_name}</TableCell>
                  {selectedSections.length > 1 && <TableCell align="center">{r.section_name}</TableCell>}
                  <TableCell align="center" sx={{ fontWeight: 'bold' }}>{r.total}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 'bold', color: r.points >= 5 ? '#2e7d32' : 'inherit' }}>{r.isAbsent ? '--' : r.points.toFixed(2)}</TableCell>
                  {showNewRoll
                    ? <TableCell align="center" sx={{ fontWeight: 'bold', color: '#6a1b9a' }}>{r.isAbsent ? '--' : r.newRoll}</TableCell>
                    : <TableCell align="center" sx={{ fontWeight: 'bold', color: '#1a237e' }}>{r.browserRank}</TableCell>}
                  <TableCell sx={{
                    color: r.isAbsent || r.failedList.length > 0 ? '#d32f2f' : '#2e7d32',
                    fontSize: '0.85rem',
                    fontWeight: 600
                  }}>
                    {r.isAbsent
                      ? (resultLang === 'en' ? 'Absent' : 'অনুপস্থিত (Absent)')
                      : r.failedList.length > 0
                        ? `${resultLang === 'en' ? 'Total Fails' : 'মোট ফেল'}: ${r.failedList.length} = ${r.failedList.join(', ')}`
                        : (resultLang === 'en' ? 'Passed all subjects' : 'সব সাবজেক্টে পাশ')}
                  </TableCell>
                </TableRow>
              </React.Fragment>
            ))}</TableBody>
          </Table>
        </TableContainer>
      ) : selectedClass && <Box sx={{ p: 5, textAlign: 'center' }}><Typography variant="h6" color="textSecondary">কোন তথ্য পাওয়া যায়নি।</Typography></Box>}

      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; margin: 0 !important; padding: 0 !important; } @page { size: portrait; margin: 10mm; } .merit-list-root { padding: 0 !important; } .MuiTableContainer-root { overflow: visible !important; width: 100% !important; border: none !important; } table { width: 100% !important; table-layout: auto !important; } .print-only { display: block !important; padding-top: 7mm !important; } }`}</style>
    </Box>
  );
};

export default MeritListPage;
