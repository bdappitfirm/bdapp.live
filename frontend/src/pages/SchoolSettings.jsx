import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  Stack,
  Divider,
  Avatar,
  Card,
  CardContent,
  CircularProgress,
  FormControlLabel,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  Autocomplete
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import SettingsSuggestIcon from '@mui/icons-material/SettingsSuggest';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import api from '../utils/api';
import { useToast } from '../components/Toast';
import { transliterateBangla } from '../utils/helpers';

const SUBJECT_PRESETS = {
  six_to_eight: [
    "বাংলা প্রথম পত্র",
    "বাংলা দ্বিতীয় পত্র",
    "ইংরেজি প্রথম পত্র",
    "ইংরেজি দ্বিতীয় পত্র",
    "গণিত",
    "বিজ্ঞান",
    "তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "ইসলাম ও নৈতিক শিক্ষা",
    "হিন্দুধর্ম ও নৈতিক শিক্ষা",
    "খ্রিস্টধর্ম ও নৈতিক শিক্ষা",
    "বৌদ্ধধর্ম ও নৈতিক শিক্ষা",
    "কৃষি শিক্ষা",
    "গার্হস্থ্য বিজ্ঞান",
    "চারু ও কারুকলা",
    "শারীরিক শিক্ষা ও স্বাস্থ্য",
    "কর্ম ও জীবনমুখী শিক্ষা"
  ],
  nine_ten: [
    "বাংলা প্রথম পত্র",
    "বাংলা দ্বিতীয় পত্র",
    "ইংরেজি প্রথম পত্র",
    "ইংরেজি দ্বিতীয় পত্র",
    "গণিত",
    "পদার্থবিজ্ঞান",
    "রসায়ন",
    "জীববিজ্ঞান",
    "উচ্চতর গণিত",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "বিজ্ঞান",
    "হিসাববিজ্ঞান",
    "ফিন্যান্স ও ব্যাংকিং",
    "ব্যবসায় উদ্যোগ",
    "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা",
    "ভূগোল ও পরিবেশ",
    "পৌরনীতি ও নাগরিকতা",
    "অর্থনীতি",
    "তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)",
    "কৃষি শিক্ষা",
    "গার্হস্থ্য বিজ্ঞান",
    "ইসলাম ও নৈতিক শিক্ষা",
    "হিন্দুধর্ম ও নৈতিক শিক্ষা",
    "ক্যারিয়ার শিক্ষা"
  ],
  primary: [
    "বাংলা",
    "ইংরেজি",
    "প্রাথমিক গণিত",
    "প্রাথমিক বিজ্ঞান",
    "বাংলাদেশ ও বিশ্বপরিচয়",
    "ইসলাম ও নৈতিক শিক্ষা",
    "হিন্দুধর্ম ও নৈতিক শিক্ষা",
    "চিত্রাংকন",
    "শারীরিক শিক্ষা"
  ]
};

