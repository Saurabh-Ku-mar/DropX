import React, {useEffect, useRef, useState} from 'react';
import jsQR from 'jsqr';
import {Camera, Upload, X} from 'lucide-react';
import {extractSessionIdFromInput} from '../lib/format';

interface QRScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (sessionId: string) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({open, onClose, onDetected}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!open) return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let active = true;
    setCameraError(null);

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser. Upload a QR screenshot below.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: 'environment'}},
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setScanning(true);
          tick();
        }
      } catch {
        setCameraError(
          'Camera permission was denied or no camera is available. You can upload a QR image instead.'
        );
      }
    };

    const tick = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code?.data) {
            const parsedId = extractSessionIdFromInput(code.data);
            if (parsedId) {
              onDetected(parsedId);
              onClose();
              return;
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    void startCamera();

    return () => {
      active = false;
      setScanning(false);
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onDetected]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code?.data) {
          const parsedId = extractSessionIdFromInput(code.data);
          if (parsedId) {
            onDetected(parsedId);
            onClose();
            return;
          }
        }
        setCameraError('No valid DROPX QR code found in the selected image.');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCameraError('Could not read the selected image file.');
    };
    img.src = url;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-[#101A2B]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
              Scan Sender QR Code
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-slate-800">
          {!cameraError ? (
            <div className="relative aspect-square w-full">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              {scanning && (
                <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-cyan-400/80 shadow-[0_0_0_9999px_rgba(7,11,20,0.45)]" />
              )}
            </div>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center p-6 text-center text-sm text-slate-300">
              <p>{cameraError}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleImageUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#0B1220] dark:text-slate-200 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>Upload QR Image</span>
          </button>
        </div>
      </div>
    </div>
  );
};
