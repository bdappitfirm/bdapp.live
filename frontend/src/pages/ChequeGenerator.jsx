import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Card, Grid, TextField, Button,
  Divider, Stack, Paper, IconButton, Chip
} from '@mui/material';
import { Print as PrintIcon, Save as SaveIcon, Delete as DeleteIcon, ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useSchool } from '../context/SchoolContext';
import { getMediaUrl } from '../utils/media';
import { numberToBengaliWords } from '../utils/helpers';
import { useToast } from '../components/Toast';

export default function ChequeGenerator() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { school, setSchoolId } = useSchool();
  const { showToast } = useToast();

  const [chequeNo, setChequeNo] = useState('CHQ-' + Math.floor(1000 + Math.random() * 9000));
  const [day, setDay] = useState(new Date().getDate().toString().padStart(2, '0'));
  const [month, setMonth] = useState((new Date().getMonth() + 1).toString().padStart(2, '0'));
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [receiverName, setReceiverName] = useState('');
  const [amount, setAmount] = useState('10000');
  const [purpose, setPurpose] = useState('');
  const [savedCheques, setSavedCheques] = useState([]);

  useEffect(() => {
    if (id) {
      setSchoolId(id);
    }
    try {
      const stored = localStorage.getItem(`school_${id}_cheques`);
      if (stored) {
        setSavedCheques(JSON.parse(stored));
      }
    } catch (e) {
      console.error(e);
    }
  }, [id, setSchoolId]);

  const handleSaveCheque = () => {
    if (!receiverName || !amount) {
      showToast('দয়া করে প্রাপকের নাম ও টাকার পরিমাণ লিখুন', 'error');
      return;
    }
    const newCheque = {
      id: Date.now(),
      chequeNo,
      date: `${day}/${month}/${year}`,
      receiverName,
      amount,
      purpose
    };
    const updated = [newCheque, ...savedCheques];
    setSavedCheques(updated);
    try {
      localStorage.setItem(`school_${id}_cheques`, JSON.stringify(updated));
      showToast('চেক সফলভাবে সংরক্ষণ করা হয়েছে', 'success');
    } catch (e) {
      showToast('সংরক্ষণ করতে সমস্যা হয়েছে', 'error');
    }
  };

  const handleDeleteCheque = (chequeId) => {
    const updated = savedCheques.filter(c => c.id !== chequeId);
    setSavedCheques(updated);
    try {
      localStorage.setItem(`school_${id}_cheques`, JSON.stringify(updated));
      showToast('চেক মুছে ফেলা হয়েছে', 'info');
    } catch (e) {}
  };

  const handlePrint = () => {
    window.print();
  };

  const numericAmount = parseFloat(amount) || 0;
  const amountInWords = numericAmount > 0 ? numberToBengaliWords(numericAmount) : '';

  const renderChequeContent = (currentCopyType) => (
    <Box sx={{ position: 'relative', py: 1 }}>
      {/* Watermark Logo */}
      {school?.logo && (
        <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', opacity: 0.05, zIndex: 0, width: '35%', pointerEvents: 'none' }}>
          <img src={getMediaUrl(school.logo)} alt="watermark" style={{ width: '100%' }} />
        </Box>
      )}

      <Box sx={{ position: 'relative', zIndex: 1 }}>
        {/* Top Header Row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          {/* Left: School Info */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
            {school?.logo && (
              <Box component="img" src={getMediaUrl(school.logo)} sx={{ width: 45, height: 45, objectFit: 'contain' }} />
            )}
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 900, color: '#1e3a8a', lineHeight: 1.1 }}>
                {school?.bn_name || school?.name || 'Baharia High School'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                {school?.address || 'Baharia bazar, chandpur'}
              </Typography>
            </Box>
          </Box>

          {/* Center: Copy Type (Larger Font & Centered) */}
          <Box sx={{ flex: 1, textAlign: 'center', display: 'flex', justifyContent: 'center' }}>
            <Chip
              label={currentCopyType}
              sx={{
                bgcolor: '#1e3a8a',
                color: 'white',
                fontWeight: 'bold',
                px: 2.5,
                py: 1,
                fontSize: '1rem',
                height: 'auto',
                boxShadow: 1
              }}
            />
          </Box>

          {/* Right: Date */}
          <Box sx={{ flex: 1, textAlign: 'right', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="caption" sx={{ fontWeight: 'bold' }}>Date:</Typography>
              <Box sx={{ display: 'flex', gap: '2px', border: '1px solid #1e3a8a', p: '2px 6px', borderRadius: '4px', bgcolor: '#f8fafc' }}>
                <span style={{ fontWeight: 'bold', letterSpacing: '2px', fontSize: '0.85rem' }}>{day || 'DD'}</span>
                <span>/</span>
                <span style={{ fontWeight: 'bold', letterSpacing: '2px', fontSize: '0.85rem' }}>{month || 'MM'}</span>
                <span>/</span>
                <span style={{ fontWeight: 'bold', letterSpacing: '2px', fontSize: '0.85rem' }}>{year || 'YYYY'}</span>
              </Box>
            </Box>
          </Box>
        </Box>

        <Divider sx={{ my: 1, borderColor: '#1e3a8a', borderWidth: '1px' }} />

        {/* Receive Line */}
        <Box sx={{ display: 'flex', alignItems: 'baseline', my: 1, gap: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 'bold', minWidth: '80px', color: '#1e3a8a' }}>
            Receive
          </Typography>
          <Box sx={{ flexGrow: 1, borderBottom: '1.5px dotted #334155', pb: '2px', px: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#0f172a' }}>
              {receiverName || '________________________________________'}
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontStyle: 'italic', minWidth: '70px', textAlign: 'right' }}>
            or Bearer<br/><span style={{ fontSize: '0.6rem' }}>অথবা বাহককে</span>
          </Typography>
        </Box>

        {/* Sum of Taka Line */}
        <Box sx={{ display: 'flex', alignItems: 'flex-start', my: 1.5, gap: 2 }}>
          <Box sx={{ minWidth: '110px' }}>
            <Typography variant="body2" sx={{ fontWeight: 'bold', color: '#1e3a8a', lineHeight: 1.2 }}>
              The Sum of Taka
            </Typography>
          </Box>
          <Box sx={{ flexGrow: 1, borderBottom: '1.5px dotted #334155', pb: '2px', px: 1, minHeight: '26px' }}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: '#0f172a', fontStyle: 'italic' }}>
              {amountInWords ? `${amountInWords} টাকা মাত্র` : (amount ? `${amount}/-` : '__________________________________________________')}
            </Typography>
          </Box>

          {/* Tk. Box */}
          <Box sx={{ border: '2px solid #1e3a8a', borderRadius: '4px', p: 0.5, minWidth: '110px', textAlign: 'center', bgcolor: '#f8fafc' }}>
            <Typography variant="caption" sx={{ display: 'block', fontWeight: 'bold', color: '#1e3a8a', fontSize: '0.65rem' }}>Tk.</Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 900, color: '#1e3a8a' }}>
              {numericAmount > 0 ? `৳ ${numericAmount.toLocaleString('en-BD')}/-` : '0.00'}
            </Typography>
          </Box>
        </Box>

        {purpose && (
          <Box sx={{ my: 0.5, p: 0.5, bgcolor: '#f1f5f9', borderRadius: '4px' }}>
            <Typography variant="caption"><b>বাবদ:</b> {purpose}</Typography>
          </Box>
        )}

        {/* Bottom Signatures */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', mt: 2, pt: 0.5 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.65rem' }}>
              চেক নম্বর: {chequeNo}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'center', minWidth: '160px' }}>
            <Box sx={{ borderBottom: '1.5px solid #1e3a8a', mb: 0.5, pb: 0.5, minHeight: '24px' }}>
              {/* Blank signature space */}
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 'bold', color: '#334155', fontSize: '0.7rem' }}>
              Authorised Signature(s)
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ p: { xs: 1, sm: 3 }, maxWidth: 1000, margin: '0 auto' }}>
      {/* Top Header Controls (No-Print) */}
      <Box className="no-print" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate(`/school/${id}`)}
          variant="outlined"
          sx={{ fontWeight: 'bold' }}
        >
          ড্যাশবোর্ডে ফিরে যান
        </Button>
        <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#1e3a8a', fontFamily: "'Hind Siliguri', sans-serif" }}>
          🏫 স্কুল চেক / পেমেন্ট ভাউচার জেনারেটর (দ্বৈত কপি)
        </Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<PrintIcon />}
          onClick={handlePrint}
          sx={{ fontWeight: 'bold' }}
        >
          প্রিন্ট করুন (২ টি পৃথক কপি)
        </Button>
      </Box>

      {/* Input Form Section (No-Print) */}
      <Card className="no-print" sx={{ mb: 4, p: 2, borderRadius: 3, boxShadow: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', color: '#1e3a8a' }}>
          চেকের তথ্য পূরণ করুন
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <TextField
              label="চেক/ভাউচার নং"
              fullWidth
              size="small"
              value={chequeNo}
              onChange={(e) => setChequeNo(e.target.value)}
            />
          </Grid>
          <Grid item xs={4} sm={2}>
            <TextField
              label="দিন (D D)"
              fullWidth
              size="small"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </Grid>
          <Grid item xs={4} sm={2}>
            <TextField
              label="মাস (M M)"
              fullWidth
              size="small"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </Grid>
          <Grid item xs={4} sm={4}>
            <TextField
              label="বছর (Y Y Y Y)"
              fullWidth
              size="small"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              label="প্রাপক / যার অনুকূলে (Receive)"
              fullWidth
              size="small"
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="যেমন: Minara (BD IT Firm)"
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              label="টাকার পরিমাণ (অঙ্কে - Tk.)"
              fullWidth
              size="small"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="10000"
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              label="বাবদ / বিবরণ (Purpose)"
              fullWidth
              size="small"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="যেমন: আইটি সেবা বিল পরিশোধ"
            />
          </Grid>
          <Grid item xs={12} sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              variant="contained"
              color="success"
              startIcon={<SaveIcon />}
              onClick={handleSaveCheque}
              sx={{ fontWeight: 'bold' }}
            >
              চেক সংরক্ষণ করুন
            </Button>
          </Grid>
        </Grid>
      </Card>

      {/* Cheque Print Preview Container (Two Separate Distinct Blocks) */}
      <Box id="printable-cheques">
        {/* 1st Block: Receiver Copy */}
        <Paper
          elevation={4}
          sx={{
            p: 2.5,
            bgcolor: '#ffffff',
            border: '2px solid #1e3a8a',
            borderRadius: '12px',
            position: 'relative',
            overflow: 'hidden',
            mb: 3,
            fontFamily: "'Hind Siliguri', sans-serif"
          }}
        >
          {renderChequeContent('Receiver Copy (প্রাপক কপি)')}
        </Paper>

        {/* 2nd Block: Office Copy */}
        <Paper
          elevation={4}
          sx={{
            p: 2.5,
            bgcolor: '#ffffff',
            border: '2px solid #1e3a8a',
            borderRadius: '12px',
            position: 'relative',
            overflow: 'hidden',
            mb: 4,
            fontFamily: "'Hind Siliguri', sans-serif"
          }}
        >
          {renderChequeContent('Office Copy (অফিস কপি)')}
        </Paper>
      </Box>

      {/* Saved Cheques List (No-Print) */}
      {savedCheques.length > 0 && (
        <Box className="no-print" sx={{ mt: 4 }}>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold', color: '#1e3a8a' }}>
            সংরক্ষিত চেকসমূহ ({savedCheques.length})
          </Typography>
          <Grid container spacing={2}>
            {savedCheques.map((item) => (
              <Grid item xs={12} sm={6} key={item.id}>
                <Card sx={{ p: 2, borderRadius: 2, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: '#1e3a8a' }}>
                      {item.chequeNo} - {item.date}
                    </Typography>
                    <Typography variant="body2">প্রাপক: <b>{item.receiverName}</b></Typography>
                    <Typography variant="body2" color="primary">পরিমাণ: ৳ {item.amount}/-</Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    <IconButton size="small" color="error" onClick={() => handleDeleteCheque(item.id)}>
                      <DeleteIcon />
                    </IconButton>
                  </Stack>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Print CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 5mm;
          }
          body {
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden;
          }
          #printable-cheques, #printable-cheques * {
            visibility: visible;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printable-cheques {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
          }
          #printable-cheques .MuiPaper-root {
            border: 2px solid #1e3a8a !important;
            box-shadow: none !important;
            background: #ffffff !important;
            margin-bottom: 12px !important;
            page-break-inside: avoid;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printable-cheques .MuiChip-root {
            background-color: #1e3a8a !important;
            color: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .node-print {
            display: none !important;
          }
        }
      `}</style>
    </Box>
  );
}
