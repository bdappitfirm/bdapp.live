import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAuthenticated } from '../utils/auth';
import api from '../utils/api';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Avatar,
  Stack,
  IconButton,
  Typography,
  Paper,
  Chip,
  CircularProgress
} from '@mui/material';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DeleteIcon from '@mui/icons-material/Delete';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import CloseIcon from '@mui/icons-material/Close';
import FlipCameraIosIcon from '@mui/icons-material/FlipCameraIos';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ColorLensIcon from '@mui/icons-material/ColorLens';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import { useToast } from './Toast';

export default function PhotoUpload({ currentPhoto, onPhotoChange, userName = 'User' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [preview, setPreview] = useState(currentPhoto || null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [rawFile, setRawFile] = useState(null);
  const [currentCutoutBlob, setCurrentCutoutBlob] = useState(null);
  const [stream, setStream] = useState(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [statusText, setStatusText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileSizeKb, setFileSizeKb] = useState(null);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);

  // Keep preview in sync with currentPhoto prop
  useEffect(() => {
    if (!open) {
      setPreview(currentPhoto || null);
    }
  }, [currentPhoto, open]);

  // Helper function to open camera with given facing mode
  const openCameraWithFacingMode = async (mode) => {
    try {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
      
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false 
      });
      setStream(mediaStream);
      setFacingMode(mode);
      
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
    } catch (err) {
      console.error('Camera error:', err);
      toast.error('ক্যামেরা অ্যাক্সেস করা যাচ্ছে না। পারমিশন চেক করুন।');
    }
  };

  // Open camera
  const handleOpenCamera = async () => {
    try {
      await openCameraWithFacingMode('environment');
      setCameraOpen(true);
      toast.info('ক্যামেরা চালু হয়েছে। "ছবি তুলুন" বাটনে ক্লিক করুন।');
    } catch (err) {
      console.error('Camera error:', err);
      toast.error('ক্যামেরা চালু করতে সমস্যা হয়েছে');
    }
  };

  // Switch camera between front and back
  const handleSwitchCamera = async () => {
    try {
      const newFacingMode = facingMode === 'environment' ? 'user' : 'environment';
      await openCameraWithFacingMode(newFacingMode);
    } catch (err) {
      console.error('Switch camera error:', err);
    }
  };

  // Capture photo from camera
  const handleCapturePhoto = async () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) {
        handleCloseCamera();
        const file = new File([blob], 'captured_photo.jpg', { type: 'image/jpeg' });
        setRawFile(file);
        setSelectedFile(file);
        setPreview(URL.createObjectURL(blob));
        setFileSizeKb(Math.round(blob.size / 1024));
        setStatusText('ছবি তোলা হয়েছে! "১. রিমুভ ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
        toast.success('ছবি তোলা হয়েছে! "১. রিমুভ ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
      }
    }, 'image/jpeg', 0.9);
  };

  // Close camera
  const handleCloseCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCameraOpen(false);
  };

  // Handle file selection from device
  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('অনুগ্রহ করে একটি ছবি ফরম্যাট ফাইল সিলেক্ট করুন');
        return;
      }

      setRawFile(file);
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      setFileSizeKb(Math.round(file.size / 1024));
      setStatusText('ছবি নেওয়া হয়েছে! "১. রিমুভ ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
      toast.success('ছবি নেওয়া হয়েছে! "১. রিমুভ ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
    }
  };

  // STEP 1: Remove Background Button Click
  const handleRemoveBackground = async () => {
    const fileToProcess = rawFile || selectedFile;
    if (!fileToProcess) {
      toast.warning('অনুগ্রহ করে প্রথমে ছবি তুলুন বা গ্যালাড়ি থেকে সিলেক্ট করুন');
      return;
    }

    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('photo', fileToProcess);

      const res = await api.post('/api/users/process-photo/remove-bg/', formData, {
        responseType: 'blob'
      });

      const blob = new Blob([res.data], { type: 'image/png' });
      setCurrentCutoutBlob(blob);
      setPreview(URL.createObjectURL(blob));
      setStatusText('আসল ব্যাকগ্রাউন্ড রিমুভ করা হয়েছে! এবার "২. এড ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
      toast.success('আসল ব্যাকগ্রাউন্ড রিমুভ করা হয়েছে! এবার "২. এড ব্যাকগ্রাউন্ড" বাটনে চাপুন।');
    } catch (err) {
      console.error('Remove BG error:', err);
      toast.error('ব্যাকগ্রাউন্ড রিমুভ করতে সমস্যা হয়েছে');
    } finally {
      setIsProcessing(false);
    }
  };

  // STEP 2: Add Navy Blue Background Button Click
  const handleAddNavyBlueBackground = async () => {
    const fileToProcess = currentCutoutBlob || rawFile || selectedFile;
    if (!fileToProcess) {
      toast.warning('অনুগ্রহ করে প্রথমে ছবি নিন বা ব্যাকগ্রাউন্ড রিমুভ করুন');
      return;
    }

    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('photo', fileToProcess, 'cutout.png');

      const res = await api.post('/api/users/process-photo/add-bg/', formData, {
        responseType: 'blob'
      });

      const blob = new Blob([res.data], { type: 'image/jpeg' });
      const finalFile = new File([blob], 'navy_blue_profile.jpg', { type: 'image/jpeg' });
      setSelectedFile(finalFile);
      setPreview(URL.createObjectURL(blob));
      setFileSizeKb(Math.round(blob.size / 1024));
      setStatusText('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করা হয়েছে! এবার আপলোড দিন।');
      toast.success('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করা হয়েছে! এবার আপলোড দিন।');
    } catch (err) {
      console.error('Add BG error:', err);
      toast.error('নেভি ব্লু ব্যাকগ্রাউন্ড যুক্ত করতে সমস্যা হয়েছে');
    } finally {
      setIsProcessing(false);
    }
  };

  // Upload photo
  const handleUpload = () => {
    if (!selectedFile) {
      toast.warning('অনুগ্রহ করে প্রথমে ছবি তুলুন বা প্রসেস করুন');
      return;
    }

    onPhotoChange(selectedFile);
    setOpen(false);
    toast.success('ছবি সফলভাবে আপলোড করা হয়েছে!');
  };

  // Remove photo
  const handleRemove = () => {
    setSelectedFile(null);
    setRawFile(null);
    setCurrentCutoutBlob(null);
    setPreview(null);
    setFileSizeKb(null);
    setStatusText('');
    onPhotoChange(null);
    toast.info('ছবি মুছে ফেলা হয়েছে');
  };

  // Open dialog
  const handleOpen = () => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    setOpen(true);
    setPreview(currentPhoto);
  };

  // Close dialog
  const handleClose = () => {
    setOpen(false);
    handleCloseCamera();
    setSelectedFile(null);
    setRawFile(null);
    setCurrentCutoutBlob(null);
    setFileSizeKb(null);
    setStatusText('');
    setPreview(currentPhoto);
  };

  return (
    <>
      {/* Photo Display with Upload Button */}
      <Box sx={{ textAlign: 'center' }}>
        <Box sx={{ position: 'relative', display: 'inline-block' }}>
          <Avatar
            src={preview || undefined}
            sx={{ 
              width: 130,
              height: 130,
              fontSize: '3rem',
              bgcolor: 'grey.100',
              color: '#002060',
              border: '4px solid #002060',
              boxShadow: 3
            }}
          >
            {!preview ? '🧑' : null}
          </Avatar>
          
          <IconButton
            sx={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              bgcolor: '#002060',
              color: 'white',
              '&:hover': { bgcolor: '#001540' },
              boxShadow: 2
            }}
            onClick={handleOpen}
          >
            <PhotoCameraIcon />
          </IconButton>
        </Box>
        
        <Typography variant="caption" display="block" sx={{ mt: 1, color: 'text.secondary', fontWeight: 'medium' }}>
          ছবি যুক্ত করতে বা তুলতে ক্যামেরা আইকনে ক্লিক করুন
        </Typography>
      </Box>

      {/* Upload Dialog */}
      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoFixHighIcon color="primary" /> প্রফাইল ছবি প্রসেসর (ব্যাকগ্রাউন্ড রিমুভ ও এড)
          <IconButton
            onClick={handleClose}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent>
          {/* Camera View */}
          {cameraOpen ? (
            <Box sx={{ textAlign: 'center' }}>
              <Paper sx={{ p: 2, bgcolor: 'black', position: 'relative', borderRadius: 2 }}>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  style={{ width: '100%', maxHeight: '380px', borderRadius: '8px' }}
                />
                <IconButton
                  onClick={handleSwitchCamera}
                  sx={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    bgcolor: 'rgba(0,0,0,0.6)',
                    color: 'white',
                    '&:hover': { bgcolor: 'rgba(0,0,0,0.8)' }
                  }}
                >
                  <FlipCameraIosIcon />
                </IconButton>
              </Paper>
              
              <Stack direction="row" spacing={2} sx={{ mt: 2 }} justifyContent="center">
                <Button
                  variant="contained"
                  startIcon={<CameraAltIcon />}
                  onClick={handleCapturePhoto}
                  size="large"
                  sx={{ bgcolor: '#002060', '&:hover': { bgcolor: '#001540' } }}
                >
                  ছবি তুলুন (Capture Photo)
                </Button>
                <Button
                  variant="outlined"
                  onClick={handleCloseCamera}
                >
                  বাতিল (Cancel)
                </Button>
              </Stack>
            </Box>
          ) : (
            <>
              {/* Instructions Header */}
              <Box sx={{ mb: 2, p: 1.5, bgcolor: '#f0f4f9', border: '1px solid #c3d4e8', borderRadius: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: '#002060' }}>
                  {statusText || 'প্রথমে ছবি তুলুন বা গ্যালাড়ি থেকে সিলেক্ট করুন, তারপর ক্রমান্বয়ে বাটনগুলোতে চাপুন।'}
                </Typography>
              </Box>

              {/* Preview Box */}
              <Box sx={{ textAlign: 'center', mb: 2, position: 'relative' }}>
                {isProcessing ? (
                  <Box sx={{ p: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                    <CircularProgress size={45} sx={{ color: '#002060' }} />
                    <Typography variant="body2" sx={{ fontWeight: 'bold', color: '#002060' }}>
                      প্রসেসিং করা হচ্ছে... অনুগ্রহ করে অপেক্ষা করুন
                    </Typography>
                  </Box>
                ) : (
                  <>
                    <Avatar
                      src={preview || undefined}
                      sx={{
                        width: 190,
                        height: 190,
                        fontSize: '4.5rem',
                        mx: 'auto',
                        bgcolor: 'grey.200',
                        border: '4px solid #002060',
                        boxShadow: 3
                      }}
                    >
                      {!preview ? '🧑' : null}
                    </Avatar>

                    {fileSizeKb && (
                      <Stack direction="row" justifyContent="center" spacing={1} sx={{ mt: 1.5 }}>
                        <Chip
                          icon={<CheckCircleIcon />}
                          label={`সাইজ: ~${fileSizeKb} KB`}
                          color="success"
                          size="small"
                          variant="outlined"
                        />
                      </Stack>
                    )}
                  </>
                )}
              </Box>

              {/* Action Buttons Stack - Always Visible */}
              <Stack spacing={1.5}>
                {/* Source Selection Buttons */}
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="outlined"
                    startIcon={<CameraAltIcon />}
                    onClick={handleOpenCamera}
                    fullWidth
                    size="medium"
                    sx={{ color: '#002060', borderColor: '#002060' }}
                  >
                    📷 ক্যামেরা চালু করুন
                  </Button>

                  <Button
                    variant="outlined"
                    startIcon={<UploadFileIcon />}
                    onClick={() => fileInputRef.current?.click()}
                    fullWidth
                    size="medium"
                    sx={{ color: '#002060', borderColor: '#002060' }}
                  >
                    📁 গ্যালাড়ি থেকে নিন
                  </Button>
                </Stack>

                {/* Step 1: Remove Background Button */}
                <Button
                  variant="contained"
                  startIcon={<ContentCutIcon />}
                  onClick={handleRemoveBackground}
                  fullWidth
                  size="large"
                  color="primary"
                  disabled={isProcessing}
                >
                  ১. রিমুভ ব্যাকগ্রাউন্ড (Remove Background)
                </Button>

                {/* Step 2: Add Navy Blue Background Button */}
                <Button
                  variant="contained"
                  startIcon={<ColorLensIcon />}
                  onClick={handleAddNavyBlueBackground}
                  fullWidth
                  size="large"
                  disabled={isProcessing}
                  sx={{ bgcolor: '#002060', '&:hover': { bgcolor: '#001540' } }}
                >
                  ২. এড ব্যাকগ্রাউন্ড (Add Navy Blue BG)
                </Button>

                {/* Step 3: Confirm & Upload Button */}
                <Button
                  variant="contained"
                  startIcon={<CheckCircleIcon />}
                  onClick={handleUpload}
                  fullWidth
                  size="large"
                  color="success"
                  disabled={!selectedFile || isProcessing}
                >
                  ৩. নিশ্চিত করুন ও আপলোড দিন (Upload Photo)
                </Button>

                {preview && (
                  <Button
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteIcon />}
                    onClick={handleRemove}
                    fullWidth
                    size="small"
                  >
                    ছবি মুছে ফেলুন (Delete Photo)
                  </Button>
                )}
              </Stack>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
              />

              <Typography variant="caption" display="block" sx={{ mt: 2, textAlign: 'center', color: 'text.secondary' }}>
                সমর্থিত ফরম্যাট: JPG, PNG, WEBP (প্রথমে ছবি নিন, তারপর ১ ও ২ নম্বর বাটনে চাপুন)
              </Typography>
            </>
          )}
        </DialogContent>

        {!cameraOpen && (
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={handleClose}>বাতিল (Cancel)</Button>
          </DialogActions>
        )}
      </Dialog>
    </>
  );
}
