import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, FormControl,
  FormControlLabel, FormGroup, Grid, InputLabel, MenuItem, Paper, Select,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import HistoryEduIcon from '@mui/icons-material/HistoryEdu';
import api from '../utils/api';
import { useToast } from '../components/Toast';

const ACTION_LABEL = {
  promote: 'প্রমোশন — নতুন শ্রেণি ও নতুন শাখা',
  retain: 'একই শ্রেণিতে (অপেক্ষমাণ)',
  skip: 'বাদ দিন — কোনো পরিবর্তন নয়',
};
const sectionKeyOf = (c) => (c.student?.section?.id ? String(c.student.section.id) : '__none__');

export default function PromotionPage() {
  const { id } = useParams();
  const toast = useToast();
  const [options, setOptions] = useState(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [sourceKey, setSourceKey] = useState('');
  const [targetYear, setTargetYear] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [targetSectionName, setTargetSectionName] = useState('');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [decisions, setDecisions] = useState({});
  const [selectedSectionKeys, setSelectedSectionKeys] = useState([]);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState(null);

  const loadOptions = useCallback(async (keepSource = true) => {
    setLoadingOptions(true);
    try {
      const res = await api.get('/api/academics/promotion/options/', { params: { school: id } });
      const data = res.data || {};
      setOptions(data);
      const cohorts = data.source_cohorts || [];
      if (!keepSource) setSourceKey('');
      setSourceKey(prev => {
        if (prev && cohorts.some(c => c.key === prev)) return prev;
        return cohorts[0]?.key || '';
      });
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.detail || 'প্রমোশনের তথ্য লোড করা যায়নি।');
    } finally {
      setLoadingOptions(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  const cohort = useMemo(
    () => (options?.source_cohorts || []).find(c => c.key === sourceKey) || null,
    [options, sourceKey],
  );
  const targetClassObj = useMemo(
    () => (options?.classrooms || []).find(c => String(c.id) === String(targetClass)) || null,
    [options, targetClass],
  );

  // New source selection → suggest the prepared next-year class and its first
  // section name. Admin can overwrite the section name freely.
  useEffect(() => {
    if (!cohort) { setPreview(null); setDecisions({}); return; }
    const nextClass = cohort.suggested_target_classroom_id ? String(cohort.suggested_target_classroom_id) : '';
    setTargetYear(String(cohort.suggested_target_year || cohort.academic_year + 1));
    setTargetClass(nextClass);
    const room = (options?.classrooms || []).find(c => String(c.id) === nextClass);
    setTargetSectionName(room?.sections?.[0]?.name || 'ক');
    setPreview(null); setDecisions({}); setSelectedSectionKeys([]); setResult(null);
  }, [cohort]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    if (!id || !cohort) { setPreview(null); return undefined; }
    setLoadingPreview(true);
    api.get('/api/academics/promotion/preview/', {
      params: { school: id, year: cohort.academic_year, classroom: cohort.classroom_id },
      timeout: 30000,
    }).then(res => {
      if (cancelled) return;
      const data = res.data || {};
      setPreview(data);
      const initial = {};
      (data.candidates || []).forEach(c => {
        initial[c.enrollment_id] = c.recommendation === 'promote' ? 'promote'
          : c.recommendation === 'retain' ? 'retain' : 'skip';
      });
      setDecisions(initial);
      setSelectedSectionKeys(Array.from(new Set((data.candidates || []).map(sectionKeyOf))));
    }).catch(err => {
      if (!cancelled) {
        setPreview(null);
        toast.error(err?.response?.data?.detail || 'শিক্ষার্থীর তালিকা লোড করা যায়নি।');
      }
    }).finally(() => { if (!cancelled) setLoadingPreview(false); });
    return () => { cancelled = true; };
  }, [id, cohort]);

  const candidates = useMemo(() => preview?.candidates || [], [preview]);
  const sectionChoices = useMemo(() => {
    const map = new Map();
    candidates.forEach(c => {
      const key = sectionKeyOf(c);
      if (!map.has(key)) map.set(key, {
        key,
        name: c.student.section?.name || 'সাধারণ (শাখা নেই)',
        count: 0,
      });
      map.get(key).count += 1;
    });
    return Array.from(map.values());
  }, [candidates]);
  const visibleCandidates = useMemo(
    () => candidates.filter(c => selectedSectionKeys.includes(sectionKeyOf(c))),
    [candidates, selectedSectionKeys],
  );
  const counts = useMemo(() => {
    const out = { promote: 0, retain: 0, skip: 0 };
    visibleCandidates.forEach(c => { out[decisions[c.enrollment_id] || 'skip'] += 1; });
    return out;
  }, [visibleCandidates, decisions]);
  const activeCount = counts.promote + counts.retain;

  const setDecision = (enrollmentId, value) => {
    setResult(null);
    setDecisions(prev => ({ ...prev, [enrollmentId]: value }));
  };

  const toggleSection = (key, checked) => {
    setResult(null);
    setSelectedSectionKeys(prev => {
      if (checked) return Array.from(new Set([...prev, key]));
      return prev.filter(k => k !== key);
    });
  };

  const setAll = (value) => {
    const next = { ...decisions };
    visibleCandidates.forEach(c => {
      if (value === 'recommended') {
        next[c.enrollment_id] = c.recommendation === 'promote' ? 'promote'
          : c.recommendation === 'retain' ? 'retain' : 'skip';
      } else if (value === 'promotePassed') {
        next[c.enrollment_id] = c.recommendation === 'promote' ? 'promote' : 'skip';
      } else if (value === 'skip') {
        next[c.enrollment_id] = 'skip';
      }
    });
    setDecisions(next);
  };

  const handleApply = async () => {
    if (!cohort || !preview) return;
    if (!targetYear || Number(targetYear) <= cohort.academic_year) {
      toast.error('লক্ষ্য শিক্ষাবর্ষ উৎস শিক্ষাবর্ষের পরে হতে হবে।'); return;
    }
    if (!targetClass) { toast.error('লক্ষ্য শ্রেণি নির্বাচন করুন।'); return; }
    if (selectedSectionKeys.length === 0) { toast.error('কমপক্ষে একটি উৎস শাখা নির্বাচন করুন।'); return; }
    if (activeCount === 0) { toast.error('কমপক্ষে একজন শিক্ষার্থীর জন্য সিদ্ধান্ত নির্বাচন করুন।'); return; }
    if (counts.promote > 0 && !targetSectionName.trim()) {
      toast.error('নতুন যে শাখায় প্রমোশন দেবেন তার নাম লিখুন।'); return;
    }
    const selectedLabels = sectionChoices.filter(s => selectedSectionKeys.includes(s.key)).map(s => s.name);
    const targetLabel = `${targetClassObj?.name || ''} — ${targetSectionName.trim()}`;
    const msg = `নিশ্চিত? ${counts.promote} জন শিক্ষার্থী "${targetLabel}" শাখায় প্রমোশন পাবে` +
      (selectedLabels.length > 1 ? ` (নির্বাচিত ${selectedLabels.length}টি শাখা মিলে একটি নতুন শাখা হবে)` : '') +
      (counts.retain ? `, ${counts.retain} জন একই শ্রেণিতে থাকবে` : '') +
      `, ${counts.skip} জন অপরিবর্তিত থাকবে। নতুন রোল বার্ষিক পরীক্ষার ফল অনুযায়ী নির্ধারিত হবে। পুরোনো ফলাফল/মেধাক্রম বদলাবে না।`;
    if (!window.confirm(msg)) return;
    setApplying(true); setResult(null);
    try {
      const payload = {
        source_year: cohort.academic_year,
        target_year: Number(targetYear),
        from_classroom: cohort.classroom_id,
        to_classroom: Number(targetClass),
        target_section_name: targetSectionName.trim(),
        roll_mode: 'auto',
        decisions: visibleCandidates.map(c => ({
          enrollment_id: c.enrollment_id,
          action: decisions[c.enrollment_id] || 'skip',
        })),
      };
      const res = await api.post('/api/academics/promotion/apply/', payload, {
        params: { school: id }, timeout: 120000,
      });
      setResult({ ...res.data, source: cohort, sourceSections: selectedLabels });
      toast.success(res.data?.detail || 'প্রমোশন সম্পন্ন হয়েছে।');
      await loadOptions(true);
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.detail || 'প্রমোশন সম্পন্ন করা যায়নি।');
    } finally {
      setApplying(false);
    }
  };

  if (loadingOptions && !options) {
    return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /><Typography sx={{ mt: 1 }}>প্রমোশনের তথ্য লোড হচ্ছে…</Typography></Box>;
  }

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      <Typography variant="h5" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
        <SchoolIcon color="primary" /> প্রমোশন ও শিক্ষাবর্ষ ব্যবস্থাপনা
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        বার্ষিক পরীক্ষার ফলাফলের ভিত্তিতে শিক্ষার্থীকে পরবর্তী বছরের নতুন শ্রেণি ও নতুন শাখায় প্রমোশন দেওয়া হয়। একাধিক পুরোনো শাখা নির্বাচন করলে তারা একত্রে একটি নতুন শাখা হবে এবং সেখানে ফলাফলের ক্রম অনুযায়ী নতুন রোল তৈরি হবে। পুরোনো শ্রেণি, শাখা, রেজাল্ট কার্ড ও মেধাক্রম অপরিবর্তিত থাকে।
      </Typography>

      {result && (
        <Alert severity="success" sx={{ mb: 2 }}>
          <strong>{result.detail}</strong><br />
          শিক্ষাবর্ষ: {result.source?.academic_year} → {result.target_year}। নতুন শাখা: <strong>{result.target_section?.name || targetSectionName}</strong>। পুরোনো ফলাফল ও মেধাক্রম সংরক্ষিত আছে।
        </Alert>
      )}

      <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 4 }}>
            <FormControl fullWidth size="small" disabled={!!applying}>
              <InputLabel>কোন বছরের কোন শ্রেণি?</InputLabel>
              <Select value={sourceKey} label="কোন বছরের কোন শ্রেণি?" onChange={e => { setSourceKey(e.target.value); setResult(null); }}>
                {(options?.source_cohorts || []).map(c => (
                  <MenuItem key={c.key} value={c.key}>{c.academic_year} — {c.classroom_name} ({c.student_count} জন)</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField fullWidth size="small" type="number" label="লক্ষ্য শিক্ষাবর্ষ" value={targetYear}
              onChange={e => { setTargetYear(e.target.value); setResult(null); }} disabled={!!applying} />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <FormControl fullWidth size="small" disabled={!!applying || !cohort}>
              <InputLabel>নতুন শ্রেণি (পরবর্তী বছর)</InputLabel>
              <Select value={targetClass} label="নতুন শ্রেণি (পরবর্তী বছর)" onChange={e => {
                const val = e.target.value;
                setTargetClass(val); setResult(null);
                const room = (options?.classrooms || []).find(c => String(c.id) === String(val));
                setTargetSectionName(room?.sections?.[0]?.name || 'ক');
              }}>
                {(options?.classrooms || []).map(c => <MenuItem key={c.id} value={String(c.id)}>{c.name}</MenuItem>)}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField fullWidth size="small" label="নতুন শাখা / Section-এর নাম" value={targetSectionName}
              onChange={e => { setTargetSectionName(e.target.value); setResult(null); }}
              placeholder="যেমন: ক" disabled={!!applying} />
          </Grid>
        </Grid>
        {targetClassObj && (
          <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="body2" color="text.secondary">উপলব্ধ নতুন শাখা:</Typography>
            {(targetClassObj.sections || []).length === 0
              ? <Chip size="small" color="warning" label="এখনো কোনো শাখা নেই — লিখলে স্বয়ংক্রিয়ভাবে তৈরি হবে" />
              : (targetClassObj.sections || []).map(s => (
                <Chip key={s.id} size="small" clickable
                  color={targetSectionName.trim() === s.name ? 'primary' : 'default'}
                  variant={targetSectionName.trim() === s.name ? 'filled' : 'outlined'}
                  label={s.name} onClick={() => setTargetSectionName(s.name)} />
              ))}
            <Typography variant="caption" color="text.secondary">
              নতুন নাম লিখলে লক্ষ্য শ্রেণিতে সেটি তৈরি হবে। সব প্রমোশনপ্রাপ্ত শিক্ষার্থী এই একটি শাখাতেই যাবে।
            </Typography>
          </Box>
        )}
        {(options?.source_cohorts || []).length === 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>এই মুহূর্তে প্রমোশনের জন্য কোনো চলমান শ্রেণি/শিক্ষার্থী নেই।</Alert>
        )}
      </Paper>

      {loadingPreview && (
        <Box sx={{ py: 5, textAlign: 'center' }}><CircularProgress /><Typography sx={{ mt: 1 }}>শিক্ষার্থী ও বার্ষিক ফল যাচাই হচ্ছে…</Typography></Box>
      )}

      {!loadingPreview && preview && (
        <>
          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mb: 1.5 }}>
              <HistoryEduIcon color="primary" />
              <Typography variant="h6" sx={{ fontWeight: 800 }}>ধাপ ১ — বার্ষিক ফল ও সুপারিশ</Typography>
              <Chip size="small" color={preview.exam ? 'success' : 'warning'} label={
                preview.exam ? `বার্ষিক পরীক্ষা: ${preview.exam.name}` : 'এই শ্রেণির বার্ষিক পরীক্ষা নেই'
              } />
            </Box>
            {!preview.exam && (
              <Alert severity="warning" sx={{ mb: 1 }}>এই শ্রেণি ও শিক্ষাবর্ষের বার্ষিক পরীক্ষা পাওয়া যায়নি। ফলে স্বয়ংক্রিয় সুপারিশ নেই; ফল ছাড়া কাউকে প্রমোশন দেওয়া যাবে না।</Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              সব.subject-এ উত্তীর্ণ শিক্ষার্থীকে প্রমোশন এবং অনুত্তীর্ণ শিক্ষার্থীকে একই শ্রেণিতে রাখার সুপারিশ করা হয়েছে। নিচে উৎস শাখা নির্বাচন করে দেখুন কারা প্রমোশনের তালিকায় আছে।
            </Typography>
          </Paper>

          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>ধাপ ২ — উৎস শাখা নির্বাচন ও নতুন শাখা</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              যেসব পুরোনো শাখার শিক্ষার্থীদের একসঙ্গে এক নতুন শাখায় নিতে চান সেগুলো টিক দিন। একাধিক শাখা টিক করলে সবাই মিলে <strong>একটি</strong> নতুন শাখা হবে।
            </Typography>
            <FormGroup row sx={{ mb: 1 }}>
              {sectionChoices.map(s => (
                <FormControlLabel key={s.key}
                  control={<Checkbox checked={selectedSectionKeys.includes(s.key)}
                    onChange={e => toggleSection(s.key, e.target.checked)} />}
                  label={`${s.name} (${s.count} জন)`} />
              ))}
            </FormGroup>
            <Alert severity="info" sx={{ mb: 1 }}>
              নির্বাচিত {selectedSectionKeys.length}টি শাখা → <strong>{targetClassObj?.name || 'লক্ষ্য শ্রেণি'} — {targetSectionName.trim() || 'শাখার নাম লিখুন'}</strong>।
              {selectedSectionKeys.length > 1 ? ' সবগুলো শাখা মিলে একটি নতুন শাখা হিসেবে গণ্য হবে।' : ''}
              {counts.promote > 0 ? ' প্রমোশনপ্রাপ্তদের নতুন রোল বার্ষিক পরীক্ষার ফলাফলের ক্রম অনুযায়ী (বেশি GPA/মোট নম্বর আগে) হবে।' : ''}
            </Alert>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mt: 1 }}>
              <Chip color="success" label={`প্রমোশন: ${counts.promote} জন`} />
              <Chip color="warning" label={`একই শ্রেণিতে: ${counts.retain} জন`} />
              <Chip label={`বাদ: ${counts.skip} জন`} />
              <Chip variant="outlined" label={`দেখানো হচ্ছে: ${visibleCandidates.length} / ${candidates.length} জন`} />
            </Box>
          </Paper>

          <Paper elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden', mb: 2 }}>
            <Box sx={{ p: 2, pb: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              <Typography variant="h6" sx={{ fontWeight: 800, flex: 1 }}>ধাপ ৩ — শিক্ষার্থীভিত্তিক সিদ্ধান্ত</Typography>
              <Button size="small" variant="outlined" onClick={() => setAll('recommended')} disabled={applying}>সবাইকে সুপারিশ অনুযায়ী</Button>
              <Button size="small" variant="outlined" color="success" onClick={() => setAll('promotePassed')} disabled={applying}>শুধু উত্তীর্ণদের প্রমোশন</Button>
              <Button size="small" variant="outlined" color="inherit" onClick={() => setAll('skip')} disabled={applying}>সব বাদ দিন</Button>
            </Box>
            <TableContainer sx={{ maxHeight: 620 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 800 }}>রোল</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>নাম</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>পুরোনো শাখা / গ্রুপ</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>বার্ষিক ফল</TableCell>
                    <TableCell sx={{ fontWeight: 800 }}>সুপারিশ</TableCell>
                    <TableCell sx={{ fontWeight: 800, minWidth: 250 }}>আপনার সিদ্ধান্ত</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {visibleCandidates.map(c => {
                    const o = c.overall;
                    const rec = c.recommendation;
                    const action = decisions[c.enrollment_id] || 'skip';
                    return (
                      <TableRow key={c.enrollment_id} hover sx={{ bgcolor: action === 'skip' ? '#fafafa' : 'inherit' }}>
                        <TableCell sx={{ fontWeight: 700 }}>{c.student.roll_number || '—'}</TableCell>
                        <TableCell>{c.student.name}</TableCell>
                        <TableCell>{c.student.section?.name || '—'}{c.student.student_group ? ` / ${c.student.student_group}` : ''}</TableCell>
                        <TableCell>
                          {o ? (
                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                              <Chip size="small" color={o.is_passed ? 'success' : 'error'} label={o.is_passed ? `উত্তীর্ণ · ${o.grade}` : `অনুত্তীর্ণ · ${o.grade}`} />
                              <Chip size="small" variant="outlined" label={`GPA ${o.cgpa}`} />
                              {o.failed_subjects_count > 0 && <Chip size="small" color="error" variant="outlined" label={`ফেল ${o.failed_subjects_count}টি`} />}
                            </Box>
                          ) : <Chip size="small" color="warning" label="বার্ষিক ফল নেই" />}
                        </TableCell>
                        <TableCell>
                          {rec === 'promote' ? <Chip size="small" color="success" label="প্রমোশন" />
                            : rec === 'retain' ? <Chip size="small" color="error" label="একই শ্রেণিতে" />
                              : <Chip size="small" color="warning" label="যাচাই করুন" />}
                        </TableCell>
                        <TableCell>
                          <FormControl fullWidth size="small">
                            <Select value={action} onChange={e => setDecision(c.enrollment_id, e.target.value)} disabled={applying}>
                              {Object.entries(ACTION_LABEL).map(([key, label]) => (
                                <MenuItem key={key} value={key} disabled={key === 'promote' && rec !== 'promote'}>{label}</MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {visibleCandidates.length === 0 && (
                    <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}>নির্বাচিত শাখাগুলোতে কোনো শিক্ষার্থী নেই।</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          <Paper elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'primary.light', borderRadius: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 800 }}>ধাপ ৪ — নিশ্চিত করুন</Typography>
              <Typography variant="body2" color="text.secondary">
                {cohort?.academic_year} → {targetYear}: {counts.promote} জন → <strong>{targetClassObj?.name} / {targetSectionName.trim() || 'শাখা'}</strong>, {counts.retain} জন একই শ্রেণিতে, {counts.skip} জন অপরিবর্তিত। নতুন রোল ফলাফলের ক্রমে হবে; পুরোনো ফলাফল ও মেধাক্রম সংরক্ষিত থাকবে।
              </Typography>
            </Box>
            <Button variant="contained" size="large" startIcon={applying ? <CircularProgress size={18} color="inherit" /> : <HowToRegIcon />}
              disabled={applying || activeCount === 0 || !targetClass || !targetSectionName.trim() || visibleCandidates.length === 0 || selectedSectionKeys.length === 0}
              onClick={handleApply}>
              {applying ? 'প্রমোশন চলছে…' : 'প্রমোশন নিশ্চিত করুন'}
            </Button>
          </Paper>
        </>
      )}
    </Box>
  );
}
