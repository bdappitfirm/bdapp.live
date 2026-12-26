import React, { useEffect, useState, useCallback, useRef, useMemo, useLayoutEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { db, getCachedData, cacheData } from '../utils/offlineDb';
import { primaryWrittenMax } from '../utils/primaryMaxima';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Stack,
  TextField,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
  IconButton,
  Autocomplete,
  Checkbox,
  ListItemText
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import AssessmentIcon from '@mui/icons-material/Assessment';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ClearIcon from '@mui/icons-material/Clear';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import ProtectedButton from '../components/ProtectedButton';
import AttendanceReportDialog from '../components/AttendanceReportDialog';
import { scopedGet } from '../utils/schoolApi';
import { isAuthenticated } from '../utils/auth';
import { useAuth } from '../context/AuthContext';
import { useSchool } from '../context/SchoolContext';
import InputGuidance from '../components/InputGuidance';
import { sortClassrooms, filterClassroomsByYear, filterSectionsByYear } from '../utils/classroomUtils';

// Examination types mapping (labels)
const EXAM_TYPES = [
  { value: 'half_yearly', label: 'অর্ধবার্ষিক' },
  { value: 'annual', label: 'বার্ষিক' },
  { value: 'pre_test', label: 'প্রাক-নির্বাচনী' },
  { value: 'test', label: 'নির্বাচনী' },
  { value: 'terminal', label: 'টার্মিনাল' },
  { value: 'model', label: 'মডেল টেস্ট' },
  { value: 'special_test', label: 'বিশেষ মূল্যায়ন' }
];

const getExamTypeLabel = (type) => {
  const t = EXAM_TYPES.find(x => x.value === type);
  return t ? t.label : (type || 'Examination');
};

const UNWANTED_SUBJECTS = [
  'ভৌৌতবিজ্ঞান', 'সামাজিক বিজ্ঞান'
];

const UNWANTED_KEYWORDS = [
  'model test'
];

const CO_CURRICULAR_SUBJECTS = [
  'শারীরিক শিক্ষা ও স্বাস্থ্য', 'শারীরিক শিক্ষা', 'Physical Education', 'Physical Education and Health',
  'ক্যারিয়ার শিক্ষা', 'ক্যারিয়ার শিক্ষা', 'Career Education', 'ক্যারিয়ার', 'ক্যারিয়ার',
  'Word Collection Achievement Test', 'WCAT', 'Word Achievement',
  'বই পড়া', 'বই পড়া', 'word achievement', 'continuous assessment', 'ধারাবাহিক মূল্যায়ন', 'life and work',
  'ওয়ার্ড কালেকশন', 'word collection', 'achievement test'
];

const SUBJECT_MAXIMA = {
  six_to_eight: {
    'bangla first paper': { written: 70, mcq: 30, practical: 0 },
    'বাংলা প্রথম পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-১ম পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-১ম': { written: 70, mcq: 30, practical: 0 },
    'bangla second paper': { written: 35, mcq: 15, practical: 0 },
    'বাংলা দ্বিতীয় পত্র': { written: 35, mcq: 15, practical: 0 },
    'বাংলা-২য় পত্র': { written: 35, mcq: 15, practical: 0 },
    'বাংলা-২য়': { written: 35, mcq: 15, practical: 0 },
    'english first paper': { written: 100, mcq: 0, practical: 0 },
    'english': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজী': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-১ম': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজী-১ম': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি প্রথম পত্র': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-১ম পত্র': { written: 100, mcq: 0, practical: 0 },
    'english second paper': { written: 50, mcq: 0, practical: 0 },
    'ইংরেজি-২য়': { written: 50, mcq: 0, practical: 0 },
    'ইংরেজী-২য়': { written: 50, mcq: 0, practical: 0 },
    'ইংরেজি দ্বিতীয় পত্র': { written: 50, mcq: 0, practical: 0 },
    'ইংরেজি-২য় পত্র': { written: 50, mcq: 0, practical: 0 },
    'mathematics': { written: 70, mcq: 30, practical: 0 },
    'গণিত': { written: 70, mcq: 30, practical: 0 },
    'সাধারণ গণিত': { written: 70, mcq: 30, practical: 0 },
    'science': { written: 70, mcq: 30, practical: 0 },
    'বিজ্ঞান': { written: 70, mcq: 30, practical: 0 },
    'bgs': { written: 70, mcq: 30, practical: 0 },
    'বাংলাদেশ ও বিশ্বপরিচয়': { written: 70, mcq: 30, practical: 0 },
    'বাংলাদেশ ও বিশ্বপরিচয়': { written: 70, mcq: 30, practical: 0 },
    'সমাজ': { written: 70, mcq: 30, practical: 0 },
    'ict': { written: 10, mcq: 15, practical: 25 },
    'আইসিটি': { written: 10, mcq: 15, practical: 25 },
    'তথ্য ও যোগাযোগ প্রযুক্তি': { written: 10, mcq: 15, practical: 25 },
    'religion': { written: 70, mcq: 30, practical: 0 },
    'ধর্ম': { written: 70, mcq: 30, practical: 0 },
    'ইসলাম শিক্ষা': { written: 70, mcq: 30, practical: 0 },
    'ইসলাম ও নৈতিক শিক্ষা': { written: 70, mcq: 30, practical: 0 },
    'হিন্দু ধর্ম': { written: 70, mcq: 30, practical: 0 },
    'agriculture': { written: 50, mcq: 0, practical: 0 },
    'কৃষি শিক্ষা': { written: 50, mcq: 0, practical: 0 },
    'কৃষি শিক্ষা/গার্হস্থ্য বিজ্ঞান': { written: 50, mcq: 0, practical: 0 },
    'home economics': { written: 50, mcq: 0, practical: 0 },
    'গার্হস্থ্য বিজ্ঞান': { written: 50, mcq: 0, practical: 0 }
  },
  nine_ten: {
    'bangla first paper': { written: 70, mcq: 30, practical: 0 },
    'বাংলা প্রথম পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-১ম পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-১ম': { written: 70, mcq: 30, practical: 0 },
    'bangla second paper': { written: 70, mcq: 30, practical: 0 },
    'বাংলা দ্বিতীয় পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-২য় পত্র': { written: 70, mcq: 30, practical: 0 },
    'বাংলা-২য়': { written: 70, mcq: 30, practical: 0 },
    'english first paper': { written: 100, mcq: 0, practical: 0 },
    'english': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজী': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-১ম': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজী-১ম': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি প্রথম পত্র': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-১ম পত্র': { written: 100, mcq: 0, practical: 0 },
    'english second paper': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-২য়': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজী-২য়': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি দ্বিতীয় পত্র': { written: 100, mcq: 0, practical: 0 },
    'ইংরেজি-২য় পত্র': { written: 100, mcq: 0, practical: 0 },
    'mathematics': { written: 70, mcq: 30, practical: 0 },
    'গণিত': { written: 70, mcq: 30, practical: 0 },
    'সাধারণ গণিত': { written: 70, mcq: 30, practical: 0 },
    'ict': { written: 0, mcq: 25, practical: 25 },
    'আইসিটি': { written: 0, mcq: 25, practical: 25 },
    'তথ্য ও যোগাযোগ প্রযুক্তি': { written: 0, mcq: 25, practical: 25 },
    'physics': { written: 50, mcq: 25, practical: 25 },
    'পদার্থবিজ্ঞান': { written: 50, mcq: 25, practical: 25 },
    'পদার্থ': { written: 50, mcq: 25, practical: 25 },
    'chemistry': { written: 50, mcq: 25, practical: 25 },
    'রসায়ন': { written: 50, mcq: 25, practical: 25 },
    'রসায়ন': { written: 50, mcq: 25, practical: 25 },
    'biology': { written: 50, mcq: 25, practical: 25 },
    'জীববিজ্ঞান': { written: 50, mcq: 25, practical: 25 },
    'higher math': { written: 50, mcq: 25, practical: 25 },
    'higher mathematics': { written: 50, mcq: 25, practical: 25 },
    'উচ্চতর গণিত': { written: 50, mcq: 25, practical: 25 },
    'religion': { written: 70, mcq: 30, practical: 0 },
    'ধর্ম': { written: 70, mcq: 30, practical: 0 },
    'ইসলাম শিক্ষা': { written: 70, mcq: 30, practical: 0 },
    'ইসলাম ও নৈতিক শিক্ষা': { written: 70, mcq: 30, practical: 0 },
    'হিন্দু ধর্ম': { written: 70, mcq: 30, practical: 0 },
    'history': { written: 70, mcq: 30, practical: 0 },
    'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা': { written: 70, mcq: 30, practical: 0 },
    'geography': { written: 70, mcq: 30, practical: 0 },
    'ভূগোল ও পরিবেশ': { written: 70, mcq: 30, practical: 0 },
    'civics': { written: 70, mcq: 30, practical: 0 },
    'পৌরনীতি ও नागरिकতা': { written: 70, mcq: 30, practical: 0 },
    'economics': { written: 70, mcq: 30, practical: 0 },
    'অর্থনীতি': { written: 70, mcq: 30, practical: 0 },
    'accounting': { written: 70, mcq: 30, practical: 0 },
    'হিসাববিজ্ঞান': { written: 70, mcq: 30, practical: 0 },
    'finance': { written: 70, mcq: 30, practical: 0 },
    'ফিন্যান্স ও ব্যাংকিং': { written: 70, mcq: 30, practical: 0 },
    'business entrepreneurship': { written: 70, mcq: 30, practical: 0 },
    'ব্যবসায় উদ্যোগ': { written: 70, mcq: 30, practical: 0 },
    'agriculture': { written: 50, mcq: 25, practical: 25 },
    'কৃষি শিক্ষা': { written: 50, mcq: 25, practical: 25 },
    'কৃষি শিক্ষা/গার্হস্থ্য বিজ্ঞান': { written: 50, mcq: 25, practical: 25 },
    'home economics': { written: 50, mcq: 25, practical: 25 },
    'গার্হস্থ্য বিজ্ঞান': { written: 50, mcq: 25, practical: 25 }
  }
};

const EMPTY_MARK = { written: '', mcq: '', practical: '', ca: '', hw: '' };

// MEMOIZED ROW FOR INSTANT SMOOTH BULK MARK INPUT ON MOBILE
const MemoizedBulkMarkRow = React.memo(({
  student,
  mark,
  isOptional,
  isCA,
  isNineTen,
  wMax,
  mMax,
  pMax,
  caMax,
  hwMax,
  enableAnnualResult = false,
  markColumnFilter = 'all',
  onSetMark,
  onKeyDown
}) => {
  const name = `${student.user?.first_name || ''} ${student.user?.last_name || ''}`.trim() || student.user?.username || '-';
  const m = mark || EMPTY_MARK;

  const hasWritten = (wMax === undefined || wMax === null || wMax > 0) || (wMax === 0 && (mMax || 0) === 0 && (pMax || 0) === 0);
  const hasMcq = mMax !== undefined && mMax !== null && mMax > 0;
  const hasPractical = pMax !== undefined && pMax !== null && pMax > 0;

  const showWritten = markColumnFilter === 'written' || ((!markColumnFilter || markColumnFilter === 'all') && hasWritten);
  const showMcq = markColumnFilter === 'mcq' || ((!markColumnFilter || markColumnFilter === 'all') && hasMcq);
  const showPractical = markColumnFilter === 'practical' || ((!markColumnFilter || markColumnFilter === 'all') && hasPractical);
  const showCa = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'ca');
  const showCc = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'hw');
  const isSingleCol = markColumnFilter && markColumnFilter !== 'all';
  const inputWidth = isSingleCol ? '85px' : '50px';

  return (
    <TableRow hover sx={{ bgcolor: isOptional ? 'rgba(76, 175, 80, 0.05)' : 'inherit' }}>
      <TableCell>
        <Typography variant="body2" sx={{ fontWeight: isOptional ? 'bold' : 'normal' }}>
          {name} {isOptional && <Chip label="৪র্থ" size="small" color="success" sx={{ height: 18, fontSize: '0.6rem', ml: 0.5 }} />}
        </Typography>
      </TableCell>
      <TableCell>{student.roll_number || '-'}</TableCell>
      {showWritten && (
        <TableCell align="center">
          <TextField
            type="text" size="small" value={m.written}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSetMark(student.id, 'written', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, student.id, 'written')}
            placeholder={String(wMax || 50)}
            autoComplete="off"
            inputProps={{ 'data-student-id': student.id, 'data-field': 'written', inputMode: 'decimal', pattern: '[0-9]*', style: { textAlign: 'center', width: inputWidth }, autoComplete: 'off' }}
          />
        </TableCell>
      )}
      {showMcq && (
        <TableCell align="center">
          <TextField
            type="text" size="small" value={m.mcq}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSetMark(student.id, 'mcq', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, student.id, 'mcq')}
            placeholder={String(mMax || 0)}
            autoComplete="off"
            inputProps={{ 'data-student-id': student.id, 'data-field': 'mcq', inputMode: 'decimal', pattern: '[0-9]*', style: { textAlign: 'center', width: inputWidth }, autoComplete: 'off' }}
          />
        </TableCell>
      )}
      {showPractical && (
        <TableCell align="center">
          <TextField
            type="text" size="small" value={m.practical}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSetMark(student.id, 'practical', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, student.id, 'practical')}
            placeholder={String(pMax || 0)}
            autoComplete="off"
            inputProps={{ 'data-student-id': student.id, 'data-field': 'practical', inputMode: 'decimal', pattern: '[0-9]*', style: { textAlign: 'center', width: inputWidth }, autoComplete: 'off' }}
          />
        </TableCell>
      )}
      {showCa && (
        <TableCell align="center">
          <TextField
            type="text" size="small" value={m.ca}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSetMark(student.id, 'ca', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, student.id, 'ca')}
            placeholder={String(caMax ?? 20)}
            autoComplete="off"
            inputProps={{ 'data-student-id': student.id, 'data-field': 'ca', inputMode: 'decimal', pattern: '[0-9]*', style: { textAlign: 'center', width: inputWidth }, autoComplete: 'off' }}
          />
        </TableCell>
      )}
      {showCc && (
        <TableCell align="center">
          <TextField
            type="text" size="small" value={m.hw}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onSetMark(student.id, 'hw', e.target.value)}
            onKeyDown={(e) => onKeyDown(e, student.id, 'hw')}
            placeholder={String(hwMax ?? 10)}
            autoComplete="off"
            inputProps={{ 'data-student-id': student.id, 'data-field': 'hw', inputMode: 'decimal', pattern: '[0-9]*', style: { textAlign: 'center', width: inputWidth }, autoComplete: 'off' }}
          />
        </TableCell>
      )}
    </TableRow>
  );
});

// Distinct hex colors per grade to avoid visual similarity (A vs B)
const getGradeStyle = (grade) => {
  const map = {
    'A+': { bg: '#2e7d32', fg: '#ffffff' },   // deep green
    'A':  { bg: '#1565c0', fg: '#ffffff' },   // darker blue
    'A-': { bg: '#6a1b9a', fg: '#ffffff' },   // purple
    'B':  { bg: '#795548', fg: '#ffffff' },   // brown
    'C':  { bg: '#f9a825', fg: '#000000' },   // amber
    'D':  { bg: '#757575', fg: '#ffffff' },   // grey
    'F':  { bg: '#d32f2f', fg: '#ffffff' }    // red
  };
  return map[grade] || { bg: '#9e9e9e', fg: '#ffffff' };
};

// Pass rule for display across all tabs: any non-'F' grade counts as Passed
const isPassed = (row) => {
  const g = row?.grade;
  return (g && g !== 'F') || !!row?.is_passed;
};

// O(1) student lookup instead of scanning the students array for every row
const getRowStudent = (row, studentsById) => (
  typeof row.student === 'object' ? row.student : (studentsById.get(String(row.student)) || {})
);

const compareRowsByRoll = (a, b, studentsById) => {
  const stuA = getRowStudent(a, studentsById);
  const stuB = getRowStudent(b, studentsById);
  const rollA = parseInt(String(stuA.roll_number || a.student_roll_number || '').replace(/\D/g, ''), 10);
  const rollB = parseInt(String(stuB.roll_number || b.student_roll_number || '').replace(/\D/g, ''), 10);
  if (!isNaN(rollA) && !isNaN(rollB) && rollA !== rollB) return rollA - rollB;
  return String(stuA.roll_number || '').localeCompare(String(stuB.roll_number || ''), undefined, { numeric: true });
};

