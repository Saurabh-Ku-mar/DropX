import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Eraser,
  EyeOff,
  FilePlus2,
  FileText,
  GitCompare,
  Globe,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  MessageSquare,
  Minus,
  MousePointer2,
  PanelLeft,
  PanelRight,
  PenTool,
  Plus,
  Printer,
  Redo2,
  Send,
  Shield,
  SlidersHorizontal,
  Square,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ComparePanel,
  ConvertPanel,
  FormsPanel,
  PagesPanel,
  SecurityPanel,
} from '../components/pdfEditor/EditorModePanels';
import {LeftSidebar} from '../components/pdfEditor/LeftSidebar';
import {PageStage} from '../components/pdfEditor/PageStage';
import {RightInspector} from '../components/pdfEditor/RightInspector';
import {SignatureModal} from '../components/pdfEditor/SignatureModal';
import {useCsc} from '../context/CscContext';
import {formatBytes} from '../lib/format';
import {useI18n} from '../lib/i18n';
import {getPdfEditorCopy} from '../lib/pdfEditor/copy';
import {
  convertPdfPagesToImagesZip,
  exportEditedPdf,
  mergePdfByteArrays,
  repairRebuildPdf,
  splitPagesToZipBlob,
  unlockPdfBytesLosslessOrRaster,
} from '../lib/pdfEditor/exportEngine';
import {
  detectPdfFormFields,
  extractFullTextFromPdf,
  extractTablesToCsv,
  findTextAcrossPages,
  openPdfDocumentForEditing,
  type LoadedPdfSessionInfo,
} from '../lib/pdfEditor/renderEngine';
import {
  createObjectId,
  MAX_EDITOR_FILE_BYTES,
  MAX_EDITOR_PAGES,
  type ActiveTool,
  type CropMarginsPct,
  type DetectedFormField,
  type EditorMode,
  type EditorSnapshot,
  type OverlayObject,
  type PageDescriptor,
  type PageNumberOptions,
  type PdfMetadataFields,
  type PdfOutlineItem,
  type TextSearchMatch,
  type WatermarkOptions,
} from '../lib/pdfEditor/types';
import {compressPdfClientSide, convertImagesToPdf, triggerBlobDownload} from '../lib/pdfTools';

const MAX_UNDO_STEPS = 40;

function toPdfBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes.slice().buffer as ArrayBuffer], {type: 'application/pdf'});
}

function ensurePdfExt(name: string): string {
  const clean = name.trim() || 'edited-document.pdf';
  return /\.pdf$/i.test(clean) ? clean : `${clean}.pdf`;
}

function deepCloneSnapshot(snap: EditorSnapshot): EditorSnapshot {
  return {
    pages: snap.pages.map((p) => ({...p, crop: {...p.crop}})),
    overlays: snap.overlays.map((o) => ({...o, points: o.points ? o.points.map((pt) => ({...pt})) : undefined})),
    formValues: {...snap.formValues},
  };
}

