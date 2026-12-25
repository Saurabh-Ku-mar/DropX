import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  FolderOpen,
  Globe,
  Highlighter,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  MousePointer2,
  PanelLeft,
  PanelRight,
  PenTool,
  Printer,
  Redo2,
  Scissors,
  ShieldAlert,
  Square,
  Type,
  Undo2,
  Upload,
  Wifi,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {ImageEditorControls} from '../components/cscWorkspace/ImageEditorControls';
import {
  PrintPreviewPanel,
  type PrintPrepSettings,
} from '../components/cscWorkspace/PrintPreviewPanel';
import {LeftSidebar} from '../components/pdfEditor/LeftSidebar';
import {RightInspector} from '../components/pdfEditor/RightInspector';
import {SignatureModal} from '../components/pdfEditor/SignatureModal';
import {PageStage} from '../components/pdfEditor/PageStage';
import {useCsc, type WorkspaceSourceJobMeta} from '../context/CscContext';
import {DEFAULT_PRICING, type PricingConfig, type PrinterInfo} from '../lib/cscApi';
import {getCscWorkspaceCopy} from '../lib/cscStudio/copy';
import {
  computePassportGridCapacity,
  DEFAULT_IMAGE_EDIT_STATE,
  DEFAULT_PASSPORT_SHEET_CONFIG,
  exportEditedImageBlob,
  exportPassportSheetPdf,
  loadImageElement,
  renderEditedImageCanvas,
  renderPassportSheetCanvas,
  type ImageEditState,
  type PassportSheetConfig,
} from '../lib/cscStudio/imageEngine';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {getPdfEditorCopy} from '../lib/pdfEditor/copy';
import {
  exportEditedPdf,
  mergePdfByteArrays,
  splitPagesToZipBlob,
} from '../lib/pdfEditor/exportEngine';
import {
  findTextAcrossPages,
  openPdfDocumentForEditing,
  renderThumbnailDataUrl,
  type PdfJsDocumentProxy,
} from '../lib/pdfEditor/renderEngine';
import {
  createObjectId,
  type ActiveTool,
  type CropMarginsPct,
  type EditorSnapshot,
  type OverlayObject,
  type PageDescriptor,
  type PdfOutlineItem,
  type TextSearchMatch,
} from '../lib/pdfEditor/types';
import {convertImagesToPdf, triggerBlobDownload} from '../lib/pdfTools';

type DocKind = 'none' | 'pdf' | 'image';
type CenterView = 'editor' | 'passport' | 'print';
type MenuKey = 'file' | 'edit' | 'view' | 'pages' | 'print' | null;

const DEFAULT_PRINT_SETTINGS: PrintPrepSettings = {
  paperSize: 'A4',
  customWidthMm: 210,
  customHeightMm: 297,
  orientation: 'portrait',
  colorMode: 'bw',
  duplex: 'single',
  copies: 1,
  pageSelection: 'all',
  pageRange: '',
  marginMm: 6,
  scaleMode: 'fit',
  printQuality: 'normal',
  printerName: 'Default Printer',
  instructions: '',
};

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode file for upload.'));
    reader.readAsDataURL(blob);
  });
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function isSupportedImageFile(file: File): boolean {
  return (
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    /\.(jpe?g|png|webp)$/i.test(file.name)
  );
}

function sanitizeOutputBaseName(name: string): string {
  const withoutExt = name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-');
  return withoutExt.replace(/-+/g, '-').slice(0, 60) || 'document';
}

