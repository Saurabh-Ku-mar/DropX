import React, {useEffect, useRef, useState} from 'react';
import {Eraser, PenTool, Type, Upload, X} from 'lucide-react';
import type {PdfEditorCopy} from '../../lib/pdfEditor/copy';

interface SignatureModalProps {
  open: boolean;
  copy: PdfEditorCopy;
  onClose: () => void;
  onInsert: (dataUrl: string, widthPt: number, heightPt: number) => void;
}

const SIG_FONTS = [
  {label: 'Cursive', css: "'Brush Script MT', 'Segoe Script', cursive"},
  {label: 'Serif Italic', css: "italic Georgia, 'Times New Roman', serif"},
  {label: 'Clean Hand', css: "italic 'Trebuchet MS', sans-serif"},
];

export const SignatureModal: React.FC<SignatureModalProps> = ({open, copy, onClose, onInsert}) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [typedName, setTypedName] = useState('');
  const [fontIdx, setFontIdx] = useState(0);
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [hasStroke, setHasStroke] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{x: number; y: number} | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || tab !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
  }, [open, tab]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPtRef.current = getPos(e);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastPtRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
    if (!hasStroke) setHasStroke(true);
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setHasStroke(false);
  };

  const handleUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setUploadedUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = () => {
    if (tab === 'draw') {
      const c = canvasRef.current;
      if (!c || !hasStroke) return;
      onInsert(c.toDataURL('image/png'), 160, 56);
      onClose();
      return;
    }
    if (tab === 'type') {
      const text = typedName.trim();
      if (!text) return;
      const canvas = document.createElement('canvas');
      canvas.width = 520;
      canvas.height = 160;
      const ctx = canvas.getContext('2d')!;
      ctx.font = `56px ${SIG_FONTS[fontIdx].css}`;
      ctx.fillStyle = inkColor;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 16, 84, 488);
      onInsert(canvas.toDataURL('image/png'), 170, 54);
      onClose();
      return;
    }
    if (tab === 'upload' && uploadedUrl) {
      onInsert(uploadedUrl, 160, 60);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={copy.sig.title}
    >
      <div
        className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#0B1220]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
            {copy.sig.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#101A2B]">
          {(
            [
              ['draw', copy.sig.drawTab, PenTool],
              ['type', copy.sig.typeTab, Type],
              ['upload', copy.sig.uploadTab, Upload],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-white text-cyan-700 shadow-xs dark:bg-[#0B1220] dark:text-[#06B6D4]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab !== 'upload' && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Ink:</span>
            {['#0f172a', '#1d4ed8', '#0e7490', '#991b1b'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setInkColor(c)}
                className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                  inkColor === c ? 'border-cyan-500 scale-110' : 'border-transparent'
                }`}
                style={{backgroundColor: c}}
                aria-label={`Ink color ${c}`}
              />
            ))}
          </div>
        )}

        {tab === 'draw' && (
          <div className="space-y-2">
            <canvas
              ref={canvasRef}
              width={520}
              height={170}
              onPointerDown={handleDown}
              onPointerMove={handleMove}
              onPointerUp={handleUp}
              onPointerCancel={handleUp}
              className="h-44 w-full touch-none rounded-xl border border-dashed border-slate-300 bg-white dark:border-slate-600"
            />
            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>{copy.sig.clear}</span>
            </button>
          </div>
        )}

        {tab === 'type' && (
          <div className="space-y-3">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder={copy.sig.typePlaceholder}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
            <div className="flex flex-wrap gap-2">
              {SIG_FONTS.map((f, idx) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => setFontIdx(idx)}
                  className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                    fontIdx === idx
                      ? 'border-cyan-500 bg-cyan-50 text-cyan-800 dark:bg-cyan-500/10 dark:text-[#06B6D4]'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div
              className="flex min-h-[96px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-4xl"
              style={{fontFamily: SIG_FONTS[fontIdx].css, color: inkColor}}
            >
              {typedName || 'Signature Preview'}
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <div className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600 hover:border-cyan-500/60 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
            >
              {uploadedUrl ? (
                <img src={uploadedUrl} alt="Uploaded signature" className="max-h-24 object-contain" />
              ) : (
                <>
                  <Upload className="h-5 w-5 text-cyan-600 dark:text-[#06B6D4]" />
                  <span className="text-xs font-medium">{copy.sig.uploadBtn}</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {copy.cancelBtn}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[40px] rounded-lg bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
          >
            {copy.sig.insert}
          </button>
        </div>
      </div>
    </div>
  );
};
