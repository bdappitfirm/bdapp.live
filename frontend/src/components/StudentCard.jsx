import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, Typography, Box, Avatar, Stack, CardActions, Button, CircularProgress } from '@mui/material';
import ProtectedButton from './ProtectedButton';
import { isAuthenticated } from '../utils/auth';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import api from '../utils/api';
import { useToast } from './Toast';
import PhotoUpload from './PhotoUpload';
import { useAuth } from '../context/AuthContext';
import { canEdit, canDelete, getCleanDisplayName } from '../utils/helpers';
import { getMediaUrl } from '../utils/media';

export default function StudentCard({ student, onUploaded, onEdit, onDelete, onClick }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [photoVersion, setPhotoVersion] = useState(0);
  const [processingBg, setProcessingBg] = useState(false);
  const [processingNavy, setProcessingNavy] = useState(false);

  // Display name logic using global helper
  const displayName = student.displayName || getCleanDisplayName(
    student.user?.first_name,
    student.user?.last_name,
    student.user?.username || student.username || 'unknown'
  );

  const className = student.classroom?.name || '';
  const sectionName = student.section?.name || '';

  const rawPhoto = student.user?.thumbnail_url || student.user?.photo_url || student.user?.photo || student.user?.profile_picture || student.photo_url || student.photo || null;
  const photoUrl = getMediaUrl(rawPhoto);
  const cacheBustedPhoto = useMemo(() => {
    if (!photoUrl) return null;
    const sep = photoUrl.includes('?') ? '&' : '?';
    return `${photoUrl}${sep}v=${photoVersion}`;
  }, [photoUrl, photoVersion]);

  const handlePhotoChange = async (file) => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    if (!file) return;
    const formData = new FormData();
    formData.append('photo', file);
    try {
      await api.post(`/api/academics/students/${student.id}/upload_photo/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Photo updated');
      setPhotoVersion((v) => v + 1);
      onUploaded && onUploaded();
    } catch (err) {
      console.error(err);
      toast.error('Failed to upload photo');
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

      await handlePhotoChange(cutoutFile);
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

      await handlePhotoChange(navyFile);
      toast.success('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করা হয়েছে!');
    } catch (err) {
      console.error(err);
      toast.error('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করতে সমস্যা হয়েছে');
    } finally {
      setProcessingNavy(false);
    }
  };

  return (
    <Card 
      sx={{ 
        borderRadius: 2,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.2s, box-shadow 0.2s',
        '&:hover': onClick ? {
          transform: 'translateY(-4px)',
          boxShadow: 4
        } : {}
      }}
      onClick={() => onClick && onClick(student)}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
            {/* Editable photo + Direct Card Buttons */}
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <PhotoUpload currentPhoto={cacheBustedPhoto} onPhotoChange={handlePhotoChange} userName={displayName || 'User'} />
              <Stack direction="column" spacing={0.5} sx={{ mt: 1, width: '100%' }}>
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
            </Box>

            {/* Always-visible small avatar next to name */}
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Avatar
                  sx={{ width: 36, height: 36 }}
                  src={cacheBustedPhoto || undefined}
                  imgProps={{ loading: "lazy" }}
                >
                  {!cacheBustedPhoto ? '🧑' : null}
                </Avatar>
                <Box>
                  <Typography variant="h6" sx={{ lineHeight: 1.2 }}>{displayName}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    ({student.user?.username || student.username || 'unknown'})
                  </Typography>
                </Box>
              </Stack>
              <Typography variant="body2">রোল: {student.roll_number || 'N/A'}</Typography>
              {className && <Typography variant="body2">শ্রেণি: {className}</Typography>}
              {sectionName && <Typography variant="body2">সেকশন: {sectionName}</Typography>}
              {student.group && <Typography variant="body2">গ্রুপ: {student.group === 'science' ? 'বিজ্ঞান' : student.group === 'arts' ? 'মানবিক' : 'ব্যবসায়'}</Typography>}
              {(student.gender || student.user?.gender || student.profile?.gender) && <Typography variant="body2">Gender: {(student.gender || student.user?.gender || student.profile?.gender) === 'female' || (student.gender || student.user?.gender || student.profile?.gender) === 'female_student' ? 'Female (ছাত্রী)' : (((student.gender || student.user?.gender || student.profile?.gender) === 'male' || (student.gender || student.user?.gender || student.profile?.gender) === 'male_student') ? 'Male (ছাত্র)' : (student.gender || student.user?.gender || student.profile?.gender))}</Typography>}
              <Typography variant="body2">রক্তের গ্রুপ: {student.blood_group || student.user?.blood_group || student.profile?.blood_group || student.student_profile?.blood_group || 'N/A'}</Typography>
              {student.father_name && <Typography variant="body2">পিতার নাম: {student.father_name}</Typography>}
              {student.mother_name && <Typography variant="body2">মাতার নাম: {student.mother_name}</Typography>}
              <Typography variant="body2">ফোন: {student.user?.phone_number || student.phone_number || 'N/A'}</Typography>
            </Box>
          </Box>
        </Box>
      </CardContent>
      <CardActions sx={{ justifyContent: 'flex-end', pt: 0 }}>
        {canEdit(user, student.user?.id, 'student') && (
          <ProtectedButton 
            size="small" 
            color="primary" 
            onClick={(e) => {
              e.stopPropagation();
              onEdit && onEdit(student);
            }}
          >
            <EditIcon fontSize="small" />
          </ProtectedButton>
        )}
        {canDelete(user, student.user?.id, 'student') && (
          <ProtectedButton 
            size="small" 
            color="error" 
            onClick={(e) => {
              e.stopPropagation();
              onDelete && onDelete(student);
            }}
          >
            <DeleteIcon fontSize="small" />
          </ProtectedButton>
        )}
      </CardActions>
    </Card>
  );
}