export const CscWorkspacePage: React.FC = () => {
  const {lang, setLang, localizePath} = useI18n();
  const copy = useMemo(() => getCscWorkspaceCopy(lang), [lang]);
  const pdfCopy = useMemo(() => getPdfEditorCopy(lang), [lang]);
  const navigate = useNavigate();

  const {
    cscMode,
    apiBaseUrl,
    operatorToken,
    networkInfo,
    pendingWorkspaceFile,
    setPendingWorkspaceFile,
    setPendingPrintFile,
  } = useCsc();

  const workspaceRootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mergeInputRef = useRef<HTMLInputElement>(null);
  const overlayImgRef = useRef<HTMLInputElement>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);
  const imgPreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);

  // Core document identity
  const [docKind, setDocKind] = useState<DocKind>('none');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [sourceJob, setSourceJob] = useState<WorkspaceSourceJobMeta | null>(null);
  const [centerView, setCenterView] = useState<CenterView>('editor');
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);

  // Layout chrome
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'left' | 'right'>('none');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Status / feedback banners
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dispatchedToken, setDispatchedToken] = useState<string | null>(null);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [browserPrintDataUrl, setBrowserPrintDataUrl] = useState('');

  // PDF session state
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [pdfJsDoc, setPdfJsDoc] = useState<PdfJsDocumentProxy | null>(null);
  const pdfDestroyRef = useRef<(() => Promise<void>) | null>(null);
  const [pages, setPages] = useState<PageDescriptor[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [outline, setOutline] = useState<PdfOutlineItem[]>([]);
  const [overlays, setOverlays] = useState<OverlayObject[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const [sigModalOpen, setSigModalOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [searchMatches, setSearchMatches] = useState<TextSearchMatch[]>([]);
  const [searching, setSearching] = useState(false);

  // Undo / Redo history for PDF editing
  const [pdfUndoStack, setPdfUndoStack] = useState<EditorSnapshot[]>([]);
  const [pdfRedoStack, setPdfRedoStack] = useState<EditorSnapshot[]>([]);

  // Image session state
  const [imgObjectUrl, setImgObjectUrl] = useState('');
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [imgEditState, setImgEditState] = useState<ImageEditState>(DEFAULT_IMAGE_EDIT_STATE);
  const [imgUndoStack, setImgUndoStack] = useState<ImageEditState[]>([]);
  const [imgRedoStack, setImgRedoStack] = useState<ImageEditState[]>([]);
  const [passportConfig, setPassportConfig] = useState<PassportSheetConfig>(
    DEFAULT_PASSPORT_SHEET_CONFIG
  );
  const [imgThumbUrl, setImgThumbUrl] = useState('');
  const [sheetThumbUrl, setSheetThumbUrl] = useState('');
  const [dirty, setDirty] = useState(false);

  // Print prep state
  const [printSettings, setPrintSettings] = useState<PrintPrepSettings>(DEFAULT_PRINT_SETTINGS);
  const [printPreviewPage, setPrintPreviewPage] = useState(1);
  const [printPreviewUrl, setPrintPreviewUrl] = useState('');

  const pricing: PricingConfig = networkInfo?.pricing || DEFAULT_PRICING;
  const printers: PrinterInfo[] = networkInfo?.agent?.printers || [];
  const agentConnected = Boolean(networkInfo?.agent?.connected);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) || pages[0] || null,
    [pages, activePageId]
  );
  const activePageIndex = useMemo(
    () => (activePage ? pages.findIndex((p) => p.id === activePage.id) : -1),
    [pages, activePage]
  );
  const selectedObject = useMemo(
    () => overlays.find((o) => o.id === selectedObjectId) || null,
    [overlays, selectedObjectId]
  );
  const pageOverlays = useMemo(
    () => (activePage ? overlays.filter((o) => o.pageId === activePage.id) : []),
    [overlays, activePage]
  );
  const pageSearchHits = useMemo(
    () => (activePage ? searchMatches.filter((m) => m.pageId === activePage.id) : []),
    [searchMatches, activePage]
  );

  // Cleanup PDF.js worker doc and object URLs on unmount
  useEffect(() => {
    return () => {
      if (pdfDestroyRef.current) void pdfDestroyRef.current();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (imgObjectUrl) URL.revokeObjectURL(imgObjectUrl);
    };
  }, [imgObjectUrl]);

  // Outside click / Escape closes top menu dropdowns
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const clearDocumentState = useCallback(async () => {
    if (pdfDestroyRef.current) {
      await pdfDestroyRef.current();
      pdfDestroyRef.current = null;
    }
    setPdfBytes(null);
    setPdfJsDoc(null);
    setPages([]);
    setActivePageId(null);
    setSelectedPageIds([]);
    setOutline([]);
    setOverlays([]);
    setFormValues({});
    setSelectedObjectId(null);
    setSearchMatches([]);
    setPdfUndoStack([]);
    setPdfRedoStack([]);

    if (imgObjectUrl) URL.revokeObjectURL(imgObjectUrl);
    setImgObjectUrl('');
    setImgElement(null);
    setImgEditState(DEFAULT_IMAGE_EDIT_STATE);
    setImgUndoStack([]);
    setImgRedoStack([]);
    setPassportConfig(DEFAULT_PASSPORT_SHEET_CONFIG);
    setImgThumbUrl('');
    setSheetThumbUrl('');

    setDocKind('none');
    setFileName('');
    setFileSize(0);
    setSourceJob(null);
    setCenterView('editor');
    setPrintPreviewUrl('');
    setPrintPreviewPage(1);
    setDispatchedToken(null);
    setStatusMessage(null);
    setErrorMessage(null);
    setDirty(false);
    setPrintSettings(DEFAULT_PRINT_SETTINGS);
  }, [imgObjectUrl]);

  const loadWorkspaceFile = useCallback(
    async (file: File, jobMeta?: WorkspaceSourceJobMeta) => {
      setErrorMessage(null);
      setStatusMessage(null);
      setDispatchedToken(null);
      setBusy(true);
      try {
        if (isPdfFile(file)) {
          if (pdfDestroyRef.current) {
            await pdfDestroyRef.current();
            pdfDestroyRef.current = null;
          }
          if (imgObjectUrl) URL.revokeObjectURL(imgObjectUrl);
          setImgObjectUrl('');
          setImgElement(null);

          const bytes = await file.arrayBuffer();
          const session = await openPdfDocumentForEditing(bytes);
          pdfDestroyRef.current = session.destroy;
          setPdfBytes(bytes);
          setPdfJsDoc(session.doc);
          setPages(session.pages);
          setActivePageId(session.pages[0]?.id || null);
          setSelectedPageIds([]);
          setOutline(session.outline);
          setOverlays([]);
          setFormValues({});
          setSelectedObjectId(null);
          setSearchMatches([]);
          setPdfUndoStack([]);
          setPdfRedoStack([]);
          setDocKind('pdf');
          setFileName(file.name);
          setFileSize(file.size);
          setZoom(window.innerWidth < 768 ? 0.58 : 0.92);
          setCenterView('editor');
          setPrintPreviewPage(1);
          setDirty(false);
        } else if (isSupportedImageFile(file)) {
          if (pdfDestroyRef.current) {
            await pdfDestroyRef.current();
            pdfDestroyRef.current = null;
          }
          setPdfBytes(null);
          setPdfJsDoc(null);
          setPages([]);
          setOverlays([]);
          if (imgObjectUrl) URL.revokeObjectURL(imgObjectUrl);

          const url = URL.createObjectURL(file);
          const imgEl = await loadImageElement(url);
          setImgObjectUrl(url);
          setImgElement(imgEl);
          setImgEditState({
            ...DEFAULT_IMAGE_EDIT_STATE,
            targetWidth: imgEl.naturalWidth,
            targetHeight: imgEl.naturalHeight,
          });
          setImgUndoStack([]);
          setImgRedoStack([]);
          setPassportConfig(DEFAULT_PASSPORT_SHEET_CONFIG);
          setDocKind('image');
          setFileName(file.name);
          setFileSize(file.size);
          setZoom(1.0);
          setCenterView('editor');
          setPrintPreviewPage(1);
          setDirty(false);
        } else {
          setErrorMessage(
            lang === 'hi'
              ? 'कृपया PDF, JPG, PNG या WebP फ़ाइल चुनें।'
              : 'Please open a PDF, JPG, PNG, or WebP file.'
          );
          return;
        }

        if (jobMeta) {
          setSourceJob(jobMeta);
          setPrintSettings({
            ...DEFAULT_PRINT_SETTINGS,
            paperSize: jobMeta.paperSize || 'A4',
            colorMode: jobMeta.colorMode || 'bw',
            duplex: jobMeta.duplex || 'single',
            orientation: jobMeta.orientation || 'portrait',
            copies: jobMeta.copies || 1,
            pageSelection: jobMeta.pageSelection || 'all',
            pageRange: jobMeta.pageRange || '',
            printerName: jobMeta.printerName || 'Default Printer',
            instructions: jobMeta.instructions || '',
          });
        } else {
          setSourceJob(null);
          setPrintSettings({
            ...DEFAULT_PRINT_SETTINGS,
            printerName: networkInfo?.agent?.defaultPrinter || 'Default Printer',
          });
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to open file.');
      } finally {
        setBusy(false);
      }
    },
    [imgObjectUrl, lang, networkInfo?.agent?.defaultPrinter]
  );

  // Consume handoff file from Operator Dashboard or Document Tools on arrival
  useEffect(() => {
    if (!pendingWorkspaceFile) return;
    const payload = pendingWorkspaceFile;
    setPendingWorkspaceFile(null);
    void loadWorkspaceFile(payload.file, payload.sourceJob);
  }, [pendingWorkspaceFile, setPendingWorkspaceFile, loadWorkspaceFile]);

  // Re-render live image preview canvas whenever edits change
  useEffect(() => {
    if (docKind !== 'image' || !imgElement) return;
    let cancelled = false;
    const draw = async () => {
      try {
        const previewCanvas = await renderEditedImageCanvas(imgElement, imgEditState, 1100);
        if (cancelled) return;
        const target = imgPreviewCanvasRef.current;
        if (target && (centerView === 'editor' && !passportConfig.enabled)) {
          target.width = previewCanvas.width;
          target.height = previewCanvas.height;
          const ctx = target.getContext('2d');
          ctx?.clearRect(0, 0, target.width, target.height);
          ctx?.drawImage(previewCanvas, 0, 0);
        }
        setImgThumbUrl(previewCanvas.toDataURL('image/png'));

        if (passportConfig.enabled || centerView === 'passport') {
          const sheet = await renderPassportSheetCanvas(previewCanvas, passportConfig, 140);
          if (cancelled) return;
          const sTarget = sheetCanvasRef.current;
          if (sTarget) {
            sTarget.width = sheet.width;
            sTarget.height = sheet.height;
            const sCtx = sTarget.getContext('2d');
            sCtx?.drawImage(sheet, 0, 0);
          }
          setSheetThumbUrl(sheet.toDataURL('image/jpeg', 0.85));
        }
      } catch {
        // Ignore transient canvas errors
      }
    };
    const timer = window.setTimeout(() => void draw(), 40);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [docKind, imgElement, imgEditState, passportConfig, centerView]);

  // Update Print Preview image URL when entering Print Preview tab or switching preview page
  useEffect(() => {
    if (centerView !== 'print') return;
    let cancelled = false;

    const refreshPreview = async () => {
      if (docKind === 'image') {
        setPrintPreviewUrl(passportConfig.enabled ? sheetThumbUrl || imgThumbUrl : imgThumbUrl);
        return;
      }
      if (docKind === 'pdf' && pdfJsDoc && pages.length > 0) {
        const idx = Math.max(0, Math.min(pages.length - 1, printPreviewPage - 1));
        const p = pages[idx];
        if (!p.sourcePageNumber) {
          setPrintPreviewUrl('');
          return;
        }
        try {
          const url = await renderThumbnailDataUrl(pdfJsDoc, p.sourcePageNumber, p.rotation, 640);
          if (!cancelled) setPrintPreviewUrl(url);
        } catch {
          if (!cancelled) setPrintPreviewUrl('');
        }
      }
    };
    void refreshPreview();
    return () => {
      cancelled = true;
    };
  }, [
    centerView,
    docKind,
    imgThumbUrl,
    sheetThumbUrl,
    passportConfig.enabled,
    pdfJsDoc,
    pages,
    printPreviewPage,
  ]);

  // PDF undo/redo helpers
  const snapshotPdf = useCallback(() => {
    setPdfUndoStack((prev) => [
      ...prev.slice(-24),
      {
        pages: pages.map((p) => ({...p, crop: {...p.crop}})),
        overlays: overlays.map((o) => ({...o, points: o.points ? [...o.points] : undefined})),
        formValues: {...formValues},
      },
    ]);
    setPdfRedoStack([]);
    setDirty(true);
  }, [pages, overlays, formValues]);

  const handleUndo = () => {
    if (docKind === 'pdf') {
      if (pdfUndoStack.length === 0) return;
      const last = pdfUndoStack[pdfUndoStack.length - 1];
      setPdfRedoStack((prev) => [...prev, {pages, overlays, formValues}]);
      setPdfUndoStack((prev) => prev.slice(0, -1));
      setPages(last.pages);
      setOverlays(last.overlays);
      setFormValues(last.formValues);
      if (!last.pages.some((p) => p.id === activePageId)) {
        setActivePageId(last.pages[0]?.id || null);
      }
    } else if (docKind === 'image') {
      if (imgUndoStack.length === 0) return;
      const last = imgUndoStack[imgUndoStack.length - 1];
      setImgRedoStack((prev) => [...prev, imgEditState]);
      setImgUndoStack((prev) => prev.slice(0, -1));
      setImgEditState(last);
    }
  };

  const handleRedo = () => {
    if (docKind === 'pdf') {
      if (pdfRedoStack.length === 0) return;
      const next = pdfRedoStack[pdfRedoStack.length - 1];
      setPdfUndoStack((prev) => [...prev, {pages, overlays, formValues}]);
      setPdfRedoStack((prev) => prev.slice(0, -1));
      setPages(next.pages);
      setOverlays(next.overlays);
      setFormValues(next.formValues);
    } else if (docKind === 'image') {
      if (imgRedoStack.length === 0) return;
      const next = imgRedoStack[imgRedoStack.length - 1];
      setImgUndoStack((prev) => [...prev, imgEditState]);
      setImgRedoStack((prev) => prev.slice(0, -1));
      setImgEditState(next);
    }
  };

  const updateImageState = (patch: Partial<ImageEditState>) => {
    setImgUndoStack((prev) => [...prev.slice(-24), imgEditState]);
    setImgRedoStack([]);
    setImgEditState((prev) => ({...prev, ...patch}));
    setDirty(true);
  };

  const updatePassportConfig = (patch: Partial<PassportSheetConfig>) => {
    setPassportConfig((prev) => ({...prev, ...patch}));
    setDirty(true);
  };

  // PDF Page Operations
  const handleAddBlankPage = () => {
    if (docKind !== 'pdf') return;
    snapshotPdf();
    const blank: PageDescriptor = {
      id: createObjectId('pg'),
      sourcePageNumber: null,
      rotation: 0,
      widthPt: 595.28,
      heightPt: 841.89,
      crop: {top: 0, right: 0, bottom: 0, left: 0},
    };
    setPages((prev) => [...prev, blank]);
    setActivePageId(blank.id);
  };

  const handleDuplicatePage = (pageId: string) => {
    const idx = pages.findIndex((p) => p.id === pageId);
    if (idx < 0) return;
    snapshotPdf();
    const orig = pages[idx];
    const dup: PageDescriptor = {
      ...orig,
      id: createObjectId('pg'),
      crop: {...orig.crop},
    };
    const next = [...pages];
    next.splice(idx + 1, 0, dup);
    setPages(next);
    setActivePageId(dup.id);
  };

  const handleRotatePage = (pageId: string) => {
    snapshotPdf();
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? {...p, rotation: (p.rotation + 90) % 360} : p))
    );
  };

  const handleDeletePage = (pageId: string) => {
    if (pages.length <= 1) return;
    snapshotPdf();
    const next = pages.filter((p) => p.id !== pageId);
    setPages(next);
    setOverlays((prev) => prev.filter((o) => o.pageId !== pageId));
    if (activePageId === pageId) setActivePageId(next[0]?.id || null);
  };

  const handleReorderPages = (fromIdx: number, toIdx: number) => {
    snapshotPdf();
    setPages((prev) => {
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
  };

  const handleUpdatePageCrop = (pageId: string, crop: CropMarginsPct, applyAll: boolean) => {
    snapshotPdf();
    setPages((prev) =>
      prev.map((p) => (applyAll || p.id === pageId ? {...p, crop: {...crop}} : p))
    );
  };

  const handleMergeExtraPdfs = async (files: FileList | null) => {
    if (!files || files.length === 0 || !pdfBytes) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const currentBytes = await exportEditedPdf({
        sourceBytes: pdfBytes,
        pages,
        overlays,
        formValues,
      });
      const extra: Uint8Array[] = [currentBytes];
      for (const f of Array.from(files)) {
        if (isPdfFile(f)) {
          extra.push(new Uint8Array(await f.arrayBuffer()));
        }
      }
      const merged = await mergePdfByteArrays(extra);
      const mergedFile = new File(
        [merged.slice().buffer as ArrayBuffer],
        `${sanitizeOutputBaseName(fileName)}-merged.pdf`,
        {type: 'application/pdf'}
      );
      await loadWorkspaceFile(mergedFile, sourceJob || undefined);
      setStatusMessage(
        lang === 'hi'
          ? 'PDF फ़ाइलें सफलतापूर्वक मर्ज हो गईं।'
          : 'Merged PDF files cleanly into your workspace.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to merge PDFs.');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitZip = async () => {
    if (!pdfBytes || pages.length === 0) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const zipBlob = await splitPagesToZipBlob({
        sourceBytes: pdfBytes,
        pages,
        overlays,
        formValues,
        baseName: fileName || 'document',
        selectedOnly: selectedPageIds.length > 0,
        selectedPageIds,
      });
      triggerBlobDownload(zipBlob, `${sanitizeOutputBaseName(fileName)}-pages.zip`);
      setStatusMessage(
        lang === 'hi' ? 'पेज ZIP फ़ाइल डाउनलोड हो गई।' : 'Split pages ZIP downloaded.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Split failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleInsertOverlayImage = (file?: File) => {
    if (!file || !activePage) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      snapshotPdf();
      const obj: OverlayObject = {
        id: createObjectId('image'),
        pageId: activePage.id,
        kind: 'image',
        x: 48,
        y: 64,
        width: 160,
        height: 120,
        rotation: 0,
        opacity: 1,
        dataUrl: reader.result,
        aspectLocked: true,
      };
      setOverlays((prev) => [...prev, obj]);
      setSelectedObjectId(obj.id);
      setActiveTool('select');
    };
    reader.readAsDataURL(file);
  };

  const handleRunFind = async () => {
    if (!pdfJsDoc || !findQuery.trim()) {
      setSearchMatches([]);
      return;
    }
    setSearching(true);
    try {
      const hits = await findTextAcrossPages(pdfJsDoc, pages, findQuery);
      setSearchMatches(hits);
    } finally {
      setSearching(false);
    }
  };

  const handleReplaceMatches = () => {
    if (searchMatches.length === 0) return;
    snapshotPdf();
    const added: OverlayObject[] = searchMatches.map((m) => ({
      id: createObjectId('cover_replace'),
      pageId: m.pageId,
      kind: 'cover_replace',
      x: m.x,
      y: m.y,
      width: Math.max(m.width + 6, replaceText.length * 7),
      height: Math.max(16, m.height + 2),
      rotation: 0,
      opacity: 1,
      text: replaceText,
      fontFamily: 'Helvetica',
      fontSize: Math.max(8, Math.round(m.height * 0.85)),
      color: '#0f172a',
      backgroundColor: '#ffffff',
      align: 'left',
    }));
    setOverlays((prev) => [...prev, ...added]);
    setSearchMatches([]);
  };

  // Build final edited output Blob for download, Smart Print handoff, or Operator Dispatch
  const buildEditedOutput = async (): Promise<{blob: Blob; outName: string; outPages: number}> => {
    const base = sanitizeOutputBaseName(fileName);
    if (docKind === 'pdf' && pdfBytes) {
      const bytes = await exportEditedPdf({
        sourceBytes: pdfBytes,
        pages,
        overlays,
        formValues,
      });
      return {
        blob: new Blob([bytes.slice().buffer as ArrayBuffer], {type: 'application/pdf'}),
        outName: `edited-${base}.pdf`,
        outPages: pages.length,
      };
    }
    if (docKind === 'image' && imgElement) {
      if (passportConfig.enabled) {
        const pdfBlob = await exportPassportSheetPdf(imgElement, imgEditState, passportConfig);
        return {
          blob: pdfBlob,
          outName: `passport-sheet-${base}.pdf`,
          outPages: 1,
        };
      }
      const imgBlob = await exportEditedImageBlob(imgElement, imgEditState);
      const ext =
        imgEditState.outputFormat === 'image/png'
          ? 'png'
          : imgEditState.outputFormat === 'image/webp'
            ? 'webp'
            : 'jpg';
      return {
        blob: imgBlob,
        outName: `edited-${base}.${ext}`,
        outPages: 1,
      };
    }
    throw new Error('No document loaded.');
  };

  const handleSaveCopy = async () => {
    if (docKind === 'none') return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const {blob, outName} = await buildEditedOutput();
      triggerBlobDownload(blob, outName);
      setStatusMessage(
        lang === 'hi'
          ? `एडिटेड कॉपी "${outName}" सेव हो गई। मूल फ़ाइल सुरक्षित है।`
          : `Saved separate edited copy "${outName}". Original file untouched.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleConvertImageToPdf = async () => {
    if (docKind !== 'image' || !imgElement) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const editedBlob = await exportEditedImageBlob(imgElement, {
        ...imgEditState,
        outputFormat: 'image/jpeg',
      });
      const imgFile = new File([editedBlob], `${sanitizeOutputBaseName(fileName)}.jpg`, {
        type: 'image/jpeg',
      });
      const pdfBlob = await convertImagesToPdf([{file: imgFile}], {pageSize: 'A4'});
      triggerBlobDownload(pdfBlob, `edited-${sanitizeOutputBaseName(fileName)}.pdf`);
      setStatusMessage(
        lang === 'hi' ? 'A4 PDF कॉपी डाउनलोड हो गई।' : 'Saved edited image as A4 PDF.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'PDF conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportPassportSheet = async (kind: 'pdf' | 'img') => {
    if (docKind !== 'image' || !imgElement) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      if (kind === 'pdf') {
        const blob = await exportPassportSheetPdf(imgElement, imgEditState, passportConfig);
        triggerBlobDownload(blob, `passport-sheet-${sanitizeOutputBaseName(fileName)}.pdf`);
        setStatusMessage(
          lang === 'hi' ? 'पासपोर्ट शीट PDF डाउनलोड हो गई।' : 'Passport sheet PDF saved.'
        );
      } else {
        const photoCanvas = await renderEditedImageCanvas(imgElement, imgEditState);
        const sheetCanvas = await renderPassportSheetCanvas(photoCanvas, passportConfig, 240);
        const blob = await new Promise<Blob>((resolve, reject) =>
          sheetCanvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Export failed.'))),
            'image/jpeg',
            0.94
          )
        );
        triggerBlobDownload(blob, `passport-sheet-${sanitizeOutputBaseName(fileName)}.jpg`);
        setStatusMessage(
          lang === 'hi' ? 'पासपोर्ट शीट इमेज डाउनलोड हो गई।' : 'Passport sheet image saved.'
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Passport export failed.');
    } finally {
      setBusy(false);
    }
  };

  // Explicit operator confirmation dispatch -> creates separate linked job on server
  const handleOperatorConfirmDispatch = async () => {
    if (!operatorToken || docKind === 'none') return;
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const {blob, outName} = await buildEditedOutput();
      const base64 = await blobToBase64(blob);
      const targetJobId = sourceJob?.id || 'direct';
      const res = await fetch(
        `${apiBaseUrl}/api/csc/operator/jobs/${encodeURIComponent(targetJobId)}/send-edited`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${operatorToken}`,
          },
          body: JSON.stringify({
            operatorConfirmed: true,
            fileName: outName,
            mimeType: blob.type || 'application/pdf',
            fileDataBase64: base64,
            paperSize: printSettings.paperSize,
            customWidthMm: printSettings.customWidthMm,
            customHeightMm: printSettings.customHeightMm,
            colorMode: printSettings.colorMode,
            duplex: printSettings.duplex,
            orientation: printSettings.orientation,
            copies: printSettings.copies,
            pageSelection: printSettings.pageSelection,
            pageRange: printSettings.pageRange,
            marginMm: printSettings.marginMm,
            scaleMode: printSettings.scaleMode,
            printQuality: printSettings.printQuality,
            printerName: printSettings.printerName,
            instructions: printSettings.instructions,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not queue edited print job.');
      const newToken = String(data.job?.tokenNumber || '');
      setDispatchedToken(newToken);
      setDirty(false);
      setStatusMessage(
        lang === 'hi'
          ? `नया प्रिंट जॉब ${newToken} कतार में जोड़ दिया गया है। मूल फ़ाइल सुरक्षित है।`
          : `Queued edited job ${newToken} to the Windows Print Agent queue. Customer original remains untouched.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Print dispatch failed.');
    } finally {
      setBusy(false);
    }
  };

  // Customer / guest handoff -> Smart Print queue
  const handleHandoffSmartPrint = async () => {
    if (docKind === 'none') return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const {blob, outName, outPages} = await buildEditedOutput();
      const file = new File([blob], outName, {type: blob.type || 'application/pdf'});
      setPendingPrintFile({file, pageCount: outPages});
      navigate(localizePath('/print'));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Handoff failed.');
    } finally {
      setBusy(false);
    }
  };

  // Browser print dialog (no window.open popup)
  const handleBrowserPrint = async () => {
    if (docKind === 'none') return;
    let url = printPreviewUrl;
    if (!url && docKind === 'image') {
      url = passportConfig.enabled ? sheetThumbUrl || imgThumbUrl : imgThumbUrl;
    } else if (!url && docKind === 'pdf' && pdfJsDoc && activePage?.sourcePageNumber) {
      url = await renderThumbnailDataUrl(pdfJsDoc, activePage.sourcePageNumber, activePage.rotation, 1200);
    }
    if (!url) {
      setErrorMessage('Could not prepare preview image for browser printing.');
      return;
    }
    setBrowserPrintDataUrl(url);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && workspaceRootRef.current?.requestFullscreen) {
        await workspaceRootRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen denied by browser / iframe
    }
  };

  const handleFitScreen = () => {
    if (docKind === 'pdf' && activePage) {
      const availW = window.innerWidth - (leftOpen && window.innerWidth >= 1024 ? 240 : 0) - (rightOpen && window.innerWidth >= 1024 ? 300 : 0) - 64;
      const ratio = Math.max(0.45, Math.min(1.6, availW / Math.max(1, activePage.widthPt)));
      setZoom(Number(ratio.toFixed(2)));
    } else {
      setZoom(1.0);
    }
  };

  const canUndo = docKind === 'pdf' ? pdfUndoStack.length > 0 : imgUndoStack.length > 0;
  const canRedo = docKind === 'pdf' ? pdfRedoStack.length > 0 : imgRedoStack.length > 0;
  const totalPages = docKind === 'pdf' ? pages.length : docKind === 'image' ? 1 : 0;
  const passportCapacity = computePassportGridCapacity(passportConfig);

  const dimensionLabel = useMemo(() => {
    if (docKind === 'pdf' && activePage) {
      return `${Math.round(activePage.widthPt)}×${Math.round(activePage.heightPt)} pt`;
    }
    if (docKind === 'image' && imgElement) {
      if (passportConfig.enabled) {
        return `${passportCapacity.sheetW}×${passportCapacity.sheetH} mm (${passportCapacity.cols}×${passportCapacity.rows})`;
      }
      return `${imgElement.naturalWidth}×${imgElement.naturalHeight} px`;
    }
    return '—';
  }, [docKind, activePage, imgElement, passportConfig.enabled, passportCapacity]);

  return (
    <div
      ref={workspaceRootRef}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void loadWorkspaceFile(f);
      }}
      className="relative flex h-[calc(100vh-4rem)] min-h-[600px] flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-[#070B14] dark:text-[#F8FAFC]"
    >
      {/* Hidden Printable Image for window.print() */}
      {browserPrintDataUrl && (
        <div className="hidden print:fixed print:inset-0 print:z-[999] print:flex print:items-center print:justify-center print:bg-white">
          <img
            src={browserPrintDataUrl}
            alt="Print output"
            className="max-h-full max-w-full object-contain"
            style={{filter: printSettings.colorMode === 'bw' ? 'grayscale(100%)' : 'none'}}
          />
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void loadWorkspaceFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={mergeInputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleMergeExtraPdfs(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={overlayImgRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          handleInsertOverlayImage(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Drag-and-Drop Overlay */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center border-4 border-dashed border-[#06B6D4] bg-cyan-500/15 backdrop-blur-xs">
          <div className="rounded-2xl bg-[#0B1220]/90 px-8 py-6 text-center text-white shadow-2xl">
            <Upload className="mx-auto mb-2 h-8 w-8 text-[#06B6D4]" />
            <p className="font-display text-base font-bold">Drop PDF or Image to Open</p>
          </div>
        </div>
      )}

      {/* WINDOWS-STYLE TOP MENU BAR */}
      <div
        ref={menuBarRef}
        className="flex h-9 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-2 text-xs select-none print:hidden dark:border-slate-800 dark:bg-[#0B1220]"
      >
        <div className="flex items-center gap-0.5 overflow-x-auto">
          <Link
            to={localizePath('/csc')}
            className="mr-2 hidden items-center gap-1 rounded px-2 py-1 font-display font-bold text-cyan-700 hover:bg-slate-100 sm:inline-flex dark:text-[#06B6D4] dark:hover:bg-slate-800"
          >
            <span>DropX Studio</span>
          </Link>

          {/* Menu: File */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                openMenu === 'file'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {copy.menus.file}
            </button>
            {openMenu === 'file' && (
              <div className="absolute top-full left-0 z-40 mt-1 w-60 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#0B1220]">
                <MenuItem
                  label={copy.fileMenu.openFile}
                  onClick={() => {
                    setOpenMenu(null);
                    fileInputRef.current?.click();
                  }}
                />
                <MenuItem
                  label={copy.fileMenu.mergePdfs}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    mergeInputRef.current?.click();
                  }}
                />
                <MenuItem
                  label={copy.fileMenu.saveCopy}
                  disabled={docKind === 'none'}
                  onClick={() => {
                    setOpenMenu(null);
                    void handleSaveCopy();
                  }}
                />
                <MenuItem
                  label={copy.fileMenu.exportPassportPdf}
                  disabled={docKind !== 'image'}
                  onClick={() => {
                    setOpenMenu(null);
                    updatePassportConfig({enabled: true});
                    void handleExportPassportSheet('pdf');
                  }}
                />
                <MenuItem
                  label={copy.fileMenu.sendSmartPrint}
                  disabled={docKind === 'none'}
                  onClick={() => {
                    setOpenMenu(null);
                    void handleHandoffSmartPrint();
                  }}
                />
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <MenuItem
                  label={copy.fileMenu.clearWorkspace}
                  disabled={docKind === 'none'}
                  danger
                  onClick={() => {
                    setOpenMenu(null);
                    if (dirty) setCloseConfirmOpen(true);
                    else void clearDocumentState();
                  }}
                />
              </div>
            )}
          </div>

          {/* Menu: Edit */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                openMenu === 'edit'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {copy.menus.edit}
            </button>
            {openMenu === 'edit' && (
              <div className="absolute top-full left-0 z-40 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#0B1220]">
                <MenuItem
                  label={copy.editMenu.undo}
                  disabled={!canUndo}
                  onClick={() => {
                    setOpenMenu(null);
                    handleUndo();
                  }}
                />
                <MenuItem
                  label={copy.editMenu.redo}
                  disabled={!canRedo}
                  onClick={() => {
                    setOpenMenu(null);
                    handleRedo();
                  }}
                />
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <MenuItem
                  label={copy.editMenu.addText}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    setCenterView('editor');
                    setActiveTool('text');
                  }}
                />
                <MenuItem
                  label={copy.editMenu.addImage}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    setCenterView('editor');
                    overlayImgRef.current?.click();
                  }}
                />
                <MenuItem
                  label={copy.editMenu.addSignature}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    setCenterView('editor');
                    setSigModalOpen(true);
                  }}
                />
                <MenuItem
                  label={copy.editMenu.resetAdjust}
                  disabled={docKind !== 'image'}
                  onClick={() => {
                    setOpenMenu(null);
                    updateImageState({
                      ...DEFAULT_IMAGE_EDIT_STATE,
                      targetWidth: imgElement?.naturalWidth || 800,
                      targetHeight: imgElement?.naturalHeight || 1000,
                    });
                  }}
                />
              </div>
            )}
          </div>

          {/* Menu: View */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                openMenu === 'view'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {copy.menus.view}
            </button>
            {openMenu === 'view' && (
              <div className="absolute top-full left-0 z-40 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#0B1220]">
                <MenuItem
                  label={copy.viewMenu.zoomIn}
                  onClick={() => {
                    setOpenMenu(null);
                    setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
                  }}
                />
                <MenuItem
                  label={copy.viewMenu.zoomOut}
                  onClick={() => {
                    setOpenMenu(null);
                    setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))));
                  }}
                />
                <MenuItem
                  label={copy.viewMenu.fitScreen}
                  onClick={() => {
                    setOpenMenu(null);
                    handleFitScreen();
                  }}
                />
                <MenuItem
                  label={copy.viewMenu.actualSize}
                  onClick={() => {
                    setOpenMenu(null);
                    setZoom(1.0);
                  }}
                />
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <MenuItem
                  label={copy.viewMenu.toggleLeft}
                  onClick={() => {
                    setOpenMenu(null);
                    setLeftOpen((v) => !v);
                  }}
                />
                <MenuItem
                  label={copy.viewMenu.toggleRight}
                  onClick={() => {
                    setOpenMenu(null);
                    setRightOpen((v) => !v);
                  }}
                />
                <MenuItem
                  label={copy.viewMenu.fullScreen}
                  onClick={() => {
                    setOpenMenu(null);
                    void toggleFullscreen();
                  }}
                />
              </div>
            )}
          </div>

          {/* Menu: Pages */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'pages' ? null : 'pages')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                openMenu === 'pages'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {copy.menus.pages}
            </button>
            {openMenu === 'pages' && (
              <div className="absolute top-full left-0 z-40 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#0B1220]">
                <MenuItem
                  label={copy.pagesMenu.addBlank}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    handleAddBlankPage();
                  }}
                />
                <MenuItem
                  label={copy.pagesMenu.duplicate}
                  disabled={docKind !== 'pdf' || !activePage}
                  onClick={() => {
                    setOpenMenu(null);
                    if (activePage) handleDuplicatePage(activePage.id);
                  }}
                />
                <MenuItem
                  label={copy.pagesMenu.rotate90}
                  disabled={docKind !== 'pdf' || !activePage}
                  onClick={() => {
                    setOpenMenu(null);
                    if (activePage) handleRotatePage(activePage.id);
                  }}
                />
                <MenuItem
                  label={copy.pagesMenu.deletePage}
                  disabled={docKind !== 'pdf' || !activePage || pages.length <= 1}
                  danger
                  onClick={() => {
                    setOpenMenu(null);
                    if (activePage) handleDeletePage(activePage.id);
                  }}
                />
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <MenuItem
                  label={copy.pagesMenu.splitZip}
                  disabled={docKind !== 'pdf'}
                  onClick={() => {
                    setOpenMenu(null);
                    void handleSplitZip();
                  }}
                />
              </div>
            )}
          </div>

          {/* Menu: Print */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'print' ? null : 'print')}
              className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                openMenu === 'print'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {copy.menus.print}
            </button>
            {openMenu === 'print' && (
              <div className="absolute top-full left-0 z-40 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-[#0B1220]">
                <MenuItem
                  label={copy.printMenu.openPreview}
                  disabled={docKind === 'none'}
                  onClick={() => {
                    setOpenMenu(null);
                    setCenterView('print');
                  }}
                />
                <MenuItem
                  label={copy.printMenu.browserPrint}
                  disabled={docKind === 'none'}
                  onClick={() => {
                    setOpenMenu(null);
                    void handleBrowserPrint();
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Menu Strip Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {sourceJob && (
            <span className="hidden items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-700 md:inline-flex dark:text-[#06B6D4]">
              {sourceJob.tokenNumber}
            </span>
          )}
          <span className="hidden items-center gap-1 text-[11px] font-medium text-slate-500 sm:inline-flex dark:text-slate-400">
            {cscMode === 'local' ? (
              <>
                <Wifi className="h-3 w-3 text-emerald-500" />
                {copy.statusBar.localMode}
              </>
            ) : (
              <>
                <Globe className="h-3 w-3 text-cyan-500" />
                {copy.statusBar.onlineMode}
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-semibold hover:border-cyan-500/40 dark:border-slate-700 cursor-pointer"
          >
            {lang === 'en' ? 'HI' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={copy.viewMenu.fullScreen}
            className="flex h-7 w-7 items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* QUICK ACCESS TOOLBAR */}
      <div className="flex min-h-[46px] shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 px-2 py-1 print:hidden dark:border-slate-800 dark:bg-[#0D1626]">
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
            <span>Open</span>
          </button>

          <button
            type="button"
            disabled={docKind === 'none'}
            onClick={() => void handleSaveCopy()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 disabled:opacity-40 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
            <span className="hidden sm:inline">Save Copy</span>
          </button>

          <div className="mx-1 h-5 w-px bg-slate-300 dark:bg-slate-700" />

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title={copy.editMenu.undo}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            title={copy.editMenu.redo}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-slate-300 dark:bg-slate-700" />

          {/* Zoom Controls */}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.12).toFixed(2))))}
            title={copy.viewMenu.zoomOut}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFitScreen}
            title={copy.viewMenu.fitScreen}
            className="min-w-[48px] rounded px-1.5 py-1 font-mono text-[11px] font-semibold tabular-nums hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.12).toFixed(2))))}
            title={copy.viewMenu.zoomIn}
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-200/80 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Center Mode Switch Tabs */}
        {docKind !== 'none' && (
          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-[#0B1220]">
            <button
              type="button"
              onClick={() => setCenterView('editor')}
              className={`min-h-[30px] rounded-md px-3 text-xs font-semibold cursor-pointer ${
                centerView === 'editor'
                  ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {copy.tabs.editor}
            </button>
            {docKind === 'image' && (
              <button
                type="button"
                onClick={() => {
                  updatePassportConfig({enabled: true});
                  setCenterView('passport');
                }}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                  centerView === 'passport'
                    ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{copy.tabs.passport}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCenterView('print')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-3 text-xs font-semibold cursor-pointer ${
                centerView === 'print'
                  ? 'bg-cyan-600 text-white dark:bg-[#06B6D4] dark:text-[#070B14]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{copy.tabs.printPreview}</span>
            </button>
          </div>
        )}

        {/* Right Quick Panel Toggles */}
        <div className="hidden shrink-0 items-center gap-1 lg:flex">
          {docKind === 'pdf' && totalPages > 1 && (
            <div className="mr-1 flex items-center gap-0.5 text-xs">
              <button
                type="button"
                disabled={activePageIndex <= 0}
                onClick={() => setActivePageId(pages[activePageIndex - 1]?.id || null)}
                className="flex h-7 w-7 items-center justify-center rounded hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center font-mono text-[11px] font-semibold tabular-nums">
                {activePageIndex + 1}/{totalPages}
              </span>
              <button
                type="button"
                disabled={activePageIndex >= totalPages - 1}
                onClick={() => setActivePageId(pages[activePageIndex + 1]?.id || null)}
                className="flex h-7 w-7 items-center justify-center rounded hover:bg-slate-200 disabled:opacity-35 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            title={copy.viewMenu.toggleLeft}
            className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
              leftOpen ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            title={copy.viewMenu.toggleRight}
            className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
              rightOpen ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]' : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* PDF Sub-Toolbar when Editing a PDF */}
      {docKind === 'pdf' && centerView === 'editor' && (
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1 print:hidden dark:border-slate-800 dark:bg-[#0B1220]">
          {(
            [
              {id: 'select', label: 'Select', icon: MousePointer2},
              {id: 'text', label: 'Text', icon: Type},
              {id: 'highlight', label: 'Highlight', icon: Highlighter},
              {id: 'draw', label: 'Draw', icon: PenTool},
              {id: 'whiteout', label: 'Whiteout', icon: Eraser},
              {id: 'redact', label: 'Redact', icon: ShieldAlert},
              {id: 'rect', label: 'Box', icon: Square},
              {id: 'arrow', label: 'Arrow', icon: ArrowUpRight},
            ] as Array<{id: ActiveTool; label: string; icon: React.ElementType}>
          ).map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold cursor-pointer ${
                  activeTool === tool.id
                    ? 'bg-cyan-500/15 text-cyan-700 ring-1 ring-cyan-500/40 dark:text-[#06B6D4]'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tool.label}</span>
              </button>
            );
          })}
          <div className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />
          <button
            type="button"
            onClick={() => overlayImgRef.current?.click()}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Image</span>
          </button>
          <button
            type="button"
            onClick={() => setSigModalOpen(true)}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Sign</span>
          </button>
          <button
            type="button"
            onClick={() => mergeInputRef.current?.click()}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span>Merge</span>
          </button>
        </div>
      )}

      {/* Status / Error Banner */}
      {(errorMessage || statusMessage || dispatchedToken) && (
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2 text-xs print:hidden ${
            errorMessage
              ? 'border-rose-500/30 bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200'
              : 'border-emerald-500/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {errorMessage ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{errorMessage || statusMessage}</span>
            {dispatchedToken && (
              <Link
                to={localizePath('/operator')}
                className="shrink-0 font-bold underline"
              >
                Open Operator Queue
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="rounded p-0.5 hover:bg-black/10 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* MAIN WORKSPACE BODY */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden print:hidden">
        {busy && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/25 backdrop-blur-[1px]">
            <div className="flex items-center gap-2.5 rounded-xl border border-cyan-500/35 bg-white px-5 py-3 text-xs font-semibold shadow-xl dark:bg-[#0B1220]">
              <Loader2 className="h-4 w-4 animate-spin text-[#06B6D4]" />
              <span>Processing…</span>
            </div>
          </div>
        )}

        {docKind === 'none' ? (
          /* Empty Start Screen */
          <div className="flex flex-1 flex-col items-center justify-center p-6">
            <div className="w-full max-w-xl space-y-6 rounded-3xl border border-dashed border-cyan-500/45 bg-white/90 p-8 text-center shadow-xl dark:bg-[#0B1220]/90">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/12 text-cyan-600 dark:text-[#06B6D4]">
                <Upload className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <h1 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-[#F8FAFC]">
                  {copy.empty.heading}
                </h1>
                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                  {copy.empty.desc}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-bold text-white shadow-lg hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                >
                  <FolderOpen className="h-4 w-4" />
                  <span>{copy.empty.openBtn}</span>
                </button>
                <Link
                  to={localizePath('/operator')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-700 dark:bg-[#101A2B] dark:text-slate-100"
                >
                  Operator Queue
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 pt-2 text-left text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#101A2B]">
                  <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">PDF Studio</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {copy.empty.pdfHint}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#101A2B]">
                  <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">Image &amp; Passport</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {copy.empty.imgHint}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {copy.empty.sampleNote}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* LEFT SIDEBAR (Desktop) */}
            {leftOpen && centerView !== 'print' && (
              <div className="hidden h-full w-[220px] shrink-0 lg:block">
                {docKind === 'pdf' ? (
                  <LeftSidebar
                    copy={pdfCopy}
                    pdfJsDoc={pdfJsDoc}
                    pages={pages}
                    activePageId={activePageId}
                    selectedPageIds={selectedPageIds}
                    outline={outline}
                    onSelectPage={setActivePageId}
                    onTogglePageSelect={(id) =>
                      setSelectedPageIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                      )
                    }
                    onReorderPages={handleReorderPages}
                    onAddBlankPage={handleAddBlankPage}
                    onDuplicatePage={handleDuplicatePage}
                    onRotatePage={handleRotatePage}
                    onDeletePage={handleDeletePage}
                    onJumpToSourcePage={(n) => {
                      const match = pages.find((p) => p.sourcePageNumber === n);
                      if (match) setActivePageId(match.id);
                    }}
                  />
                ) : (
                  <aside className="flex h-full flex-col border-r border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0B1220]">
                    <h2 className="mb-3 font-display text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Views
                    </h2>
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          updatePassportConfig({enabled: false});
                          setCenterView('editor');
                        }}
                        className={`w-full rounded-xl border p-2 text-left cursor-pointer ${
                          centerView === 'editor' && !passportConfig.enabled
                            ? 'border-[#06B6D4] bg-cyan-50/60 dark:bg-cyan-500/10'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-[#101A2B]">
                          {imgThumbUrl && (
                            <img src={imgThumbUrl} alt="Edited photo" className="h-full w-full object-contain" />
                          )}
                        </div>
                        <p className="mt-1.5 text-[11px] font-semibold">Edited Photo</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          updatePassportConfig({enabled: true});
                          setCenterView('passport');
                        }}
                        className={`w-full rounded-xl border p-2 text-left cursor-pointer ${
                          centerView === 'passport' || passportConfig.enabled
                            ? 'border-[#06B6D4] bg-cyan-50/60 dark:bg-cyan-500/10'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded bg-white p-1">
                          {sheetThumbUrl ? (
                            <img src={sheetThumbUrl} alt="Passport sheet" className="h-full w-full object-contain" />
                          ) : (
                            <LayoutGrid className="h-6 w-6 text-cyan-600 dark:text-[#06B6D4]" />
                          )}
                        </div>
                        <p className="mt-1.5 text-[11px] font-semibold">
                          Passport Sheet ({passportCapacity.cols}×{passportCapacity.rows})
                        </p>
                      </button>

                      {imgObjectUrl && (
                        <div className="rounded-xl border border-slate-200/80 p-2 opacity-80 dark:border-slate-800">
                          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-[#101A2B]">
                            <img src={imgObjectUrl} alt="Original" className="h-full w-full object-contain" />
                          </div>
                          <p className="mt-1.5 text-[10px] text-slate-500">Original (preserved)</p>
                        </div>
                      )}
                    </div>
                  </aside>
                )}
              </div>
            )}

            {/* CENTER WORKSPACE */}
            {centerView === 'print' ? (
              <PrintPreviewPanel
                copy={copy}
                settings={printSettings}
                onChange={(patch) => setPrintSettings((prev) => ({...prev, ...patch}))}
                totalPages={totalPages}
                previewImageUrl={printPreviewUrl}
                activePreviewPage={printPreviewPage}
                onChangePreviewPage={setPrintPreviewPage}
                printers={printers}
                agentConnected={agentConnected}
                pricing={pricing}
                isOperator={Boolean(operatorToken)}
                sourceJobToken={sourceJob?.tokenNumber}
                fileName={fileName}
                busy={busy}
                onConfirmDispatch={() => void handleOperatorConfirmDispatch()}
                onHandoffSmartPrint={() => void handleHandoffSmartPrint()}
                onBrowserPrint={() => void handleBrowserPrint()}
              />
            ) : (
              <div className="flex min-w-0 flex-1 flex-col items-center justify-start overflow-auto bg-slate-200/75 p-4 sm:p-6 dark:bg-[#060A12]">
                {docKind === 'pdf' && activePage && (
                  <PageStage
                    pdfJsDoc={pdfJsDoc}
                    page={activePage}
                    zoom={zoom}
                    activeTool={activeTool}
                    overlays={pageOverlays}
                    selectedObjectId={selectedObjectId}
                    searchHits={pageSearchHits}
                    onSelectObject={setSelectedObjectId}
                    onAddOverlay={(obj) => {
                      snapshotPdf();
                      setOverlays((prev) => [...prev, obj]);
                      setSelectedObjectId(obj.id);
                    }}
                    onUpdateOverlay={(id, patch, commit) => {
                      if (commit) snapshotPdf();
                      setOverlays((prev) =>
                        prev.map((o) => (o.id === id ? {...o, ...patch} : o))
                      );
                    }}
                    onDeleteObject={(id) => {
                      snapshotPdf();
                      setOverlays((prev) => prev.filter((o) => o.id !== id));
                      if (selectedObjectId === id) setSelectedObjectId(null);
                    }}
                    onSwitchToSelect={() => setActiveTool('select')}
                  />
                )}

                {docKind === 'image' && (
                  <div className="flex w-full flex-col items-center gap-3">
                    {passportConfig.enabled || centerView === 'passport' ? (
                      <>
                        <p className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-300">
                          {passportConfig.paper} ({passportCapacity.sheetW}×{passportCapacity.sheetH} mm) ·{' '}
                          {passportCapacity.cols}×{passportCapacity.rows} grid · max {passportCapacity.maxFit}{' '}
                          photos · showing {Math.min(passportConfig.copies, passportCapacity.maxFit)}
                        </p>
                        <div className="overflow-auto rounded-lg bg-white p-2 shadow-2xl ring-1 ring-slate-300 dark:ring-slate-700">
                          <canvas
                            ref={sheetCanvasRef}
                            style={{
                              maxWidth: `${Math.round(680 * zoom)}px`,
                              width: '100%',
                              height: 'auto',
                              display: 'block',
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <div
                        className="overflow-auto rounded-lg shadow-2xl ring-1 ring-slate-300 dark:ring-slate-700"
                        style={{
                          backgroundImage:
                            imgEditState.bgMode === 'transparent'
                              ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                              : undefined,
                          backgroundSize: '18px 18px',
                          backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                          backgroundColor: imgEditState.bgMode === 'transparent' ? '#f8fafc' : '#ffffff',
                        }}
                      >
                        <canvas
                          ref={imgPreviewCanvasRef}
                          style={{
                            maxWidth: `${Math.round(760 * zoom)}px`,
                            width: '100%',
                            height: 'auto',
                            display: 'block',
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* RIGHT SIDEBAR (Desktop) */}
            {rightOpen && centerView !== 'print' && (
              <div className="hidden h-full w-[290px] shrink-0 lg:block">
                {docKind === 'pdf' ? (
                  <RightInspector
                    copy={pdfCopy}
                    selectedObject={selectedObject}
                    activePage={activePage}
                    findQuery={findQuery}
                    replaceText={replaceText}
                    matchCount={searchMatches.length}
                    searching={searching}
                    onChangeFindQuery={setFindQuery}
                    onChangeReplaceText={setReplaceText}
                    onRunFind={() => void handleRunFind()}
                    onReplaceMatches={handleReplaceMatches}
                    onUpdateObject={(id, patch, commit) => {
                      if (commit) snapshotPdf();
                      setOverlays((prev) =>
                        prev.map((o) => (o.id === id ? {...o, ...patch} : o))
                      );
                    }}
                    onDeleteObject={(id) => {
                      snapshotPdf();
                      setOverlays((prev) => prev.filter((o) => o.id !== id));
                      setSelectedObjectId(null);
                    }}
                    onUpdatePageCrop={handleUpdatePageCrop}
                  />
                ) : (
                  <ImageEditorControls
                    copy={copy}
                    lang={lang}
                    state={imgEditState}
                    passport={passportConfig}
                    naturalWidth={imgElement?.naturalWidth || 800}
                    naturalHeight={imgElement?.naturalHeight || 1000}
                    busy={busy}
                    onChangeState={updateImageState}
                    onResetState={() =>
                      updateImageState({
                        ...DEFAULT_IMAGE_EDIT_STATE,
                        targetWidth: imgElement?.naturalWidth || 800,
                        targetHeight: imgElement?.naturalHeight || 1000,
                      })
                    }
                    onChangePassport={updatePassportConfig}
                    onSaveImage={() => void handleSaveCopy()}
                    onConvertToPdf={() => void handleConvertImageToPdf()}
                    onExportPassportPdf={() => void handleExportPassportSheet('pdf')}
                    onExportPassportImage={() => void handleExportPassportSheet('img')}
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* MOBILE BOTTOM CONTROLS (44px+ touch targets) */}
      {docKind !== 'none' && (
        <div className="grid shrink-0 grid-cols-3 border-t border-slate-200 bg-white lg:hidden print:hidden dark:border-slate-800 dark:bg-[#0B1220]">
          <button
            type="button"
            onClick={() => setMobileDrawer('left')}
            className="flex min-h-[46px] items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <PanelLeft className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>Pages</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawer('right')}
            className="flex min-h-[46px] items-center justify-center gap-1.5 border-x border-slate-200 text-xs font-semibold dark:border-slate-800 cursor-pointer"
          >
            <PanelRight className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setCenterView(centerView === 'print' ? 'editor' : 'print')}
            className={`flex min-h-[46px] items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer ${
              centerView === 'print' ? 'bg-cyan-500/15 text-cyan-700 dark:text-[#06B6D4]' : ''
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>
        </div>
      )}

      {/* DESKTOP BOTTOM STATUS BAR */}
      <footer className="hidden h-8 shrink-0 items-center justify-between border-t border-slate-200 bg-white px-3 font-mono text-[11px] text-slate-600 tabular-nums sm:flex print:hidden dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-400">
        <div className="flex min-w-0 items-center gap-3">
          <span className="max-w-[240px] truncate font-semibold text-slate-800 dark:text-slate-200">
            {fileName || 'Ready'}
          </span>
          {docKind !== 'none' && (
            <span className="text-emerald-600 dark:text-emerald-400">
              {copy.statusBar.originalSafe}
            </span>
          )}
          {sourceJob && (
            <span className="text-cyan-700 dark:text-[#06B6D4]">
              {copy.statusBar.customerJob}: {sourceJob.tokenNumber}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {docKind !== 'none' && (
            <>
              <span>
                {copy.statusBar.pageLabel}{' '}
                {docKind === 'pdf' ? `${Math.max(1, activePageIndex + 1)} / ${totalPages}` : '1 / 1'}
              </span>
              <span>{Math.round(zoom * 100)}%</span>
              <span>{dimensionLabel}</span>
              <span>{formatBytes(fileSize)}</span>
            </>
          )}
          <span className={agentConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
            {agentConnected ? copy.statusBar.agentOnline : copy.statusBar.agentOffline}
          </span>
        </div>
      </footer>

      {/* Mobile Drawer Sheet for Left/Right Panels */}
      {mobileDrawer !== 'none' && docKind !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileDrawer('none')}
        >
          <div
            className="flex h-[78vh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0B1220]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wide">
                {mobileDrawer === 'left' ? 'Pages & Views' : 'Properties & Tools'}
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawer('none')}
                className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {mobileDrawer === 'left' ? (
                docKind === 'pdf' ? (
                  <LeftSidebar
                    copy={pdfCopy}
                    pdfJsDoc={pdfJsDoc}
                    pages={pages}
                    activePageId={activePageId}
                    selectedPageIds={selectedPageIds}
                    outline={outline}
                    onSelectPage={(id) => {
                      setActivePageId(id);
                      setMobileDrawer('none');
                    }}
                    onTogglePageSelect={(id) =>
                      setSelectedPageIds((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                      )
                    }
                    onReorderPages={handleReorderPages}
                    onAddBlankPage={handleAddBlankPage}
                    onDuplicatePage={handleDuplicatePage}
                    onRotatePage={handleRotatePage}
                    onDeletePage={handleDeletePage}
                    onJumpToSourcePage={(n) => {
                      const match = pages.find((p) => p.sourcePageNumber === n);
                      if (match) setActivePageId(match.id);
                      setMobileDrawer('none');
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3 p-4">
                    <button
                      type="button"
                      onClick={() => {
                        updatePassportConfig({enabled: false});
                        setCenterView('editor');
                        setMobileDrawer('none');
                      }}
                      className="rounded-xl border border-slate-200 p-3 text-xs font-semibold dark:border-slate-700"
                    >
                      Edited Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updatePassportConfig({enabled: true});
                        setCenterView('passport');
                        setMobileDrawer('none');
                      }}
                      className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3 text-xs font-semibold text-cyan-700 dark:text-[#06B6D4]"
                    >
                      Passport Sheet
                    </button>
                  </div>
                )
              ) : docKind === 'pdf' ? (
                <RightInspector
                  copy={pdfCopy}
                  selectedObject={selectedObject}
                  activePage={activePage}
                  findQuery={findQuery}
                  replaceText={replaceText}
                  matchCount={searchMatches.length}
                  searching={searching}
                  onChangeFindQuery={setFindQuery}
                  onChangeReplaceText={setReplaceText}
                  onRunFind={() => void handleRunFind()}
                  onReplaceMatches={handleReplaceMatches}
                  onUpdateObject={(id, patch, commit) => {
                    if (commit) snapshotPdf();
                    setOverlays((prev) =>
                      prev.map((o) => (o.id === id ? {...o, ...patch} : o))
                    );
                  }}
                  onDeleteObject={(id) => {
                    snapshotPdf();
                    setOverlays((prev) => prev.filter((o) => o.id !== id));
                    setSelectedObjectId(null);
                  }}
                  onUpdatePageCrop={handleUpdatePageCrop}
                />
              ) : (
                <ImageEditorControls
                  copy={copy}
                  lang={lang}
                  state={imgEditState}
                  passport={passportConfig}
                  naturalWidth={imgElement?.naturalWidth || 800}
                  naturalHeight={imgElement?.naturalHeight || 1000}
                  busy={busy}
                  onChangeState={updateImageState}
                  onResetState={() =>
                    updateImageState({
                      ...DEFAULT_IMAGE_EDIT_STATE,
                      targetWidth: imgElement?.naturalWidth || 800,
                      targetHeight: imgElement?.naturalHeight || 1000,
                    })
                  }
                  onChangePassport={updatePassportConfig}
                  onSaveImage={() => void handleSaveCopy()}
                  onConvertToPdf={() => void handleConvertImageToPdf()}
                  onExportPassportPdf={() => void handleExportPassportSheet('pdf')}
                  onExportPassportImage={() => void handleExportPassportSheet('img')}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Signature Modal for PDFs */}
      <SignatureModal
        open={sigModalOpen}
        copy={pdfCopy}
        onClose={() => setSigModalOpen(false)}
        onInsert={(dataUrl, w, h) => {
          if (!activePage) return;
          snapshotPdf();
          const obj: OverlayObject = {
            id: createObjectId('signature'),
            pageId: activePage.id,
            kind: 'signature',
            x: Math.max(24, (activePage.widthPt - w) / 2),
            y: Math.max(24, (activePage.heightPt - h) / 2),
            width: w,
            height: h,
            rotation: 0,
            opacity: 1,
            dataUrl,
            aspectLocked: true,
          };
          setOverlays((prev) => [...prev, obj]);
          setSelectedObjectId(obj.id);
          setActiveTool('select');
        }}
      />

      {/* In-App Unsaved Close Confirmation Modal (no window.confirm) */}
      {closeConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-[#0B1220]">
            <h3 className="font-display text-base font-bold">Discard unsaved edits?</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              You have unsaved changes in this workspace session. The original customer file stays safe on the server.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseConfirmOpen(false)}
                className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseConfirmOpen(false);
                  void clearDocumentState();
                }}
                className="min-h-[38px] rounded-lg bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
              >
                Close Document
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MenuItem: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}> = ({label, onClick, disabled, danger}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium disabled:opacity-35 cursor-pointer ${
      danger
        ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15'
        : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'
    }`}
  >
    {label}
  </button>
);