export default function SchoolSettings() {
  const { id } = useParams();
  const toast = useToast();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [school, setSchool] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    name_en: '',
    ein: '',
    email: '',
    phone_number: '',
    address: '',
    address_en: '',
    principal_name: '',
    principal_name_en: '',
    number_of_buildings: 1,
    enable_annual_result: false,
    ca_max: 20,
    hw_max: 10
  });

  const [buildingData, setBuildingData] = useState({});

  const [logo, setLogo] = useState(null);
  const [signature, setSignature] = useState(null);
  const [seal, setSeal] = useState(null);
  const [removeSignature, setRemoveSignature] = useState(false);
  const [removeSeal, setRemoveSeal] = useState(false);

  // State for Subject Mark Configs
  const [markConfigs, setMarkConfigs] = useState([]);
  const [schoolSubjects, setSchoolSubjects] = useState([]);
  const [configForm, setConfigForm] = useState({
    category: 'six_to_eight',
    subject_name: '',
    full_marks: 100,
    written_max: '',
    mcq_max: '',
    practical_max: ''
  });
  const [editingConfigId, setEditingConfigId] = useState(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const fetchMarkConfigs = useCallback(async () => {
    try {
      const res = await api.get(`/api/subject-mark-configs/?school=${id}`);
      const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      setMarkConfigs(list);
    } catch (err) {
      console.error('Failed to fetch subject mark configs:', err);
    }
  }, [id]);

  const fetchSchoolSubjects = useCallback(async () => {
    try {
      const res = await api.get(`/api/academics/subjects/?school=${id}&page_size=1000`);
      const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      const names = list.map(s => s.name).filter(Boolean);
      setSchoolSubjects(names);
    } catch (_) {}
  }, [id]);

  const fetchBuildingData = useCallback(async () => {
    try {
      const res = await api.get(`/api/academics/buildings/?school=${id}`);
      const buildings = res.data || [];
      const newBuildingData = {};

      for (const b of buildings) {
        const match = b.name.match(/\d+/);
        const bNum = match ? parseInt(match[0]) : null;
        if (bNum) {
          const roomsRes = await api.get(`/api/academics/rooms/?building=${b.id}&page_size=1000`);
          const roomsArr = Array.isArray(roomsRes.data)
            ? roomsRes.data
            : (Array.isArray(roomsRes.data?.results) ? roomsRes.data.results : []);

          newBuildingData[bNum] = {
            count: roomsArr.length,
            rooms: roomsArr.map((r, idx) => ({
              room_number: idx + 1,
              room_name: r.name,
              bench_count: Math.ceil(r.capacity / 3) || 10
            }))
          };
        }
      }
      setBuildingData(newBuildingData);
    } catch (_) {}
  }, [id]);

  const fetchSchoolData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`/api/schools/${id}/`);
      setSchool(res.data);
      setFormData({
        name: res.data.name || '',
        name_en: res.data.name_en || '',
        ein: res.data.ein || '',
        email: res.data.email || '',
        phone_number: res.data.phone_number || '',
        address: res.data.address || '',
        address_en: res.data.address_en || '',
        principal_name: res.data.principal_name || '',
        principal_name_en: res.data.principal_name_en || '',
        number_of_buildings: res.data.number_of_buildings || 1,
        enable_annual_result: Boolean(res.data.enable_annual_result),
        ca_max: res.data.ca_max !== undefined ? res.data.ca_max : 20,
        hw_max: res.data.hw_max !== undefined ? res.data.hw_max : 10
      });
      if (res.data.subject_mark_configs) {
        setMarkConfigs(res.data.subject_mark_configs);
      }
    } catch (err) {
      console.error('Failed to fetch school data:', err);
      toast.error('স্কুলের তথ্য লোড করতে ব্যর্থ হয়েছে');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    fetchSchoolData();
    fetchBuildingData();
    fetchMarkConfigs();
    fetchSchoolSubjects();
  }, [fetchSchoolData, fetchBuildingData, fetchMarkConfigs, fetchSchoolSubjects]);

  const currentSubjectOptions = useMemo(() => {
    const categoryPresets = SUBJECT_PRESETS[configForm.category] || [
      ...SUBJECT_PRESETS.six_to_eight,
      ...SUBJECT_PRESETS.nine_ten
    ];
    const combined = Array.from(new Set([...schoolSubjects, ...categoryPresets]));
    return combined;
  }, [configForm.category, schoolSubjects]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    if (name === 'number_of_buildings') {
      const count = parseInt(value) || 1;
      setFormData({ ...formData, number_of_buildings: count });
    } else {
      let updates = { [name]: val };
      if (name === 'name') {
        updates.name_en = transliterateBangla(value);
      } else if (name === 'address') {
        updates.address_en = transliterateBangla(value);
      } else if (name === 'principal_name') {
        updates.principal_name_en = transliterateBangla(value);
      }
      setFormData(prev => ({ ...prev, ...updates }));
    }
  };

  const handleRoomCountChange = (bNum, count) => {
    setBuildingData(prev => {
      const current = prev[bNum] || { count: 0, rooms: [] };
      const newRooms = [...current.rooms];
      const targetCount = parseInt(count) || 0;
      
      if (targetCount > newRooms.length) {
        const usedNames = new Set(newRooms.map(r => String(r.room_name)));
        let nextNum = bNum * 100 + newRooms.length + 1;
        for (let i = newRooms.length; i < targetCount; i++) {
          while (usedNames.has(`${nextNum}`)) nextNum += 1;
          const roomName = `${nextNum}`;
          usedNames.add(roomName);
          nextNum += 1;
          newRooms.push({
            room_number: i + 1,
            room_name: roomName,
            bench_count: 10
          });
        }
      } else if (targetCount < newRooms.length) {
        newRooms.splice(targetCount);
      }
      
      return {
        ...prev,
        [bNum]: { count: targetCount, rooms: newRooms }
      };
    });
  };

  const handleRoomNameChange = (bNum, idx, name) => {
    setBuildingData(prev => {
      const current = prev[bNum] || { count: 0, rooms: [] };
      const newRooms = [...current.rooms];
      newRooms[idx] = { ...newRooms[idx], room_name: name };
      return { ...prev, [bNum]: { ...current, rooms: newRooms } };
    });
  };

  const handleBenchCountChange = (bNum, idx, count) => {
    setBuildingData(prev => {
      const current = prev[bNum] || { count: 0, rooms: [] };
      const newRooms = [...current.rooms];
      newRooms[idx] = { ...newRooms[idx], bench_count: parseInt(count) || 10 };
      return { ...prev, [bNum]: { ...current, rooms: newRooms } };
    });
  };

  const handleFileChange = (e, setter, removeSetter) => {
    if (e.target.files && e.target.files[0]) {
      setter(e.target.files[0]);
      if (removeSetter) removeSetter(false);
    }
  };

  const handleRemoveFile = (setter, removeSetter) => {
    setter(null);
    if (removeSetter) removeSetter(true);
  };

  const handleSaveConfig = async () => {
    if (!configForm.subject_name.trim()) {
      toast.error('বিষয়ের নাম প্রবেশ করুন');
      return;
    }
    const fullMarksVal = parseInt(configForm.full_marks) || 100;
    try {
      setSavingConfig(true);
      const payload = {
        school: parseInt(id),
        category: configForm.category,
        subject_name: configForm.subject_name.trim(),
        full_marks: fullMarksVal,
        written_max: configForm.written_max !== '' ? parseInt(configForm.written_max) : null,
        mcq_max: configForm.mcq_max !== '' ? parseInt(configForm.mcq_max) : null,
        practical_max: configForm.practical_max !== '' ? parseInt(configForm.practical_max) : null
      };

      if (editingConfigId) {
        await api.patch(`/api/subject-mark-configs/${editingConfigId}/`, payload);
        toast.success('বিষয় নম্বর কনফিগারেশন আপডেট হয়েছে');
      } else {
        await api.post('/api/subject-mark-configs/', payload);
        toast.success('বিষয় নম্বর কনফিগারেশন যোগ করা হয়েছে');
      }

      setConfigForm({
        category: 'six_to_eight',
        subject_name: '',
        full_marks: 100,
        written_max: '',
        mcq_max: '',
        practical_max: ''
      });
      setEditingConfigId(null);
      fetchMarkConfigs();
    } catch (err) {
      console.error('Failed to save subject mark config:', err);
      toast.error('কনফিগারেশন সেভ করতে ব্যর্থ হয়েছে');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleEditConfig = (cfg) => {
    setEditingConfigId(cfg.id);
    setConfigForm({
      category: cfg.category || 'six_to_eight',
      subject_name: cfg.subject_name || '',
      full_marks: cfg.full_marks || 100,
      written_max: cfg.written_max !== null && cfg.written_max !== undefined ? cfg.written_max : '',
      mcq_max: cfg.mcq_max !== null && cfg.mcq_max !== undefined ? cfg.mcq_max : '',
      practical_max: cfg.practical_max !== null && cfg.practical_max !== undefined ? cfg.practical_max : ''
    });
  };

  const handleDeleteConfig = async (configId) => {
    if (!window.confirm('আপনি কি এই বিষয়ের কনফিগারেশন ডিলিট করতে চান?')) return;
    try {
      await api.delete(`/api/subject-mark-configs/${configId}/`);
      toast.success('কনফিগারেশন মুছে ফেলা হয়েছে');
      fetchMarkConfigs();
    } catch (err) {
      console.error('Failed to delete subject mark config:', err);
      toast.error('ডিলিট করতে ব্যর্থ হয়েছে');
    }
  };

  const handleApplyPreset100 = async () => {
    try {
      setSavingConfig(true);
      const presets = [
        { category: 'six_to_eight', subject_name: 'বাংলা দ্বিতীয় পত্র', full_marks: 100, written_max: 70, mcq_max: 30, practical_max: 0 },
        { category: 'six_to_eight', subject_name: 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', full_marks: 100, written_max: 50, mcq_max: 25, practical_max: 25 },
        { category: 'six_to_eight', subject_name: 'কৃষি শিক্ষা', full_marks: 100, written_max: 50, mcq_max: 25, practical_max: 25 }
      ];

      for (const p of presets) {
        await api.post('/api/subject-mark-configs/', { school: parseInt(id), ...p });
      }

      toast.success('৬ষ্ঠ-৮ম শ্রেণির বিষয়গুলোর জন্য ১০০ মার্কস প্রিসেট যুক্ত করা হয়েছে');
      fetchMarkConfigs();
    } catch (err) {
      console.error('Failed to apply 100 marks preset:', err);
      toast.error('প্রিসেট যোগ করতে ব্যর্থ হয়েছে');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const fd = new FormData();
      
      Object.keys(formData).forEach(key => {
        fd.append(key, formData[key]);
      });
      
      if (logo) fd.append('logo', logo);

      if (signature) {
        fd.append('principal_signature', signature);
      } else if (removeSignature) {
        fd.append('principal_signature', '');
      }

      if (seal) {
        fd.append('school_seal', seal);
      } else if (removeSeal) {
        fd.append('school_seal', '');
      }

      await api.patch(`/api/schools/${id}/`, fd, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      const buildingsPayload = [];
      for (let i = 1; i <= formData.number_of_buildings; i++) {
        const bData = buildingData[i] || { count: 0, rooms: [] };
        const numRooms = bData.count || 0;
        const rooms = bData.rooms.length > 0 ? bData.rooms.map(r => ({
          room_number: r.room_number,
          room_name: r.room_name,
          bench_count: r.bench_count
        })) : [];
        
        if (rooms.length === 0 && numRooms > 0) {
          for (let j = 1; j <= numRooms; j++) {
            rooms.push({ 
              room_number: j, 
              room_name: `${i * 100 + j}`, 
              bench_count: 10 
            });
          }
        }
        
        buildingsPayload.push({
          building_number: i,
          rooms: rooms
        });
      }

      await api.post('/api/academics/buildings/bulk-setup/', {
        school_id: id,
        buildings: buildingsPayload
      });
      
      toast.success('স্কুলের তথ্য ও ভবন/রুম কনফিগারেশন আপডেট হয়েছে');
      fetchSchoolData();
      fetchBuildingData();
    } catch (err) {
      console.error('Failed to update school:', err);
      toast.error('আপডেট ব্যর্থ হয়েছে। দয়া করে আবার চেষ্টা করুন।');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 'bold' }}>
        School Settings (স্কুল এডিট)
      </Typography>

      <Grid container spacing={3}>
        {/* Basic Information */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper elevation={3} sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>সাধারণ তথ্য</Typography>
            <Divider sx={{ mb: 3 }} />
            
            <Stack spacing={3}>
              <TextField
                label="স্কুলের নাম"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                fullWidth
                required
              />
              <TextField
                label="স্কুলের নাম (ইংরেজিতে)"
                name="name_en"
                value={formData.name_en}
                onChange={handleInputChange}
                fullWidth
              />
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="EIIN (ইন নাম্বার)"
                    name="ein"
                    value={formData.ein}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="ইমেইল"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
              </Grid>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="মোবাইল নম্বর"
                    name="phone_number"
                    value={formData.phone_number}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="প্রধান শিক্ষকের নাম"
                    name="principal_name"
                    value={formData.principal_name}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
              </Grid>
              <TextField
                label="প্রধান শিক্ষকের নাম (ইংরেজিতে)"
                name="principal_name_en"
                value={formData.principal_name_en}
                onChange={handleInputChange}
                fullWidth
              />
              <TextField
                label="ঠিকানা"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                fullWidth
                multiline
                rows={2}
              />
              <TextField
                label="ঠিকানা (ইংরেজিতে)"
                name="address_en"
                value={formData.address_en}
                onChange={handleInputChange}
                fullWidth
                multiline
                rows={2}
              />
              <TextField
                label="ভবন সংখ্যা (Number of Buildings)"
                name="number_of_buildings"
                type="number"
                value={formData.number_of_buildings}
                onChange={handleInputChange}
                fullWidth
                inputProps={{ min: 1, max: 10 }}
              />

              <Divider sx={{ my: 2 }} />
              <Typography variant="h6" sx={{ mb: 1, fontWeight: 'bold', color: 'primary.main' }}>
                বার্ষিক রেজাল্ট (Continuous Assessment & Homework)
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(formData.enable_annual_result)}
                      onChange={handleInputChange}
                      name="enable_annual_result"
                      color="primary"
                    />
                  }
                  label="Enable Annual Result Assessment (বার্ষিক ধারাবাহিক মূল্যায়ন ও হোমওয়ার্ক সক্রিয় করুন)"
                />
              </Box>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Continuous Assessment Max Marks (CA Max)"
                    name="ca_max"
                    type="number"
                    value={formData.ca_max}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Homework Max Marks (HW Max)"
                    name="hw_max"
                    type="number"
                    value={formData.hw_max}
                    onChange={handleInputChange}
                    fullWidth
                  />
                </Grid>
              </Grid>

              {/* Dynamic Building-Room Inputs */}
              {Array.from({ length: formData.number_of_buildings }, (_, i) => i + 1).map(bNum => (
                <Box key={bNum} sx={{ p: 2, border: '1px solid #eee', borderRadius: 1, bgcolor: '#fcfcfc' }}>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold', color: 'primary.main' }}>
                    ভবন - {bNum} কনফিগারেশন
                  </Typography>
                  <TextField
                    label={`ভবন - ${bNum} এ রুমের সংখ্যা`}
                    type="number"
                    value={buildingData[bNum]?.count || ''}
                    onChange={(e) => handleRoomCountChange(bNum, e.target.value)}
                    fullWidth
                    size="small"
                    placeholder="রুমের সংখ্যা লিখুন (যেমন: ১০)"
                    sx={{ mb: 2 }}
                  />
                  
                  {buildingData[bNum]?.rooms.map((room, idx) => (
                    <Box key={idx} sx={{ mb: 1, display: 'flex', gap: 1 }}>
                      <TextField
                        label={`রুম ${idx + 1} নাম`}
                        value={room.room_name}
                        onChange={(e) => handleRoomNameChange(bNum, idx, e.target.value)}
                        fullWidth
                        size="small"
                      />
                      <TextField
                        label="বেঞ্চ সংখ্যা"
                        type="number"
                        value={room.bench_count}
                        onChange={(e) => handleBenchCountChange(bNum, idx, e.target.value)}
                        size="small"
                        sx={{ width: 120 }}
                      />
                    </Box>
                  ))}
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>

        {/* Media / Images */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack spacing={3}>
            {/* Logo */}
            <Card elevation={3} sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>স্কুল লোগো</Typography>
                <Avatar
                  src={logo ? URL.createObjectURL(logo) : school?.logo}
                  sx={{ width: 100, height: 100, mx: 'auto', mb: 2, border: '1px solid #ddd' }}
                  variant="rounded"
                />
                <Button
                  variant="outlined"
                  component="label"
                  startIcon={<PhotoCamera />}
                  size="small"
                >
                  Upload Logo
                  <input type="file" hidden accept="image/*" onChange={(e) => handleFileChange(e, setLogo)} />
                </Button>
              </CardContent>
            </Card>

            {/* Principal Signature */}
            <Card elevation={3} sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>প্রধান শিক্ষকের স্বাক্ষর</Typography>
                <Box sx={{ 
                  height: 60, 
                  width: '100%', 
                  border: '1px dashed #ccc', 
                  mb: 2, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  bgcolor: '#fafafa'
                }}>
                  {(!removeSignature && (signature || school?.principal_signature)) ? (
                    <img 
                      src={signature ? URL.createObjectURL(signature) : school?.principal_signature} 
                      alt="Signature" 
                      style={{ maxHeight: '100%', maxWidth: '100%' }} 
                    />
                  ) : (
                    <Typography variant="caption" color="text.secondary">No Signature Uploaded</Typography>
                  )}
                </Box>
                <Stack direction="row" spacing={1} justifyContent="center">
                  <Button
                    variant="outlined"
                    component="label"
                    startIcon={<PhotoCamera />}
                    size="small"
                  >
                    Upload
                    <input type="file" hidden accept="image/*" onChange={(e) => handleFileChange(e, setSignature, setRemoveSignature)} />
                  </Button>
                  {(signature || (!removeSignature && school?.principal_signature)) && (
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      onClick={() => handleRemoveFile(setSignature, setRemoveSignature)}
                    >
                      Remove
                    </Button>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {/* School Seal */}
            <Card elevation={3} sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center' }}>
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>স্কুল সিল (Seal)</Typography>
                <Box sx={{ mb: 2, display: 'flex', justifyContent: 'center' }}>
                  {(!removeSeal && (seal || school?.school_seal)) ? (
                    <Avatar
                      src={seal ? URL.createObjectURL(seal) : school?.school_seal}
                      sx={{ width: 80, height: 80, border: '1px solid #ddd' }}
                    />
                  ) : (
                    <Box sx={{ width: 80, height: 80, border: '1px dashed #ccc', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
                      <Typography variant="caption" color="text.secondary">No Seal</Typography>
                    </Box>
                  )}
                </Box>
                <Stack direction="row" spacing={1} justifyContent="center">
                  <Button
                    variant="outlined"
                    component="label"
                    startIcon={<PhotoCamera />}
                    size="small"
                  >
                    Upload
                    <input type="file" hidden accept="image/*" onChange={(e) => handleFileChange(e, setSeal, setRemoveSeal)} />
                  </Button>
                  {(seal || (!removeSeal && school?.school_seal)) && (
                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      onClick={() => handleRemoveFile(setSeal, setRemoveSeal)}
                    >
                      Remove
                    </Button>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        {/* Class & Subject Mark Configuration Section */}
        <Grid size={{ xs: 12 }}>
          <Paper elevation={3} sx={{ p: 3, borderRadius: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 1 }}>
                  🎓 শ্রেণি ও বিষয়ভিত্তিক পরীক্ষার পূর্ণমান সেটিং (Subject Mark Configuration)
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  স্কুলে নির্দিষ্ট শ্রেণি ও বিষয়ের পূর্ণমান (যেমন: ৬ষ্ঠ-৮ম শ্রেণিতে বাংলা ২য় বা আইসিটি ১০০/৫০ মার্কস) ম্যানুয়ালি সেট করুন।
                </Typography>
              </Box>
              <Button
                variant="outlined"
                color="secondary"
                size="small"
                startIcon={<SettingsSuggestIcon />}
                onClick={handleApplyPreset100}
                disabled={savingConfig}
              >
                ⚡ ৬ষ্ঠ-৮ম বিষয়সমূহ ১০০ মার্কস প্রিসেট যুক্ত করুন
              </Button>
            </Box>

            <Alert severity="info" icon={<InfoOutlinedIcon />} sx={{ mb: 3 }}>
              <strong>নিয়মাবলী:</strong> সফটওয়্যারে ডিফল্টভাবে ৬ষ্ঠ-৮ম শ্রেণিতে বাংলা ২য়, আইসিটি ও কৃষিতে ৫০ মার্কস এবং অন্যান্য বিষয়ে ১০০ মার্কস সেট থাকে।
              আপনার স্কুলে যদি সব বিষয়ের পরীক্ষা ১০০ মার্কসে হয় (অথবা কোনো বিষয়ের নম্বর আলাদা করতে চান), তবে নিচে সেই বিষয়ের জন্য ম্যানুয়ালি পূর্ণমান সেট করুন।
              যে বিষয়গুলো এখানে যোগ করবেন, সেগুলোর রেজাল্ট এই ম্যানুয়াল সেটিং অনুযায়ী হিসাব হবে। আর যেসব বিষয় খালি রাখবেন, সেগুলোর রেজাল্ট সফটওয়্যারের ডিফল্ট নিয়মে হবে।
            </Alert>

            {/* Input Form */}
            <Box sx={{ p: 2, mb: 3, border: '1px dashed #1976d2', borderRadius: 2, bgcolor: '#f7faff' }}>
              <Typography variant="subtitle2" sx={{ mb: 2, fontWeight: 'bold' }}>
                {editingConfigId ? '✏️ বিষয় মার্কস কনফিগারেশন সম্পাদনা' : '➕ নতুন বিষয় পূর্ণমান যোগ করুন'}
              </Typography>
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, sm: 3 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel id="category-label">শ্রেণি / ক্যাটাগরি</InputLabel>
                    <Select
                      labelId="category-label"
                      label="শ্রেণি / ক্যাটাগরি"
                      value={configForm.category}
                      onChange={(e) => setConfigForm({ ...configForm, category: e.target.value })}
                    >
                      <MenuItem value="six_to_eight">ষষ্ঠ-অষ্টম (Class 6-8)</MenuItem>
                      <MenuItem value="nine_ten">নবম-দশম (Class 9-10)</MenuItem>
                      <MenuItem value="primary">প্রাথমিক (Primary)</MenuItem>
                      <MenuItem value="all">সকল শ্রেণি (All Classes)</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>

                <Grid size={{ xs: 12, sm: 3 }}>
                  <Autocomplete
                    freeSolo
                    options={currentSubjectOptions}
                    value={configForm.subject_name}
                    onInputChange={(event, newValue) => {
                      setConfigForm(prev => ({ ...prev, subject_name: newValue || '' }));
                    }}
                    onChange={(event, newValue) => {
                      if (typeof newValue === 'string') {
                        setConfigForm(prev => ({ ...prev, subject_name: newValue }));
                      } else if (newValue) {
                        setConfigForm(prev => ({ ...prev, subject_name: newValue }));
                      } else {
                        setConfigForm(prev => ({ ...prev, subject_name: '' }));
                      }
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="বিষয়ের নাম (বাছাই/লিখুন)"
                        size="small"
                        fullWidth
                        placeholder="বাছাই করুন বা নাম লিখুন"
                      />
                    )}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 2 }}>
                  <TextField
                    label="মোট পূর্ণমান (Full Marks)"
                    type="number"
                    value={configForm.full_marks}
                    onChange={(e) => setConfigForm({ ...configForm, full_marks: e.target.value })}
                    fullWidth
                    size="small"
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <Stack direction="row" spacing={1}>
                    <TextField
                      label="লিখিত (CQ)"
                      type="number"
                      value={configForm.written_max}
                      onChange={(e) => setConfigForm({ ...configForm, written_max: e.target.value })}
                      size="small"
                    />
                    <TextField
                      label="এমসিকিউ"
                      type="number"
                      value={configForm.mcq_max}
                      onChange={(e) => setConfigForm({ ...configForm, mcq_max: e.target.value })}
                      size="small"
                    />
                    <TextField
                      label="প্র্যাকটিক্যাল"
                      type="number"
                      value={configForm.practical_max}
                      onChange={(e) => setConfigForm({ ...configForm, practical_max: e.target.value })}
                      size="small"
                    />
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12 }} sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  {editingConfigId && (
                    <Button
                      variant="outlined"
                      color="inherit"
                      size="small"
                      onClick={() => {
                        setEditingConfigId(null);
                        setConfigForm({ category: 'six_to_eight', subject_name: '', full_marks: 100, written_max: '', mcq_max: '', practical_max: '' });
                      }}
                    >
                      বাতিল
                    </Button>
                  )}
                  <Button
                    variant="contained"
                    color="primary"
                    size="small"
                    startIcon={savingConfig ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}
                    onClick={handleSaveConfig}
                    disabled={savingConfig}
                  >
                    {editingConfigId ? 'আপডেট করুন' : 'যোগ করুন'}
                  </Button>
                </Grid>
              </Grid>
            </Box>

            {/* Existing Configurations Table */}
            {markConfigs.length === 0 ? (
              <Box sx={{ p: 3, textAlign: 'center', bgcolor: '#fafafa', borderRadius: 1, border: '1px dashed #ccc' }}>
                <Typography variant="body2" color="text.secondary">
                  এখনো কোনো ম্যানুয়াল বিষয় নম্বর কনফিগারেশন যোগ করা হয়নি। এই স্কুলে সব বিষয়ে ডিফল্ট মার্কস নিয়মে রেজাল্ট হবে।
                </Typography>
              </Box>
            ) : (
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1 }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f5f5f5' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 'bold' }}>ক্যাটাগরি / শ্রেণি</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>বিষয়ের নাম</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold' }}>মোট পূর্ণমান</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 'bold' }}>লিখিত / এমসিকিউ / ব্যবহারিক</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 'bold' }}>অ্যাকশন</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {markConfigs.map((cfg) => {
                      const categoryLabels = {
                        six_to_eight: 'ষষ্ঠ-অষ্টম (Class 6-8)',
                        nine_ten: 'নবম-দশম (Class 9-10)',
                        primary: 'প্রাথমিক (Primary)',
                        all: 'সকল শ্রেণি (All Classes)'
                      };
                      const breakdown = [
                        cfg.written_max !== null && cfg.written_max !== undefined ? `লিখিত: ${cfg.written_max}` : null,
                        cfg.mcq_max !== null && cfg.mcq_max !== undefined ? `এমসিকিউ: ${cfg.mcq_max}` : null,
                        cfg.practical_max !== null && cfg.practical_max !== undefined ? `ব্যবহারিক: ${cfg.practical_max}` : null
                      ].filter(Boolean).join(' | ');

                      return (
                        <TableRow key={cfg.id} hover>
                          <TableCell>{categoryLabels[cfg.category] || cfg.category}</TableCell>
                          <TableCell sx={{ fontWeight: 500 }}>{cfg.subject_name}</TableCell>
                          <TableCell align="center">
                            <Box component="span" sx={{ px: 1.5, py: 0.5, bgcolor: '#e3f2fd', color: '#1565c0', borderRadius: 1, fontWeight: 'bold' }}>
                              {cfg.full_marks}
                            </Box>
                          </TableCell>
                          <TableCell align="center">
                            {breakdown || <Typography variant="caption" color="text.secondary">ডিফল্ট অনুপাত</Typography>}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={1} justifyContent="flex-end">
                              <IconButton size="small" color="primary" onClick={() => handleEditConfig(cfg)}>
                                <EditIcon fontSize="small" />
                              </IconButton>
                              <IconButton size="small" color="error" onClick={() => handleDeleteConfig(cfg.id)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>

        {/* Action Button */}
        <Grid size={{ xs: 12 }}>
          <Paper elevation={0} sx={{ p: 2, display: 'flex', justifyContent: 'flex-end', bgcolor: 'transparent' }}>
            <Button
              variant="contained"
              color="primary"
              size="large"
              startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
              onClick={handleSave}
              disabled={saving}
              sx={{ px: 5, borderRadius: 2 }}
            >
              {saving ? 'Saving...' : 'তথ্য সেভ করুন'}
            </Button>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
