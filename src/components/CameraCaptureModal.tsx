import { useState, useRef, useEffect, useCallback, type ChangeEvent } from 'react';
import { Camera, RefreshCw, X, Check, Plus, AlertCircle, Image as ImageIcon, Trash2 } from 'lucide-react';
import { TRANSLATIONS, type EffectiveLanguage } from '../services/settings';
import { saveCameraPermissionGranted } from '../services/cameraPermission';
import { compressImage, processImageFiles } from '../utils/imageUtils';

interface CameraCaptureModalProps {
  initialPhotos?: string[];
  onComplete: (photos: string[]) => void;
  onCancel: () => void;
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

export function CameraCaptureModal({
  initialPhotos = [],
  onComplete,
  onCancel,
  effectiveLanguage = 'ar',
  isRTL = true,
}: CameraCaptureModalProps) {
  const [photos, setPhotos] = useState<string[]>(initialPhotos);
  const [activeTab, setActiveTab] = useState<'camera' | 'review'>('camera');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isCapturing, setIsCapturing] = useState(false);

  const t = TRANSLATIONS[effectiveLanguage] || TRANSLATIONS.ar;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isStartingCameraRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
      } catch (e) {
        // ignore
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (isStartingCameraRef.current) return;
    isStartingCameraRef.current = true;
    setCameraError(null);
    stopCamera();

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      saveCameraPermissionGranted();

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err: unknown) {
      console.warn('Camera error:', err);
      setCameraError(t.cameraOpenError);
    } finally {
      isStartingCameraRef.current = false;
    }
  }, [facingMode, stopCamera, t.cameraOpenError]);

  useEffect(() => {
    if (activeTab === 'camera' && photos.length < 5) {
      const hasLiveStream = streamRef.current && streamRef.current.getTracks().some((tr) => tr.readyState === 'live');
      if (hasLiveStream && videoRef.current) {
        if (videoRef.current.srcObject !== streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
        }
        videoRef.current.play().catch(() => {});
      } else {
        startCamera();
      }
    } else {
      if (videoRef.current) {
        videoRef.current.pause();
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopCamera();
      } else if (document.visibilityState === 'visible' && activeTab === 'camera' && photos.length < 5) {
        startCamera();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopCamera();
    };
  }, [startCamera, stopCamera, activeTab, photos.length]);

  const capturePhoto = () => {
    if (!videoRef.current || photos.length >= 5 || isCapturing) return;

    setIsCapturing(true);
    try {
      const video = videoRef.current;
      const dataUrl = compressImage(video, 1200, 0.85);

      if (dataUrl) {
        const updated = [...photos, dataUrl];
        setPhotos(updated);

        if (updated.length >= 5) {
          stopCamera();
          onComplete(updated);
        } else {
          setActiveTab('review');
        }
      }
    } catch (e) {
      console.error('Failed to capture frame', e);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const newPhotos = await processImageFiles(files, photos.length, 5);
      if (newPhotos.length > 0) {
        const updated = [...photos, ...newPhotos].slice(0, 5);
        setPhotos(updated);
        if (updated.length >= 5) {
          stopCamera();
          onComplete(updated);
        } else {
          setActiveTab('review');
        }
      }
    } catch (err) {
      console.error('Error processing uploaded photos in modal', err);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const removePhoto = (index: number) => {
    const updated = photos.filter((_, i) => i !== index);
    setPhotos(updated);
    if (updated.length === 0) {
      setActiveTab('camera');
    }
  };

  const switchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  return (
    <div
      id="camera-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050a03]/82 backdrop-blur-xs px-3 sm:px-4 safe-area-modal-p"
    >
      <div
        id="camera-modal-container"
        className="relative flex flex-col w-full max-w-lg h-[90vh] max-h-[720px] bg-gradient-to-b from-[#172610] via-[#101c0b] to-[#0a1306] text-[#f2f6eb] rounded-[30px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(190,242,100,0.22)] border border-[#3c5429]"
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2e4220] shrink-0 bg-[#15220e]/90 backdrop-blur-xs z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#223516] border border-[#44612c] flex items-center justify-center text-[#c7eb5d] shadow-2xs">
              <Camera className="w-4.5 h-4.5" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-[#f2f6eb]">{t.captureMealPhotos}</h3>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              id="photo-count-badge"
              className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#c5ef56]/15 border border-[#a9dc42]/40 text-[#d8f374]"
            >
              {photos.length} {t.ofPhotos}
            </span>
            <button
              id="btn-close-camera"
              onClick={() => {
                stopCamera();
                onCancel();
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[#1b2b12] border border-[#3a5226] text-[#9eb587] hover:text-[#f2f6eb] hover:border-[#62853e] transition cursor-pointer"
              title={t.cancel}
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        {/* Body Area */}
        <div className="relative flex-1 bg-[#081005] flex flex-col items-center justify-center overflow-hidden">
          {activeTab === 'camera' && photos.length < 5 ? (
            <div className="relative w-full h-full flex flex-col items-center justify-center">
              {cameraError ? (
                <div className="flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-sm">
                  <div className="w-14 h-14 rounded-2xl bg-[#233217] border border-[#4b6731] flex items-center justify-center text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <AlertCircle className="w-7 h-7" />
                  </div>
                  <p className="text-sm text-[#dce8cd] leading-relaxed">{cameraError}</p>

                  <div className="flex flex-col gap-2.5 w-full pt-1">
                    <button
                      id="btn-retry-camera"
                      onClick={() => startCamera()}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold shadow-[0_6px_18px_rgba(186,232,72,0.25)] active:scale-[0.98] transition cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>{t.btnActivateCamera || 'إعادة المحاولة وتفعيل الكاميرا'}</span>
                    </button>

                    <button
                      id="btn-upload-fallback"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#13200c] text-[#a4b88d] hover:text-[#f2f6eb] hover:bg-[#1a2a11] text-xs font-semibold border border-[#314521] transition cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#91c73d]" />
                      <span>{t.chooseFromGallery}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {/* Scanning Guide Overlay */}
                  <div className="pointer-events-none absolute inset-8 rounded-3xl border-2 border-dashed border-[#c7eb5d]/50 flex items-center justify-center">
                    <div className="text-center px-4 py-2 rounded-full bg-[#0a1406]/70 border border-[#4a692f]/60 backdrop-blur-xs text-xs text-[#e5f0d6] font-medium">
                      {t.pointCameraAtFood}
                    </div>
                  </div>

                  {/* Camera Controls inside overlay */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-auto">
                    <button
                      id="btn-switch-camera"
                      onClick={switchCamera}
                      className="w-10 h-10 rounded-full bg-[#0c1607]/75 border border-[#4a692f]/70 backdrop-blur-xs text-[#e5f0d6] hover:text-[#c7eb5d] active:scale-95 transition flex items-center justify-center cursor-pointer"
                      title={t.switchCamera}
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <button
                      id="btn-file-select"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-10 h-10 rounded-full bg-[#0c1607]/75 border border-[#4a692f]/70 backdrop-blur-xs text-[#e5f0d6] hover:text-[#c7eb5d] active:scale-95 transition flex items-center justify-center cursor-pointer"
                      title={t.uploadFromGallery}
                    >
                      <ImageIcon className="w-4 h-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Review captured photos state */
            <div className="w-full h-full p-4 sm:p-5 flex flex-col items-center justify-between overflow-y-auto bg-gradient-to-b from-[#0d1908] to-[#081005]">
              <div className="w-full">
                <p className="text-center text-xs font-semibold text-[#9eb587] mb-3.5">
                  {t.capturedPhotosOutOfFive.replace('{count}', String(photos.length))}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-md mx-auto">
                  {photos.map((photo, idx) => (
                    <div
                      key={idx}
                      className="relative group aspect-square rounded-2xl overflow-hidden bg-[#16240e] border border-[#3e5528] shadow-md"
                    >
                      <img
                        src={photo}
                        alt={`صورة ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1.5 right-1.5 bg-[#091205]/75 border border-[#4a692f]/60 backdrop-blur-xs text-[10px] font-mono font-bold px-2 py-0.5 rounded-full text-[#d8f374]">
                        #{idx + 1}
                      </div>
                      <button
                        id={`btn-delete-photo-${idx}`}
                        onClick={() => removePhoto(idx)}
                        className="absolute bottom-1.5 left-1.5 p-1.5 rounded-xl bg-red-950/85 text-red-200 hover:bg-red-900 border border-red-800/60 transition cursor-pointer"
                        title={t.deleteMeal}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {photos.length < 5 && (
                    <button
                      id="btn-add-more-box"
                      onClick={() => setActiveTab('camera')}
                      className="aspect-square rounded-2xl border-2 border-dashed border-[#445f2c] hover:border-[#a9dc42] flex flex-col items-center justify-center text-[#9fb886] hover:text-[#d8f374] transition bg-[#15220e]/70 cursor-pointer"
                    >
                      <Plus className="w-6 h-6 mb-1" />
                      <span className="text-xs font-semibold">{t.addPhoto}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFileUpload}
        />

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-[#121e0c] border-t border-[#2d411f] flex items-center justify-between gap-3 shrink-0">
          {activeTab === 'camera' && photos.length < 5 ? (
            <div className="flex items-center justify-between w-full">
              <button
                id="btn-cancel-capture"
                onClick={() => {
                  if (photos.length > 0) {
                    setActiveTab('review');
                  } else {
                    stopCamera();
                    onCancel();
                  }
                }}
                className="px-4 py-2 rounded-full bg-[#1a2912] border border-[#394f26] text-xs font-semibold text-[#c5d6b1] hover:text-[#f2f6eb] transition cursor-pointer"
              >
                {photos.length > 0 ? t.reviewPhotos : t.cancel}
              </button>

              {/* Shutter Button */}
              <button
                id="btn-shutter-trigger"
                onClick={capturePhoto}
                disabled={isCapturing}
                className="relative flex items-center justify-center w-16 h-16 rounded-full border-4 border-[#c7eb5d] bg-[#1a2911] hover:bg-[#233617] active:scale-95 transition shadow-[0_0_24px_rgba(199,235,93,0.28)] cursor-pointer"
                title={t.captureMealPhotos}
              >
                <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#d8f374] to-[#b4e44e]" />
              </button>

              {photos.length > 0 ? (
                <button
                  id="btn-finish-direct"
                  onClick={() => {
                    stopCamera();
                    onComplete(photos);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs font-extrabold shadow-[0_6px_16px_rgba(186,232,72,0.24)] transition cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{t.complete}</span>
                </button>
              ) : (
                <div className="w-16" />
              )}
            </div>
          ) : (
            /* Review & Complete Choices */
            <div className="flex flex-col sm:flex-row items-stretch justify-between w-full gap-2.5">
              {photos.length < 5 ? (
                <div className="flex items-center gap-2 flex-1">
                  <button
                    id="btn-take-more"
                    type="button"
                    onClick={() => setActiveTab('camera')}
                    className="flex-1 py-2.5 px-3 rounded-full border border-[#3e5528] bg-[#1a2912] text-[#e5f0d6] text-xs font-semibold hover:bg-[#223516] active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#bef264]" />
                    <span>{t.takeMorePhotos || 'كاميرا'}</span>
                  </button>
                  <button
                    id="btn-upload-more-gallery"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2.5 px-3 rounded-full border border-[#3e5528] bg-[#1a2912] text-[#e5f0d6] text-xs font-semibold hover:bg-[#223516] active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#bef264]" />
                    <span>{t.uploadFromGallery || 'المعرض'}</span>
                  </button>
                </div>
              ) : (
                <div className="text-xs text-[#9eb587] text-center flex-1 py-2 font-medium">
                  {t.maxPhotosReached}
                </div>
              )}

              <button
                id="btn-complete-step"
                type="button"
                onClick={() => {
                  stopCamera();
                  onComplete(photos);
                }}
                disabled={photos.length === 0}
                className="py-2.5 px-5 rounded-full bg-gradient-to-b from-[#d8f374] via-[#c7eb5d] to-[#b4e44e] text-[#0c1506] border border-[#ecfe9e]/85 text-xs sm:text-sm font-extrabold active:scale-[0.98] transition flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(186,232,72,0.24)] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{t.complete} ({photos.length})</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
