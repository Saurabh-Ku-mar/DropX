import React, {useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Crop,
  Download,
  FilePenLine,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Minimize2,
  Monitor,
  Printer,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  AlertCircle,
  Loader2,
  Upload,
} from 'lucide-react';
import {Breadcrumbs} from '../components/Breadcrumbs';
import {useCsc} from '../context/CscContext';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {
  compressPdfClientSide,
  convertImagesToPdf,
  cropPdfPages,
  extractReorderRotatePdf,
  inspectPdfFile,
  mergePdfs,
  renderPdfPagesToDataUrls,
  splitPdfIntoSinglePages,
  transformImageCanvas,
  triggerBlobDownload,
  unlockPdfToCleanBytes,
  type RenderedPageThumb,
} from '../lib/pdfTools';

type ToolTab = 'edit' | 'merge' | 'split' | 'compress' | 'crop' | 'img2pdf' | 'imgedit';

interface EditablePageItem {
  pageNumber: number;
  selected: boolean;
  rotation: number;
  thumb?: RenderedPageThumb;
}

export const DocumentToolsPage: React.FC = () => {
  const {t, localizePath} = useI18n();
  const {setPendingPrintFile, setPendingWorkspaceFile} = useCsc();
  const navigate = useNavigate();

  const [tab, setTab] = useState<ToolTab>('edit');
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Single PDF state (Edit / Split / Compress / Crop)
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPages, setPdfPages] = useState<EditablePageItem[]>([]);
  const [pdfNeedsPassword, setPdfNeedsPassword] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');
  const [outputName, setOutputName] = useState('edited-document.pdf');
  const [lastResult, setLastResult] = useState<{blob: Blob; name: string; pages: number} | null>(null);

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<Array<{id: string; file: File; pages: number}>>([]);

  // Split result
  const [splitResults, setSplitResults] = useState<Array<{name: string; blob: Blob}>>([]);

  // Compress state
  const [compressLevel, setCompressLevel] = useState<'light' | 'balanced' | 'strong'>('balanced');

  // PDF Crop state
  const [pdfCrop, setPdfCrop] = useState({top: 5, right: 5, bottom: 5, left: 5});

  // Images to PDF state
  const [imgList, setImgList] = useState<Array<{id: string; file: File; previewUrl: string; rotation: number}>>([]);
  const [imgPageSize, setImgPageSize] = useState<'A4' | 'fit'>('A4');

  // Single Image Editor state
  const [singleImgFile, setSingleImgFile] = useState<File | null>(null);
  const [singleImgPreview, setSingleImgPreview] = useState<string>('');
  const [singleImgRot, setSingleImgRot] = useState(0);
  const [singleImgCrop, setSingleImgCrop] = useState({top: 0, right: 0, bottom: 0, left: 0});
  const [singleImgMime, setSingleImgMime] = useState<'image/jpeg' | 'image/png'>('image/jpeg');

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const mergeInputRef = useRef<HTMLInputElement>(null);
  const imgMultiRef = useRef<HTMLInputElement>(null);
  const imgSingleRef = useRef<HTMLInputElement>(null);

  const resetFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setProgressText('');
  };

  const ensurePdfExtension = (name: string) => {
    const clean = name.trim().replace(/[<>:"/\\|?*]/g, '_') || 'document.pdf';
    return clean.toLowerCase().endsWith('.pdf') ? clean : `${clean}.pdf`;
  };

  const loadSinglePdf = async (file: File, password?: string) => {
    resetFeedback();
    setLastResult(null);
    setSplitResults([]);
    setPdfFile(file);
    setOutputName(file.name.replace(/\.pdf$/i, '') + '-edited.pdf');
    setBusy(true);
    setProgressText(t.csc.processing);

    try {
      const info = await inspectPdfFile(file, password);
      if (info.needsPassword) {
        setPdfNeedsPassword(true);
        setPdfPages([]);
        setErrorMsg(info.error || t.docs.passwordDesc);
        return;
      }
      if (info.error || info.pageCount === 0) {
        setPdfNeedsPassword(false);
        setPdfPages([]);
        setErrorMsg(info.error || 'Could not read PDF pages.');
        return;
      }

      setPdfNeedsPassword(false);
      const thumbs = await renderPdfPagesToDataUrls(file, {
        password,
        maxPages: 24,
        scale: 0.45,
        quality: 0.72,
      });
      const thumbMap = new Map(thumbs.map((th) => [th.pageNumber, th]));
      const items: EditablePageItem[] = [];
      for (let i = 1; i <= info.pageCount; i++) {
        items.push({pageNumber: i, selected: true, rotation: 0, thumb: thumbMap.get(i)});
      }
      setPdfPages(items);
      if (password) {
        setSuccessMsg('PDF unlocked locally. You can preview, export an unlocked copy, or print it.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to inspect PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleUnlockAndConvert = async () => {
    if (!pdfFile || !pdfPassword) return;
    await loadSinglePdf(pdfFile, pdfPassword);
  };

  const handleSaveEditedPdf = async () => {
    if (!pdfFile) return;
    const selected = pdfPages.filter((p) => p.selected);
    if (selected.length === 0) {
      setErrorMsg('Please select at least one page to keep.');
      return;
    }
    resetFeedback();
    setBusy(true);
    setProgressText(t.csc.processing);
    try {
      const sourceFile = pdfPassword
        ? new File([await unlockPdfToCleanBytes(pdfFile, pdfPassword)], pdfFile.name, {type: 'application/pdf'})
        : pdfFile;
      const rotations: Record<number, number> = {};
      for (const p of selected) rotations[p.pageNumber] = p.rotation;
      const blob = await extractReorderRotatePdf(
        sourceFile,
        selected.map((p) => p.pageNumber),
        rotations
      );
      const name = ensurePdfExtension(outputName);
      setLastResult({blob, name, pages: selected.length});
      setSuccessMsg(`Ready: ${name} (${selected.length} pages, ${formatBytes(blob.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleAddMergeFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    resetFeedback();
    setBusy(true);
    try {
      const additions: Array<{id: string; file: File; pages: number}> = [];
      for (const file of Array.from(files)) {
        const info = await inspectPdfFile(file);
        if (info.needsPassword) {
          setErrorMsg(`"${file.name}" is password-protected. Unlock it in the View & Edit tab first.`);
          continue;
        }
        additions.push({id: crypto.randomUUID(), file, pages: info.pageCount || 1});
      }
      setMergeFiles((prev) => [...prev, ...additions]);
    } finally {
      setBusy(false);
    }
  };

  const handleMerge = async () => {
    if (mergeFiles.length < 2) {
      setErrorMsg('Add at least 2 PDF files to merge.');
      return;
    }
    resetFeedback();
    setBusy(true);
    setProgressText(t.csc.processing);
    try {
      const blob = await mergePdfs(mergeFiles.map((m) => m.file));
      const totalPages = mergeFiles.reduce((s, m) => s + m.pages, 0);
      const name = ensurePdfExtension(outputName || 'merged-document.pdf');
      setLastResult({blob, name, pages: totalPages});
      setSuccessMsg(`Merged ${mergeFiles.length} PDFs -> ${totalPages} pages (${formatBytes(blob.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not merge PDF files.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleSplit = async () => {
    if (!pdfFile) return;
    resetFeedback();
    setBusy(true);
    setProgressText(t.csc.processing);
    try {
      const chosen = pdfPages.filter((p) => p.selected).map((p) => p.pageNumber);
      const parts = await splitPdfIntoSinglePages(pdfFile, chosen.length > 0 ? chosen : undefined);
      setSplitResults(parts);
      setSuccessMsg(`Split into ${parts.length} individual PDF file(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to split PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleCompress = async () => {
    if (!pdfFile) return;
    resetFeedback();
    setBusy(true);
    const settings =
      compressLevel === 'light'
        ? {scale: 1.5, quality: 0.8}
        : compressLevel === 'balanced'
          ? {scale: 1.2, quality: 0.62}
          : {scale: 0.95, quality: 0.44};
    try {
      const blob = await compressPdfClientSide(pdfFile, {
        ...settings,
        password: pdfPassword || undefined,
        onProgress: (done, total) => setProgressText(`Compressing page ${done} / ${total}...`),
      });
      const name = ensurePdfExtension(outputName || `${pdfFile.name.replace(/\.pdf$/i, '')}-compressed.pdf`);
      setLastResult({blob, name, pages: pdfPages.length || 1});
      const pct = pdfFile.size > 0 ? Math.round(((pdfFile.size - blob.size) / pdfFile.size) * 100) : 0;
      setSuccessMsg(
        `Original: ${formatBytes(pdfFile.size)} -> Compressed: ${formatBytes(blob.size)} (${pct > 0 ? `${pct}% smaller` : 'optimized'})`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to compress PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleCropPdf = async () => {
    if (!pdfFile) return;
    resetFeedback();
    setBusy(true);
    setProgressText(t.csc.processing);
    try {
      const blob = await cropPdfPages(pdfFile, pdfCrop);
      const name = ensurePdfExtension(outputName || `${pdfFile.name.replace(/\.pdf$/i, '')}-cropped.pdf`);
      setLastResult({blob, name, pages: pdfPages.length || 1});
      setSuccessMsg(`Cropped ${pdfPages.length} page(s) -> ${formatBytes(blob.size)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not crop PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleAddImages = (files: FileList | null) => {
    if (!files) return;
    resetFeedback();
    const added = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        rotation: 0,
      }));
    setImgList((prev) => [...prev, ...added]);
  };

  const handleImagesToPdf = async () => {
    if (imgList.length === 0) {
      setErrorMsg('Please select at least one image.');
      return;
    }
    resetFeedback();
    setBusy(true);
    setProgressText(t.csc.processing);
    try {
      const blob = await convertImagesToPdf(
        imgList.map((i) => ({file: i.file, rotation: i.rotation})),
        {pageSize: imgPageSize}
      );
      const name = ensurePdfExtension(outputName || 'images-to-pdf.pdf');
      setLastResult({blob, name, pages: imgList.length});
      setSuccessMsg(`Created ${name} (${imgList.length} pages, ${formatBytes(blob.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to convert images to PDF.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleSelectSingleImage = (file: File | undefined) => {
    if (!file) return;
    resetFeedback();
    setSingleImgFile(file);
    setSingleImgRot(0);
    setSingleImgCrop({top: 0, right: 0, bottom: 0, left: 0});
    setOutputName(file.name.replace(/\.[^.]+$/, '') + '-edited.jpg');
    setSingleImgPreview(URL.createObjectURL(file));
  };

  const handleExportSingleImage = async () => {
    if (!singleImgFile) return;
    resetFeedback();
    setBusy(true);
    try {
      const blob = await transformImageCanvas(singleImgFile, {
        rotation: singleImgRot,
        crop: singleImgCrop,
        mimeType: singleImgMime,
        quality: 0.92,
      });
      const ext = singleImgMime === 'image/png' ? '.png' : '.jpg';
      const safeName = (outputName.trim() || 'edited-image').replace(/\.(jpg|jpeg|png|pdf)$/i, '') + ext;
      setLastResult({blob, name: safeName, pages: 1});
      setSuccessMsg(`Exported ${safeName} (${formatBytes(blob.size)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not export image.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendToPrint = (blob: Blob, name: string, pages: number) => {
    const file = new File([blob], name, {type: blob.type || 'application/pdf'});
    setPendingPrintFile({file, pageCount: pages});
    navigate(localizePath('/print'));
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= pdfPages.length) return;
    setPdfPages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const moveMerge = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= mergeFiles.length) return;
    setMergeFiles((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const tabs: Array<{id: ToolTab; label: string; icon: React.ElementType}> = [
    {id: 'edit', label: t.docs.tabPdfViewer, icon: FileText},
    {id: 'merge', label: t.docs.tabMerge, icon: Layers},
    {id: 'split', label: t.docs.tabSplit, icon: Scissors},
    {id: 'compress', label: t.docs.tabCompress, icon: Minimize2},
    {id: 'crop', label: t.docs.tabCropPdf, icon: Crop},
    {id: 'img2pdf', label: t.docs.tabImgToPdf, icon: FilePlus2},
    {id: 'imgedit', label: t.docs.tabImageEdit, icon: ImageIcon},
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={[{label: t.docs.title}]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-[#F8FAFC]">
            {t.docs.title}
          </h1>
          <p className="max-w-3xl text-sm text-slate-600 sm:text-base dark:text-[#94A3B8]">
            {t.docs.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const activeFile = tab === 'imgedit' ? singleImgFile : pdfFile || singleImgFile;
              if (activeFile) {
                setPendingWorkspaceFile({file: activeFile});
              }
              navigate(localizePath('/csc/workspace'));
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-4 text-xs font-bold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
          >
            <Monitor className="h-4 w-4" />
            <span>Open in Desktop Studio</span>
          </button>
          <Link
            to={localizePath('/pdf-editor')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-50/70 px-4 text-xs font-semibold text-cyan-800 hover:border-cyan-500/70 dark:bg-cyan-500/10 dark:text-[#06B6D4]"
          >
            <FilePenLine className="h-4 w-4" />
            <span>Full PDF Editor</span>
          </Link>
        </div>
      </div>

      {/* Scrollable Tool Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                resetFeedback();
                setLastResult(null);
              }}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 cyan-glow dark:border-[#06B6D4] dark:bg-[#06B6D4]/15 dark:text-[#06B6D4]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-cyan-500/40 dark:border-slate-800 dark:bg-[#101A2B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Workspace Card */}
      <div className="glass-card rounded-2xl border border-slate-200 bg-white/90 p-5 sm:p-6 dark:border-slate-800/90 dark:bg-[#101A2B]/90">
        {/* Shared Output Filename */}
        <div className="mb-5 grid grid-cols-1 gap-4 border-b border-slate-200 pb-5 sm:grid-cols-12 dark:border-slate-800">
          <div className="sm:col-span-7">
            <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              {t.docs.renameLabel}
            </label>
            <input
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
            />
          </div>
          {pdfFile && ['edit', 'split', 'compress', 'crop'].includes(tab) && (
            <div className="flex flex-wrap items-end gap-4 text-xs text-slate-600 sm:col-span-5 sm:justify-end dark:text-[#94A3B8]">
              <div>
                <p className="font-medium">{t.docs.pagesLabel}</p>
                <p className="font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {pdfPages.length || '—'}
                </p>
              </div>
              <div>
                <p className="font-medium">{t.docs.sizeLabel}</p>
                <p className="font-mono text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {formatBytes(pdfFile.size)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Feedback Banners */}
        <AnimatePresence>
          {busy && (
            <motion.div
              initial={{opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0}}
              className="mb-4 flex items-center gap-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{progressText || t.csc.processing}</span>
            </motion.div>
          )}
          {errorMsg && (
            <motion.div
              initial={{opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0}}
              className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}
          {successMsg && (
            <motion.div
              initial={{opacity: 0, y: -6}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0}}
              className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action Result Bar */}
        {lastResult && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{lastResult.name}</p>
              <p className="text-xs font-mono text-slate-600 dark:text-[#94A3B8] tabular-nums">
                {formatBytes(lastResult.blob.size)} · {lastResult.pages} {t.docs.pagesLabel}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerBlobDownload(lastResult.blob, lastResult.name)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-[#22C55E] dark:text-[#070B14] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{t.csc.downloadResult}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendToPrint(lastResult.blob, lastResult.name, lastResult.pages)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>{t.csc.sendToPrint}</span>
              </button>
            </div>
          </div>
        )}

        {/* SINGLE PDF PICKER (Edit, Split, Compress, Crop) */}
        {['edit', 'split', 'compress', 'crop'].includes(tab) && (
          <div className="space-y-5">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void loadSinglePdf(file);
              }}
            />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-dashed border-cyan-500/60 bg-cyan-500/5 px-5 text-sm font-semibold text-cyan-700 transition-colors hover:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{pdfFile ? pdfFile.name : t.docs.uploadPdf}</span>
              </button>
            </div>

            {pdfNeedsPassword && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  <KeyRound className="h-4 w-4 text-amber-500" />
                  <span>{t.docs.passwordTitle}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">{t.docs.passwordDesc}</p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    placeholder="PDF password"
                    className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleUnlockAndConvert()}
                    className="min-h-[42px] rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                  >
                    {t.docs.unlockBtn}
                  </button>
                </div>
              </div>
            )}

            {!pdfFile && !pdfNeedsPassword && (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-[#94A3B8]">{t.docs.noFileHint}</p>
            )}

            {/* TAB: EDIT (View, Select, Reorder, Rotate) */}
            {tab === 'edit' && pdfPages.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {pdfPages.map((p, idx) => (
                    <div
                      key={`${p.pageNumber}-${idx}`}
                      className={`rounded-xl border p-2.5 transition-all ${
                        p.selected
                          ? 'border-cyan-500/60 bg-slate-50 dark:border-[#06B6D4]/50 dark:bg-[#0B1220]'
                          : 'border-slate-200 bg-slate-100/50 opacity-55 dark:border-slate-800 dark:bg-[#0B1220]/40'
                      }`}
                    >
                      <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg bg-white">
                        {p.thumb ? (
                          <img
                            src={p.thumb.dataUrl}
                            alt={`Page ${p.pageNumber}`}
                            style={{transform: `rotate(${p.rotation}deg)`}}
                            className="max-h-full max-w-full object-contain transition-transform duration-200"
                          />
                        ) : (
                          <span className="font-mono text-xs text-slate-500">Page {p.pageNumber}</span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-xs">
                        <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={p.selected}
                            onChange={(e) =>
                              setPdfPages((prev) =>
                                prev.map((item, i) => (i === idx ? {...item, selected: e.target.checked} : item))
                              )
                            }
                            className="h-3.5 w-3.5 accent-cyan-500"
                          />
                          <span>P.{p.pageNumber}</span>
                        </label>
                        <span className="font-mono text-[11px] text-slate-500">{p.rotation}°</span>
                      </div>

                      <div className="mt-2 grid grid-cols-4 gap-1">
                        <button
                          type="button"
                          onClick={() => movePage(idx, -1)}
                          disabled={idx === 0}
                          title={t.docs.moveUp}
                          className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePage(idx, 1)}
                          disabled={idx === pdfPages.length - 1}
                          title={t.docs.moveDown}
                          className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? {...item, rotation: (item.rotation + 270) % 360} : item
                              )
                            )
                          }
                          title={t.docs.rotateLeft}
                          className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? {...item, rotation: (item.rotation + 90) % 360} : item
                              )
                            )
                          }
                          title={t.docs.rotateRight}
                          className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-300 cursor-pointer"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveEditedPdf()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.docs.saveSelection}</span>
                </button>
              </div>
            )}

            {/* TAB: SPLIT */}
            {tab === 'split' && pdfPages.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {pdfPages.map((p, idx) => (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() =>
                        setPdfPages((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, selected: !item.selected} : item))
                        )
                      }
                      className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold cursor-pointer ${
                        p.selected
                          ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                          : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-[#0B1220]'
                      }`}
                    >
                      P.{p.pageNumber}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSplit()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <Scissors className="h-4 w-4" />
                  <span>{t.docs.splitBtn}</span>
                </button>

                {splitResults.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {splitResults.map((part) => (
                      <div
                        key={part.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-[#0B1220]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {part.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">{formatBytes(part.blob.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerBlobDownload(part.blob, part.name)}
                          className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: COMPRESS */}
            {tab === 'compress' && pdfFile && !pdfNeedsPassword && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      {id: 'light', label: t.docs.qualityLight},
                      {id: 'balanced', label: t.docs.qualityBalanced},
                      {id: 'strong', label: t.docs.qualityStrong},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompressLevel(opt.id)}
                      className={`min-h-[48px] rounded-xl border px-4 py-3 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        compressLevel === opt.id
                          ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:border-[#06B6D4] dark:text-[#06B6D4]'
                          : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCompress()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <Minimize2 className="h-4 w-4" />
                  <span>{t.docs.compressBtn}</span>
                </button>
              </div>
            )}

            {/* TAB: CROP PDF */}
            {tab === 'crop' && pdfFile && !pdfNeedsPassword && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {(
                    [
                      {key: 'top', label: t.docs.marginTop},
                      {key: 'right', label: t.docs.marginRight},
                      {key: 'bottom', label: t.docs.marginBottom},
                      {key: 'left', label: t.docs.marginLeft},
                    ] as const
                  ).map((m) => (
                    <div key={m.key}>
                      <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                        {m.label}: <span className="font-mono">{pdfCrop[m.key]}%</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={pdfCrop[m.key]}
                        onChange={(e) => setPdfCrop((prev) => ({...prev, [m.key]: Number(e.target.value)}))}
                        className="mt-2 w-full accent-cyan-500"
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCropPdf()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <Crop className="h-4 w-4" />
                  <span>{t.docs.cropBtn}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB: MERGE PDFs */}
        {tab === 'merge' && (
          <div className="space-y-4">
            <input
              ref={mergeInputRef}
              type="file"
              accept="application/pdf"
              multiple
              className="hidden"
              onChange={(e) => void handleAddMergeFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => mergeInputRef.current?.click()}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-dashed border-cyan-500/60 bg-cyan-500/5 px-5 text-sm font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>{t.docs.uploadPdfs}</span>
            </button>

            {mergeFiles.length > 0 && (
              <ul className="space-y-2">
                {mergeFiles.map((item, idx) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#0B1220]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
                        {idx + 1}. {item.file.name}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {item.pages} {t.docs.pagesLabel} · {formatBytes(item.file.size)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveMerge(idx, -1)}
                        disabled={idx === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-35 dark:border-slate-700 dark:bg-[#101A2B] cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMerge(idx, 1)}
                        disabled={idx === mergeFiles.length - 1}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white disabled:opacity-35 dark:border-slate-700 dark:bg-[#101A2B] cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergeFiles((prev) => prev.filter((x) => x.id !== item.id))}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              disabled={busy || mergeFiles.length < 2}
              onClick={() => void handleMerge()}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 text-sm font-semibold text-white disabled:opacity-45 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
            >
              <Layers className="h-4 w-4" />
              <span>{t.docs.mergeBtn}</span>
            </button>
          </div>
        )}

        {/* TAB: MULTI-IMAGE TO PDF */}
        {tab === 'img2pdf' && (
          <div className="space-y-4">
            <input
              ref={imgMultiRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleAddImages(e.target.files)}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => imgMultiRef.current?.click()}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-dashed border-cyan-500/60 bg-cyan-500/5 px-5 text-sm font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                <span>{t.docs.uploadImages}</span>
              </button>

              <select
                value={imgPageSize}
                onChange={(e) => setImgPageSize(e.target.value as 'A4' | 'fit')}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
              >
                <option value="A4">{t.docs.pageSizeA4}</option>
                <option value="fit">{t.docs.pageSizeOriginal}</option>
              </select>
            </div>

            {imgList.length > 0 && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {imgList.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-[#0B1220]"
                  >
                    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-white">
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        style={{transform: `rotate(${item.rotation}deg)`}}
                        className="max-h-full max-w-full object-contain transition-transform"
                      />
                    </div>
                    <p className="mt-1.5 truncate text-xs text-slate-700 dark:text-slate-300">
                      {idx + 1}. {item.file.name}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setImgList((prev) =>
                            prev.map((x) => (x.id === item.id ? {...x, rotation: (x.rotation + 90) % 360} : x))
                          )
                        }
                        className="flex h-8 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#101A2B] cursor-pointer"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgList((prev) => prev.filter((x) => x.id !== item.id))}
                        className="flex h-8 flex-1 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={busy || imgList.length === 0}
              onClick={() => void handleImagesToPdf()}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 px-6 text-sm font-semibold text-white disabled:opacity-45 dark:from-[#06B6D4] dark:to-[#2563EB] cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.docs.convertBtn}</span>
            </button>
          </div>
        )}

        {/* TAB: CROP & ROTATE SINGLE IMAGE */}
        {tab === 'imgedit' && (
          <div className="space-y-5">
            <input
              ref={imgSingleRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleSelectSingleImage(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => imgSingleRef.current?.click()}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-dashed border-cyan-500/60 bg-cyan-500/5 px-5 text-sm font-semibold text-cyan-700 hover:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>{singleImgFile ? singleImgFile.name : t.docs.uploadImages}</span>
            </button>

            {singleImgPreview && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-4 lg:col-span-7 dark:border-slate-800 dark:bg-[#0B1220]">
                  <img
                    src={singleImgPreview}
                    alt="Document preview"
                    style={{
                      transform: `rotate(${singleImgRot}deg)`,
                      clipPath: `inset(${singleImgCrop.top}% ${singleImgCrop.right}% ${singleImgCrop.bottom}% ${singleImgCrop.left}%)`,
                    }}
                    className="max-h-96 max-w-full rounded-lg object-contain transition-all"
                  />
                </div>
                <div className="space-y-4 lg:col-span-5">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSingleImgRot((r) => (r + 270) % 360)}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold dark:border-slate-700 dark:bg-[#0B1220] cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {t.docs.rotateLeft}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleImgRot((r) => (r + 90) % 360)}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold dark:border-slate-700 dark:bg-[#0B1220] cursor-pointer"
                    >
                      <RotateCw className="h-4 w-4" />
                      {t.docs.rotateRight}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        {key: 'top', label: t.docs.marginTop},
                        {key: 'right', label: t.docs.marginRight},
                        {key: 'bottom', label: t.docs.marginBottom},
                        {key: 'left', label: t.docs.marginLeft},
                      ] as const
                    ).map((m) => (
                      <div key={m.key}>
                        <label className="block text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                          {m.label}: <span className="font-mono">{singleImgCrop[m.key]}%</span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={35}
                          value={singleImgCrop[m.key]}
                          onChange={(e) => setSingleImgCrop((prev) => ({...prev, [m.key]: Number(e.target.value)}))}
                          className="mt-1.5 w-full accent-cyan-500"
                        />
                      </div>
                    ))}
                  </div>

                  <select
                    value={singleImgMime}
                    onChange={(e) => setSingleImgMime(e.target.value as 'image/jpeg' | 'image/png')}
                    className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-[#0B1220] dark:text-[#F8FAFC]"
                  >
                    <option value="image/jpeg">JPEG (.jpg)</option>
                    <option value="image/png">PNG (.png)</option>
                  </select>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleExportSingleImage()}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t.docs.saveImageBtn}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