export const PdfEditorPage: React.FC = () => {
  const {lang, setLang, localizePath} = useI18n();
  const copy = useMemo(() => getPdfEditorCopy(lang), [lang]);
  const {setPendingPrintFile} = useCsc();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageOverlayInputRef = useRef<HTMLInputElement>(null);
  const quickImagesRef = useRef<HTMLInputElement>(null);
  const quickMergeRef = useRef<HTMLInputElement>(null);
  const stageScrollRef = useRef<HTMLDivElement>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);

  // Document handle & raw source bytes (kept 100% in browser memory)
  const [session, setSession] = useState<LoadedPdfSessionInfo | null>(null);
  const [sourceBytes, setSourceBytes] = useState<ArrayBuffer | null>(null);
  const [sourcePassword, setSourcePassword] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState('document.pdf');
  const [fileSize, setFileSize] = useState(0);

  // Editor state
  const [mode, setMode] = useState<EditorMode>(() => {
    const m = searchParams.get('mode');
    if (m === 'images') return 'convert';
    if (m === 'merge') return 'pages';
    if (m === 'compare') return 'compare';
    return 'edit';
  });
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [pages, setPages] = useState<PageDescriptor[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [overlays, setOverlays] = useState<OverlayObject[]>([]);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [outline, setOutline] = useState<PdfOutlineItem[]>([]);
  const [formFields, setFormFields] = useState<DetectedFormField[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [metadata, setMetadata] = useState<PdfMetadataFields>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: 'DropX PDF Editor',
  });
  const [watermark, setWatermark] = useState<WatermarkOptions>({
    enabled: false,
    text: 'CONFIDENTIAL',
    fontSize: 42,
    opacity: 0.2,
    color: '#06b6d4',
    rotation: 35,
  });
  const [pageNumbers, setPageNumbers] = useState<PageNumberOptions>({
    enabled: false,
    position: 'bottom-center',
    startAt: 1,
    fontSize: 10,
    color: '#475569',
    format: 'n_of_total',
  });
  const [removeExistingAnnotations, setRemoveExistingAnnotations] = useState(false);
  const [flattenAnnotations, setFlattenAnnotations] = useState(false);
  const [compressPreset, setCompressPreset] = useState<'light' | 'balanced' | 'strong'>('balanced');

  // Search state
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [searchHits, setSearchHits] = useState<TextSearchMatch[]>([]);
  const [searching, setSearching] = useState(false);

  // Undo / Redo history
  const [undoStack, setUndoStack] = useState<EditorSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditorSnapshot[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  // UI chrome state
  const [zoom, setZoom] = useState(1.0);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<'none' | 'pages' | 'inspector'>('none');
  const [sigOpen, setSigOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [discardModalOpen, setDiscardModalOpen] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Password prompt modal state
  const [pendingPasswordBytes, setPendingPasswordBytes] = useState<ArrayBuffer | null>(null);
  const [pendingPasswordName, setPendingPasswordName] = useState('');
  const [pendingPasswordSize, setPendingPasswordSize] = useState(0);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Status feedback
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Warn on unsaved changes when leaving tab
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = copy.warnings.unsavedLeave;
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, copy.warnings.unsavedLeave]);

  // Close download dropdown when clicking outside
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [downloadMenuOpen]);

  // Clean up PDF.js worker task on unmount
  useEffect(() => {
    return () => {
      if (session) void session.destroy();
    };
  }, [session]);

  // Fit initial zoom neatly to viewport on load
  const fitToWidth = useCallback((page?: PageDescriptor | null) => {
    const target = page || pages.find((p) => p.id === activePageId) || pages[0];
    if (!target) return;
    const containerW = stageScrollRef.current?.clientWidth || window.innerWidth - 64;
    const avail = Math.max(260, containerW - 48);
    const isSwap = ((target.rotation % 360) + 360) % 360 === 90 || ((target.rotation % 360) + 360) % 360 === 270;
    const baseW = isSwap ? target.heightPt : target.widthPt;
    const nextZoom = Math.min(2.2, Math.max(0.45, Number((avail / Math.max(100, baseW)).toFixed(2))));
    setZoom(nextZoom);
  }, [pages, activePageId]);

  const pushSnapshot = useCallback(
    (curPages = pages, curOverlays = overlays, curForm = formValues) => {
      const snap = deepCloneSnapshot({pages: curPages, overlays: curOverlays, formValues: curForm});
      setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), snap]);
      setRedoStack([]);
      setIsDirty(true);
    },
    [pages, overlays, formValues]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, deepCloneSnapshot({pages, overlays, formValues})]);
      setPages(last.pages);
      setOverlays(last.overlays);
      setFormValues(last.formValues);
      if (last.pages.length > 0 && !last.pages.some((p) => p.id === activePageId)) {
        setActivePageId(last.pages[0].id);
      }
      setIsDirty(prev.length > 1);
      return prev.slice(0, -1);
    });
  }, [pages, overlays, formValues, activePageId]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, deepCloneSnapshot({pages, overlays, formValues})]);
      setPages(next.pages);
      setOverlays(next.overlays);
      setFormValues(next.formValues);
      setIsDirty(true);
      return prev.slice(0, -1);
    });
  }, [pages, overlays, formValues]);

  // Keyboard shortcuts for Undo/Redo & Delete
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const loadBytesIntoEditor = useCallback(
    async (
      bytes: ArrayBuffer,
      name: string,
      size: number,
      password?: string,
      keepMode = false
    ) => {
      setErrorMsg(null);
      setStatusMsg(null);
      setBusy(true);
      setProgressText('Opening PDF locally…');
      setProgressPct(null);
      try {
        const loaded = await openPdfDocumentForEditing(bytes, password);
        if (loaded.pageCount > MAX_EDITOR_PAGES) {
          setStatusMsg(copy.warnings.tooManyPages);
        }
        if (session) await session.destroy();
        setSession(loaded);
        setSourceBytes(bytes.slice(0));
        setSourcePassword(password);
        setFileName(name);
        setFileSize(size);
        setPages(loaded.pages);
        setActivePageId(loaded.pages[0]?.id || null);
        setSelectedPageIds([]);
        setOverlays([]);
        setSelectedObjectId(null);
        setOutline(loaded.outline);
        setMetadata(loaded.metadata);
        setUndoStack([]);
        setRedoStack([]);
        setSearchHits([]);
        setIsDirty(false);
        setPendingPasswordBytes(null);
        setPasswordInput('');
        setPasswordError('');
        if (!keepMode) setMode('edit');

        try {
          const detected = await detectPdfFormFields(loaded.doc);
          setFormFields(detected);
          const initVals: Record<string, string | boolean> = {};
          detected.forEach((f) => {
            initVals[f.name] = f.value;
          });
          setFormValues(initVals);
        } catch {
          setFormFields([]);
          setFormValues({});
        }

        // Responsive zoom fit on next frame
        requestAnimationFrame(() => fitToWidth(loaded.pages[0]));
      } catch (err) {
        const e = err as {name?: string; code?: number; message?: string};
        if (e?.name === 'PasswordException') {
          setPendingPasswordBytes(bytes.slice(0));
          setPendingPasswordName(name);
          setPendingPasswordSize(size);
          setPasswordError(e.code === 2 ? copy.warnings.wrongPassword : '');
        } else {
          setErrorMsg(e?.message || 'Could not open this PDF file.');
        }
      } finally {
        setBusy(false);
        setProgressText('');
      }
    },
    [session, copy.warnings.tooManyPages, copy.warnings.wrongPassword, fitToWidth]
  );

  const handleOpenFile = useCallback(
    async (file: File | undefined, keepMode = false) => {
      if (!file) return;
      if (file.type && file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
        setErrorMsg(copy.warnings.invalidFileType);
        return;
      }
      if (file.size > MAX_EDITOR_FILE_BYTES) {
        setErrorMsg(copy.warnings.fileTooLarge);
        return;
      }
      const bytes = await file.arrayBuffer();
      await loadBytesIntoEditor(bytes, file.name, file.size, undefined, keepMode);
    },
    [copy.warnings.fileTooLarge, copy.warnings.invalidFileType, loadBytesIntoEditor]
  );

  const confirmAndOpenPicker = () => {
    if (isDirty) {
      setDiscardModalOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  // Active page helpers
  const activePageIdx = useMemo(
    () => Math.max(0, pages.findIndex((p) => p.id === activePageId)),
    [pages, activePageId]
  );
  const activePage = pages[activePageIdx] || null;
  const activeOverlays = useMemo(
    () => (activePage ? overlays.filter((o) => o.pageId === activePage.id) : []),
    [overlays, activePage]
  );
  const activeSearchHits = useMemo(
    () => (activePage ? searchHits.filter((h) => h.pageId === activePage.id) : []),
    [searchHits, activePage]
  );
  const selectedObject = useMemo(
    () => overlays.find((o) => o.id === selectedObjectId) || null,
    [overlays, selectedObjectId]
  );

  // Page operations
  const handleAddBlankPage = () => {
    pushSnapshot();
    const blank: PageDescriptor = {
      id: createObjectId('pg'),
      sourcePageNumber: null,
      rotation: 0,
      widthPt: 595.28,
      heightPt: 841.89,
      crop: {top: 0, right: 0, bottom: 0, left: 0},
    };
    const next = [...pages];
    next.splice(activePageIdx + 1, 0, blank);
    setPages(next);
    setActivePageId(blank.id);
  };

  const handleDuplicatePage = (pageId: string) => {
    const idx = pages.findIndex((p) => p.id === pageId);
    if (idx === -1) return;
    pushSnapshot();
    const orig = pages[idx];
    const clonedPage: PageDescriptor = {
      ...orig,
      id: createObjectId('pg'),
      crop: {...orig.crop},
    };
    const clonedOverlays = overlays
      .filter((o) => o.pageId === orig.id)
      .map((o) => ({...o, id: createObjectId('ov'), pageId: clonedPage.id}));
    const next = [...pages];
    next.splice(idx + 1, 0, clonedPage);
    setPages(next);
    setOverlays((prev) => [...prev, ...clonedOverlays]);
    setActivePageId(clonedPage.id);
  };

  const handleRotatePage = (pageId: string) => {
    pushSnapshot();
    setPages((prev) =>
      prev.map((p) => (p.id === pageId ? {...p, rotation: (p.rotation + 90) % 360} : p))
    );
  };

  const handleDeletePage = (pageId: string) => {
    if (pages.length <= 1) return;
    pushSnapshot();
    const idx = pages.findIndex((p) => p.id === pageId);
    const next = pages.filter((p) => p.id !== pageId);
    setPages(next);
    setOverlays((prev) => prev.filter((o) => o.pageId !== pageId));
    setSelectedPageIds((prev) => prev.filter((id) => id !== pageId));
    if (activePageId === pageId) {
      setActivePageId(next[Math.min(idx, next.length - 1)]?.id || null);
    }
  };

  const handleReorderPages = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    pushSnapshot();
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleUpdatePageCrop = (pageId: string, crop: CropMarginsPct, applyAll: boolean) => {
    pushSnapshot();
    setPages((prev) =>
      prev.map((p) => (applyAll || p.id === pageId ? {...p, crop: {...crop}} : p))
    );
  };

  // Overlay operations
  const handleAddOverlay = (obj: OverlayObject) => {
    pushSnapshot();
    setOverlays((prev) => [...prev, obj]);
    setSelectedObjectId(obj.id);
  };

  const handleUpdateOverlay = (id: string, patch: Partial<OverlayObject>, commit = false) => {
    if (commit) pushSnapshot();
    setOverlays((prev) => prev.map((o) => (o.id === id ? {...o, ...patch} : o)));
    setIsDirty(true);
  };

  const handleDeleteObject = (id: string) => {
    pushSnapshot();
    setOverlays((prev) => prev.filter((o) => o.id !== id));
    if (selectedObjectId === id) setSelectedObjectId(null);
  };

  // Insert Image Overlay
  const handleImageOverlayPicked = async (file: File | undefined) => {
    if (!file || !activePage) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxW = Math.min(220, activePage.widthPt * 0.45);
        const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
        const obj: OverlayObject = {
          id: createObjectId('img'),
          pageId: activePage.id,
          kind: 'image',
          x: 64,
          y: 80,
          width: maxW,
          height: Math.max(24, maxW * ratio),
          rotation: 0,
          opacity: 1,
          dataUrl,
          aspectLocked: true,
        };
        handleAddOverlay(obj);
        setActiveTool('select');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleInsertSignature = (dataUrl: string, widthPt: number, heightPt: number) => {
    if (!activePage) return;
    const obj: OverlayObject = {
      id: createObjectId('sig'),
      pageId: activePage.id,
      kind: 'signature',
      x: Math.max(24, activePage.widthPt / 2 - widthPt / 2),
      y: Math.max(40, activePage.heightPt * 0.65),
      width: widthPt,
      height: heightPt,
      rotation: 0,
      opacity: 1,
      dataUrl,
      aspectLocked: true,
    };
    handleAddOverlay(obj);
    setActiveTool('select');
  };

  // Find & Cover/Replace
  const handleRunFind = async () => {
    if (!session || !findQuery.trim()) {
      setSearchHits([]);
      return;
    }
    setSearching(true);
    try {
      const hits = await findTextAcrossPages(session.doc, pages, findQuery);
      setSearchHits(hits);
      if (hits.length > 0) setActivePageId(hits[0].pageId);
    } catch {
      setSearchHits([]);
    } finally {
      setSearching(false);
    }
  };

  const handleReplaceMatches = () => {
    if (searchHits.length === 0) return;
    pushSnapshot();
    const added: OverlayObject[] = searchHits.map((h) => ({
      id: createObjectId('cr'),
      pageId: h.pageId,
      kind: 'cover_replace',
      x: h.x,
      y: h.y,
      width: Math.max(h.width, replaceText.length * 7),
      height: Math.max(h.height, 14),
      rotation: 0,
      opacity: 1,
      text: replaceText,
      fontFamily: 'Helvetica',
      fontSize: Math.max(8, Math.round(h.height * 0.78)),
      color: '#0f172a',
      backgroundColor: '#ffffff',
      align: 'left',
    }));
    setOverlays((prev) => [...prev, ...added]);
    setSearchHits([]);
    setStatusMsg(`Added ${added.length} Cover & Replace overlay layer(s).`);
  };

  // Export helpers
  const buildExportedBytes = async (extra?: {
    selectedPageIds?: string[];
    encryptPassword?: string;
  }): Promise<Uint8Array> => {
    if (!sourceBytes) throw new Error('No PDF loaded.');
    return await exportEditedPdf({
      sourceBytes,
      sourcePassword,
      pages,
      overlays,
      formValues,
      options: {
        selectedPageIds: extra?.selectedPageIds,
        flattenAnnotations,
        removeExistingAnnotations,
        watermark,
        pageNumbers,
        metadata,
        encryptPassword: extra?.encryptPassword,
        optimizeStreams: !extra?.encryptPassword,
        onProgress: (done, total, label) => {
          setProgressText(label);
          setProgressPct(Math.round((done / Math.max(1, total)) * 100));
        },
      },
    });
  };

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    setProgressText(label);
    setProgressPct(null);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
      setProgressText('');
      setProgressPct(null);
    }
  };

  const handleDownloadEdited = () =>
    runAction('Exporting edited PDF…', async () => {
      const bytes = await buildExportedBytes();
      const outName = ensurePdfExt(fileName);
      triggerBlobDownload(toPdfBlob(bytes), outName);
      setIsDirty(false);
      setStatusMsg(`Downloaded ${outName} (${formatBytes(bytes.byteLength)}).`);
      setDownloadMenuOpen(false);
    });

  const handleApplyToSession = () =>
    runAction('Applying edits to document…', async () => {
      const bytes = await buildExportedBytes();
      const buf = bytes.slice().buffer as ArrayBuffer;
      await loadBytesIntoEditor(buf, ensurePdfExt(fileName), bytes.byteLength, undefined, true);
      setStatusMsg('Applied edits cleanly to the active document.');
    });

  const handleDownloadSelected = () =>
    runAction('Exporting selected pages…', async () => {
      const ids = selectedPageIds.length > 0 ? selectedPageIds : activePage ? [activePage.id] : [];
      const bytes = await buildExportedBytes({selectedPageIds: ids});
      const outName = ensurePdfExt(fileName.replace(/\.pdf$/i, '') + '-selected.pdf');
      triggerBlobDownload(toPdfBlob(bytes), outName);
      setStatusMsg(`Downloaded ${outName} (${ids.length} page(s)).`);
      setDownloadMenuOpen(false);
    });

  const handleSplitZip = (selectedOnly: boolean) =>
    runAction('Splitting pages into ZIP…', async () => {
      if (!sourceBytes) return;
      const blob = await splitPagesToZipBlob({
        sourceBytes,
        sourcePassword,
        pages,
        overlays,
        formValues,
        baseName: fileName,
        selectedOnly,
        selectedPageIds,
        onProgress: (done, total) => {
          setProgressText(`Splitting page ${done} of ${total}…`);
          setProgressPct(Math.round((done / Math.max(1, total)) * 100));
        },
      });
      const zipName = `${fileName.replace(/\.pdf$/i, '') || 'document'}-pages.zip`;
      triggerBlobDownload(blob, zipName);
      setStatusMsg(`Downloaded ${zipName} (${formatBytes(blob.size)}).`);
      setDownloadMenuOpen(false);
    });

  const handleSendToSmartPrint = () =>
    runAction('Preparing PDF for Smart Print…', async () => {
      const bytes = await buildExportedBytes();
      const outName = ensurePdfExt(fileName);
      const file = new File([toPdfBlob(bytes)], outName, {type: 'application/pdf'});
      setPendingPrintFile({file, pageCount: pages.length});
      setIsDirty(false);
      setDownloadMenuOpen(false);
      navigate(localizePath('/print'));
    });

  const handleMergeFiles = (files: FileList) =>
    runAction('Merging PDFs locally…', async () => {
      const items: Uint8Array[] = [];
      if (sourceBytes) {
        const currentBytes = await buildExportedBytes();
        items.push(currentBytes);
      }
      for (let i = 0; i < files.length; i++) {
        items.push(new Uint8Array(await files[i].arrayBuffer()));
      }
      if (items.length === 0) return;
      const merged = await mergePdfByteArrays(items);
      const mergedBuf = merged.slice().buffer as ArrayBuffer;
      const nextName = sourceBytes ? ensurePdfExt(fileName) : ensurePdfExt(files[0].name.replace(/\.pdf$/i, '') + '-merged.pdf');
      await loadBytesIntoEditor(mergedBuf, nextName, merged.byteLength, undefined, true);
      setStatusMsg(`Merged ${files.length} PDF file(s) (${formatBytes(merged.byteLength)}).`);
    });

  const handleProtectDownload = (password: string) =>
    runAction('Encrypting PDF with AES-256…', async () => {
      const bytes = await buildExportedBytes({encryptPassword: password});
      const outName = ensurePdfExt(fileName.replace(/\.pdf$/i, '') + '-protected.pdf');
      triggerBlobDownload(toPdfBlob(bytes), outName);
      setStatusMsg(`Encrypted & downloaded ${outName} (AES-256 PDF 2.0).`);
    });

  const handleUnlockDownload = (pw: string) =>
    runAction('Unlocking authorized PDF…', async () => {
      if (!sourceBytes) return;
      const effectivePw = pw.trim() || sourcePassword || '';
      if (!effectivePw) {
        throw new Error(copy.passwordPlaceholder);
      }
      const res = await unlockPdfBytesLosslessOrRaster(sourceBytes, effectivePw);
      const outName = ensurePdfExt(fileName.replace(/\.pdf$/i, '') + '-unlocked.pdf');
      triggerBlobDownload(toPdfBlob(res.bytes), outName);
      setStatusMsg(
        res.mode === 'lossless'
          ? `Unlocked losslessly & downloaded ${outName}.`
          : `Unlocked via rasterized fallback & downloaded ${outName}.`
      );
    });

  const handleCompressDownload = () =>
    runAction('Compressing PDF pages locally…', async () => {
      const bytes = await buildExportedBytes();
      const inputFile = new File([toPdfBlob(bytes)], ensurePdfExt(fileName), {type: 'application/pdf'});
      const cfg =
        compressPreset === 'light'
          ? {scale: 1.6, quality: 0.82}
          : compressPreset === 'strong'
            ? {scale: 1.0, quality: 0.52}
            : {scale: 1.25, quality: 0.68};
      const blob = await compressPdfClientSide(inputFile, {
        ...cfg,
        onProgress: (done, total) => {
          setProgressText(`Compressing page ${done} of ${total}…`);
          setProgressPct(Math.round((done / Math.max(1, total)) * 100));
        },
      });
      const outName = ensurePdfExt(fileName.replace(/\.pdf$/i, '') + '-compressed.pdf');
      triggerBlobDownload(blob, outName);
      setStatusMsg(`Compressed ${formatBytes(bytes.byteLength)} → ${formatBytes(blob.size)}.`);
    });

  const handleRepairDownload = () =>
    runAction('Rebuilding PDF structure…', async () => {
      if (!sourceBytes) return;
      const rebuilt = await repairRebuildPdf(sourceBytes);
      const outName = ensurePdfExt(fileName.replace(/\.pdf$/i, '') + '-repaired.pdf');
      triggerBlobDownload(toPdfBlob(rebuilt), outName);
      setStatusMsg(`Rebuilt & downloaded ${outName} (${formatBytes(rebuilt.byteLength)}).`);
    });

  const handleConvertImagesToPdf = (files: FileList, pageSize: 'A4' | 'fit') =>
    runAction('Converting images to PDF…', async () => {
      const list = Array.from(files).map((f) => ({file: f, rotation: 0}));
      const blob = await convertImagesToPdf(list, {pageSize});
      const buf = await blob.arrayBuffer();
      const outName = 'images-to-pdf.pdf';
      await loadBytesIntoEditor(buf, outName, blob.size, undefined, false);
      setStatusMsg(`Created ${outName} from ${list.length} image(s) (${formatBytes(blob.size)}).`);
    });

  const handleExportImagesZip = (format: 'jpeg' | 'png') =>
    runAction(`Exporting pages as ${format.toUpperCase()} ZIP…`, async () => {
      if (!session) return;
      const blob = await convertPdfPagesToImagesZip({
        pdfJsDoc: session.doc,
        pages,
        baseName: fileName,
        format,
        onProgress: (done, total) => {
          setProgressText(`Rendering page ${done} of ${total}…`);
          setProgressPct(Math.round((done / Math.max(1, total)) * 100));
        },
      });
      const ext = format === 'png' ? 'png' : 'jpg';
      const zipName = `${fileName.replace(/\.pdf$/i, '') || 'document'}-${ext}.zip`;
      triggerBlobDownload(blob, zipName);
      setStatusMsg(`Downloaded ${zipName} (${formatBytes(blob.size)}).`);
    });

  const handleExportText = () =>
    runAction('Extracting text from PDF…', async () => {
      if (!session) return;
      const chunks = await extractFullTextFromPdf(session.doc, (done, total) => {
        setProgressPct(Math.round((done / Math.max(1, total)) * 100));
      });
      const content = chunks.map((c) => `--- Page ${c.pageNumber} ---\n${c.text}`).join('\n\n');
      const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
      const outName = `${fileName.replace(/\.pdf$/i, '') || 'document'}.txt`;
      triggerBlobDownload(blob, outName);
      setStatusMsg(`Downloaded ${outName}.`);
    });

  const handleExportCsv = () =>
    runAction('Extracting tables to CSV…', async () => {
      if (!session) return;
      const csv = await extractTablesToCsv(session.doc);
      const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
      const outName = `${fileName.replace(/\.pdf$/i, '') || 'document'}-tables.csv`;
      triggerBlobDownload(blob, outName);
      setStatusMsg(`Downloaded ${outName}.`);
    });

  // Tool dock definitions
  const tools: Array<{id: ActiveTool; label: string; icon: React.ElementType; action?: () => void}> = [
    {id: 'select', label: copy.tools.select, icon: MousePointer2},
    {id: 'text', label: copy.tools.text, icon: Type},
    {id: 'cover_replace', label: copy.tools.cover_replace, icon: Eraser},
    {
      id: 'image',
      label: copy.tools.image,
      icon: ImageIcon,
      action: () => imageOverlayInputRef.current?.click(),
    },
    {
      id: 'signature',
      label: copy.tools.signature,
      icon: PenTool,
      action: () => setSigOpen(true),
    },
    {id: 'highlight', label: copy.tools.highlight, icon: Highlighter},
    {id: 'underline', label: copy.tools.underline, icon: Underline},
    {id: 'strikethrough', label: copy.tools.strikethrough, icon: Strikethrough},
    {id: 'draw', label: copy.tools.draw, icon: PenTool},
    {id: 'note', label: copy.tools.note, icon: MessageSquare},
    {id: 'rect', label: copy.tools.rect, icon: Square},
    {id: 'circle', label: copy.tools.circle, icon: Circle},
    {id: 'line', label: copy.tools.line, icon: Minus},
    {id: 'arrow', label: copy.tools.arrow, icon: ArrowRight},
    {id: 'whiteout', label: copy.tools.whiteout, icon: Square},
    {id: 'redact', label: copy.tools.redact, icon: EyeOff},
    {id: 'form_text', label: copy.tools.form_text, icon: FileText},
    {id: 'form_checkbox', label: copy.tools.form_checkbox, icon: CheckSquare},
  ];

  const modeTabs: Array<{id: EditorMode; label: string; icon: React.ElementType}> = [
    {id: 'edit', label: copy.modes.edit, icon: Type},
    {id: 'pages', label: copy.modes.pages, icon: Layers},
    {id: 'forms', label: copy.modes.forms, icon: CheckSquare},
    {id: 'security', label: copy.modes.security, icon: Shield},
    {id: 'convert', label: copy.modes.convert, icon: FilePlus2},
    {id: 'compare', label: copy.modes.compare, icon: GitCompare},
  ];

  const activeNotice =
    activeTool === 'text' || activeTool === 'cover_replace'
      ? copy.honestNotices.overlayText
      : activeTool === 'whiteout'
        ? copy.honestNotices.whiteoutVsRedact
        : activeTool === 'redact'
          ? copy.honestNotices.redactPermanent
          : null;

  return (
    <div
      className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#F8FAFC] text-slate-900 dark:bg-[#070B14] dark:text-[#F8FAFC]"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleOpenFile(f);
      }}
    >
      {/* Hidden File Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          void handleOpenFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={imageOverlayInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleImageOverlayPicked(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={quickImagesRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleConvertImagesToPdf(e.target.files, 'A4');
          }
          e.target.value = '';
        }}
      />
      <input
        ref={quickMergeRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleMergeFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Top Studio Toolbar */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B1220]/95">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 sm:px-4">
          {/* Brand + Filename */}
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to={localizePath('/')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 font-display text-xs font-extrabold text-cyan-700 dark:text-[#06B6D4]"
              title="DropX Home"
            >
              DX
            </Link>
            {session ? (
              <div className="flex min-w-0 items-center gap-2">
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  aria-label="Document filename"
                  className="min-h-[34px] w-32 rounded-lg border border-transparent bg-slate-100 px-2.5 text-xs font-semibold text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none sm:w-48 dark:bg-[#101A2B] dark:text-[#F8FAFC] dark:focus:bg-[#070B14]"
                />
                <span
                  className={`hidden shrink-0 text-[11px] font-medium xl:inline ${
                    isDirty ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isDirty ? copy.toolbar.unsavedTag : copy.toolbar.savedTag}
                </span>
              </div>
            ) : (
              <span className="truncate font-display text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                {copy.title}
              </span>
            )}
          </div>

          {/* Center Controls (when PDF open) */}
          {session && (
            <div className="flex flex-wrap items-center gap-1 sm:ml-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title={`${copy.toolbar.undo} (Ctrl+Z)`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-cyan-500/50 disabled:opacity-35 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title={`${copy.toolbar.redo} (Ctrl+Shift+Z)`}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-cyan-500/50 disabled:opacity-35 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Redo2 className="h-4 w-4" />
              </button>

              {mode === 'edit' && (
                <>
                  <div className="mx-1 hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                    aria-label="Zoom out"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-cyan-500/50 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => fitToWidth()}
                    title={copy.toolbar.fitWidth}
                    className="min-h-[36px] rounded-lg border border-slate-200 px-2 font-mono text-xs font-semibold tabular-nums text-slate-700 hover:border-cyan-500/50 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
                    aria-label="Zoom in"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:border-cyan-500/50 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>

                  <div className="mx-1 hidden h-5 w-px bg-slate-200 md:block dark:bg-slate-800" />
                  <div className="hidden items-center gap-1 md:flex">
                    <button
                      type="button"
                      disabled={activePageIdx <= 0}
                      onClick={() => setActivePageId(pages[activePageIdx - 1]?.id || null)}
                      className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-35 dark:border-slate-800 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="min-w-[54px] text-center font-mono text-xs font-semibold tabular-nums">
                      {activePageIdx + 1} / {pages.length}
                    </span>
                    <button
                      type="button"
                      disabled={activePageIdx >= pages.length - 1}
                      onClick={() => setActivePageId(pages[activePageIdx + 1]?.id || null)}
                      className="flex h-9 w-8 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-35 dark:border-slate-800 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Right Actions */}
          <div className="ml-auto flex items-center gap-1.5">
            {session && mode === 'edit' && (
              <>
                <button
                  type="button"
                  onClick={() => setLeftOpen((v) => !v)}
                  title="Toggle pages sidebar"
                  className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-cyan-500/50 lg:flex dark:border-slate-800 dark:text-slate-300 cursor-pointer"
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRightOpen((v) => !v)}
                  title="Toggle properties sidebar"
                  className="hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-cyan-500/50 lg:flex dark:border-slate-800 dark:text-slate-300 cursor-pointer"
                >
                  <PanelRight className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:border-cyan-500/50 dark:border-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{lang === 'en' ? 'EN' : 'HI'}</span>
            </button>

            {session ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleApplyToSession()}
                  className="hidden min-h-[36px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-50/70 px-3 text-xs font-semibold text-cyan-800 hover:border-cyan-500 disabled:opacity-50 sm:inline-flex dark:bg-cyan-500/10 dark:text-[#06B6D4] cursor-pointer"
                >
                  <span>{copy.toolbar.saveApply}</span>
                </button>

                <div className="relative" ref={downloadMenuRef}>
                  <div className="flex">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDownloadEdited()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-l-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] dark:hover:bg-cyan-400 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{copy.toolbar.download}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDownloadMenuOpen((v) => !v)}
                      aria-label="More export options"
                      className="inline-flex min-h-[36px] items-center rounded-r-lg border-l border-white/25 bg-cyan-600 px-2 text-white hover:bg-cyan-500 disabled:opacity-50 dark:border-[#070B14]/20 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {downloadMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#101A2B]">
                      <button
                        type="button"
                        onClick={() => void handleDownloadEdited()}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                        <span>{copy.toolbar.downloadPdf}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadSelected()}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                        <span>{copy.toolbar.downloadSelected}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSplitZip(true)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Layers className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                        <span>{copy.toolbar.downloadZip}</span>
                      </button>
                      <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                      <button
                        type="button"
                        onClick={() => void handleSendToSmartPrint()}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{copy.toolbar.sendToPrint}</span>
                      </button>
                      <Link
                        to={localizePath('/send')}
                        onClick={() => setDownloadMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <Send className="h-3.5 w-3.5 text-cyan-600 dark:text-[#06B6D4]" />
                        <span>{copy.toolbar.sendP2p}</span>
                      </Link>
                      <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                      <button
                        type="button"
                        onClick={() => {
                          setDownloadMenuOpen(false);
                          confirmAndOpenPicker();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5 text-slate-500" />
                        <span>{copy.toolbar.openAnother}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={confirmAndOpenPicker}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.choosePdf}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mode Switcher Tabs (shown when PDF is open) */}
        {session && (
          <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/80 px-3 py-1.5 sm:px-4 dark:border-slate-800/80">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <span className="ml-auto hidden shrink-0 font-mono text-[11px] text-slate-500 tabular-nums md:inline">
              {formatBytes(fileSize)} · {pages.length}p
            </span>
          </div>
        )}

        {/* Edit Tool Dock */}
        {session && mode === 'edit' && (
          <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-200/80 bg-slate-50/90 px-3 py-1.5 sm:px-4 dark:border-slate-800/80 dark:bg-[#09111F]">
            {tools.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => (tool.action ? tool.action() : setActiveTool(tool.id))}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#06B6D4] bg-cyan-500/15 text-cyan-800 dark:text-[#06B6D4]'
                      : 'border-transparent text-slate-700 hover:border-slate-300 hover:bg-white dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-[#101A2B]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{tool.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Progress / Status Bar */}
        {(busy || errorMsg || statusMsg || (session && mode === 'edit' && activeNotice)) && (
          <div className="border-t border-slate-200/80 px-3 py-1.5 text-xs sm:px-4 dark:border-slate-800/80">
            {busy && (
              <div className="flex items-center gap-2 text-cyan-700 dark:text-[#06B6D4]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{progressText || 'Working…'}</span>
                {progressPct !== null && (
                  <span className="font-mono font-semibold tabular-nums">{progressPct}%</span>
                )}
              </div>
            )}
            {!busy && errorMsg && (
              <div className="flex items-center justify-between gap-2 text-rose-700 dark:text-rose-300">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errorMsg}
                </span>
                <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {!busy && !errorMsg && statusMsg && (
              <div className="flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {statusMsg}
                </span>
                <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {!busy && !errorMsg && !statusMsg && session && mode === 'edit' && activeNotice && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">{activeNotice}</p>
            )}
          </div>
        )}
      </div>

      {/* Main Content */}
      {!session ? (
        <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16">
          <div className="space-y-3 text-center">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-[#F8FAFC]">
              {copy.title}
            </h1>
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-[#94A3B8]">
              {copy.subtitle}
            </p>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Shield className="h-3.5 w-3.5" />
              <span>{copy.privacyLine}</span>
            </p>
          </div>

          {/* Dropzone */}
          <div
            onClick={confirmAndOpenPicker}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') confirmAndOpenPicker();
            }}
            className={`mt-8 flex min-h-[250px] flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
              isDraggingOver
                ? 'border-[#06B6D4] bg-cyan-50/70 dark:bg-cyan-500/10'
                : 'border-slate-300 bg-white hover:border-cyan-500/60 dark:border-slate-700 dark:bg-[#0B1220]'
            }`}
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-600 dark:text-[#06B6D4]">
              <Upload className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.dropTitle}
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-slate-600 sm:text-sm dark:text-[#94A3B8]">
              {copy.dropDesc}
            </p>
            <span className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 dark:bg-[#06B6D4] dark:text-[#070B14]">
              <FileText className="h-4 w-4" />
              <span>{copy.choosePdf}</span>
            </span>
            <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400">{copy.limitsNote}</p>
          </div>

          {/* Quick Entry Actions */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => quickImagesRef.current?.click()}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-100 cursor-pointer"
            >
              <ImageIcon className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{copy.quickImagesToPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => quickMergeRef.current?.click()}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-100 cursor-pointer"
            >
              <Layers className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{copy.quickMerge}</span>
            </button>
            <Link
              to={localizePath('/documents')}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:border-cyan-500/50 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-100"
            >
              <FilePlus2 className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>CSC Quick PDF Tools</span>
            </Link>
          </div>
        </div>
      ) : mode === 'edit' ? (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Desktop Left Sidebar */}
          {leftOpen && (
            <div className="hidden w-[240px] shrink-0 lg:block">
              <LeftSidebar
                copy={copy}
                pdfJsDoc={session.doc}
                pages={pages}
                activePageId={activePageId}
                selectedPageIds={selectedPageIds}
                outline={outline}
                onSelectPage={(id) => {
                  setActivePageId(id);
                  setSelectedObjectId(null);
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
                onJumpToSourcePage={(num) => {
                  const found = pages.find((p) => p.sourcePageNumber === num);
                  if (found) setActivePageId(found.id);
                }}
              />
            </div>
          )}

          {/* Central Scrollable PDF Stage */}
          <div
            ref={stageScrollRef}
            className="flex flex-1 flex-col items-center overflow-auto bg-slate-200/70 p-4 pb-24 sm:p-8 lg:pb-12 dark:bg-[#070B14]"
          >
            {activePage && (
              <PageStage
                pdfJsDoc={session.doc}
                page={activePage}
                zoom={zoom}
                activeTool={activeTool}
                overlays={activeOverlays}
                selectedObjectId={selectedObjectId}
                searchHits={activeSearchHits}
                onSelectObject={setSelectedObjectId}
                onAddOverlay={handleAddOverlay}
                onUpdateOverlay={handleUpdateOverlay}
                onDeleteObject={handleDeleteObject}
                onSwitchToSelect={() => setActiveTool('select')}
              />
            )}
          </div>

          {/* Desktop Right Inspector */}
          {rightOpen && (
            <div className="hidden w-[272px] shrink-0 lg:block">
              <RightInspector
                copy={copy}
                selectedObject={selectedObject}
                activePage={activePage}
                findQuery={findQuery}
                replaceText={replaceText}
                matchCount={searchHits.length}
                searching={searching}
                onChangeFindQuery={setFindQuery}
                onChangeReplaceText={setReplaceText}
                onRunFind={() => void handleRunFind()}
                onReplaceMatches={handleReplaceMatches}
                onUpdateObject={handleUpdateOverlay}
                onDeleteObject={handleDeleteObject}
                onUpdatePageCrop={handleUpdatePageCrop}
              />
            </div>
          )}

          {/* Mobile Bottom Drawer Triggers */}
          <div className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-[#0B1220]/95">
            <button
              type="button"
              onClick={() => setMobileSheet(mobileSheet === 'pages' ? 'none' : 'pages')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <Layers className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>
                {copy.left.thumbnails} ({activePageIdx + 1}/{pages.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileSheet(mobileSheet === 'inspector' ? 'none' : 'inspector')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 text-cyan-600 dark:text-[#06B6D4]" />
              <span>{copy.right.inspector}</span>
            </button>
          </div>

          {/* Mobile Slide-Up Sheet */}
          {mobileSheet !== 'none' && (
            <div
              className="fixed inset-0 z-40 flex items-end bg-black/55 lg:hidden"
              onClick={() => setMobileSheet('none')}
            >
              <div
                className="animate-sheet-up pb-safe flex h-[72vh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1220]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                  <span className="font-display text-sm font-bold">
                    {mobileSheet === 'pages' ? copy.left.thumbnails : copy.right.inspector}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileSheet('none')}
                    className="flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {mobileSheet === 'pages' ? (
                    <LeftSidebar
                      copy={copy}
                      pdfJsDoc={session.doc}
                      pages={pages}
                      activePageId={activePageId}
                      selectedPageIds={selectedPageIds}
                      outline={outline}
                      onSelectPage={(id) => {
                        setActivePageId(id);
                        setSelectedObjectId(null);
                        setMobileSheet('none');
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
                      onJumpToSourcePage={(num) => {
                        const found = pages.find((p) => p.sourcePageNumber === num);
                        if (found) setActivePageId(found.id);
                        setMobileSheet('none');
                      }}
                    />
                  ) : (
                    <RightInspector
                      copy={copy}
                      selectedObject={selectedObject}
                      activePage={activePage}
                      findQuery={findQuery}
                      replaceText={replaceText}
                      matchCount={searchHits.length}
                      searching={searching}
                      onChangeFindQuery={setFindQuery}
                      onChangeReplaceText={setReplaceText}
                      onRunFind={() => void handleRunFind()}
                      onReplaceMatches={handleReplaceMatches}
                      onUpdateObject={handleUpdateOverlay}
                      onDeleteObject={handleDeleteObject}
                      onUpdatePageCrop={handleUpdatePageCrop}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto pb-16">
          {mode === 'pages' && (
            <PagesPanel
              copy={copy}
              pageCount={pages.length}
              selectedCount={selectedPageIds.length}
              busy={busy}
              pageNumbers={pageNumbers}
              onChangePageNumbers={(next) => {
                setPageNumbers(next);
                setIsDirty(true);
              }}
              onMergeFiles={(files) => void handleMergeFiles(files)}
              onSplitAllZip={() => void handleSplitZip(false)}
              onSplitSelectedZip={() => void handleSplitZip(true)}
              onExtractSelectedPdf={() => void handleDownloadSelected()}
            />
          )}
          {mode === 'forms' && (
            <FormsPanel
              copy={copy}
              fields={formFields}
              formValues={formValues}
              busy={busy}
              onChangeFieldValue={(name, val) => {
                pushSnapshot();
                setFormValues((prev) => ({...prev, [name]: val}));
              }}
              onPlaceTextField={() => {
                setMode('edit');
                setActiveTool('form_text');
              }}
              onPlaceCheckbox={() => {
                setMode('edit');
                setActiveTool('form_checkbox');
              }}
              onDownloadFilled={() => void handleDownloadEdited()}
            />
          )}
          {mode === 'security' && (
            <SecurityPanel
              copy={copy}
              busy={busy}
              isCurrentlyEncrypted={Boolean(sourcePassword)}
              watermark={watermark}
              metadata={metadata}
              removeExistingAnnotations={removeExistingAnnotations}
              flattenAnnotations={flattenAnnotations}
              compressPreset={compressPreset}
              onChangeWatermark={(next) => {
                setWatermark(next);
                setIsDirty(true);
              }}
              onChangeMetadata={(next) => {
                setMetadata(next);
                setIsDirty(true);
              }}
              onToggleRemoveAnnotations={(val) => {
                setRemoveExistingAnnotations(val);
                setIsDirty(true);
              }}
              onToggleFlattenAnnotations={(val) => {
                setFlattenAnnotations(val);
                setIsDirty(true);
              }}
              onChangeCompressPreset={setCompressPreset}
              onProtectDownload={(pw) => void handleProtectDownload(pw)}
              onUnlockDownload={(pw) => void handleUnlockDownload(pw)}
              onCompressDownload={() => void handleCompressDownload()}
              onRepairDownload={() => void handleRepairDownload()}
            />
          )}
          {mode === 'convert' && (
            <ConvertPanel
              copy={copy}
              hasPdf={Boolean(session)}
              busy={busy}
              onExportJpgZip={() => void handleExportImagesZip('jpeg')}
              onExportPngZip={() => void handleExportImagesZip('png')}
              onExportText={() => void handleExportText()}
              onExportCsv={() => void handleExportCsv()}
              onConvertImagesToPdf={(files, pageSize) => void handleConvertImagesToPdf(files, pageSize)}
            />
          )}
          {mode === 'compare' && (
            <ComparePanel
              copy={copy}
              primaryDoc={session.doc}
              primaryName={fileName}
              primaryPages={pages}
            />
          )}
        </div>
      )}

      {/* Signature Modal */}
      <SignatureModal
        open={sigOpen}
        copy={copy}
        onClose={() => setSigOpen(false)}
        onInsert={handleInsertSignature}
      />

      {/* Password Unlock Modal */}
      {pendingPasswordBytes && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#0B1220]">
            <div className="flex items-center gap-2 text-cyan-600 dark:text-[#06B6D4]">
              <Lock className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-[#F8FAFC]">
                {copy.passwordTitle}
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.passwordDesc}
            </p>
            <input
              type="password"
              autoFocus
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && passwordInput) {
                  void loadBytesIntoEditor(
                    pendingPasswordBytes,
                    pendingPasswordName,
                    pendingPasswordSize,
                    passwordInput
                  );
                }
              }}
              placeholder={copy.passwordPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-[#101A2B] dark:text-[#F8FAFC]"
            />
            {passwordError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{passwordError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingPasswordBytes(null);
                  setPasswordInput('');
                  setPasswordError('');
                }}
                className="min-h-[42px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                disabled={!passwordInput || busy}
                onClick={() =>
                  void loadBytesIntoEditor(
                    pendingPasswordBytes,
                    pendingPasswordName,
                    pendingPasswordSize,
                    passwordInput
                  )
                }
                className="min-h-[42px] rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 dark:bg-[#06B6D4] dark:text-[#070B14] cursor-pointer"
              >
                {copy.unlockBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Edits Discard Confirmation Modal */}
      {discardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#0B1220]">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
              {copy.toolbar.unsavedTag}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.warnings.unsavedLeave}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDiscardModalOpen(false)}
                className="min-h-[40px] rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscardModalOpen(false);
                  fileInputRef.current?.click();
                }}
                className="min-h-[40px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                {copy.toolbar.openAnother}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
