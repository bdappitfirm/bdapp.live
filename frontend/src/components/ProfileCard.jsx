import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAuthenticated } from '../utils/auth';
import { useAuth } from '../context/AuthContext';
import {
  Card,
  CardContent,
  CardActions,
  Avatar,
  Typography,
  Stack,
  Button,
  IconButton,
  Chip,
  Box,
  Zoom,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Checkbox,
  List,
  ListItem,
  ListItemText,
  CircularProgress,
  Tooltip,
  MenuItem
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import PersonIcon from '@mui/icons-material/Person';
import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import PhotoUpload from './PhotoUpload';
import { useToast } from './Toast';
import api from '../utils/api';
import { canEdit, canDelete, transliterateBangla } from '../utils/helpers';
import { getMediaUrl } from '../utils/media';

/**
 * Reusable ProfileCard component with View/Edit functionality
 * Displays user profile with photo, name, role, and contact info
 * Supports inline editing with validation
 */
export default function ProfileCard({ 
  profile, 
  onUpdate, 
  showRole = true,
  showActions = true,
  showDelete = true,
  elevation = 2,
  apiEndpoint, // e.g., '/api/users/parents/{id}/' or '/api/users/teachers/{id}/'
  showDesignation = false, // For committee members
  schoolId,
  enableLinkStudents = false,
  childNames = [],
  childProfiles = [],
  forceLinkStudents = false,
  filterClassroomId,
  filterSectionId
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [processingBg, setProcessingBg] = useState(false);
  const [processingNavy, setProcessingNavy] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    first_name: '',
    first_name_en: '',
    email: '',
    phone_number: '',
    blood_group: '',
    occupation: '',
    income: '',
    designation: '',
    gender: '',
    group: '',
    ssc_board: 'Board of Intermediate and Secondary Education, Cumilla',
    ssc_roll: '',
    ssc_registration: '',
    ssc_session: '',
    ssc_gpa: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [photoFile, setPhotoFile] = useState(null);

  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [students, setStudents] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [linkSearch, setLinkSearch] = useState('');
  const [linkSaving, setLinkSaving] = useState(false);
  const [unlinkingStudentId, setUnlinkingStudentId] = useState(null);

  const [localProfile, setLocalProfile] = useState(profile);
  useEffect(() => {
    setLocalProfile(prev => ({
      ...prev,
      ...profile,
      user: { ...(prev?.user || {}), ...(profile?.user || {}) }
    }));
  }, [profile]);

  // Extract user data
  const user = (localProfile?.user || localProfile || profile?.user || profile);
  const displayName = `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.username || 'Unknown';
  const role = (localProfile?.role ?? profile?.role) || 'User';
  const displayRole = (role?.toLowerCase?.() === 'parent') ? 'অভিভাবক' : role;
  const roleLower = role?.toLowerCase?.();
  const { user: authUser } = useAuth();
  const actorRoleLower = String(authUser?.profile?.role || authUser?.role || '').toLowerCase();
  const actorUsernameLower = String(authUser?.username || authUser?.user?.username || '').toLowerCase().replace(/\u200d/g, '').trim();
  const canAdminEdit = !!(authUser?.is_superuser || authUser?.is_staff || actorRoleLower === 'admin' || actorRoleLower === 'superadmin' || actorUsernameLower === 'shamir' || actorUsernameLower === 'bdadmin' || actorUsernameLower === 'umor');
  const denyMsg = 'আপনি  এই কাজটি করার জন্য অনুমোদিত ব্যাক্তি নন, দয়া করে এডমিন অথবা প্রধান শিক্ষকের সাথে যোগাযোগ করুন, ধন্যবাদ।';

  // Robust photo URL handling: prefer absolute photo_url, then resolve relative paths
  const rawPhoto = user?.photo_url || profile?.photo_url || user?.photo || profile?.photo || null;
  const photoUrl = (() => {
    if (!rawPhoto) return null;
    if (typeof rawPhoto !== 'string') return rawPhoto;
    if (/^https?:\/\//i.test(rawPhoto)) return rawPhoto;
    try {
      const base = (api?.defaults?.baseURL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
      const normalized = rawPhoto.replace(/\\/g, '/');
      if (!normalized || normalized === '/' || normalized === 'media' || normalized === '/media' || normalized === '/media/') {
        return null;
      }
      if (normalized.startsWith('/')) return `${base}${normalized}`;
      return `${base}/media/${normalized}`;
    } catch (_) {
      return rawPhoto;
    }
  })();

  const cacheBustedPhoto = useMemo(() => {
    if (!photoUrl) return null;
    const sep = photoUrl.includes('?') ? '&' : '?';
    return `${photoUrl}${sep}v=${photoVersion}`;
  }, [photoUrl, photoVersion]);

  const handleCardPhotoUpload = async (file) => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!file) return;

    let endpoint = apiEndpoint;
    if (!endpoint) {
      if (roleLower === 'parent') {
        endpoint = `/api/users/parents/${profile?.id}/`;
      } else if (roleLower === 'teacher') {
        endpoint = `/api/users/teachers/${profile?.id}/`;
      } else if (roleLower === 'student') {
        endpoint = `/api/academics/students/${profile?.id}/`;
      } else {
        endpoint = `/api/users/${user?.id}/`;
      }
    }

    const formData = new FormData();
    formData.append('photo', file);

    try {
      await api.patch(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Photo updated');
      setPhotoVersion(v => v + 1);
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update photo');
    }
  };

  const handleDirectRemoveBG = async (e) => {
    if (e) e.stopPropagation();
    if (!cacheBustedPhoto) {
      toast.warning('কোনো ছবি পাওয়া যায়নি');
      return;
    }
    setProcessingBg(true);
    try {
      const imgRes = await fetch(cacheBustedPhoto);
      const imgBlob = await imgRes.blob();
      const fd = new FormData();
      fd.append('photo', imgBlob, 'original.jpg');

      const res = await api.post('/api/users/process-photo/remove-bg/', fd, {
        responseType: 'blob'
      });
      const cutoutBlob = new Blob([res.data], { type: 'image/png' });
      const cutoutFile = new File([cutoutBlob], 'cutout.png', { type: 'image/png' });

      await handleCardPhotoUpload(cutoutFile);
      toast.success('ব্যাকগ্রাউন্ড রিমুভ করা হয়েছে!');
    } catch (err) {
      console.error(err);
      toast.error('ব্যাকগ্রাউন্ড রিমুভ করতে সমস্যা হয়েছে');
    } finally {
      setProcessingBg(false);
    }
  };

  const handleDirectAddNavyBG = async (e) => {
    if (e) e.stopPropagation();
    if (!cacheBustedPhoto) {
      toast.warning('কোনো ছবি পাওয়া যায়নি');
      return;
    }
    setProcessingNavy(true);
    try {
      const imgRes = await fetch(cacheBustedPhoto);
      const imgBlob = await imgRes.blob();
      const fd = new FormData();
      fd.append('photo', imgBlob, 'photo.jpg');

      const res = await api.post('/api/users/process-photo/add-bg/', fd, {
        responseType: 'blob'
      });
      const navyBlob = new Blob([res.data], { type: 'image/jpeg' });
      const navyFile = new File([navyBlob], 'navy_profile.jpg', { type: 'image/jpeg' });

      await handleCardPhotoUpload(navyFile);
      toast.success('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করা হয়েছে!');
    } catch (err) {
      console.error(err);
      toast.error('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করতে সমস্যা হয়েছে');
    } finally {
      setProcessingNavy(false);
    }
  };

  const handleEdit = () => {
    if (!canAdminEdit) { toast.error(denyMsg); return; }
    setFormData({
      username: user?.username || '',
      password: '',
      first_name: user?.first_name || '',
      first_name_en: user?.first_name_en || '',
      email: user?.email || '',
      phone_number: user?.phone_number || '',
      blood_group: (profile?.blood_group ?? profile?.user?.blood_group ?? ''),
      occupation: (profile?.occupation ?? profile?.user?.occupation ?? ''),
      income: (profile?.income ?? profile?.user?.income ?? '') !== '' ? String(profile?.income ?? profile?.user?.income ?? '') : '',
      designation: profile?.designation || '',
      gender: profile?.gender || '',
      group: profile?.group || '',
      ssc_board: profile?.ssc_board || 'Board of Intermediate and Secondary Education, Cumilla',
      ssc_roll: profile?.ssc_roll || '',
      ssc_registration: profile?.ssc_registration || '',
      ssc_session: profile?.ssc_session || '',
      ssc_gpa: profile?.ssc_gpa || ''
    });
    setFormErrors({});
    setPhotoFile(null);
    setEditDialogOpen(true);
  };

  const handlePhotoChange = async (file) => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!file) return;
    setPhotoFile(file);
  };

  const loadSchoolStudents = async () => {
    if (!schoolId) return;
    setStudentsLoading(true);
    try {
      const res = await api.get('/api/academics/students/', { params: { school_id: schoolId } });
      const data = res.data?.results || res.data || [];
      let arr = Array.isArray(data) ? data : [];
      if (filterClassroomId) {
        const clsIdStr = String(filterClassroomId);
        arr = (arr || []).filter(s => String(s.classroom?.id ?? s.classroom) === clsIdStr);
      }
      if (filterSectionId) {
        const secIdStr = String(filterSectionId);
        arr = (arr || []).filter(s => String(s.section?.id ?? s.section) === secIdStr);
      }
      const sorted = [...(arr || [])].sort((a, b) => {
        const ar = parseInt(String(a?.roll_number ?? '').replace(/\D/g, ''), 10);
        const br = parseInt(String(b?.roll_number ?? '').replace(/\D/g, ''), 10);
        const aNum = Number.isNaN(ar) ? null : ar;
        const bNum = Number.isNaN(br) ? null : br;
        if (aNum !== null && bNum !== null) return aNum - bNum;
        const as = String(a?.roll_number ?? '');
        const bs = String(b?.roll_number ?? '');
        return as.localeCompare(bs, undefined, { numeric: true, sensitivity: 'base' });
      });
      setStudents(sorted);
    } catch (e) {
      console.error(e);
      setStudents([]);
    } finally {
      setStudentsLoading(false);
    }
  };

  const handleOpenLinkDialog = () => {
    setSelectedStudentIds([]);
    setLinkSearch('');
    setLinkDialogOpen(true);
    loadSchoolStudents();
  };

  const toggleStudent = (sid) => {
    setSelectedStudentIds(prev => prev.includes(sid) ? prev.filter(id => id !== sid) : [...prev, sid]);
  };

  const unlinkStudent = async (studentId) => {
    if (!studentId) return;
    setUnlinkingStudentId(true);
    
    try {
      const { data: studentData } = await api.get(`/api/academics/students/${studentId}/`);
      const userData = studentData?.user || {};
      const userId = userData?.id || studentData?.user_id;
      
      const classroomId = studentData.classroom_id || studentData.classroom?.id;
      const sectionId = studentData.section_id || studentData.section?.id;
      const schoolId = studentData.school_id || studentData.school?.id;
      
      const updatePayload = {
        user_id: userId,
        username: userData.username || '',
        first_name: userData.first_name || '',
        last_name: userData.last_name || '',
        email: userData.email || '',
        phone_number: userData.phone_number || '',
        roll_number: studentData.roll_number || '',
        guardian_id: null
      };
      
      if (classroomId) updatePayload.classroom_id = classroomId;
      if (sectionId) updatePayload.section_id = sectionId;
      if (schoolId) updatePayload.school_id = schoolId;

      await api.patch(
        `/api/academics/students/${studentId}/`,
        updatePayload,
        { headers: { 'Content-Type': 'application/json' } }
      );
      toast.success('Student unlinked successfully');
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Failed to unlink student:', error);
      toast.error('Failed to unlink student');
    } finally {
      setUnlinkingStudentId(false);
    }
  };

  const handleUnlinkStudent = (studentId, studentName) => {
    if (window.confirm(`Are you sure you want to unlink ${studentName}?`)) {
      unlinkStudent(studentId);
    }
  };

  const handleSaveLinks = async () => {
    if (!selectedStudentIds.length) { setLinkDialogOpen(false); return; }
    setLinkSaving(true);
    try {
      const parentUserId = profile?.user?.id || profile?.user_id || profile?.id;
      const parentProfileId = profile?.id;

      let failed = [];

      for (const sid of selectedStudentIds) {
        let linked = false;
        let errors = [];

        const tryJson = async (field, val) => {
          return await api.patch(
            `/api/academics/students/${sid}/`,
            { [field]: val },
            { headers: { 'Content-Type': 'application/json' } }
          );
        };

        const tryMultipart = async (field, val) => {
          const fd = new FormData();
          if (Array.isArray(val)) {
            val.forEach(v => fd.append(field, v));
          } else {
            fd.append(field, val);
          }
          return await api.patch(`/api/academics/students/${sid}/`, fd);
        };

        if (parentUserId != null) {
          try { await tryJson('guardian_id', parentUserId); linked = true; } catch (e1) { errors.push({ field: 'guardian_id', status: e1?.response?.status, data: e1?.response?.data }); }
        }
        if (!linked && parentUserId != null) {
          try { await tryJson('guardian', parentUserId); linked = true; } catch (e2) { errors.push({ field: 'guardian', status: e2?.response?.status, data: e2?.response?.data }); }
        }
        if (!linked && parentUserId != null) {
          try { await tryMultipart('guardian_user', parentUserId); linked = true; } catch (e3) { errors.push({ field: 'guardian_user', status: e3?.response?.status, data: e3?.response?.data }); }
        }
        if (!linked && parentProfileId != null) {
          try { await tryMultipart('parents', [parentProfileId]); linked = true; } catch (e4) { errors.push({ field: 'parents[]', status: e4?.response?.status, data: e4?.response?.data }); }
        }

        if (!linked) {
          failed.push(sid);
        }
      }

      if (failed.length < selectedStudentIds.length) {
        if (onUpdate) onUpdate();
      }
      setLinkDialogOpen(false);
    } catch (e) {
      console.error(e);
      toast.error('Failed to link students');
    } finally {
      setLinkSaving(false);
    }
  };

  const handleView = () => {
    setViewDialogOpen(true);
  };

  const handleUpdate = async () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      if (formData.username) fd.append('username', formData.username);
      if (formData.password) fd.append('password', formData.password);
      fd.append('first_name', formData.first_name || '');
      fd.append('first_name_en', formData.first_name_en || '');
      fd.append('email', formData.email || '');
      fd.append('phone_number', formData.phone_number || '');
      fd.append('blood_group', formData.blood_group || '');
      fd.append('occupation', formData.occupation || '');
      fd.append('income', formData.income || '');
      if (showDesignation) {
        fd.append('designation', formData.designation || '');
      }
      if ((roleLower === 'student' || localProfile?.classroom || localProfile?.roll_number || localProfile?.student_custom_id) && formData.gender) {
        fd.append('gender', formData.gender);
      }
      if ((roleLower === 'student' || localProfile?.classroom || localProfile?.roll_number || localProfile?.student_custom_id) && formData.group) {
        fd.append('group', formData.group);
      }
      if (roleLower === 'student') {
        fd.append('ssc_board', formData.ssc_board || '');
        fd.append('ssc_roll', formData.ssc_roll || '');
        fd.append('ssc_registration', formData.ssc_registration || '');
        fd.append('ssc_session', formData.ssc_session || '');
        fd.append('ssc_gpa', formData.ssc_gpa || '');
      }
      if (photoFile) fd.append('photo', photoFile);

      let endpoint = apiEndpoint;
      if (!endpoint) {
        if (roleLower === 'parent') {
          endpoint = `/api/users/parents/${profile?.id}/`;
        } else if (roleLower === 'teacher') {
          endpoint = `/api/users/teachers/${profile?.id}/`;
        } else if (roleLower === 'student') {
          endpoint = `/api/academics/students/${profile?.id}/`;
        } else {
          endpoint = `/api/users/${user?.id}/`;
        }
      }

      await api.patch(endpoint, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success('Profile updated successfully');
      setEditDialogOpen(false);
      setPhotoVersion(v => v + 1);
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error('Update profile error:', err);
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!canAdminEdit) { toast.error(denyMsg); return; }
    setDeleting(true);
    try {
      let primaryEndpoint = apiEndpoint;
      if (!primaryEndpoint) {
        if (roleLower === 'parent') {
          primaryEndpoint = `/api/users/parents/${profile?.id}/`;
        } else if (roleLower === 'teacher') {
          primaryEndpoint = `/api/users/teachers/${profile?.id}/`;
        } else if (roleLower === 'student') {
          primaryEndpoint = `/api/academics/students/${profile?.id}/`;
        } else {
          primaryEndpoint = `/api/users/${user?.id}/`;
        }
      }

      try {
        await api.delete(primaryEndpoint);
      } catch (errPrimary) {
        if (primaryEndpoint.startsWith('/api/users/') && !primaryEndpoint.includes('/parents/') && !primaryEndpoint.includes('/teachers/')) {
          throw errPrimary;
        }
        const status = errPrimary?.response?.status;
        if (status && status !== 404) {
          throw errPrimary;
        }
      }

      if (user?.id) {
        try {
          await api.delete(`/api/users/${user.id}/`);
        } catch (errUser) {
          const st = errUser?.response?.status;
          if (st && st !== 404) {
            throw errUser;
          }
        }
      }

      setDeleteDialogOpen(false);
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error(err);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Zoom in timeout={300}>
        <Card
          elevation={elevation}
          sx={{
            borderRadius: 3,
            overflow: 'hidden',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            '&:hover': { transform: 'translateY(-4px)', boxShadow: 6 },
            height: '100%',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <CardContent sx={{ flexGrow: 1, p: 3 }}>
            <Stack spacing={2} alignItems="center">
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                <PhotoUpload currentPhoto={cacheBustedPhoto} onPhotoChange={handleCardPhotoUpload} userName={displayName || 'User'} />
                <Stack direction="row" spacing={0.5} sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    startIcon={processingBg ? <CircularProgress size={12} /> : <ContentCutIcon sx={{ fontSize: 12 }} />}
                    disabled={processingBg || processingNavy}
                    onClick={handleDirectRemoveBG}
                    sx={{ fontSize: '0.68rem', py: 0.2, px: 0.5, whiteSpace: 'nowrap' }}
                  >
                    রিমুভ ব্যাকগ্রাউন্ড
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={processingNavy ? <CircularProgress size={12} color="inherit" /> : <ColorLensIcon sx={{ fontSize: 12 }} />}
                    disabled={processingBg || processingNavy}
                    onClick={handleDirectAddNavyBG}
                    sx={{ fontSize: '0.68rem', py: 0.2, px: 0.5, whiteSpace: 'nowrap', bgcolor: '#002060', '&:hover': { bgcolor: '#001540' } }}
                  >
                    এড নেভি ব্লু
                  </Button>
                </Stack>
                {showRole && (
                  <Chip
                    label={displayRole}
                    size="small"
                    color="primary"
                    sx={{ mt: 1, fontWeight: 'bold', fontSize: '0.7rem', boxShadow: 2 }}
                  />
                )}
              </Box>

              <Box sx={{ textAlign: 'center', width: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'text.primary', mb: 0, wordBreak: 'break-word' }}>
                  {displayName}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                  ({user?.username || 'unknown'})
                </Typography>
                {roleLower === 'student' && localProfile?.student_custom_id && (
                  <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'primary.main', fontWeight: 'bold', mb: 0.5 }}>
                    Custom ID: {localProfile.student_custom_id}
                  </Typography>
                )}
                {showRole && displayRole && (role?.toLowerCase?.() !== 'parent') && (
                  <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'primary.main', fontWeight: 500, mb: 0.5 }}>
                    {displayRole}
                  </Typography>
                )}
              </Box>

              <Stack spacing={1} sx={{ width: '100%' }}>
                {user?.email && (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <EmailIcon fontSize="small" color="primary" />
                    <Typography variant="body2" sx={{ wordBreak: 'break-all', fontSize: '0.85rem' }}>
                      {user.email}
                    </Typography>
                  </Stack>
                )}
                {(user?.phone_number || profile?.phone_number) && (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <PhoneIcon fontSize="small" color="primary" />
                    <Typography variant="body2" sx={{ fontSize: '0.85rem' }}>
                      {user?.phone_number || profile?.phone_number}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Stack>
          </CardContent>

          {showActions && (
            <CardActions sx={{ p: 2, pt: 0, justifyContent: 'flex-end', borderTop: '1px solid', borderColor: 'divider' }}>
              <Tooltip title="View Profile">
                <IconButton size="small" color="info" onClick={handleView}>
                  <VisibilityIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {canAdminEdit && (
                <Tooltip title="Edit Profile">
                  <IconButton size="small" color="primary" onClick={handleEdit}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {showDelete && canAdminEdit && (
                <Tooltip title="Delete Profile">
                  <IconButton size="small" color="error" onClick={() => setDeleteDialogOpen(true)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </CardActions>
          )}
        </Card>
      </Zoom>
    </>
  );
}