// The tables below live outside ResultsPage on purpose: marks entry re-renders
// that page on every keystroke, and without memoization it also reconciled
// every row of these large result tables each time.
const SubjectWiseResultsTable = React.memo(function SubjectWiseResultsTable({
  rows,
  studentsById,
  mcqLabel,
  enableAnnualResult = false,
  onOpenEdit,
  onOpenDelete
}) {
  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow sx={{ bgcolor: 'primary.main' }}>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>শিক্ষার্থীর নাম</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>রোল</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>বিষয়</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">লিখিত</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">{mcqLabel}</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">প্র্যাকটিক্যাল</TableCell>
            {enableAnnualResult && <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">CA</TableCell>}
            {enableAnnualResult && <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">CC</TableCell>}
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">মোট</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">গ্রেড</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">জিপিএ</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">অবস্থা</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center" className="no-print">অ্যাকশন</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((result, idx) => {
            const student = getRowStudent(result, studentsById);
            const studentName = `${student.user?.first_name || ''} ${student.user?.last_name || ''}`.trim() || student.user?.username || result.student_name || 'N/A';
            const roll = student.roll_number || result.student_roll_number || '-';
            const w = result.written_marks;
            const m = result.mcq_marks;
            const p = result.practical_marks;
            const ca = result.ca_marks;
            const hw = result.hw_marks;
            const fw = parseFloat(w) || 0;
            const fm = parseFloat(m) || 0;
            const fp = parseFloat(p) || 0;
            const fca = parseFloat(ca) || 0;
            const fhw = parseFloat(hw) || 0;
            const total = fw + fm + fp + fca + fhw;
            const isAbsent = (w === null || w === undefined || w === '' || w === '--') &&
                             (m === null || m === undefined || m === '' || m === '--') &&
                             (p === null || p === undefined || p === '' || p === '--') &&
                             (ca === null || ca === undefined || ca === '' || ca === '--') &&
                             (hw === null || hw === undefined || hw === '' || hw === '--');

            return (
              <TableRow key={idx} hover>
                <TableCell>{studentName}</TableCell>
                <TableCell>{roll}</TableCell>
                <TableCell>{result.subject?.name || result.subject_name}</TableCell>
                <TableCell align="center">{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : (w === null || w === undefined || w === '' ? '' : w)}</TableCell>
                <TableCell align="center">{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : (m === null || m === undefined || m === '' ? '' : m)}</TableCell>
                <TableCell align="center">{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : (p === null || p === undefined || p === '' ? '' : p)}</TableCell>
                {enableAnnualResult && <TableCell align="center">{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : (ca === null || ca === undefined || ca === '' ? '' : ca)}</TableCell>}
                {enableAnnualResult && <TableCell align="center">{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : (hw === null || hw === undefined || hw === '' ? '' : hw)}</TableCell>}
                <TableCell align="center">
                  <strong>{isAbsent ? <span style={{ color: 'red' }}>Absent</span> : total}</strong>
                </TableCell>
                {(() => {
                  const serverGrade = result.grade;
                  const serverGpa = result.gpa;
                  const serverPassed = result.is_passed;
                  const failed = serverPassed === false;
                  const grade = failed ? 'F' : (serverGrade || 'F');
                  const gpa = failed ? '0.00' : ((serverGpa !== undefined && serverGpa !== null) ? parseFloat(serverGpa).toFixed(2) : '0.00');
                  const s = getGradeStyle(grade);
                  let passed = !!serverPassed;
                  return (
                    <>
                      <TableCell align="center">
                        <Chip label={grade} size="small" sx={{ bgcolor: s.bg, color: s.fg, fontWeight: 'bold' }} />
                      </TableCell>
                      <TableCell align="center">{gpa}</TableCell>
                      <TableCell align="center">
                        <Chip label={passed ? 'Passed' : 'Failed'} color={passed ? 'success' : 'error'} size="small" />
                      </TableCell>
                    </>
                  );
                })()}
                <TableCell align="center" className="no-print">
                  <Stack direction="row" spacing={1} justifyContent="center">
                    <ProtectedButton size="small" color="primary" onClick={() => onOpenEdit(result)}>
                      <EditIcon fontSize="small" />
                    </ProtectedButton>
                    <ProtectedButton size="small" color="error" onClick={() => onOpenDelete(result)}>
                      <DeleteIcon fontSize="small" />
                    </ProtectedButton>
                  </Stack>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
});

const OverallResultsTable = React.memo(function OverallResultsTable({ rows, studentsById }) {
  return (
    <TableContainer component={Paper}>
      <Table>
        <TableHead>
          <TableRow sx={{ bgcolor: 'secondary.main' }}>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>Roll</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>Student Name</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Total Obtained</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Total Possible</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Percentage</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">CGPA</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Grade</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Status</TableCell>
            <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Rank</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((result, idx) => {
            const student = getRowStudent(result, studentsById);
            const studentName = `${student.user?.first_name || ''} ${student.user?.last_name || ''}`.trim() || student.user?.username || result.student_name || 'N/A';
            const roll = student.roll_number || result.student_roll_number || '-';
            return (
              <TableRow key={idx} hover>
                <TableCell>{roll}</TableCell>
                <TableCell>{studentName}</TableCell>
                <TableCell align="center">{result.total_marks_obtained}</TableCell>
                <TableCell align="center">{result.total_marks_possible}</TableCell>
                <TableCell align="center">{result.percentage}%</TableCell>
                <TableCell align="center"><strong>{parseFloat(result.cgpa || 0).toFixed(2)}</strong></TableCell>
                <TableCell align="center">
                  {(() => { const s = getGradeStyle(result.grade); return (
                    <Chip label={result.grade} size="small" sx={{ bgcolor: s.bg, color: s.fg, fontWeight: 'bold' }} />
                  ); })()}
                </TableCell>
                <TableCell align="center">
                  <Chip label={isPassed(result) ? 'Passed' : 'Failed'} color={isPassed(result) ? 'success' : 'error'} size="small" />
                </TableCell>
                <TableCell align="center"><strong>{result.rank || '-'}</strong></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
});

export default function ResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { school: schoolInfo } = useSchool();
  const [fetchedSchool, setFetchedSchool] = useState(null);

  useEffect(() => {
    if (!id) return;
    api.get(`/api/schools/${id}/`).then(res => {
      setFetchedSchool(res.data);
    }).catch(() => {});
  }, [id]);

  const activeSchool = (fetchedSchool && String(fetchedSchool.id) === String(id))
    ? fetchedSchool
    : ((schoolInfo && String(schoolInfo.id) === String(id)) ? schoolInfo : null);

  const enableAnnualResult = Boolean(activeSchool?.enable_annual_result);
  const isSuperUser = !!(
     user?.is_superuser || 
     user?.user?.is_superuser || 
     user?.is_staff || 
     user?.user?.is_staff ||
     (user?.username || user?.user?.username || '').toLowerCase().replace(/\u200d/g, '').trim() === 'bdadmin' ||
     (user?.username || user?.user?.username || '').toLowerCase().replace(/\u200d/g, '').trim() === 'shamir' ||
     (user?.username || user?.user?.username || '').toLowerCase().replace(/\u200d/g, '').trim() === 'umor'
   );
  const [tabValue, setTabValue] = useState(0);

  // Examinations
  const [examinations, setExaminations] = useState([]);
  const [selectedExam, setSelectedExam] = useState('');

  // Section selection for main view
  const [selectedSectionMain, setSelectedSectionMain] = useState('');
  const [sectionsMain, setSectionsMain] = useState([]);

  // Results
  const [results, setResults] = useState([]);
  const [overallResults, setOverallResults] = useState([]);
  const [tab0SubjectFilter, setTab0SubjectFilter] = useState('');
  const [downloadAnchor, setDownloadAnchor] = useState(null);

  const handleDownloadClick = (event) => setDownloadAnchor(event.currentTarget);
  const handleDownloadClose = () => setDownloadAnchor(null);

  // Add Results Dialog
  const [addResultsDialogOpen, setAddResultsDialogOpen] = useState(false);
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [bulkForm, setBulkForm] = useState({ classroom: '', section: null, subject: '', exam: '' });
  const [students, setStudents] = useState([]);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedStudentMain, setSelectedStudentMain] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  // Section selection for Add Result dialog
  const [sectionsForAdd, setSectionsForAdd] = useState([]);
  const [selectedSectionAdd, setSelectedSectionAdd] = useState(null);
  const [marks, setMarks] = useState({
    written: '',
    mcq: '',
    practical: ''
  });

  const isPrimaryClass = useMemo(() => {
    const clsObj = classes.find(c => String(c.id) === String(bulkForm.classroom || selectedClass)) || {};
    const className = String(clsObj.name || '').toLowerCase();
    return /প্লে|play|শিশু|nursery|প্রথম|১ম|\b1\b|দ্বিতীয়|দ্বিতীয়|২য়|\b2\b|তৃতীয়|তৃতীয়|৩য়|\b3\b|চতুর্থ|৪র্থ|\b4\b|পঞ্চম|৫ম|\b5\b/i.test(className);
  }, [classes, bulkForm.classroom, selectedClass]);

  const mcqLabel = isPrimaryClass ? 'টিউটোরিয়াল' : 'এমসিকিউ';
  const [markColumnFilter, setMarkColumnFilter] = useState('all');
  const bulkMarksInMemoryRef = useRef({});
  // The visible bulk grid only owns rows the user edited after the latest subject/
  // exam/class/section selection. Never send untouched rows: those belong to the
  // server copy of THAT subject and may be stale if the selection just changed.
  const bulkDirtyRowsRef = useRef(new Set());
  // Every async mark load gets a sequence number. A late response for the previous
  // subject may not repaint the grid the teacher is currently editing.
  const bulkLoadSeqRef = useRef(0);

  useEffect(() => {
    if (!enableAnnualResult && (markColumnFilter === 'ca' || markColumnFilter === 'hw')) {
      setMarkColumnFilter('all');
    }
  }, [enableAnnualResult, markColumnFilter]);
  const [multiSubjectMarks, setMultiSubjectMarks] = useState({});
  const [calculatedGrade, setCalculatedGrade] = useState('');
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkYear, setBulkYear] = useState('');
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);
  const [bulkStudents, setBulkStudents] = useState([]);
  const [bulkMarks, setBulkMarks] = useState({});

  const bulkDialogContentRef = useRef(null);
  const bulkScrollPosRef = useRef(0);

  const handleBulkScroll = (e) => {
    bulkScrollPosRef.current = e.currentTarget.scrollTop;
  };

  // Restore the saved scroll position when the dialog opens. Running this after
  // every render forced a synchronous layout on each keystroke of the bulk form.
  useLayoutEffect(() => {
    if (bulkDialogOpen && bulkDialogContentRef.current) {
      bulkDialogContentRef.current.scrollTop = bulkScrollPosRef.current;
    }
  }, [bulkDialogOpen]);

  const sortedBulkStudents = useMemo(() => {
    let list = [...bulkStudents];
    if (bulkForm.subject) {
      const subObj = subjects.find(s => String(s.id) === String(bulkForm.subject)) || {};
      const subName = String(subObj.name || '').toLowerCase().trim();
      const subId = parseInt(bulkForm.subject);

      const isScienceSub = /পদার্থ|physics|রসায়ন|রসায়ন|chemistry|জীব|biology|উচ্চতর\s*গণিত|higher\s*math/i.test(subName);
      const isCommerceSub = /হিসাব|accounting|ফিন্যান্স|finance|ব্যবসায়|ব্যবসায়|entrepreneurship|উদ্যোগ/i.test(subName);
      const isArtsSub = /ইতিহাস|history|পৌরনীতি|civics|ভূগোল|geography|অর্থনীতি|economics/i.test(subName);
      const isGeneralScience = /^(science|বিজ্ঞান|general science|সাধারণ বিজ্ঞান)$/i.test(subName.trim()) || (subName.includes('science') && !isScienceSub && !isCommerceSub && !/bgs|বাংলাদেশ|global/i.test(subName));
      const isBGS = /bgs|bangladesh|global studies|বাংলাদেশ ও বিশ্ব|বিশ্বপরিচয়|বিশ্বপরিচয়/i.test(subName);

      if (isScienceSub || isCommerceSub || isArtsSub || isGeneralScience || isBGS) {
        list = list.filter(s => {
          const sGroup = String(s.student_group || s.group || '').toLowerCase().trim();
          const optId = parseInt(s.optional_subject?.id || s.optional_subject || 0);
          const optName = String(s.optional_subject?.name || '').toLowerCase();

          if (optId === subId || (subName && optName.includes(subName))) return true;

          if (isScienceSub || isBGS) {
            return sGroup === 'science' || sGroup === '' || sGroup === 'general';
          }
          if (isCommerceSub) {
            return sGroup === 'commerce' || sGroup === 'business' || sGroup === '' || sGroup === 'general';
          }
          if (isArtsSub) {
            return sGroup === 'arts' || sGroup === 'humanities' || sGroup === 'manobik' || sGroup === '' || sGroup === 'general';
          }
          if (isGeneralScience) {
            // General Science is for Commerce and Humanities in 9-10. Not for Science.
            return sGroup === 'commerce' || sGroup === 'business' || sGroup === 'arts' || sGroup === 'humanities' || sGroup === 'manobik' || sGroup === '' || sGroup === 'general';
          }
          return true;
        });
      }
    }

    return list.sort((a, b) => {
      const ar = parseInt(String(a.roll_number || '').replace(/\D/g, ''), 10);
      const br = parseInt(String(b.roll_number || '').replace(/\D/g, ''), 10);
      if (!isNaN(ar) && !isNaN(br) && ar !== br) return ar - br;
      return String(a.roll_number || '').localeCompare(String(b.roll_number || ''), undefined, { numeric: true });
    });
  }, [bulkStudents, bulkForm.subject, subjects]);
  // O(1) student lookup, reused by the result tables below
  const studentsById = useMemo(() => {
    const map = new Map();
    (students || []).forEach(s => map.set(String(s.id), s));
    return map;
  }, [students]);
  const [criticalError, setCriticalError] = useState(null);
  const [classSelectOpen, setClassSelectOpen] = useState(false);
  const [sectionSelectOpen, setSectionSelectOpen] = useState(false);
  const [examSelectOpen, setExamSelectOpen] = useState(false);
  const [subjectSelectOpen, setSubjectSelectOpen] = useState(false);
  const dirtyMarksBuffer = useRef({});
  const inFlightAutoSaves = useRef(0);
  const [isAutoSaving, setIsAutoSaving] = useState(false);

  const flushAutoSave = useCallback(() => {
    const bufferEntries = Object.values(dirtyMarksBuffer.current);
    if (bufferEntries.length === 0) return;

    setIsAutoSaving(true);
    inFlightAutoSaves.current += 1;

    // Each queued row carries its own examination/subject. Posting everything to
    // the first row's examination silently moved marks between exams when the
    // teacher switched papers before the auto-save fired.
    const entriesByExam = new Map();
    for (const entry of bufferEntries) {
      const examId = parseInt(entry.examId);
      if (!examId) continue;
      if (!entriesByExam.has(examId)) entriesByExam.set(examId, []);
      entriesByExam.get(examId).push(entry);
    }

    dirtyMarksBuffer.current = {}; // Clear only after every entry was captured above.

    const requests = Array.from(entriesByExam.entries()).map(([examId, entries]) => {
      const resultsToSave = entries.map(entry => ({
        examination: examId,
        student_id: parseInt(entry.studentId),
        subject_id: parseInt(entry.subjectId),
        written_marks: entry.marks.written === '' ? null : parseFloat(entry.marks.written),
        mcq_marks: entry.marks.mcq === '' ? null : parseFloat(entry.marks.mcq),
        practical_marks: entry.marks.practical === '' ? null : parseFloat(entry.marks.practical),
        ca_marks: entry.marks.ca === '' ? null : parseFloat(entry.marks.ca),
        hw_marks: entry.marks.hw === '' ? null : parseFloat(entry.marks.hw)
      }));

      return api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, {
        examination: examId,
        school_id: id,
        results: resultsToSave
      }).catch(err => {
        console.error('Consolidated auto-save failed:', examId, err);
        // Put failed edits back so closing/saving again can retry them instead of
        // losing marks. Newer edits for the same student/subject win.
        for (const entry of entries) {
          const key = `${entry.studentId}-${entry.subjectId}`;
          if (!dirtyMarksBuffer.current[key]) dirtyMarksBuffer.current[key] = entry;
        }
      });
    });

    Promise.allSettled(requests)
    .then(() => {
      db.genericCache.clear().catch(() => {});
    })
    .finally(() => {
      inFlightAutoSaves.current -= 1;
      if (inFlightAutoSaves.current <= 0) {
        inFlightAutoSaves.current = 0;
        setIsAutoSaving(false);
      }
    });
  }, [id]);

  const queueAutoSave = useCallback((examId, studentId, subjectId, marks) => {
    if (!examId || !studentId || !subjectId) return;
    const key = `${studentId}-${subjectId}`;
    dirtyMarksBuffer.current[key] = { examId, studentId, subjectId, marks };
  }, []);

  const handleEditMarksChange = (field, value) => {
    const targetField = field === 'cc' ? 'hw' : field;
    const examId = editingResult?.examination?.id || editingResult?.examination;
    const examObj = getExamById(examId);
    const subjName = editingResult?.subject?.name || editingResult?.subject_name;
    const max = getMaxForField(examObj, targetField, subjName);
    let v = value === '' ? '' : parseFloat(value);
    if (v !== '') {
      if (!Number.isFinite(v)) v = 0;
      if (v < 0) v = 0;
      if (Number.isFinite(max)) v = Math.min(v, max);
    }
    const newEditMarks = { ...editMarks, [targetField]: v };
    setEditMarks(newEditMarks);

    if (editingResult) {
      const studentId = editingResult.student?.id || editingResult.student;
      const subjectId = editingResult.subject?.id || editingResult.subject;
      queueAutoSave(examId, studentId, subjectId, newEditMarks);
    }
  };

  const [bulkSaving, setBulkSaving] = useState(false);
  // Edit/Delete state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingResult, setEditingResult] = useState(null);
  const [editMarks, setEditMarks] = useState({ written: '', mcq: '', practical: '', ca: '', hw: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState({ open: false, item: null });
  
  const [, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryRows, setSummaryRows] = useState([]);
  const [summaryExamType, setSummaryExamType] = useState('annual');
  const [summaryYear, setSummaryYear] = useState(new Date().getFullYear());
  const [subjectMarkConfigs, setSubjectMarkConfigs] = useState([]);
  const toast = useToast();

  useEffect(() => {
    if (id) {
      scopedGet('/api/v1/subject-mark-configs/', id)
        .then(res => {
          const cfgs = Array.isArray(res.data) ? res.data : (res.data?.results || []);
          setSubjectMarkConfigs(cfgs);
        })
        .catch(() => setSubjectMarkConfigs([]));
    }
  }, [id]);

  const loadClasses = useCallback(async () => {
    setLoadingClasses(true);
    // Instant cache-first load (0ms)
    try {
      const cached = await getCachedData('classrooms');
      const filtered = cached.filter(c => String(c.school_id ?? c.school?.id ?? c.school ?? '') === String(id));
      if (filtered.length > 0) {
        setClasses(sortClassrooms(filtered));
        setLoadingClasses(false);
      }
    } catch (e) {}

    scopedGet('/api/academics/classrooms/', id, {}, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : res.data.results || [];
        const sorted = sortClassrooms(data);
        setClasses(sorted);
        if (sorted.length > 0) await cacheData('classrooms', sorted);
        setLoadingClasses(false);
      })
      .catch(err => {
        console.error('Error loading classes:', err);
        setLoadingClasses(false);
      });
  }, [id]);

  const loadExaminations = useCallback(async () => {
    setLoading(true);
    try {
      const cached = await getCachedData('examinations');
      const filtered = cached.filter(e => String(e.school_id ?? e.school?.id ?? e.school ?? '') === String(id));
      if (filtered.length > 0) {
        setExaminations(filtered);
        setLoading(false);
      }
    } catch (e) {}

    scopedGet('/api/results/examinations/', id, { page_size: 100 }, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : res.data.results || [];
        setExaminations(data);
        if (data.length > 0) await cacheData('examinations', data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading examinations:', err);
        setLoading(false);
      });
  }, [id]);

  const loadExaminationsByClass = React.useCallback(async (classId) => {
    if (!classId) { setExaminations([]); return; }
    setLoading(true);
    try {
      const cached = await getCachedData('examinations');
      const filtered = cached.filter(e => String(e.classroom_id ?? e.classroom?.id ?? e.classroom ?? '') === String(classId));
      if (filtered.length > 0) {
        setExaminations(filtered);
        setLoading(false);
      }
    } catch (e) {}

    scopedGet('/api/results/examinations/', id, { classroom: classId, page_size: 100 }, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : res.data.results || [];
        setExaminations(data);
        if (data.length > 0) {
          await cacheData('examinations', data);
          setBulkForm(prev => {
            if (!prev.exam || !data.some(ex => String(ex.id) === String(prev.exam))) {
              return { ...prev, exam: String(data[0].id) };
            }
            return prev;
          });
        }
        setLoading(false);
        if (data.length === 0) {
          toast.info('এই শ্রেণির জন্য কোনো পরীক্ষা পাওয়া যায়নি');
        }
      })
      .catch(err => {
        console.error('Error loading examinations for class:', err);
        toast.error('পরীক্ষা লোড ব্যর্থ');
        setLoading(false);
      });
  }, [id, toast]);

  const loadResultsCounterRef = useRef(0);
  const loadResults = useCallback((examId, sectionId = null) => {
    if (!examId) {
      setResults([]);
      setOverallResults([]);
      return;
    }
    const currentRun = ++loadResultsCounterRef.current;
    const effectiveSection = sectionId || selectedSectionMain;

    const params = {
      examination: examId,
      page_size: 10000
    };
    if (effectiveSection) {
      params.section = effectiveSection === 'UNASSIGNED' ? 'null' : effectiveSection;
    }

    scopedGet('/api/results/results/', id, params, { timeout: 15000 })
      .then(resultsRes => {
        if (currentRun !== loadResultsCounterRef.current) return;
        const resultsData = Array.isArray(resultsRes.data) ? resultsRes.data : (resultsRes.data?.results || []);
        setResults(resultsData);
        return scopedGet('/api/results/overall/', id, params, { timeout: 15000 });
      })
      .then(overallRes => {
        if (!overallRes || currentRun !== loadResultsCounterRef.current) return;
        const overallData = Array.isArray(overallRes.data) ? overallRes.data : (overallRes.data?.results || []);
        setOverallResults(overallData);
        setLoading(false);
      })
      .catch(async err => {
        if (currentRun !== loadResultsCounterRef.current) return;
        console.error('Error loading results:', err);
        setCriticalError(`ফলাফল লোড করতে সমস্যা হয়েছে: ${err.message}. দয়া করে ইন্টারনেট কানেকশন চেক করুন।`);
        const fetchResultsPaginated = async () => {
          let page = 1;
          const maxPages = 10;
          let all = [];
          let hadNext = false;
          for (; page <= maxPages; page++) {
            try {
              const res = await scopedGet('/api/results/results/', id, { examination: examId, classroom: selectedClass || undefined, page, page_size: 500 }, { timeout: 12000 });
              const data = res.data;
              const arr = Array.isArray(data) ? data : (data?.results || []);
              all = all.concat(arr);
              if (data?.next) hadNext = true;
              else break;
              if (!arr.length) break;
            } catch (e) {
              if (e?.code === 'ECONNABORTED' || String(e?.message || '').includes('timeout')) break;
              else throw e;
            }
          }
          return { items: all, partial: hadNext };
        };

        try {
          const { items } = await fetchResultsPaginated();
          if (currentRun !== loadResultsCounterRef.current) return;
          setResults(items);
          try {
            const overallRes = await scopedGet('/api/results/overall/', id, { examination: examId, page_size: 10000 }, { timeout: 12000 });
            if (currentRun !== loadResultsCounterRef.current) return;
            const overallData = Array.isArray(overallRes.data) ? overallRes.data : (overallRes.data?.results || []);
            setOverallResults(overallData);
          } catch (eOver) { console.error('Error loading overall:', eOver); if(currentRun === loadResultsCounterRef.current) setOverallResults([]); }
          if (currentRun === loadResultsCounterRef.current) setLoading(false);
        } catch (e2) { console.error('Fallback failed:', e2); if (currentRun === loadResultsCounterRef.current) setLoading(false); }
      });
  }, [id, selectedClass, selectedSectionMain]);

  const loadSubjectsByClass = useCallback(async (classId, sectionId = null) => {
    if (!classId) return;
    const isSubjectForClass = (s, clsId) => {
      if (!s || !clsId) return false;
      if (Array.isArray(s.classrooms) && s.classrooms.length > 0) {
        return s.classrooms.some(c => String(c.id ?? c) === String(clsId));
      }
      const cid = String(s.classroom_id ?? s.classroom?.id ?? s.classroom ?? '');
      return !cid || cid === String(clsId);
    };

    try {
      const cached = (await getCachedData(`subjects_${classId}`)) || (await getCachedData('subjects'));
      const filtered = Array.isArray(cached) ? cached.filter(s => isSubjectForClass(s, classId)) : [];
      if (filtered.length > 0) {
        setSubjects(filtered);
        setBulkForm(prev => {
          if (!prev.subject || !filtered.some(sub => String(sub.id) === String(prev.subject))) {
            return { ...prev, subject: filtered.length > 0 ? String(filtered[0].id) : '' };
          }
          return prev;
        });
        setLoadingSubjects(false);
        const initial = {};
        for (const s of filtered) initial[s.id] = { written: '', mcq: '', practical: '', ca: '', hw: '' };
        setMultiSubjectMarks(initial);
      } else {
        setLoadingSubjects(true);
      }
    } catch (e) {
      setLoadingSubjects(true);
    }

    // Section filtering is for the STUDENT list, never for the subject dropdown.
    // Some imported Subject rows have a partial `sections` list (Drawing/Science
    // were missing from a newly-enrolled section) even though they are linked to
    // the classroom. Filtering subjects by section hid those rows from marks
    // entry, so teachers picked the neighbouring Bangla/Math subject instead.
    // The class-level link is authoritative here; assigned_only still protects
    // which subjects a teacher may see.
    const params = { classroom: classId };
    const userRole = user?.profile?.role || user?.role;
    const isAdmin = isSuperUser || userRole === 'admin';
    if (!isAdmin) {
      params.assigned_only = 'true';
    }
    scopedGet('/api/academics/subjects/', id, params, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : res.data.results || [];
        let filtered = data.filter(s => {
          const name = String(s.name || '').trim().toLowerCase();
          if (UNWANTED_SUBJECTS.some(u => name === u.toLowerCase())) return false;
          const isCoCurricular = CO_CURRICULAR_SUBJECTS.some(sub => name.includes(sub.toLowerCase()));
          if (isCoCurricular) return true;
          if (UNWANTED_KEYWORDS.some(u => name.includes(u.toLowerCase()))) return false;
          return true;
        });

        setSubjects(filtered);
        setBulkForm(prev => {
          if (!prev.subject || !filtered.some(sub => String(sub.id) === String(prev.subject))) {
            return { ...prev, subject: filtered.length > 0 ? String(filtered[0].id) : '' };
          }
          return prev;
        });

        if (filtered.length > 0) {
          await cacheData(`subjects_${classId}`, filtered);
          await cacheData('subjects', filtered);
        }
        const initial = {};
        for (const s of data) initial[s.id] = { written: '', mcq: '', practical: '', ca: '', hw: '' };
        setMultiSubjectMarks(initial);
        setLoadingSubjects(false);
      })
      .catch(err => { console.error('Error loading subjects:', err); setLoadingSubjects(false); });
  }, [id]);

  const loadSectionsByClass = useCallback(async (classId) => {
    if (!classId) { setSectionsForAdd([]); return; }
    try {
      const cached = await getCachedData('sections');
      const filtered = cached.filter(s => String(s.classroom_id ?? s.classroom?.id ?? s.classroom ?? '') === String(classId));
      if (filtered.length > 0) {
        setSectionsForAdd(filtered);
      }
    } catch (e) {}

    scopedGet('/api/academics/sections/', id, { classroom: classId }, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setSectionsForAdd(data);
        if (data.length > 0) await cacheData('sections', data);
      })
      .catch(() => setSectionsForAdd([]));
  }, [id]);

  const loadStudentsByClass = useCallback(async (classId, sectionId = null) => {
    if (!classId) {
      setStudents([]);
      return;
    }
    setLoadingStudents(true);
    try {
      const cached = await getCachedData('students');
      let targetFiltered = cached.filter(s => String(s.classroom_id ?? s.classroom?.id ?? s.classroom ?? '') === String(classId));
      if (sectionId && sectionId !== 'all' && sectionId !== 'null') {
        const secList = (Array.isArray(sectionId) ? sectionId : String(sectionId).split(',')).map(s => String(s).trim()).filter(Boolean);
        if (secList.length > 0) {
          targetFiltered = targetFiltered.filter(s => secList.includes(String(s.section_id ?? s.section?.id ?? s.section ?? '')));
        }
      }
      if (targetFiltered.length > 0) {
        const sorted = [...targetFiltered].sort((a, b) => {
          const ar = parseInt(String(a?.roll_number ?? '').replace(/\D/g, ''), 10);
          const br = parseInt(String(b?.roll_number ?? '').replace(/\D/g, ''), 10);
          const aNum = Number.isNaN(ar) ? null : ar;
          const bNum = Number.isNaN(br) ? null : br;
          if (aNum !== null && bNum !== null) return aNum - bNum;
          return String(a?.roll_number ?? '').localeCompare(String(b?.roll_number ?? ''), undefined, { numeric: true, sensitivity: 'base' });
        });
        setStudents(sorted);
        setLoadingStudents(false);
      }
    } catch (e) {}

    const params = { classroom: classId, page_size: 1000 };
    if (sectionId && sectionId !== 'all' && sectionId !== 'null' && (Array.isArray(sectionId) ? sectionId.length > 0 : true)) {
      if (Array.isArray(sectionId) && sectionId.length > 0) {
        params.section = sectionId.join(',');
      } else if (!Array.isArray(sectionId)) {
        params.section = sectionId === 'UNASSIGNED' ? 'null' : sectionId;
      }
    }
    scopedGet('/api/academics/students/', id, params, { timeout: 30000 })
      .then(async res => {
        const data = Array.isArray(res.data) ? res.data : res.data.results || [];
        const sorted = [...data].sort((a, b) => {
          const ar = parseInt(String(a?.roll_number ?? '').replace(/\D/g, ''), 10);
          const br = parseInt(String(b?.roll_number ?? '').replace(/\D/g, ''), 10);
          const aNum = Number.isNaN(ar) ? null : ar;
          const bNum = Number.isNaN(br) ? null : br;
          if (aNum !== null && bNum !== null) return aNum - bNum;
          return String(a?.roll_number ?? '').localeCompare(String(b?.roll_number ?? ''), undefined, { numeric: true, sensitivity: 'base' });
        });
        setStudents(sorted);
        if (sorted.length > 0) await cacheData('students', sorted);
        setLoadingStudents(false);
      })
      .catch(async err => {
        console.warn('Network error loading students, trying local IndexedDB fallback:', err);
        try {
          let cached = await db.students.toArray();
          const targetCls = String(classId);
          cached = cached.filter(s => String(s.classroom_id ?? s.classroom?.id ?? s.classroom ?? '') === targetCls);
          if (sectionId && sectionId !== 'all' && sectionId !== 'null') {
            const secList = (Array.isArray(sectionId) ? sectionId : String(sectionId).split(',')).map(s => String(s).trim()).filter(Boolean);
            if (secList.length > 0) {
              cached = cached.filter(s => secList.includes(String(s.section_id ?? s.section?.id ?? s.section ?? '')));
            }
          }
          const sorted = [...cached].sort((a, b) => {
            const ar = parseInt(String(a?.roll_number ?? '').replace(/\D/g, ''), 10);
            const br = parseInt(String(b?.roll_number ?? '').replace(/\D/g, ''), 10);
            const aNum = Number.isNaN(ar) ? null : ar;
            const bNum = Number.isNaN(br) ? null : br;
            if (aNum !== null && bNum !== null) return aNum - bNum;
            return String(a?.roll_number ?? '').localeCompare(String(b?.roll_number ?? ''), undefined, { numeric: true, sensitivity: 'base' });
          });
          setStudents(sorted);
        } catch (e) {
          console.error('Offline student fallback error:', e);
          toast.error('Failed to load students');
        } finally {
          setLoadingStudents(false);
        }
      });
  }, [id, toast]);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!id) return;
    // Load classes and all examinations initially
    loadClasses();
    loadExaminations();
  }, [id, navigate, loadClasses, loadExaminations]);

  // Open Edit dialog prefilled with selected result
  const handleOpenEdit = useCallback((result) => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    setEditingResult(result);
    setEditMarks({
      written: (result.written_marks !== null && result.written_marks !== undefined && result.written_marks !== '') ? String(result.written_marks) : '',
      mcq: (result.mcq_marks !== null && result.mcq_marks !== undefined && result.mcq_marks !== '') ? String(result.mcq_marks) : '',
      practical: (result.practical_marks !== null && result.practical_marks !== undefined && result.practical_marks !== '') ? String(result.practical_marks) : '',
      ca: (result.ca_marks !== null && result.ca_marks !== undefined && result.ca_marks !== '') ? String(result.ca_marks) : '',
      hw: (result.hw_marks !== null && result.hw_marks !== undefined && result.hw_marks !== '') ? String(result.hw_marks) : ''
    });
    setEditDialogOpen(true);
  }, [navigate]);

  const handleCloseEdit = () => {
    setEditDialogOpen(false);
    setEditingResult(null);
  };

  // Save edited marks
  const handleSaveEdit = async () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!editingResult) return;
    try {
      setSavingEdit(true);
      const examId = parseInt(editingResult.examination?.id || editingResult.examination);
      const studentId = editingResult.student?.id || editingResult.student;
      const subjectId = editingResult.subject?.id || editingResult.subject;
      const saveKey = `${studentId}-${subjectId}`;
      if (dirtyMarksBuffer.current[saveKey]) delete dirtyMarksBuffer.current[saveKey];

      const w = editMarks.written !== '' ? parseFloat(editMarks.written) : null;
      const m = editMarks.mcq !== '' ? parseFloat(editMarks.mcq) : null;
      const p = editMarks.practical !== '' ? parseFloat(editMarks.practical) : null;
      const ca = editMarks.ca !== '' ? parseFloat(editMarks.ca) : null;
      const hw = editMarks.hw !== '' ? parseFloat(editMarks.hw) : null;

      if (editingResult.id) {
        await api.patch(`/api/results/results/${editingResult.id}/`, {
          written_marks: w,
          mcq_marks: m,
          practical_marks: p,
          ca_marks: ca,
          hw_marks: hw,
          remarks: editingResult.remarks || ''
        });
      } else {
        await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, {
          school_id: id,
          results: [{
            student_id: parseInt(studentId, 10),
            subject_id: parseInt(subjectId, 10),
            written_marks: w,
            mcq_marks: m,
            practical_marks: p,
            ca_marks: ca,
            hw_marks: hw,
            remarks: editingResult.remarks || ''
          }]
        });
      }
      handleCloseEdit();
      setSelectedExam(examId);
      loadResults(examId);
    } catch (e) {
      console.error('Failed to update result:', e?.response?.data || e);
      const msg = e?.response?.data?.detail || 'Failed to update result';
      toast.error(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  // Delete flow
  const handleOpenDelete = useCallback((result) => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    setDeleteDialog({ open: true, item: result });
  }, [navigate]);
  const handleConfirmDelete = async () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!deleteDialog.item) return;
    try {
      await api.delete(`/api/results/results/${deleteDialog.item.id}/`);
      setDeleteDialog({ open: false, item: null });
      loadResults(selectedExam);
    } catch (e) {
      console.error('Delete failed:', e?.response?.data || e);
    }
  };
  
  const getClassroomId = useCallback((cls) => {
    const v = typeof cls === 'object' ? (cls?.id ?? null) : cls;
    const s = typeof v === 'string' ? String(v).replace(/[০-৯]/g, (d) => {
      const m = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
      return m[d] ?? d;
    }) : v;
    const n = parseInt(s, 10);
    return Number.isNaN(n) ? null : n;
  }, []);

  const getExamsForClass = useCallback((classId) => {
    if (!classId) return [];
    const cidStr = typeof classId === 'string' ? String(classId).replace(/[০-৯]/g, (d) => {
      const m = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
      return m[d] ?? d;
    }) : classId;
    const cid = parseInt(cidStr, 10);
    return examinations.filter(ex => getClassroomId(ex.classroom) === cid);
  }, [examinations, getClassroomId]);
  const getExamYear = (exam) => {
    try {
      if (exam?.year) return parseInt(exam.year, 10);
      // Try to parse from name first if year is missing, as name often contains the year
      const name = String(exam?.name || '');
      const m = name.match(/(19|20)\d{2}/);
      if (m) return parseInt(m[0], 10);
      // Fallback to date
      const d = exam?.exam_date ? new Date(exam.exam_date) : null;
      if (d && !Number.isNaN(d.getTime())) return d.getFullYear();
      return null;
    } catch (_) { return null; }
  };
  const getExamById = useCallback((eid) => {
    const n = parseInt(eid, 10);
    if (Number.isNaN(n)) return undefined;
    return examinations.find(ex => ex.id === n);
  }, [examinations]);

  const normalizeName = useCallback((s) => String(s || '').replace(/\s*\(.*?\)\s*/g, '').trim().toLowerCase(), []);

  const findSubjectExam = useCallback((subjectName, overrideClassId = null) => {
    try {
      const classId = overrideClassId || selectedClass;
      if (!classId || !subjectName) return null;
      const targetType = (getExamById(selectedExam)?.exam_type) || null;
      const targetSection = selectedSectionAdd ? parseInt(String(selectedSectionAdd), 10) : null;
      const exams = getExamsForClass(classId);
      let candidates = exams.filter(ex => normalizeName(ex.name) === normalizeName(subjectName));
      if (targetType) candidates = candidates.filter(ex => String(ex.exam_type) === String(targetType));
      if (targetSection != null && !Number.isNaN(targetSection)) {
        candidates = candidates.filter(ex => parseInt(String(ex.section ?? ex.section_id ?? ex.section), 10) === targetSection);
      } else {
        const sectionLess = candidates.find(ex => ex.section == null);
        if (sectionLess) return sectionLess;
      }
      return candidates[0] || null;
    } catch (_) { return null; }
  }, [selectedClass, selectedExam, selectedSectionAdd, getExamById, getExamsForClass, normalizeName]);

  // Filter students based on search term (handled by Autocomplete, but kept here if students list changes)
  useEffect(() => {
    // This effect is now mostly redundant due to Autocomplete's built-in filtering,
    // but we'll keep the students state updated.
  }, [studentSearchTerm, students]);

  const isMajorExam = (exam) => {
    if (!exam) return false;
    const type = (exam.exam_type || '').toLowerCase();

    // Prioritize Annual over Half Yearly
    if (type === 'annual') return true;
    if (type === 'half_yearly') return true;

    // Allowed if type matches standard types
    if (['annual', 'terminal', 'test', 'model', 'first_term', 'final', 'pre_test'].includes(type)) return true;

    // Keywords for main exams and evaluations
    const keywords = [
        'অর্ধ', 'বার্ষিক', 'সাময়িক', 'half', 'yearly', 'annual', 'terminal', 'test', 'মডেল', 'মূল্যায়ন', 'পরীক্ষা', 'সাপ্তাহিক',
        'নির্বাচনী', 'প্রাক', 'প্রাক-নির্বাচনী', 'pre-test', 'pre_test', 'নির্বাচনি'
    ];
    const examName = (exam.name || '').toLowerCase();
    return keywords.some(k => examName.includes(k.toLowerCase()));
  };

  const handleClassChange = (e) => {
    const classId = e.target.value;
    setSelectedClass(classId);
    setSelectedSubject('');
    setSelectedStudent('');
    setSelectedStudentMain('');
    setSelectedSectionAdd(null);
    setSelectedSectionMain(''); // Reset main section
    setMarks({ written: 0, mcq: 0, practical: 0 });
    setCalculatedGrade('');
    setStudentSearchTerm('');
    // Load exams filtered by class; user will select an exam
    setSelectedExam('');
    loadExaminationsByClass(classId);
    // Load subjects, sections, and students by class
    loadSubjectsByClass(classId);
    loadSectionsByClass(classId);
    loadStudentsByClass(classId, '');

    // Load sections for main view
    scopedGet('/api/academics/sections/', id, { classroom: classId })
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setSectionsMain(data);
      })
      .catch(() => setSectionsMain([]));
  };
  


  const setMultiSubjectMark = (sid, field, value) => {
    const targetField = field === 'cc' ? 'hw' : field;
    const examObj = getExamById(selectedExam);
    const subjName = (subjects.find(s => s.id === parseInt(sid)) || {}).name;
    const max = getMaxForField(examObj, targetField, subjName);
    let v = value === '' ? '' : parseFloat(value);
    if (v !== '') {
      if (!Number.isFinite(v)) v = 0;
      if (v < 0) v = 0;
      if (Number.isFinite(max)) v = Math.min(v, max);
    }
    setMultiSubjectMarks(prev => {
      const newMarksForSubject = { ...(prev[sid] || { written: '', mcq: '', practical: '', ca: '', hw: '' }), [targetField]: v };
      const next = { ...prev, [sid]: newMarksForSubject };

      queueAutoSave(selectedExam, selectedStudent, sid, newMarksForSubject);

      return next;
    });
  };

  /*
  // Dangerous Auto-Exam Switcher - Removed because it causes data loss and confusion during input
  useEffect(() => {
    if (selectedExam && selectedStudent && !loadingStudents && !loadingSubjects) {
      loadExistingMarksForStudent(selectedExam, selectedStudent);
      (async () => {
        try {
          const res = await scopedGet('/api/results/results/', id, { examination: parseInt(selectedExam, 10), student: parseInt(selectedStudent, 10), page_size: 1 }, { timeout: 12000 });
          const arr = Array.isArray(res.data) ? res.data : (res.data?.results || []);
          if (!arr || arr.length === 0) {
            const allRes = await api.get(`/api/results/results/?student=${parseInt(selectedStudent, 10)}&page_size=2000`);
            const list = Array.isArray(allRes.data) ? allRes.data : (allRes.data?.results || []);
            if (list && list.length) {
              const examIds = list.map(r => r.examination?.id || r.examination).filter(Boolean);
              const unique = Array.from(new Set(examIds));
              const candidates = unique
                .map(eid => examinations.find(ex => ex.id === parseInt(eid, 10)))
                .filter(Boolean)
                .filter(ex => !selectedClass || getClassroomId(ex.classroom) === parseInt(selectedClass, 10));
              const sorted = candidates.sort((a, b) => {
                const da = new Date(a.exam_date || a.created_at || 0).getTime();
                const db = new Date(b.exam_date || b.created_at || 0).getTime();
                return db - da;
              });
              const pick = sorted[0] || candidates[0];
              if (pick?.id && String(pick.id) !== String(selectedExam)) {
                setSelectedExam(pick.id);
                loadResults(pick.id);
              }
            }
          }
        } catch (_) {}
      })();
    }
  }, [selectedExam, selectedStudent, loadExistingMarksForStudent, examinations, selectedClass, loadResults, id, getClassroomId, loadingStudents, loadingSubjects]);
  */


  useEffect(() => {
    if (selectedStudent && selectedSubject && multiSubjectMarks[selectedSubject]) {
      const existing = multiSubjectMarks[selectedSubject];
    setMarks({
      written: existing.written !== undefined && existing.written !== null && existing.written !== '' ? existing.written : '',
      mcq: existing.mcq !== undefined && existing.mcq !== null && existing.mcq !== '' ? existing.mcq : '',
      practical: existing.practical !== undefined && existing.practical !== null && existing.practical !== '' ? existing.practical : ''
    });
    }
  }, [selectedStudent, selectedSubject, multiSubjectMarks]);

  const loadExistingBulkMarks = useCallback(async (examId, subjectId, requestSeq) => {
    if (!examId || !subjectId) return;
    const cacheKey = `${examId}_${subjectId}`;
    const seq = requestSeq ?? ++bulkLoadSeqRef.current;
    const isCurrent = () => seq === bulkLoadSeqRef.current;

    // Instant cache is safe only for the exact exam+subject pair. It is never
    // reused for another subject that happens to sit next to it in the dropdown.
    let cachedMarks = bulkMarksInMemoryRef.current[cacheKey];
    if (!cachedMarks) {
      try {
        const cached = localStorage.getItem(`cache_marks_${cacheKey}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object') {
            cachedMarks = parsed;
            bulkMarksInMemoryRef.current[cacheKey] = parsed;
          }
        }
      } catch (e) {}
    }
    if (cachedMarks && isCurrent()) setBulkMarks(cachedMarks);

    try {
      // Fetch by BOTH ids. Do not fetch the whole exam and merge same-name
      // subjects: duplicate subject rows made one subject's marks appear in
      // another subject's input grid (e.g. Science <- Bangla 2nd paper).
      const res = await scopedGet('/api/results/results/', id, {
        examination: parseInt(examId, 10),
        subject: parseInt(subjectId, 10),
        page_size: 1000
      }, { timeout: 20000 });

      // A slower response for the previous subject must never paint this grid.
      if (!isCurrent()) return;

      const arr = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      const incomingMarks = {};
      for (const r of arr) {
        const rExam = String(r.examination?.id ?? r.examination ?? '');
        const rSubj = String(r.subject?.id ?? r.subject ?? '');
        // Even if a proxy ignores a query parameter, only accept the selected pair.
        if (rExam !== String(examId) || rSubj !== String(subjectId)) continue;
        const sid = r.student?.id || r.student;
        if (!sid) continue;
        const w = r.written_marks;
        const m = r.mcq_marks;
        const p = r.practical_marks;
        const ca = r.ca_marks;
        const hw = r.hw_marks;
        incomingMarks[sid] = {
          written: (w !== null && w !== undefined && w !== '') ? parseFloat(w) : '',
          mcq: (m !== null && m !== undefined && m !== '') ? parseFloat(m) : '',
          practical: (p !== null && p !== undefined && p !== '') ? parseFloat(p) : '',
          ca: (ca !== null && ca !== undefined && ca !== '') ? parseFloat(ca) : '',
          hw: (hw !== null && hw !== undefined && hw !== '') ? parseFloat(hw) : ''
        };
      }

      bulkMarksInMemoryRef.current[cacheKey] = incomingMarks;
      try { localStorage.setItem(`cache_marks_${cacheKey}`, JSON.stringify(incomingMarks)); } catch (_) {}

      setBulkMarks(prev => {
        const merged = { ...incomingMarks };
        // Preserve only rows edited in THIS selection after its fetch started.
        bulkDirtyRowsRef.current.forEach(sid => {
          if (prev[sid] !== undefined) merged[sid] = prev[sid];
        });
        return merged;
      });
    } catch (e) {
      if (isCurrent()) console.error('Error loading bulk marks:', e);
    }
  }, [id]);

  const lastLoadedBulkRef = useRef(null);
  useEffect(() => {
    const examId = bulkForm.exam || selectedExam;
    const subjectId = bulkForm.subject;
    if (!bulkDialogOpen) {
      // Invalidate any in-flight response from the dialog that just closed.
      bulkLoadSeqRef.current += 1;
      lastLoadedBulkRef.current = null;
      return;
    }
    if (!examId || !subjectId) return;

    // Class/section/exam/subject are ALL part of the grid's identity. A section
    // change can keep the same auto-selected subject; comparing only subject id
    // would then leave the previous section's marks on screen.
    const gridKey = JSON.stringify([
      String(bulkForm.classroom || ''), String(examId), String(subjectId),
      (bulkForm.section || []).map(String).join(',')
    ]);
    if (lastLoadedBulkRef.current === gridKey) return;

    // Save edits still queued for the previous selection under their own exam/
    // subject ids before switching the visible grid.
    flushAutoSave();
    lastLoadedBulkRef.current = gridKey;
    const seq = ++bulkLoadSeqRef.current;
    bulkDirtyRowsRef.current = new Set();
    setBulkMarks({}); // Never display the previous subject's marks even briefly.
    loadExistingBulkMarks(examId, subjectId, seq);
  }, [bulkDialogOpen, bulkForm.classroom, bulkForm.exam, bulkForm.subject, bulkForm.section, selectedExam, loadExistingBulkMarks, flushAutoSave]);

  // Load sections for selected class in Add Result dialog

  
  const handleOpenAddResultsDialog = () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    // Security checks removed as per request
    setSavingResult(false);
    setAddResultsDialogOpen(true);
    // Preselect first class if none selected to avoid empty state
    try {
      if (!selectedClass && examinations && examinations.length > 0) {
        // no-op for exam; selectedExam already set by loader
      }
      // If classes already loaded in ResultsPage (we keep them in local 'classes')
      if (!selectedClass && classes && classes.length > 0) {
        const firstClassId = classes[0].id;
        setSelectedClass(firstClassId);
        // Ensure an exam for this class is selected
        const classExams = examinations.filter(ex => ex.classroom === parseInt(firstClassId));
        if (classExams.length > 0) setSelectedExam(classExams[0].id);
        // Preload subjects and sections for the class (students load after section selection)
        loadSubjectsByClass(firstClassId);
        loadSectionsByClass(firstClassId);
      }
    } catch (_) {}
  };
  
  const handleCloseAddResultsDialog = () => {
    setAddResultsDialogOpen(false);
    resetAddResultsForm();
  };
  
  const resetAddResultsForm = () => {
    setSelectedClass('');
    setSelectedStudent('');
    setSelectedSubject('');
    setSelectedSectionAdd(null);
    setMarks({
      written: '',
      mcq: '',
      practical: ''
    });
    setCalculatedGrade('');
    setMultiSubjectMarks({});
  };
  const getSubjectMaximaForClass = useCallback((subjectName, overrideClassId = null) => {
    const classId = overrideClassId || selectedClass;
    const clsObj = classes.find(c => c.id === parseInt(classId)) || {};
    const className = String(clsObj.name || '').toLowerCase();

    let group = 'six_to_eight';
    if (/\b9\b|\b10\b|\bnine\b|\bten\b|\bssc\b|\bix\b|\bx\b|নবম|দশম/i.test(className)) {
        group = 'nine_ten';
    } else if (/প্লে|play|শিশু|nursery|প্রথম|১ম|\b1\b|দ্বিতীয়|দ্বিতীয়|২য়|\b2\b|তৃতীয়|তৃতীয়|৩য়|\b3\b|চতুর্থ|৪র্থ|\b4\b|পঞ্চম|৫ম|\b5\b/i.test(className)) {
        group = 'primary';
    }

    const s = String(subjectName || '').trim().toLowerCase();

    // 1. DYNAMIC SCHOOL SETTINGS MATCH (SubjectMarkConfig):
    if (subjectMarkConfigs && subjectMarkConfigs.length > 0) {
      const canonicalKey = (str) => {
        const strNorm = String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (strNorm.includes('ict') || strNorm.includes('তথ্য') || strNorm.includes('যোগাযোগ') || strNorm.includes('আইসিটি')) return 'ict';
        if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('২য়') || strNorm.includes('২য়') || strNorm.includes('2nd') || strNorm.includes('second') || strNorm.includes('ii') || strNorm.includes('দ্বিতীয়') || strNorm.includes('দ্বিতীয়'))) return 'bangla_2nd';
        if ((strNorm.includes('বাংলা') || strNorm.includes('bangla')) && (strNorm.includes('১ম') || strNorm.includes('1st') || strNorm.includes('first') || strNorm.includes('প্রথম'))) return 'bangla_1st';
        return strNorm;
      };

      const targetKey = canonicalKey(s);
      const matchedCfg = subjectMarkConfigs.find(cfg => {
        const cfgCat = cfg.category;
        if (cfgCat && cfgCat !== 'all' && cfgCat !== group) return false;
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
          return { written: wVal, mcq: mVal, practical: pVal };
        } else if (full) {
          return { written: full, mcq: 0, practical: 0 };
        }
      }
    }

    if (group === 'primary') {
        if (primaryWrittenMax(s) === 50) {
            return { written: 50, mcq: 30, practical: 0 };
        }
        return { written: 100, mcq: 30, practical: 0 };
    }

    // Continuous Assessment detection
    const isCA = CO_CURRICULAR_SUBJECTS.some(sub => s.includes(sub.toLowerCase())) ||
                 (group === 'six_to_eight' && (s.includes('কৃষি') || s.includes('agriculture')));

    if (isCA) {
        return group === 'nine_ten' ? { written: 100, mcq: 0, practical: 0 } : { written: 50, mcq: 0, practical: 0 };
    }

    // English detection logic
    if (s.includes('english') || s.includes('ইংরেজি') || s.includes('ইংরেজী') || s.includes('eng')) {
        if (group === 'six_to_eight' && (s.includes('২য়') || s.includes('২য়') || s.includes('2nd') || s.includes('second') || s.includes('ii'))) {
            return { written: 50, mcq: 0, practical: 0 };
        }
        return { written: 100, mcq: 0, practical: 0 };
    }

    // Bangla 2nd detection logic for Class 6-8 (Default Board Rule: 35+15=50)
    if ((s.includes('বাংলা') || s.includes('bangla')) && (s.includes('২য়') || s.includes('২য়') || s.includes('2nd') || s.includes('second') || s.includes('ii') || s.includes('second') || s.includes('ii') || s.includes('দ্বিতীয়') || s.includes('দ্বিতীয়'))) {
        if (group === 'six_to_eight') return { written: 35, mcq: 15, practical: 0 };
    }

    // ICT detection logic for Class 6-8 (Default Board Rule: 10+15+25)
    if (s.includes('ict') || s.includes('তথ্য') || s.includes('যোগাযোগ') || s.includes('আইসিটি')) {
        return group === 'nine_ten' ? { written: 0, mcq: 25, practical: 25 } : { written: 10, mcq: 15, practical: 25 };
    }

    // Robust substring matching for Science subjects in 9-10
    if (group === 'nine_ten') {
        if (s.includes('পদার্থ') || s.includes('physics')) return SUBJECT_MAXIMA.nine_ten['physics'];
        if (s.includes('রসায়ন') || s.includes('রসায়ন') || s.includes('chemistry')) return SUBJECT_MAXIMA.nine_ten['chemistry'];
        if (s.includes('জীব') || s.includes('biology')) return SUBJECT_MAXIMA.nine_ten['biology'];
        if (s.includes('উচ্চতর') || s.includes('higher math')) return SUBJECT_MAXIMA.nine_ten['higher math'];
        if (s.includes('ict') || s.includes('তথ্য')) return SUBJECT_MAXIMA.nine_ten['ict'];
    }

    return SUBJECT_MAXIMA[group][s] || { written: 70, mcq: 30, practical: 0 };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, classes, subjectMarkConfigs]);

  const getMaxForField = useCallback((examObj, field, subjectName, overrideClassId = null) => {
    if (field === 'ca') {
      const caMax = (schoolInfo?.ca_max !== undefined && schoolInfo?.ca_max !== null && schoolInfo?.ca_max !== '')
        ? parseFloat(schoolInfo.ca_max)
        : 20;
      return Number.isFinite(caMax) ? caMax : 20;
    }
    if (field === 'hw' || field === 'cc') {
      const hwMax = (schoolInfo?.hw_max !== undefined && schoolInfo?.hw_max !== null && schoolInfo?.hw_max !== '')
        ? parseFloat(schoolInfo.hw_max)
        : 10;
      return Number.isFinite(hwMax) ? hwMax : 10;
    }
    const m = getSubjectMaximaForClass(subjectName, overrideClassId);
    const defaultVal = m ? (field === 'written' ? m.written : field === 'mcq' ? m.mcq : field === 'practical' ? m.practical : undefined) : undefined;

    const subjExam = findSubjectExam(subjectName, overrideClassId);
    const e = subjExam || ((examObj && normalizeName(examObj.name) === normalizeName(subjectName)) ? examObj : null);
    if (e) {
      const val = field === 'written' ? parseFloat(e.written_max) : field === 'mcq' ? parseFloat(e.mcq_max) : field === 'practical' ? parseFloat(e.practical_max) : undefined;
      // ONLY override defaultVal if examination model explicitely defined > 0 limits!
      // Often default is 0 for generic exams!
      if (Number.isFinite(val) && val > 0) return val;
    }
    return defaultVal;
  }, [findSubjectExam, normalizeName, getSubjectMaximaForClass, schoolInfo]);

  const handleMarksChange = (field, value) => {
    const targetField = field === 'cc' ? 'hw' : field;
    const examObj = getExamById(selectedExam);
    const subjName = (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name;
    const max = getMaxForField(examObj, targetField, subjName);
    let v = value === '' ? '' : parseFloat(value);
    if (v !== '') {
      if (!Number.isFinite(v)) v = 0;
      if (v < 0) v = 0;
      if (Number.isFinite(max)) v = Math.min(v, max);
    }
    const newMarks = { ...marks, [targetField]: v };
    setMarks(newMarks);
    
    // Calculate grade based on total marks
    const totalMarks = (parseFloat(newMarks.written) || 0) + (parseFloat(newMarks.mcq) || 0) + (parseFloat(newMarks.practical) || 0) + (parseFloat(newMarks.ca) || 0) + (parseFloat(newMarks.hw) || 0);
    const selectedExamObj = examinations.find(exam => exam.id === selectedExam);
    if (selectedExamObj) {
      const wMax = parseFloat(selectedExamObj.written_max) || 0;
      const mMax = parseFloat(selectedExamObj.mcq_max) || 0;
      const pMax = parseFloat(selectedExamObj.practical_max) || 0;
      const totalMax = (wMax + mMax + pMax) || (parseFloat(selectedExamObj.total_marks) || 0);
      const percentage = totalMax > 0 ? Math.round((totalMarks / totalMax) * 100) : 0;
      // পাশ থ্রেশহোল্ড = round(max × 0.33) (যেমন ২৫ → ৮, ১০ → ৩, ৫০ → ১৬)। পাস করলে শতকরা ৩৩-এর
      // নিচে হলেও (round-off, যেমন ৮/২৫ = ৩২%) সর্বনিম্ন গ্রেড 'D' — কখনো 'F' দেখানো হবে না।
      const isPassing = totalMax > 0 && totalMarks >= Math.round(totalMax * 0.33 - 0.5);

      let grade = '';
      if (percentage >= 80) grade = 'A+';
      else if (percentage >= 70) grade = 'A';
      else if (percentage >= 60) grade = 'A-';
      else if (percentage >= 50) grade = 'B';
      else if (percentage >= 40) grade = 'C';
      else if (percentage >= 33) grade = 'D';
      else grade = isPassing ? 'D' : 'F';
      
      setCalculatedGrade(grade);
    }

    // Auto-save logic
    queueAutoSave(selectedExam, selectedStudent, selectedSubject, newMarks);
  };
  
  const verifyPersistedResult = async (examId, studentId, subjectId) => {
    try {
      const r = await api.get(`/api/results/results/?examination=${examId}&student=${parseInt(studentId, 10)}&school=${id}`);
      const arr = Array.isArray(r.data) ? r.data : (r.data?.results || []);
      // Consider success if any result exists for this exam & student
      return Array.isArray(arr) && arr.length > 0;
    } catch (_) {
      return false;
    }
  };

  const handleSaveResult = () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!selectedExam || !selectedClass || !selectedStudent || !selectedSubject) {
      toast.error('Please select examination, class, student, and subject');
      return;
    }
    // Assignment check for teachers removed as per request

    setSavingResult(true);
    
    // Convert string values to numbers for marks
    const writtenMarks = (marks.written !== '' && marks.written !== undefined && marks.written !== null) ? parseFloat(marks.written) : null;
    const mcqMarks = (marks.mcq !== '' && marks.mcq !== undefined && marks.mcq !== null) ? parseFloat(marks.mcq) : null;
    const practicalMarks = (marks.practical !== '' && marks.practical !== undefined && marks.practical !== null) ? parseFloat(marks.practical) : null;
    const caMarks = (marks.ca !== '' && marks.ca !== undefined && marks.ca !== null) ? parseFloat(marks.ca) : null;
    const hwMarks = (marks.hw !== '' && marks.hw !== undefined && marks.hw !== null) ? parseFloat(marks.hw) : null;
    
    // Use the bulk_results endpoint instead of trying to create a result directly
    const examId = parseInt(selectedExam);
    const examObjForRedirect = examinations.find(ex => ex.id === examId) || null;
    const clsIdRedirect = String(selectedClass);
    const stuIdRedirect = String(selectedStudent);
    const secIdRedirect = String(selectedSectionAdd || '');
    const examTypeRedirect = String(examObjForRedirect?.exam_type || 'annual');
    const urlRedirect = `/school/${id}/result-card?classroom=${encodeURIComponent(clsIdRedirect)}&student=${encodeURIComponent(stuIdRedirect)}&exam_type=${encodeURIComponent(examTypeRedirect)}${secIdRedirect ? `&section=${encodeURIComponent(secIdRedirect)}` : ''}&exam=${encodeURIComponent(String(examId))}&auto=1`;
    const resultData = {
      examination: examId,
      school_id: id,
      results: [
        {
          examination: examId,
          student_id: parseInt(selectedStudent),
          subject_id: parseInt(selectedSubject),
          written_marks: writtenMarks,
          mcq_marks: mcqMarks,
          practical_marks: practicalMarks,
          ca_marks: caMarks,
          hw_marks: hwMarks
        }
      ]
    };
    
    console.log('Sending result data:', resultData);
    
    // Use the bulk_results endpoint on the examination
    api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, resultData)
      .then(res => {
        console.log('Result saved successfully:', res.data);
        const created = res.data?.created ?? 0;
        const updated = res.data?.updated ?? 0;
        const errorsArr = res.data?.errors || [];
        if ((created + updated) === 0 && Array.isArray(errorsArr) && errorsArr.length > 0) {
          console.warn('Bulk results returned errors on first attempt:', errorsArr);
          const firstErr = (errorsArr[0]?.error || JSON.stringify(errorsArr[0] || ''));
          toast.warning(`Server rejected result format: ${firstErr}. Retrying with alternate fields...`);
          // Retry with alternate keys: student, subject (instead of *_id)
          const altPayload = {
            examination: examId,
            school_id: id,
            results: [
              {
                examination: examId,
                student: parseInt(selectedStudent),
                subject: parseInt(selectedSubject),
                written_marks: writtenMarks,
                mcq_marks: mcqMarks,
                practical_marks: practicalMarks,
                ca_marks: caMarks,
                hw_marks: hwMarks
              }
            ]
          };
          return api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, altPayload).then(async (res2) => {
            console.log('Alternate payload save response:', res2.data);
            let c2 = res2.data?.created ?? 0;
            let u2 = res2.data?.updated ?? 0;
            if ((c2 + u2) === 0) {
              // Try plain array payload with *_id shape
              const plainArray = [
                {
                  examination: examId,
                  student_id: parseInt(selectedStudent),
                  subject_id: parseInt(selectedSubject),
                  written_marks: writtenMarks,
                  mcq_marks: mcqMarks,
                  practical_marks: practicalMarks,
                  ca_marks: caMarks,
                  hw_marks: hwMarks
                }
              ];
              try {
                const res3 = await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, { examination: examId, school_id: id, results: plainArray });
                console.log('Plain array payload save response:', res3.data);
                const c3 = res3.data?.created ?? 0;
                const u3 = res3.data?.updated ?? 0;
                if ((c3 + u3) === 0) {
                  // Final attempt: include total_obtained for compatibility
                  const totalObtained = (writtenMarks || 0) + (mcqMarks || 0) + (practicalMarks || 0) + (caMarks || 0) + (hwMarks || 0);
                  const withTotal = [
                    {
                      examination: examId,
                      student_id: parseInt(selectedStudent),
                      subject_id: parseInt(selectedSubject),
                      written_marks: writtenMarks,
                      mcq_marks: mcqMarks,
                      practical_marks: practicalMarks,
                      ca_marks: caMarks,
                      hw_marks: hwMarks,
                      total_obtained: totalObtained
                    }
                  ];
                  const res4 = await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, { examination: examId, school_id: id, results: withTotal });
                  console.log('With total_obtained payload save response:', res4.data);
                  const c4 = res4.data?.created ?? 0;
                  const u4 = res4.data?.updated ?? 0;
                  if ((c4 + u4) === 0) {
                    // Absolute fallback: single-result create API
                    try {
                      const singlePayload = {
                        examination: examId,
                        student_id: parseInt(selectedStudent),
                        subject_id: parseInt(selectedSubject),
                        written_marks: writtenMarks,
                        mcq_marks: mcqMarks,
                        practical_marks: practicalMarks,
                        ca_marks: caMarks,
                        hw_marks: hwMarks,
                        total_obtained: totalObtained
                      };
                      const singleRes = await api.post(`/api/results/results/`, singlePayload);
                      console.log('Single create response:', singleRes.data);
                      toast.success('Result added successfully');
                      setSavingResult(false);
                      handleCloseAddResultsDialog();
                      loadResults(examId);
                      verifyPersistedResult(examId, selectedStudent, selectedSubject).then(() => {
                        window.location.assign(urlRedirect);
                      });
                      return singleRes;
                    } catch (singleErr) {
                      console.error('Single create error:', singleErr?.response?.data || singleErr);
                      const msg = typeof singleErr?.response?.data === 'string' ? singleErr.response.data : (singleErr?.response?.data?.detail || 'No details');
                      toast.error(`Failed to add result: ${msg}`);
                      setSavingResult(false);
                    }
                  } else {
                    toast.success('Result added successfully');
                    setSavingResult(false);
                    handleCloseAddResultsDialog();
                    loadResults(examId);
                    verifyPersistedResult(examId, selectedStudent, selectedSubject).then(() => {
                      window.location.assign(urlRedirect);
                    });
                  }
                  return res4;
                } else {
                  toast.success('Result added successfully');
                  setSavingResult(false);
                  handleCloseAddResultsDialog();
                  loadResults(examId);
                  verifyPersistedResult(examId, selectedStudent, selectedSubject).then(() => {
                    window.location.assign(urlRedirect);
                  });
                  return res3;
                }
              } catch (e3) {
                console.error('Plain array payload error:', e3?.response?.data || e3);
                throw e3;
              }
            } else {
              toast.success('Result added successfully');
              setSavingResult(false);
              handleCloseAddResultsDialog();
              loadResults(examId);
              verifyPersistedResult(examId, selectedStudent, selectedSubject).then(() => {
                window.location.assign(urlRedirect);
              });
              return res2;
            }
          });
        } else {
          toast.success('Result added successfully');
        }
        handleCloseAddResultsDialog();
        const examObjNow = examinations.find(ex => ex.id === examId) || null;
        const stuObj = students.find(s => s.id === parseInt(selectedStudent)) || { id: parseInt(selectedStudent), user: {} };
        const subjObj = subjects.find(s => s.id === parseInt(selectedSubject)) || { id: parseInt(selectedSubject), name: '' };
        const totalNow = writtenMarks + mcqMarks + practicalMarks;
        const newItem = {
          student: stuObj,
          subject: subjObj,
          written_marks: writtenMarks,
          mcq_marks: mcqMarks,
          practical_marks: practicalMarks,
          total_obtained: totalNow,
          examination: examObjNow || examId
        };
        setResults(prev => {
          const idx = prev.findIndex(r => (r.student?.id === stuObj.id || r.student === stuObj.id) && (r.subject?.id === subjObj.id || r.subject === subjObj.id));
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...newItem };
            return next;
          }
          return [newItem, ...prev];
        });
        loadResults(examId);
        verifyPersistedResult(examId, selectedStudent, selectedSubject).then(ok => {
          if (ok) {
            toast.success('Result added successfully');
          } else {
            toast.error('Result could not be verified on server. Please retry.');
          }
          window.location.assign(urlRedirect);
        });
      })
      .catch(err => {
        console.error('Error saving result:', err);
        if (err.response && err.response.data) {
          console.error('Server response:', err.response.data);
        }
        const serverMsg = typeof err.response?.data === 'string' ? err.response.data : (err.response?.data?.detail || '');
        const serverErrors = err.response?.data?.errors ? JSON.stringify(err.response.data.errors) : '';
        const msg = serverMsg || err.message || 'Failed to save result';
        toast.error(`Failed to save result: ${msg}${serverErrors ? ' | ' + serverErrors : ''}`);
        setSavingResult(false);
      })
      .catch(err => {
        const msg = (err?.response?.data?.detail) || 'অনুমতি নেই বা ইনপুট ব্যর্থ';
        toast.error(msg);
        setSavingResult(false);
      });
  };

  const handleExamChange = (e) => {
    const examId = e.target.value;
    if (examId) {
      setSelectedExam(examId);
      setTab0SubjectFilter('');
      loadResults(examId, selectedSectionMain);
    } else {
      setSelectedExam('');
      setResults([]);
      setOverallResults([]);
    }
  };

  const handleExportResults = () => {
    toast.info('Downloading results...');
    const base = api.defaults?.baseURL || (process.env.REACT_APP_API_URL || window.location.origin);
    const url = `${String(base).replace(/\/+$/,'')}/api/results/results/export_csv/?examination=${selectedExam}&school=${id}`;
    window.open(url, '_blank');
  };

  const handleExportOverall = () => {
    toast.info('Downloading overall results...');
    const base = api.defaults?.baseURL || (process.env.REACT_APP_API_URL || window.location.origin);
    const url = `${String(base).replace(/\/+$/,'')}/api/results/overall/export_csv/?examination=${selectedExam}&school=${id}`;
    window.open(url, '_blank');
  };

  const openBulkDialog = async () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!classes.length) {
      loadClasses();
    }
    setBulkDialogOpen(true);

    const currentExamObj = examinations.find(e => String(e.id) === String(selectedExam));
    const currentClassId = selectedClass || (currentExamObj ? getClassroomId(currentExamObj.classroom) : '');
    const classExams = currentClassId ? getExamsForClass(currentClassId) : examinations;
    const defaultExamId = selectedExam || (classExams.length > 0 ? classExams[0].id : '');

    let defaultSubjectId = '';
    if (currentClassId) {
      try {
        const cached = (await getCachedData(`subjects_${currentClassId}`)) || (await getCachedData('subjects'));
        if (cached && Array.isArray(cached) && cached.length > 0) {
          const filtered = cached.filter(s => String(s.classroom_id ?? s.classroom?.id ?? s.classroom ?? '') === String(currentClassId) || !s.classroom);
          if (filtered.length > 0) {
            setSubjects(filtered);
            setLoadingSubjects(false);
          }
        }
      } catch (_) {}
    }

    setBulkForm({
      classroom: currentClassId ? String(currentClassId) : '',
      section: selectedSectionMain ? [String(selectedSectionMain)] : null,
      subject: defaultSubjectId,
      exam: defaultExamId ? String(defaultExamId) : ''
    });
    setBulkYear(currentExamObj?.academic_year ? String(currentExamObj.academic_year) : String(new Date().getFullYear()));
    setBulkStudents([]);
    setBulkMarks({});

    if (currentClassId) {
      const initialSecs = selectedSectionMain ? [String(selectedSectionMain)] : [];
      loadSubjectsByClass(currentClassId, initialSecs);
      loadStudentsByClass(currentClassId, initialSecs);
      loadSectionsByClass(currentClassId);
    }
  };

  const closeBulkDialog = () => {
    flushAutoSave(); // Silently background sync cached marks
    setBulkDialogOpen(false);
    setBulkForm({ classroom: '', section: null, subject: '', exam: '' });
    setBulkStudents([]);
    setBulkMarks({});
    setBulkSaving(false);
  };

  useEffect(() => {
    // Only clear selectedExam if we HAVE examinations and the ID is truly missing from the valid list.
    // If examinations is empty, it might be loading or a temporary network failure, so we preserve the selection.
    if (selectedExam && examinations.length > 0) {
      const stillExists = examinations.some(ex => String(ex.id) === String(selectedExam));
      if (!stillExists) {
        setSelectedExam('');
      }
    }
  }, [examinations, selectedExam]);

  // Removed redundant examinations length check that caused flickering selection

  useEffect(() => {
    if (selectedClass && !selectedExam) {
      const list = getExamsForClass(selectedClass);
      if (list.length && selectedSectionMain) {
        setSelectedExam(list[0].id);
        loadResults(list[0].id, selectedSectionMain);
      }
    }
  }, [selectedClass, examinations, getExamsForClass, loadResults, selectedExam, selectedSectionMain]);
  useEffect(() => {
    setBulkStudents(students);
  }, [students]);

  useEffect(() => {
    // Auto-select exam for Single Add Form
    if (addResultsDialogOpen && selectedClass && !selectedExam) {
        const classExams = getExamsForClass(selectedClass);
        if (classExams.length > 0) {
            const major = classExams.find(isMajorExam);
            setSelectedExam(major ? major.id : classExams[0].id);
        }
    }
  }, [addResultsDialogOpen, examinations, selectedClass, selectedExam, getExamsForClass]);

  useEffect(() => {
    if (!bulkDialogOpen || !bulkForm.classroom) return;

    const cls = bulkForm.classroom;
    const exams = getExamsForClass(cls);
    if (!exams.length) return;

    const years = Array.from(new Set(exams.map(ex => getExamYear(ex)).filter(Boolean))).sort((a, b) => b - a);
    let updates = {};

    // 1. Year Update
    if (!bulkYear && years.length) {
      setBulkYear(String(years[0]));
      // Don't proceed to exam selection yet, wait for next cycle with bulkYear set
      return;
    }

    // 2. Filter exams by year
    const filtered = exams.filter(ex => {
      if (!bulkYear) return true;
      const yr = getExamYear(ex);
      return yr != null && String(yr) === String(bulkYear);
    });

    if (filtered.length > 0) {
      const isCurrentExamValid = bulkForm.exam && filtered.some(ex => String(ex.id) === String(bulkForm.exam));
      if (!bulkForm.exam || !isCurrentExamValid) {
        const priorityExam = filtered.find(ex => ex.exam_type === 'annual') || filtered.find(ex => ex.exam_type === 'half_yearly') || filtered.find(isMajorExam) || filtered[0];
        if (priorityExam && String(priorityExam.id) !== String(bulkForm.exam)) {
          updates.exam = priorityExam.id;
        }
      }
    }

    if (Object.keys(updates).length > 0) {
      setBulkForm(prev => ({ ...prev, ...updates }));
    }
  }, [bulkDialogOpen, bulkForm.classroom, examinations, bulkYear, bulkForm.exam, getExamsForClass]);

  const setBulkMark = useCallback((sid, field, value) => {
    const examObj = getExamById(bulkForm.exam || selectedExam);
    const subjectName = (subjects.find(s => s.id === parseInt(bulkForm.subject)) || {}).name;
    const max = getMaxForField(examObj, field, subjectName, bulkForm.classroom);
    let v = value === '' ? '' : parseFloat(value);
    if (v !== '') {
      if (!Number.isFinite(v)) v = 0;
      if (v < 0) v = 0;
      if (Number.isFinite(max)) v = Math.min(v, max);
    }
    // This row is now explicitly owned by the teacher. "Save all" must only
    // submit rows touched in this grid; untouched rows came from the server.
    bulkDirtyRowsRef.current.add(String(sid));
    setBulkMarks(prev => {
      const newMarksForStudent = { ...(prev[sid] || {}), [field]: v };
      const next = { ...prev, [sid]: newMarksForStudent };

      const examId = bulkForm.exam || selectedExam;
      const subId = bulkForm.subject;
      if (examId && subId) {
        const cacheKey = `${examId}_${subId}`;
        bulkMarksInMemoryRef.current[cacheKey] = next;
        try {
          localStorage.setItem(`cache_marks_${cacheKey}`, JSON.stringify(next));
        } catch(e) {}
      }

      queueAutoSave(examId, sid, subId, newMarksForStudent);

      return next;
    });
  }, [bulkForm.exam, selectedExam, bulkForm.subject, bulkForm.classroom, subjects, getExamById, getMaxForField, queueAutoSave]);

  const handleKeyDown = useCallback((e, studentId, field) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const examObj = getExamById(bulkForm.exam || selectedExam);
      const subjName = (subjects.find(sub => sub.id === parseInt(bulkForm.subject)) || {}).name;
      const wMax = getMaxForField(examObj, 'written', subjName, bulkForm.classroom);
      const mMax = getMaxForField(examObj, 'mcq', subjName, bulkForm.classroom);
      const pMax = getMaxForField(examObj, 'practical', subjName, bulkForm.classroom);

      const hasWritten = (wMax === undefined || wMax === null || wMax > 0) || (wMax === 0 && (mMax || 0) === 0 && (pMax || 0) === 0);
      const hasMcq = mMax !== undefined && mMax !== null && mMax > 0;
      const hasPractical = pMax !== undefined && pMax !== null && pMax > 0;

      const showWritten = markColumnFilter === 'written' || ((!markColumnFilter || markColumnFilter === 'all') && hasWritten);
      const showMcq = markColumnFilter === 'mcq' || ((!markColumnFilter || markColumnFilter === 'all') && hasMcq);
      const showPractical = markColumnFilter === 'practical' || ((!markColumnFilter || markColumnFilter === 'all') && hasPractical);
      const showCa = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'ca');
      const showCc = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'hw');

      const visibleFields = [];
      if (showWritten) visibleFields.push('written');
      if (showMcq) visibleFields.push('mcq');
      if (showPractical) visibleFields.push('practical');
      if (showCa) visibleFields.push('ca');
      if (showCc) visibleFields.push('hw');

      const fields = visibleFields.length > 0 ? visibleFields : ['written'];

      const currentIndex = bulkStudents.findIndex(s => s.id === studentId);
      const fieldIndex = fields.indexOf(field);

      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        if (e.key === 'Enter' && fieldIndex < fields.length - 1) {
          const nextField = fields[fieldIndex + 1];
          const input = document.querySelector(`input[data-student-id="${studentId}"][data-field="${nextField}"]`);
          if (input) { input.focus(); input.select(); return; }
        }
        if (currentIndex < bulkStudents.length - 1) {
          const nextStudentId = bulkStudents[currentIndex + 1].id;
          const targetField = e.key === 'Enter' ? fields[0] : field;
          const input = document.querySelector(`input[data-student-id="${nextStudentId}"][data-field="${targetField}"]`);
          if (input) { input.focus(); input.select(); return; }
        }
      } else if (e.key === 'ArrowUp') {
        if (currentIndex > 0) {
          const prevStudentId = bulkStudents[currentIndex - 1].id;
          const input = document.querySelector(`input[data-student-id="${prevStudentId}"][data-field="${field}"]`);
          if (input) { input.focus(); input.select(); }
        }
      }
    }
  }, [bulkStudents, markColumnFilter, bulkForm.exam, selectedExam, bulkForm.subject, bulkForm.classroom, subjects, getExamById, getMaxForField, enableAnnualResult]);

  const saveBulkMarks = async () => {
    const examId = parseInt(bulkForm.exam || selectedExam);
    const subjectId = parseInt(bulkForm.subject);
    const classroomId = parseInt(bulkForm.classroom);
    if (!examId || !subjectId || !classroomId) { toast.error('পরীক্ষা, শ্রেণি ও বিষয় নির্বাচন করুন'); return; }
    const examObj = examinations.find(ex => ex.id === examId);
    if (!examObj || getClassroomId(examObj.classroom) !== classroomId) { toast.error('নির্বাচিত পরীক্ষা ওই শ্রেণির নয়'); return; }
    
    // Assignment check for teachers removed as per request
    if (examObj && examObj.total_marks) {
      toast.info(`এই বাল্ক ইনপুটে হিসাব হবে মোট ${examObj.total_marks} ধরে`);
    }
    // Do not re-submit every value that was merely loaded from the database.
    // Those rows belong to this subject already; re-posting them used to copy
    // the previous subject's grid into the newly selected subject as well.
    const dirtyRows = bulkDirtyRowsRef.current;
    const rows = (bulkStudents || [])
      .filter(s => dirtyRows.has(String(s.id)))
      .map(s => ({ sid: s.id, m: bulkMarks[s.id] || {} }))
      .filter(r => r.m.written !== '' || r.m.mcq !== '' || r.m.practical !== '' || r.m.ca !== '' || r.m.hw !== '');
    if (rows.length === 0) { toast.info('কোনো পরিবর্তিত নম্বর নেই'); return; }
    setBulkSaving(true);
    const savingIds = rows.map(r => String(r.sid));
    // Rows edited while the request is in flight get re-added by setBulkMark
    // and remain dirty for the next save.
    savingIds.forEach(sid => bulkDirtyRowsRef.current.delete(sid));
    const payload = {
      examination: examId,
      school_id: id,
      is_admin: isSuperUser, // Add flag to indicate admin status
      results: rows.map(r => ({
        examination: examId,
        student_id: parseInt(r.sid),
        subject_id: subjectId,
        written_marks: (r.m.written !== '' && r.m.written !== undefined) ? r.m.written : null,
        mcq_marks: (r.m.mcq !== '' && r.m.mcq !== undefined) ? r.m.mcq : null,
        practical_marks: (r.m.practical !== '' && r.m.practical !== undefined) ? r.m.practical : null,
        ca_marks: (r.m.ca !== '' && r.m.ca !== undefined) ? r.m.ca : null,
        hw_marks: (r.m.hw !== '' && r.m.hw !== undefined) ? r.m.hw : null
      }))
    };
    try {
      await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, payload);
      // The rows just saved are now the server copy of THIS exact subject.
      // Remove their queued auto-save copies so closing the dialog does not
      // send them again (possibly after the user has already changed subject).
      savingIds.forEach(sid => { delete dirtyMarksBuffer.current[`${sid}-${subjectId}`]; });
      closeBulkDialog();
      loadResults(examId);
      toast.success('নম্বর সফলভাবে সংরক্ষণ করা হয়েছে');
    } catch (e) {
      // Keep the edited rows eligible for retry after a network/server error.
      savingIds.forEach(sid => bulkDirtyRowsRef.current.add(sid));
      console.error('Bulk save error:', e?.response?.data || e);
      const errMsg = e?.response?.data?.detail || JSON.stringify(e?.response?.data) || 'নম্বর সংরক্ষণ করতে ব্যর্থ হয়েছে';
      toast.error(errMsg);
    } finally {
      setBulkSaving(false);
    }
  };

  const isBanglaFirst = (name) => {
    const n = String(name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
    const lower = n.toLowerCase();
    if (lower.includes('বাংলাদেশ') || lower.includes('bangladesh')) return false;
    return !!(lower.includes('বাংলা প্রথম') || lower.includes('bangla first') || lower.includes('বাংলা-১') || lower.includes('1st'));
  };
  const isBanglaSecond = (name) => {
    const n = String(name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
    const lower = n.toLowerCase();
    if (lower.includes('বাংলাদেশ') || lower.includes('bangladesh')) return false;
    return !!(lower.includes('বাংলা দ্বিত') || lower.includes('bangla second') || lower.includes('বাংলা-২') || lower.includes('2nd'));
  };
  const isBanglaPaper = (name) => isBanglaFirst(name) || isBanglaSecond(name);

  // Rows are filtered/sorted once per data change instead of on every re-render,
  // so typing marks in the bulk dialog no longer re-sorts the whole results table.
  const tab0SubjectOptions = useMemo(
    () => Array.from(new Set(results.map(r => r.subject?.name || r.subject_name))).filter(Boolean),
    [results]
  );

  const tab0Rows = useMemo(() => {
    const rows = results.filter(r => !tab0SubjectFilter || (r.subject?.name || r.subject_name) === tab0SubjectFilter);
    const scoped = !selectedStudentMain ? rows : rows.filter(r => {
      const rStuId = typeof r.student === 'object' ? r.student?.id : r.student;
      return String(rStuId) === String(selectedStudentMain);
    });
    return scoped.sort((a, b) => compareRowsByRoll(a, b, studentsById));
  }, [results, tab0SubjectFilter, selectedStudentMain, studentsById]);

  const overallRows = useMemo(
    () => [...overallResults].sort((a, b) => compareRowsByRoll(a, b, studentsById)),
    [overallResults, studentsById]
  );

  return (
    <Box sx={{ p: 3, minHeight: '100vh' }}>
      {criticalError && (
        <Box sx={{ bgcolor: 'error.main', color: 'white', p: 2, mb: 2, borderRadius: 1, fontWeight: 'bold', position: 'fixed', top: 10, left: '50%', transform: 'translateX(-50%)', zIndex: 9999, boxShadow: 3, width: '90%', maxWidth: '800px' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle1">সিস্টেম ত্রুটি (Critical Error): {criticalError}</Typography>
            <IconButton size="small" color="inherit" onClick={() => setCriticalError(null)}><ClearIcon /></IconButton>
          </Stack>
        </Box>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Typography variant="h4">
          <AssessmentIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
          রেজাল্ট ও পরীক্ষা
        </Typography>

        <Box sx={{ flexGrow: 1, display: { xs: 'none', sm: 'flex' }, justifyContent: 'center', alignItems: 'center', gap: 2 }}>
          <Button
            id="bulk-marks-input-btn"
            variant="contained"
            color="secondary"
            onClick={openBulkDialog}
            sx={{ fontWeight: 'bold', px: 2 }}
          >
            মার্কস ইনপুট করুন
          </Button>

          <Button
            variant="contained"
            color="info"
            onClick={() => setAttendanceDialogOpen(true)}
            sx={{ fontWeight: 'bold', px: 2, color: 'white' }}
          >
            হাজিরা রিপোর্ট
          </Button>

          <Button
            variant="contained"
            color="primary"
            startIcon={<AddIcon />}
            onClick={handleOpenAddResultsDialog}
            sx={{ fontWeight: 'bold', px: 2 }}
          >
            ফলাফল তৈরি করুন
          </Button>
        </Box>

        <Stack direction="row" spacing={1} justifyContent={{ xs: 'center', sm: 'flex-end' }}>
          <Button
            variant="outlined"
            startIcon={<ArrowBackIcon />}
            onClick={() => navigate(-1)}
          >
            ব্যাক
          </Button>

          {/* Mobile buttons */}
          <Button
            variant="contained"
            color="secondary"
            size="small"
            onClick={openBulkDialog}
            sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
          >
            মার্কস ইনপুট
          </Button>
          <Button
            variant="contained"
            color="info"
            size="small"
            onClick={() => setAttendanceDialogOpen(true)}
            sx={{ display: { xs: 'inline-flex', sm: 'none' }, color: 'white' }}
          >
            হাজিরা
          </Button>
          <Button
            variant="contained"
            color="primary"
            size="small"
            onClick={handleOpenAddResultsDialog}
            sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
          >
            ফলাফল
          </Button>
        </Stack>
      </Stack>

      {/* Exam Selector */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
            <TextField
              select
              label="শ্রেণি নির্বাচন করুন"
              value={selectedClass}
              onChange={handleClassChange}
              sx={{ minWidth: 200 }}
              inputProps={{ autoComplete: 'off' }}
            >
              {filterClassroomsByYear(classes, summaryYear).map(classroom => (
                <MenuItem key={classroom.id} value={classroom.id}>
                  {classroom.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="সেকশন নির্বাচন করুন"
              value={selectedSectionMain}
              onChange={(e) => {
                const secId = e.target.value;
                setSelectedSectionMain(secId);
                setSelectedStudentMain('');
                loadStudentsByClass(selectedClass, secId);
                if (selectedExam) loadResults(selectedExam, secId);
              }}
              sx={{ minWidth: 200 }}
              disabled={!selectedClass}
              inputProps={{ autoComplete: 'off' }}
            >
              <MenuItem value="">নির্বাচন করুন</MenuItem>
              {filterSectionsByYear(sectionsMain, summaryYear).map(sec => (
                <MenuItem key={sec.id} value={sec.id}>{sec.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="পরীক্ষা নির্বাচন করুন"
              value={examinations.length ? selectedExam : ''}
              onChange={handleExamChange}
              sx={{ minWidth: 250 }}
              fullWidth
              inputProps={{ autoComplete: 'off' }}
            >
              {(selectedClass ? getExamsForClass(selectedClass) : examinations)
                .filter(isMajorExam)
                .map(exam => (
                  <MenuItem key={exam.id} value={exam.id}>
                    {(exam.name || 'বিষয়')} — {getExamTypeLabel(exam.exam_type)}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              select
              label="শিক্ষার্থী নির্বাচন করুন"
              value={selectedStudentMain}
              onChange={(e) => setSelectedStudentMain(e.target.value)}
              sx={{ minWidth: 220 }}
              disabled={!selectedClass}
              inputProps={{ autoComplete: 'off' }}
            >
              <MenuItem value="">সব শিক্ষার্থী</MenuItem>
              {students.map(stu => (
                <MenuItem key={stu.id} value={stu.id}>
                  {stu.roll_number ? `[রোল: ${stu.roll_number}] ` : ''}{stu.user?.first_name} {stu.user?.last_name}
                </MenuItem>
              ))}
            </TextField>
            
            <Button
                variant="contained"
                color="info"
                startIcon={<DownloadIcon />}
                onClick={handleDownloadClick}
                disabled={!selectedExam}
            >
                ডাউনলোড
            </Button>
            <Menu
                anchorEl={downloadAnchor}
                open={Boolean(downloadAnchor)}
                onClose={handleDownloadClose}
            >
                <MenuItem onClick={() => { handleExportResults(); handleDownloadClose(); }}>ফলাফল (CSV)</MenuItem>
                <MenuItem onClick={() => { handleExportOverall(); handleDownloadClose(); }}>গড় ফলাফল (CSV)</MenuItem>
            </Menu>

            <Button
                variant="contained"
                startIcon={<PrintIcon />}
                onClick={() => window.print()}
                disabled={!selectedExam}
            >
                প্রিন্ট
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <style>
        {`
          @media print {
            .no-print { display: none !important; }
          }
        `}
      </style>

      {examinations.length === 0 && (
        <EmptyState
          icon={AssessmentIcon}
          title="No examinations yet"
          message="Examinations and results will appear here once they are created in the system"
        />
      )}

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)}>
          <Tab label="বিষয় ভিত্তিক পরীক্ষার ফল" />
          <Tab label="সামগ্রিক ফলাফল" />
          <Tab label="পরিসংখ্যান" />
          <Tab label="Result Summary (Pass-Fail)" />
        </Tabs>
      </Box>

      {/* Tab 1: Subject-wise Results */}
      {tabValue === 0 && (
        <Box>
          <Stack direction="row" spacing={2} sx={{ mb: 2 }} className="no-print">
            <TextField
              select
              label="বিষয় ফিল্টার"
              value={tab0SubjectFilter}
              onChange={(e) => setTab0SubjectFilter(e.target.value)}
              sx={{ minWidth: 200 }}
              size="small"
              inputProps={{ autoComplete: 'off' }}
            >
              <MenuItem value="">সব বিষয়</MenuItem>
              {tab0SubjectOptions.map(name => (
                <MenuItem key={name} value={name}>{name}</MenuItem>
              ))}
            </TextField>
          </Stack>
          <SubjectWiseResultsTable
            rows={tab0Rows}
            studentsById={studentsById}
            mcqLabel={mcqLabel}
            enableAnnualResult={enableAnnualResult}
            onOpenEdit={handleOpenEdit}
            onOpenDelete={handleOpenDelete}
          />
        </Box>
      )}

      {/* Tab 2: Overall Results */}
      {tabValue === 1 && (
        <OverallResultsTable rows={overallRows} studentsById={studentsById} />
      )}

      {/* Tab 3: Statistics */}
      {tabValue === 2 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Pass Rate</Typography>
                <Typography variant="h3" color="primary">
                  {overallResults.length > 0 
                    ? Math.round((overallResults.filter(r => isPassed(r)).length / overallResults.length) * 100)
                    : 0}%
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {overallResults.filter(r => isPassed(r)).length} / {overallResults.length} students passed
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid size={{ xs: 12, md: 4 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Average CGPA</Typography>
                <Typography variant="h3" color="secondary">
                  {overallResults.length > 0
                    ? (overallResults.reduce((sum, r) => sum + parseFloat(r.cgpa), 0) / overallResults.length).toFixed(2)
                    : '0.00'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Across all students
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid size={{ xs: 12, md: 4 }}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>Top Performer</Typography>
                <Typography variant="h3" color="success.main">
                  {overallResults[0]?.cgpa || '0.00'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {overallResults[0] 
                    ? `${overallResults[0].student.user?.first_name || ''} ${overallResults[0].student.user?.last_name || ''}`.trim()
                    : 'N/A'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Tab 4: Result Summary */}
      {tabValue === 3 && (
        <Card sx={{ p: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2, flexWrap: 'wrap' }}>
            <TextField
              select
              label="Exam Type"
              value={summaryExamType}
              onChange={(e) => setSummaryExamType(e.target.value)}
              sx={{ minWidth: 220 }}
              inputProps={{ autoComplete: 'off' }}
            >
              {EXAM_TYPES.map(t => (
                <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Year"
              value={summaryYear}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setSummaryYear(Number.isNaN(v) ? '' : v);
              }}
              type="number"
              sx={{ width: 140 }}
              inputProps={{ autoComplete: 'off' }}
            />
            <Button
              variant="contained"
              onClick={async () => {
                setSummaryLoading(true);
                try {
                  const clsRes = await scopedGet('/api/academics/classrooms/', id, {}, { timeout: 20000 });
                  const clsArr = Array.isArray(clsRes.data) ? clsRes.data : (clsRes.data?.results || []);
                  const allRows = [];
                  for (const classroom of clsArr) {
                    const secRes = await scopedGet('/api/academics/sections/', id, { classroom: classroom.id }, { timeout: 20000 });
                    const secArr = Array.isArray(secRes.data) ? secRes.data : (secRes.data?.results || []);
                    const exRes = await scopedGet('/api/results/examinations/', id, { classroom: classroom.id, page_size: 100 }, { timeout: 20000 });
                    const exArr = Array.isArray(exRes.data) ? exRes.data : (exRes.data?.results || []);
                    const targetYear = parseInt(summaryYear, 10);
                    let exam = exArr.find(e => (String(e.exam_type || '').toLowerCase() === String(summaryExamType).toLowerCase()) && (parseInt(e.academic_year || e.year, 10) === targetYear));
                    if (!exam && exArr.length > 0) {
                      const sorted = [...exArr].sort((a, b) => (parseInt(b.academic_year || b.year, 10) || 0) - (parseInt(a.academic_year || a.year, 10) || 0));
                      exam = sorted[0];
                    }
                    for (const section of secArr) {
                      const stuRes = await scopedGet('/api/academics/students/', id, { classroom: classroom.id, section: section.id }, { timeout: 30000 });
                      const studentsArr = Array.isArray(stuRes.data) ? stuRes.data : (stuRes.data?.results || []);
                      let resultsArr = [];
                      if (exam) {
                        const rRes = await scopedGet('/api/results/results/', id, { examination: exam.id, page_size: 2000 }, { timeout: 30000 });
                        resultsArr = Array.isArray(rRes.data) ? rRes.data : (rRes.data?.results || []);
                      }
                      const byStudent = new Map();
                      for (const r of resultsArr) {
                        const sid = typeof r.student === 'object' ? r.student?.id : r.student;
                        if (!sid) continue;
                        if (!byStudent.has(sid)) byStudent.set(sid, []);
                        byStudent.get(sid).push(r);
                      }
                      const totalStudents = studentsArr.length;
                      let present = 0;
                      let passed = 0;
                      let failed = 0;
                      let absent = 0;
                      for (const stu of studentsArr) {
                        const sid = stu.id;
                        const list = byStudent.get(sid) || [];
                        if (!list.length) {
                          absent += 1;
                          continue;
                        }
                        present += 1;

                        const clsName = String(classroom.name || '').toLowerCase();
                        const is910 = /নবম|দশম|\b9\b|\b10\b|\bnine\b|\bten\b|\bix\b|\bx\b|class\s*9|class\s*10|৯ম|১০ম/i.test(clsName);

                        let anyFail = list.some(it => {
                          const w = parseFloat(it.written_marks) || 0;
                          const m = parseFloat(it.mcq_marks) || 0;
                          const p = parseFloat(it.practical_marks) || 0;
                          const obtained = w + m + p;
                          const sname = it.subject?.name || it.subject_name || '';

                          // If it's a co-curricular subject, don't count as fail for summary usually,
                          // but let's stick to server grade if available, or just check 'F'
                          if (it.grade === 'F') return true;

                          if (is910) {
                              const spec = getSubjectMaximaForClass(sname, classroom.id);
                              const totPossible = spec.written + spec.mcq + spec.practical || 100;
                              // পাস/ফেল শুধু মোট নম্বরের ৩৩% দিয়েই নির্ধারিত হয় (অংশভিত্তিক শর্ত বাদ)।
                              return obtained < Math.round(totPossible * 0.33 - 0.5);
                          } else {
                              const spec = getSubjectMaximaForClass(sname, classroom.id);
                              const totPossible = spec.written + spec.mcq + spec.practical || 100;
                              return obtained < Math.round(totPossible * 0.33 - 0.5);
                          }
                        });

                        // Combined pass logic for Bangla
                        try {
                          if (is910) {
                            const banglaResults = list.filter(r => isBanglaPaper(r.subject?.name || r.subject_name));
                            if (banglaResults.length > 0) {
                              const passMarks = parseFloat(exam.pass_marks) || 33;
                              const banglaTotal = banglaResults.reduce((s, r) => s + (parseFloat(r.written_marks)||0) + (parseFloat(r.mcq_marks)||0) + (parseFloat(r.practical_marks)||0), 0);

                              // Simplified combined pass: total 66 out of 200 (or equivalent)
                              const combinedPass = banglaTotal >= (passMarks * (banglaResults.length === 1 ? 1 : 2));

                              if (combinedPass) {
                                // Re-evaluate anyFail ignoring Bangla if combined pass is achieved
                                anyFail = list.some(it => {
                                  const nm = it.subject?.name || it.subject_name || '';
                                  if (isBanglaPaper(nm)) return false;

                                  const w = parseFloat(it.written_marks) || 0;
                                  const m = parseFloat(it.mcq_marks) || 0;
                                  const p = parseFloat(it.practical_marks) || 0;
                                  const obtained = w + m + p;

                                  const spec = getSubjectMaximaForClass(nm, classroom.id);
                                  const totPossible = spec.written + spec.mcq + spec.practical || 100;

                                  // পাস/ফেল শুধু মোট নম্বরের ৩৩% দিয়েই নির্ধারিত হয় (অংশভিত্তিক শর্ত বাদ)।
                                  return obtained < Math.round(totPossible * 0.33 - 0.5);
                                });
                              }
                            }
                          }
                        } catch (_) {}

                        if (anyFail) failed += 1; else passed += 1;
                      }
                      allRows.push({
                        classroom: classroom.name,
                        section: section.name,
                        total: totalStudents,
                        present,
                        passed,
                        failed,
                        absent
                      });
                    }
                  }
                  setSummaryRows(allRows);
                } catch (e) {
                  setSummaryRows([]);
                } finally {
                  setSummaryLoading(false);
                }
              }}
              disabled={summaryLoading}
            >
              {summaryLoading ? 'Loading…' : 'Generate Summary'}
            </Button>
          </Stack>
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: 'primary.main' }}>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>Class</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>Section</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Total</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Present</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Passed</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Failed</TableCell>
                  <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">Absent</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summaryRows.map((row, idx) => (
                  <TableRow key={`${row.classroom}-${row.section}-${idx}`}>
                    <TableCell>{row.classroom}</TableCell>
                    <TableCell>{row.section}</TableCell>
                    <TableCell align="center">{row.total}</TableCell>
                    <TableCell align="center">{row.present}</TableCell>
                    <TableCell align="center">{row.passed}</TableCell>
                    <TableCell align="center">{row.failed}</TableCell>
                    <TableCell align="center">{row.absent}</TableCell>
                  </TableRow>
                ))}
                {summaryRows.length > 0 && (
                  <TableRow sx={{ bgcolor: 'secondary.light' }}>
                    <TableCell colSpan={2}><strong>Total</strong></TableCell>
                    <TableCell align="center"><strong>{summaryRows.reduce((s, r) => s + r.total, 0)}</strong></TableCell>
                    <TableCell align="center"><strong>{summaryRows.reduce((s, r) => s + r.present, 0)}</strong></TableCell>
                    <TableCell align="center"><strong>{summaryRows.reduce((s, r) => s + r.passed, 0)}</strong></TableCell>
                    <TableCell align="center"><strong>{summaryRows.reduce((s, r) => s + r.failed, 0)}</strong></TableCell>
                    <TableCell align="center"><strong>{summaryRows.reduce((s, r) => s + r.absent, 0)}</strong></TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
      {/* Add Results Dialog */}
      <Dialog
        open={addResultsDialogOpen}
        onClose={handleCloseAddResultsDialog}
        maxWidth="md"
        fullWidth
        scroll="paper"
      >
        <DialogTitle sx={{ bgcolor: 'primary.main', color: 'white', py: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="h6">নতুন ফলাফল যোগ করুন</Typography>
              {isAutoSaving && <Chip label="সংরক্ষণ হচ্ছে..." size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white', height: 20, fontSize: '0.65rem' }} />}
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                color="success"
                size="small"
                onClick={handleSaveResult}
                disabled={savingResult || !selectedClass || !selectedStudent || !selectedSubject || !selectedExam}
                sx={{ fontWeight: 'bold' }}
              >
                {savingResult ? <CircularProgress size={16} color="inherit" /> : 'সেভ'}
              </Button>
              <Button
                variant="contained"
                color="secondary"
                size="small"
                onClick={async () => {
                  if (!selectedExam || !selectedClass || !selectedStudent) { toast.error('পরীক্ষা, শ্রেণি ও শিক্ষার্থী নির্বাচন করুন'); return; }
                  const examId = parseInt(selectedExam);
                  try {
                    setSavingResult(true);
                    const rows = subjects.map(s => {
                      const m = multiSubjectMarks[s.id] || { written: '', mcq: '', practical: '' };
                      return {
                        examination: examId,
                        student_id: parseInt(selectedStudent),
                        subject_id: s.id,
                        written_marks: m.written !== '' ? parseFloat(m.written) : null,
                        mcq_marks: m.mcq !== '' ? parseFloat(m.mcq) : null,
                        practical_marks: m.practical !== '' ? parseFloat(m.practical) : null
                      };
                    }).filter(r => {
                      const m = multiSubjectMarks[r.subject_id];
                      return m && (m.written !== '' || m.mcq !== '' || m.practical !== '');
                    });
                    if (rows.length === 0) { toast.info('কোনো বিষয়ের নম্বর প্রদান করা হয়নি'); setSavingResult(false); return; }
                    const payload = { examination: examId, school_id: id, results: rows };
                    await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, payload);
                    toast.success('সব বিষয়ের ফলাফল সংরক্ষণ হয়েছে');
                    handleCloseAddResultsDialog();
                    loadResults(examId);
                  } catch (e) {
                    console.error('Save all subjects error:', e?.response?.data || e);
                    toast.error('সব বিষয়ের ফলাফল সংরক্ষণ ব্যর্থ');
                  } finally {
                    setSavingResult(false);
                  }
                }}
                disabled={savingResult || !selectedClass || !selectedStudent || !subjects.length || !selectedExam}
                sx={{ fontWeight: 'bold' }}
              >
                {savingResult ? <CircularProgress size={16} color="inherit" /> : 'সব সেভ'}
              </Button>
            </Stack>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ overflowY: 'auto' }}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            {/* Class Selection */}
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth>
                <InputLabel>শ্রেণি নির্বাচন করুন</InputLabel>
                <Select
                  value={selectedClass}
                  onChange={handleClassChange}
                  label="শ্রেণি নির্বাচন করুন"
                  disabled={loadingClasses}
                >
                  {filterClassroomsByYear(classes, summaryYear).map(classroom => (
                    <MenuItem key={classroom.id} value={classroom.id}>
                      {classroom.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth>
                <InputLabel>সেকশন নির্বাচন করুন</InputLabel>
                <Select
                  multiple
                  value={selectedSectionAdd || []}
                  onChange={(e) => {
                    const value = e.target.value;
                    // If "সব সেকশন" (empty string) was clicked, clear selection to show all
                    if (value.includes("")) {
                      setSelectedSectionAdd([]);
                      if (selectedClass) {
                        loadStudentsByClass(selectedClass, []);
                        loadSubjectsByClass(selectedClass, []);
                      }
                      return;
                    }
                    setSelectedSectionAdd(value);
                    if (selectedClass) {
                      loadStudentsByClass(selectedClass, value);
                      loadSubjectsByClass(selectedClass, value);
                    }
                  }}
                  renderValue={(selected) => {
                    if (selected.length === 0) return 'সব সেকশন (All)';
                    return selected.map(id => sectionsForAdd.find(s => String(s.id) === String(id))?.name).filter(Boolean).join(', ');
                  }}
                  label="সেকশন নির্বাচন করুন"
                  disabled={!selectedClass}
                >
                  {filterSectionsByYear(sectionsForAdd, summaryYear).map(sec => (
                    <MenuItem key={sec.id} value={sec.id}>
                      <Checkbox checked={(selectedSectionAdd || []).indexOf(sec.id) > -1} />
                      <ListItemText primary={sec.name} />
                    </MenuItem>
                  ))}
                  <MenuItem value="">সব সেকশন (রিসেট)</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* Examination Selection */
            }
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth>
                <InputLabel>পরীক্ষা নির্বাচন করুন</InputLabel>
                <Select
                  value={getExamsForClass(selectedClass).length ? selectedExam : ''}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setSelectedExam(Number.isNaN(v) ? '' : v);
                  }}
                  label="পরীক্ষা নির্বাচন করুন"
                >
                  {getExamsForClass(selectedClass)
                    .map(exam => (
                      <MenuItem key={exam.id} value={exam.id}>
                        {`${exam.name} (${getExamTypeLabel(exam.exam_type)}) — মোট: ${exam.total_marks}`}
                      </MenuItem>
                    ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Student Selection */}
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth>
                <Autocomplete
                  options={students}
                  getOptionLabel={(student) => 
                    `${student.user?.first_name || ''} ${student.user?.last_name || ''} (${student.roll_number || 'No Roll'})`
                  }
                  value={students.find(s => s.id === selectedStudent) || null}
                  onChange={(event, newValue) => {
                    setSelectedStudent(newValue?.id || '');
                  }}
                  inputValue={studentSearchTerm}
                  onInputChange={(event, newInputValue) => {
                    setStudentSearchTerm(newInputValue);
                  }}
                  disabled={!selectedClass || loadingStudents}
                  loading={loadingStudents}
                  noOptionsText="কোন শিক্ষার্থী পাওয়া যায়নি"
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="শিক্ষার্থী নির্বাচন করুন"
                      variant="outlined"
                      placeholder="নাম বা রোল নম্বর লিখুন..."
                      autoComplete="off"
                      InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                          <>
                            {loadingStudents ? <CircularProgress color="inherit" size={20} /> : null}
                            {studentSearchTerm && (
                              <IconButton
                                size="small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStudentSearchTerm('');
                                }}
                              >
                                <ClearIcon fontSize="small" />
                              </IconButton>
                            )}
                            {params.InputProps.endAdornment}
                          </>
                        ),
                      }}
                    />
                  )}
                  filterOptions={(options, { inputValue }) => {
                    if (!inputValue) return options;
                    const searchTerm = inputValue.toLowerCase();
                    return options.filter(option => {
                      const fullName = `${option.user?.first_name || ''} ${option.user?.last_name || ''}`.toLowerCase();
                      const rollNumber = option.roll_number?.toLowerCase() || '';
                      return fullName.includes(searchTerm) || rollNumber.includes(searchTerm);
                    });
                  }}
                  renderOption={(props, student) => (
                    <li {...props}>
                      <div>
                        <div>{student.user?.first_name} {student.user?.last_name}</div>
                        <div style={{ fontSize: '0.8em', color: '#666' }}>
                          রোল: {student.roll_number || 'N/A'}
                        </div>
                      </div>
                    </li>
                  )}
                  fullWidth
                />
              </FormControl>
            </Grid>

            {/* Subject Selection */}
            <Grid size={{ xs: 12, md: 6 }}>
              <FormControl fullWidth>
                <InputLabel>বিষয় নির্বাচন করুন *</InputLabel>
                <Select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  label="বিষয় নির্বাচন করুন *"
                  disabled={!selectedClass || loadingSubjects}
                >
                  {subjects.map(subject => {
                    const isOptional = String(subject.id) === String(students.find(s => s.id === selectedStudent)?.optional_subject?.id || students.find(s => s.id === selectedStudent)?.optional_subject);
                    return (
                      <MenuItem key={subject.id} value={subject.id}>
                        {subject.name} (ID: {subject.id}) {isOptional ? '(৪র্থ বিষয়)' : ''}
                      </MenuItem>
                    );
                  })}
                </Select>
                {loadingSubjects && <CircularProgress size={24} sx={{ ml: 1 }} />}
              </FormControl>
            </Grid>

            {/* Marks Entry */}
            <Grid size={{ xs: 12 }}>
              <Typography variant="h6" gutterBottom>নম্বর প্রদান করুন</Typography>
            </Grid>
            
            <Grid size={{ xs: 12, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                label="লিখিত নম্বর"
                type="number"
                fullWidth
                value={marks.written}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleMarksChange('written', e.target.value)}
                placeholder={String(getMaxForField(getExamById(selectedExam), 'written', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? '')}
                autoComplete="off"
                InputProps={{ autoComplete: 'off', inputProps: { min: 0, max: getMaxForField(getExamById(selectedExam), 'written', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? undefined } }}
              />
            </Grid>
            
            <Grid size={{ xs: 12, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                label="এমসিকিউ নম্বর"
                type="number"
                fullWidth
                value={marks.mcq}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleMarksChange('mcq', e.target.value)}
                placeholder={String(getMaxForField(getExamById(selectedExam), 'mcq', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? '')}
                autoComplete="off"
                InputProps={{ autoComplete: 'off', inputProps: { min: 0, max: getMaxForField(getExamById(selectedExam), 'mcq', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? undefined } }}
                disabled={(() => {
                  const sname = String((subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name || '').toLowerCase();
                  const isEng = sname.includes('english') || sname.includes('ইংরেজি') || sname.includes('ইংরেজী');
                  if (isPrimaryClass) return false;
                  return isEng;
                })()}
              />
            </Grid>
            
            <Grid size={{ xs: 12, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                label="প্র্যাকটিক্যাল নম্বর"
                type="number"
                fullWidth
                value={marks.practical}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleMarksChange('practical', e.target.value)}
                placeholder={String(getMaxForField(getExamById(selectedExam), 'practical', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? '')}
                autoComplete="off"
                InputProps={{ autoComplete: 'off', inputProps: { min: 0, max: getMaxForField(getExamById(selectedExam), 'practical', (subjects.find(s => s.id === parseInt(selectedSubject)) || {}).name) ?? undefined } }}
              />
            </Grid>

            {enableAnnualResult && (
              <>
                <Grid size={{ xs: 12, sm: 2.4 }}>
                  <TextField
                    label="CA নম্বর"
                    type="number"
                    fullWidth
                    value={marks.ca}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleMarksChange('ca', e.target.value)}
                    placeholder="20"
                    autoComplete="off"
                    InputProps={{ autoComplete: 'off', inputProps: { min: 0 } }}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 2.4 }}>
                  <TextField
                    label="CC নম্বর"
                    type="number"
                    fullWidth
                    value={marks.hw}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleMarksChange('hw', e.target.value)}
                    placeholder="10"
                    autoComplete="off"
                    InputProps={{ autoComplete: 'off', inputProps: { min: 0 } }}
                  />
                </Grid>
              </>
            )}

            {/* Calculated Grade */}
            <Grid size={{ xs: 12 }}>
              <Card sx={{ bgcolor: 'background.default', p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="body1">মোট নম্বর: <strong>{(parseFloat(marks.written) || 0) + (parseFloat(marks.mcq) || 0) + (parseFloat(marks.practical) || 0) + (parseFloat(marks.ca) || 0) + (parseFloat(marks.hw) || 0)}</strong></Typography>
                  {(() => { const examObj = examinations.find(ex => ex.id === parseInt(selectedExam)); return (
                    <Typography variant="body2" color="text.secondary">বর্তমান পরীক্ষা: মোট {(((parseFloat(examObj?.written_max) || 0) + (parseFloat(examObj?.mcq_max) || 0) + (parseFloat(examObj?.practical_max) || 0)) || examObj?.total_marks) ?? '—'}, পাশ {examObj?.pass_marks ?? '—'}</Typography>
                  ); })()}
                  <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="body1" component="span">হিসাবকৃত গ্রেড:</Typography>
                  {(() => { const s = getGradeStyle(calculatedGrade); return (
                    <Chip label={calculatedGrade || 'N/A'} size="small" sx={{ bgcolor: s.bg, color: s.fg, fontWeight: 'bold' }} />
                  ); })()}
                </Stack>
                </Stack>
              </Card>
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant="h6" gutterBottom>সব বিষয়ের জন্য নম্বর দিন</Typography>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'secondary.main' }}>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }}>বিষয়</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">লিখিত</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">{mcqLabel}</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">প্র্যাকটিক্যাল</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">CA</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">CC</TableCell>
                      <TableCell sx={{ color: 'white', fontWeight: 'bold' }} align="center">মোট</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {subjects.map(subject => {
                      const m = multiSubjectMarks[subject.id] || { written: '', mcq: '', practical: '', ca: '', hw: '' };
                      const total = (parseFloat(m.written) || 0) + (parseFloat(m.mcq) || 0) + (parseFloat(m.practical) || 0) + (parseFloat(m.ca) || 0) + (parseFloat(m.hw) || 0);
                      return (
                        <TableRow key={subject.id}>
                          <TableCell>{subject.name}</TableCell>
                          <TableCell align="center">
                            <TextField type="number" size="small" value={m.written} onFocus={(e) => e.target.select()} onChange={(e) => setMultiSubjectMark(subject.id, 'written', e.target.value)} placeholder={String(getMaxForField(getExamById(selectedExam), 'written', subject.name) ?? '')} autoComplete="off" inputProps={{ min: 0, max: getMaxForField(getExamById(selectedExam), 'written', subject.name) ?? undefined, autoComplete: 'off' }} />
                          </TableCell>
                          <TableCell align="center">
                            <TextField
                              type="number" size="small" value={m.mcq}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => setMultiSubjectMark(subject.id, 'mcq', e.target.value)}
                              placeholder={String(getMaxForField(getExamById(selectedExam), 'mcq', subject.name) ?? '')}
                              autoComplete="off"
                              inputProps={{ min: 0, max: getMaxForField(getExamById(selectedExam), 'mcq', subject.name) ?? undefined, autoComplete: 'off' }}
                              disabled={(() => {
                                const sname = String(subject.name || '').toLowerCase();
                                const isEng = sname.includes('english') || sname.includes('ইংরেজি') || sname.includes('ইংরেজী');
                                if (isPrimaryClass) return false;
                                return isEng;
                              })()}
                            />
                          </TableCell>
                          <TableCell align="center">
                            <TextField type="number" size="small" value={m.practical} onFocus={(e) => e.target.select()} onChange={(e) => setMultiSubjectMark(subject.id, 'practical', e.target.value)} placeholder={String(getMaxForField(getExamById(selectedExam), 'practical', subject.name) ?? '')} autoComplete="off" inputProps={{ min: 0, max: getMaxForField(getExamById(selectedExam), 'practical', subject.name) ?? undefined, autoComplete: 'off' }} />
                          </TableCell>
                          <TableCell align="center">
                            <TextField type="number" size="small" value={m.ca} onFocus={(e) => e.target.select()} onChange={(e) => setMultiSubjectMark(subject.id, 'ca', e.target.value)} placeholder="CA" autoComplete="off" inputProps={{ min: 0, autoComplete: 'off' }} />
                          </TableCell>
                          <TableCell align="center">
                            <TextField type="number" size="small" value={m.hw} onFocus={(e) => e.target.select()} onChange={(e) => setMultiSubjectMark(subject.id, 'hw', e.target.value)} placeholder="CC" autoComplete="off" inputProps={{ min: 0, autoComplete: 'off' }} />
                          </TableCell>
                          <TableCell align="center"><strong>{total}</strong></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: 'grey.50', borderTop: '1px solid #e0e0e0', flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={handleCloseAddResultsDialog} variant="outlined">বাতিল</Button>
          <Button 
            onClick={handleSaveResult} 
            variant="contained" 
            color="primary"
            disabled={savingResult || !selectedClass || !selectedStudent || !selectedSubject || !selectedExam}
          >
            {savingResult ? <CircularProgress size={24} color="inherit" /> : 'সংরক্ষণ করুন'}
          </Button>
          <Button
            onClick={async () => {
              if (!selectedExam || !selectedClass || !selectedStudent) { toast.error('পরীক্ষা, শ্রেণি ও শিক্ষার্থী নির্বাচন করুন'); return; }
              const examId = parseInt(selectedExam);
              const examObjForRedirect = examinations.find(ex => ex.id === examId) || null;
              const clsIdRedirect = String(selectedClass);
              const stuIdRedirect = String(selectedStudent);
              const secIdRedirect = String(selectedSectionAdd || '');
              const examTypeRedirect = String(examObjForRedirect?.exam_type || 'annual');
              const urlRedirect = `/school/${id}/result-card?classroom=${encodeURIComponent(clsIdRedirect)}&student=${encodeURIComponent(stuIdRedirect)}&exam_type=${encodeURIComponent(examTypeRedirect)}${secIdRedirect ? `&section=${encodeURIComponent(secIdRedirect)}` : ''}&exam=${encodeURIComponent(String(examId))}&auto=1`;
              try {
                setSavingResult(true);
                const rows = subjects.map(s => {
                  const m = multiSubjectMarks[s.id] || { written: '', mcq: '', practical: '' };
                  return {
                    examination: examId,
                    student_id: parseInt(selectedStudent),
                    subject_id: s.id,
                    written_marks: m.written !== '' ? parseFloat(m.written) : null,
                    mcq_marks: m.mcq !== '' ? parseFloat(m.mcq) : null,
                    practical_marks: m.practical !== '' ? parseFloat(m.practical) : null
                  };
                }).filter(r => {
                    const m = multiSubjectMarks[r.subject_id];
                    return m && (m.written !== '' || m.mcq !== '' || m.practical !== '');
                });
                if (rows.length === 0) { toast.info('কোনো বিষয়ের নম্বর প্রদান করা হয়নি'); setSavingResult(false); return; }
                const payload = { examination: examId, school_id: id, results: rows };
                await api.post(`/api/results/examinations/${examId}/bulk_results/?school=${id}`, payload);
                toast.success('সব বিষয়ের ফলাফল সংরক্ষণ হয়েছে');
                handleCloseAddResultsDialog();
                loadResults(examId);
                window.location.assign(urlRedirect);
              } catch (e) {
                console.error('Save all subjects error:', e?.response?.data || e);
                toast.error('সব বিষয়ের ফলাফল সংরক্ষণ ব্যর্থ');
              } finally {
                setSavingResult(false);
              }
            }}
            variant="contained"
            color="secondary"
            disabled={savingResult || !selectedClass || !selectedStudent || !subjects.length || !selectedExam}
          >
            {savingResult ? <CircularProgress size={24} /> : 'সব বিষয় সংরক্ষণ করুন'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Result Dialog */}
      <Dialog open={editDialogOpen} onClose={handleCloseEdit} maxWidth="sm" fullWidth scroll="paper">
        <DialogTitle sx={{ bgcolor: 'secondary.main', color: 'white', py: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">ফলাফল সম্পাদনা</Typography>
            <Button
              variant="contained"
              color="success"
              size="small"
              onClick={handleSaveEdit}
              disabled={savingEdit}
              sx={{ fontWeight: 'bold' }}
            >
              {savingEdit ? <CircularProgress size={16} color="inherit" /> : 'আপডেট'}
            </Button>
          </Stack>
        </DialogTitle>
        <DialogContent sx={{ overflowY: 'auto' }}>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid size={{ xs: 6, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                type="number"
                label="লিখিত"
                value={editMarks.written}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleEditMarksChange('written', e.target.value)}
                fullWidth
                inputProps={{ min: 0, autoComplete: 'off' }}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                type="number"
                label="এমসিকিউ"
                value={editMarks.mcq}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleEditMarksChange('mcq', e.target.value)}
                fullWidth
                inputProps={{ min: 0, autoComplete: 'off' }}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: enableAnnualResult ? 2.4 : 4 }}>
              <TextField
                type="number"
                label="প্র্যাকটিক্যাল"
                value={editMarks.practical}
                onFocus={(e) => e.target.select()}
                onChange={(e) => handleEditMarksChange('practical', e.target.value)}
                fullWidth
                inputProps={{ min: 0, autoComplete: 'off' }}
              />
            </Grid>
            {enableAnnualResult && (
              <>
                <Grid size={{ xs: 6, sm: 2.4 }}>
                  <TextField
                    type="number"
                    label="CA"
                    value={editMarks.ca}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleEditMarksChange('ca', e.target.value)}
                    fullWidth
                    inputProps={{ min: 0, autoComplete: 'off' }}
                  />
                </Grid>
                <Grid size={{ xs: 6, sm: 2.4 }}>
                  <TextField
                    type="number"
                    label="CC"
                    value={editMarks.hw}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => handleEditMarksChange('hw', e.target.value)}
                    fullWidth
                    inputProps={{ min: 0, autoComplete: 'off' }}
                  />
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseEdit}>বাতিল</Button>
          <Button onClick={handleSaveEdit} variant="contained" disabled={savingEdit}>
            {savingEdit ? 'আপডেট হচ্ছে...' : 'আপডেট করুন'}
          </Button>
        </DialogActions>
      </Dialog>

      <AttendanceReportDialog
        open={attendanceDialogOpen}
        onClose={() => setAttendanceDialogOpen(false)}
        classes={classes}
        schoolId={id}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteDialog.open}
        onClose={() => setDeleteDialog({ open: false, item: null })}
        onConfirm={handleConfirmDelete}
        title="ফলাফল মুছুন"
        message={`আপনি কি নিশ্চিত আপনি "${deleteDialog.item?.subject?.name || 'Subject'}" (${deleteDialog.item?.student?.user?.first_name || ''} ${deleteDialog.item?.student?.user?.last_name || ''}) ফলাফলটি মুছে ফেলতে চান?`}
      />

      <InputGuidance
        steps={[]}
        activeStep={-1}
        onStepComplete={() => {}}
      />

      <Dialog
        open={bulkDialogOpen}
        onClose={closeBulkDialog}
        maxWidth="lg"
        fullWidth
        scroll="paper"
        PaperProps={{
          sx: {
            minHeight: '80vh',
            maxHeight: '95vh'
          }
        }}
      >
        <DialogTitle sx={{ bgcolor: 'secondary.main', color: 'white', py: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="h6">মার্কস ইনপুট করুন (বাল্ক)</Typography>
              {isAutoSaving && <Chip label="সংরক্ষণ হচ্ছে..." size="small" sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'white', height: 20, fontSize: '0.65rem' }} />}
            </Stack>
            <Button
              variant="contained"
              color="success"
              onClick={saveBulkMarks}
              disabled={bulkSaving || !bulkForm.classroom || !bulkForm.subject || !bulkForm.exam}
              sx={{ fontWeight: 'bold' }}
            >
              {bulkSaving ? <CircularProgress size={20} color="inherit" /> : 'উপরে সেভ করুন'}
            </Button>
          </Stack>
        </DialogTitle>
        <DialogContent
          ref={bulkDialogContentRef}
          onScroll={handleBulkScroll}
          sx={{ p: 2, overflowY: 'auto' }}
        >
          <Grid container spacing={1.5} sx={{ mt: 0.5, mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 2.2 }}>
              <FormControl id="bulk-class-select" fullWidth size="small">
                <InputLabel>শ্রেণি</InputLabel>
                <Select
                  value={String(bulkForm.classroom)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBulkForm(prev => ({ ...prev, classroom: v, section: [], exam: '', subject: '' }));
                    setStudents([]);
                    loadSectionsByClass(v);
                    loadSubjectsByClass(v);
                    loadExaminationsByClass(v);
                  }}
                  label="শ্রেণি"
                  disabled={loadingClasses}
                >
                  {filterClassroomsByYear(classes, bulkYear).map(classroom => (
                    <MenuItem key={classroom.id} value={String(classroom.id)}>{classroom.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 1.8 }}>
              <FormControl id="bulk-section-select" fullWidth size="small">
                <InputLabel>সেকশন</InputLabel>
                <Select
                  multiple
                  value={(bulkForm.section || []).map(String)}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.includes("")) {
                      setBulkForm(prev => ({ ...prev, section: [], subject: '' }));
                      if (bulkForm.classroom) {
                        loadStudentsByClass(bulkForm.classroom, []);
                        loadSubjectsByClass(bulkForm.classroom, []);
                      }
                      return;
                    }
                    setBulkForm(prev => ({ ...prev, section: value, subject: '' }));
                    if (bulkForm.classroom) {
                      loadStudentsByClass(bulkForm.classroom, value);
                      loadSubjectsByClass(bulkForm.classroom, value);
                    }
                  }}
                  renderValue={(selected) => {
                    if (selected.length === 0) return 'সব সেকশন (All)';
                    return selected.map(id => sectionsForAdd.find(s => String(s.id) === String(id))?.name).filter(Boolean).join(', ');
                  }}
                  label="সেকশন"
                  disabled={!bulkForm.classroom}
                >
                  {filterSectionsByYear(sectionsForAdd, bulkYear).map(sec => (
                    <MenuItem key={sec.id} value={String(sec.id)}>
                      <Checkbox checked={(bulkForm.section || []).map(String).indexOf(String(sec.id)) > -1} />
                      <ListItemText primary={sec.name} />
                    </MenuItem>
                  ))}
                  <MenuItem value="">সব সেকশন (রিসেট)</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.2 }}>
              <FormControl id="bulk-exam-select" fullWidth size="small">
                <InputLabel>পরীক্ষা</InputLabel>
                <Select
                  value={String(bulkForm.exam)}
                  onChange={(e) => {
                    setBulkForm(prev => ({ ...prev, exam: e.target.value }));
                  }}
                  label="পরীক্ষা"
                  disabled={!bulkForm.classroom}
                >
                  {getExamsForClass(bulkForm.classroom)
                    .map(exam => {
                       const label = getExamTypeLabel(exam.exam_type);
                       const displayName = (label && label !== 'Examination') ? label : (exam.name || 'পরীক্ষা');
                       return (
                        <MenuItem key={exam.id} value={String(exam.id)}>
                          {displayName}
                        </MenuItem>
                      );
                    })}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 1.4 }}>
              <TextField
                id="bulk-year-input"
                fullWidth
                label="সাল"
                type="number"
                size="small"
                value={bulkYear}
                onChange={(e) => setBulkYear(e.target.value)}
                disabled={!bulkForm.classroom}
                inputProps={{ autoComplete: 'off' }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.2 }}>
              <FormControl id="bulk-subject-select" fullWidth size="small">
                <InputLabel>বিষয়</InputLabel>
                <Select
                  value={String(bulkForm.subject)}
                  onChange={(e) => {
                    setBulkForm(prev => ({ ...prev, subject: e.target.value }));
                  }}
                  label="বিষয়"
                  disabled={!bulkForm.classroom || (loadingSubjects && subjects.length === 0)}
                >
                  {subjects.map(subject => (
                    <MenuItem key={subject.id} value={String(subject.id)}>{subject.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <FormControl id="bulk-column-filter-select" fullWidth size="small">
                <InputLabel>ইনপুট ঘর</InputLabel>
                <Select
                  value={markColumnFilter}
                  onChange={(e) => setMarkColumnFilter(e.target.value)}
                  label="ইনপুট ঘর"
                  disabled={!bulkForm.classroom || !bulkForm.subject}
                >
                  <MenuItem value="all">সবগুলো ঘর (All)</MenuItem>
                  <MenuItem value="written">CQ (লিখিত)</MenuItem>
                  <MenuItem value="mcq">MCQ ({mcqLabel})</MenuItem>
                  <MenuItem value="practical">PRA (প্র্যাকটিক্যাল)</MenuItem>
                  {enableAnnualResult && <MenuItem value="ca">CA</MenuItem>}
                  {enableAnnualResult && <MenuItem value="hw">CC</MenuItem>}
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          <TableContainer component={Paper} sx={{ boxShadow: 2, border: '1px solid #e0e0e0' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold' }}>নাম</TableCell>
                  <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', width: '60px' }}>রোল</TableCell>
                  {(() => {
                    if (!bulkForm.subject) return null;

                    const examObj = getExamById(bulkForm.exam || selectedExam);
                    const subjName = (subjects.find(sub => sub.id === parseInt(bulkForm.subject)) || {}).name;
                    const wMax = getMaxForField(examObj, 'written', subjName, bulkForm.classroom);
                    const mMax = getMaxForField(examObj, 'mcq', subjName, bulkForm.classroom);
                    const pMax = getMaxForField(examObj, 'practical', subjName, bulkForm.classroom);

                    const hasWritten = (wMax === undefined || wMax === null || wMax > 0) || (wMax === 0 && (mMax || 0) === 0 && (pMax || 0) === 0);
                    const hasMcq = mMax !== undefined && mMax !== null && mMax > 0;
                    const hasPractical = pMax !== undefined && pMax !== null && pMax > 0;

                    const showWritten = markColumnFilter === 'written' || ((!markColumnFilter || markColumnFilter === 'all') && hasWritten);
                    const showMcq = markColumnFilter === 'mcq' || ((!markColumnFilter || markColumnFilter === 'all') && hasMcq);
                    const showPractical = markColumnFilter === 'practical' || ((!markColumnFilter || markColumnFilter === 'all') && hasPractical);
                    const showCa = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'ca');
                    const showCc = enableAnnualResult && (!markColumnFilter || markColumnFilter === 'all' || markColumnFilter === 'hw');

                    return (
                      <>
                        {showWritten && <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', textAlign: 'center' }}>CQ (লিখিত)</TableCell>}
                        {showMcq && <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', textAlign: 'center' }}>MCQ ({mcqLabel})</TableCell>}
                        {showPractical && <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', textAlign: 'center' }}>PRA (প্র্যাকটিক্যাল)</TableCell>}
                        {showCa && <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', textAlign: 'center' }}>CA</TableCell>}
                        {showCc && <TableCell sx={{ bgcolor: 'grey.100', fontWeight: 'bold', textAlign: 'center' }}>CC</TableCell>}
                      </>
                    );
                  })()}
                </TableRow>
              </TableHead>
              <TableBody>
                {sortedBulkStudents.length === 0 || !bulkForm.subject ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                      {!bulkForm.subject ? 'বিষয় সিলেক্ট করলে শিক্ষার্থীর তালিকা ও ইনপুট বক্স এখানে আসবে' : 'শিক্ষার্থীর তালিকা পাওয়া যায়নি'}
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedBulkStudents
                    .map(s => {
                      const m = bulkMarks[s.id] || EMPTY_MARK;
                      const examObj = getExamById(bulkForm.exam || selectedExam);
                      const clsObj = classes.find(c => c.id === parseInt(bulkForm.classroom));
                      const isNineTen = /\b9\b|\b10\b|\bnine\b|\bten\b|\bssc\b|\bix\b|\bx\b|নবম|দশম/i.test(clsObj?.name || '');
                      const subjName = (subjects.find(sub => sub.id === parseInt(bulkForm.subject)) || {}).name;
                      const isOptional = String(bulkForm.subject) === String(s.optional_subject?.id || s.optional_subject) ||
                                        (isNineTen && (String(subjName).toLowerCase().includes('কৃষি') || String(subjName).toLowerCase().includes('agriculture')));
                      const isCA = CO_CURRICULAR_SUBJECTS.some(sub => String(subjName).toLowerCase().includes(sub.toLowerCase())) ||
                                   (!isNineTen && (String(subjName).toLowerCase().includes('কৃষি') || String(subjName).toLowerCase().includes('agriculture')));

                      const wMax = getMaxForField(examObj, 'written', subjName, bulkForm.classroom);
                      const mMax = getMaxForField(examObj, 'mcq', subjName, bulkForm.classroom);
                      const pMax = getMaxForField(examObj, 'practical', subjName, bulkForm.classroom);
                      const caMax = getMaxForField(examObj, 'ca', subjName, bulkForm.classroom);
                      const hwMax = getMaxForField(examObj, 'hw', subjName, bulkForm.classroom);

                      return (
                        <MemoizedBulkMarkRow
                          key={s.id}
                          student={s}
                          mark={m}
                          isOptional={isOptional}
                          isCA={isCA}
                          isNineTen={isNineTen}
                          wMax={wMax}
                          mMax={mMax}
                          pMax={pMax}
                          caMax={caMax}
                          hwMax={hwMax}
                          enableAnnualResult={enableAnnualResult}
                          markColumnFilter={markColumnFilter}
                          onSetMark={setBulkMark}
                          onKeyDown={handleKeyDown}
                        />
                      );
                    })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions sx={{ p: 2, bgcolor: 'grey.50', borderTop: '1px solid #e0e0e0' }}>
          <Button onClick={closeBulkDialog} variant="outlined" color="inherit">বাতিল</Button>
          <Button
            id="bulk-save-btn"
            onClick={saveBulkMarks}
            variant="contained"
            color="secondary"
            size="large"
            disabled={bulkSaving || !bulkForm.classroom || !bulkForm.subject || !bulkForm.exam}
            sx={{ px: 5, fontWeight: 'bold' }}
          >
            {bulkSaving ? <CircularProgress size={24} color="inherit" /> : 'সবগুলো সংরক্ষণ করুন'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
